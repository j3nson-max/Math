/* ==========================================================================
   Mathe-Trainer Klasse 3 — Live-Sync über MQTT 3.1.1 over WSS
   Primär: wss://broker.emqx.io:8084/mqtt · Fallback: wss://broker.hivemq.com:8884/mqtt
   (deterministische Reihenfolge, sodass Host & Zuschauer denselben Broker nutzen),
   mit 18s-PING-Heartbeat, bidirektionalem request_state-Sync, 35s-Auto-Refresh
   und Screen Wake Lock für dauerhaften Betrieb auf Fire TV Stick & Tablets.
   ========================================================================== */

(function (global) {
  'use strict';

  const BROKER_URLS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  const TOPIC_PREFIX = 'mathe-kl3-live-v3/';
  const KEEPALIVE_SEC = 25;
  const PING_INTERVAL_MS = 18000;
  const PONG_TIMEOUT_MS = 12000;
  const SYNC_REFRESH_MS = 35000;
  const HOST_STALE_MS = 42000;

  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8');

  function normalizeCode(raw) {
    return String(raw || '').replace(/[^0-9a-zA-Z]/g, '').toUpperCase().slice(0, 12);
  }

  function generateCode() {
    const a = Math.floor(100 + Math.random() * 900);
    const b = Math.floor(100 + Math.random() * 900);
    return `${a}${b}`;
  }

  function formatCode(code) {
    const clean = normalizeCode(code);
    if (clean.length === 6) return `${clean.slice(0, 3)}-${clean.slice(3)}`;
    return clean;
  }

  /* ---------- Minimaler MQTT 3.1.1 Paket-Encoder & -Decoder ---------- */

  function encodeRemainingLength(len) {
    const out = [];
    let x = len;
    do {
      let byte = x % 128;
      x = Math.floor(x / 128);
      if (x > 0) byte |= 0x80;
      out.push(byte);
    } while (x > 0);
    return out;
  }

  function encodeUtf8String(str) {
    const bytes = encoder.encode(str);
    const out = new Uint8Array(2 + bytes.length);
    out[0] = (bytes.length >> 8) & 0xff;
    out[1] = bytes.length & 0xff;
    out.set(bytes, 2);
    return out;
  }

  function concatBytes(chunks) {
    let total = 0;
    for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      out.set(chunks[i], offset);
      offset += chunks[i].length;
    }
    return out;
  }

  function buildPacket(headerByte, bodyChunks) {
    const body = concatBytes(bodyChunks);
    const remLen = new Uint8Array(encodeRemainingLength(body.length));
    const header = new Uint8Array([headerByte]);
    return concatBytes([header, remLen, body]);
  }

  function buildConnectPacket(clientId) {
    const protoName = encodeUtf8String('MQTT');
    const fixed = new Uint8Array([
      4, // MQTT 3.1.1
      0x02, // Clean Session
      (KEEPALIVE_SEC >> 8) & 0xff,
      KEEPALIVE_SEC & 0xff
    ]);
    const cid = encodeUtf8String(clientId);
    return buildPacket(0x10, [protoName, fixed, cid]);
  }

  function buildSubscribePacket(packetId, topic) {
    const pid = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
    const t = encodeUtf8String(topic);
    const qos = new Uint8Array([0]);
    return buildPacket(0x82, [pid, t, qos]);
  }

  function buildPublishPacket(topic, payloadStr, retain) {
    const t = encodeUtf8String(topic);
    const payload = encoder.encode(payloadStr);
    const header = 0x30 | (retain ? 0x01 : 0x00); // QoS 0, optional Retain
    return buildPacket(header, [t, payload]);
  }

  const PINGREQ_PACKET = new Uint8Array([0xc0, 0x00]);

  function parsePackets(buf, onPacket) {
    let offset = 0;
    while (offset < buf.length) {
      if (offset + 2 > buf.length) break;
      const header = buf[offset];
      const type = header >> 4;
      const flags = header & 0x0f;

      let multiplier = 1;
      let remLen = 0;
      let pos = offset + 1;
      let done = false;
      while (pos < buf.length) {
        const b = buf[pos++];
        remLen += (b & 0x7f) * multiplier;
        multiplier *= 128;
        if ((b & 0x80) === 0) {
          done = true;
          break;
        }
      }
      if (!done || pos + remLen > buf.length) break;

      const body = buf.subarray(pos, pos + remLen);
      onPacket(type, flags, body);
      offset = pos + remLen;
    }
    return buf.subarray(offset);
  }

  /* ---------- Live-Client (Host & Viewer) ---------- */

  function createLiveClient(opts) {
    const role = opts.role; // 'host' | 'viewer'
    const code = normalizeCode(opts.code);
    const topic = TOPIC_PREFIX + code;
    const reqTopic = topic + '/req';
    const onStatus = opts.onStatus || function () {};
    const onMessage = opts.onMessage || function () {};
    const onRequestState = opts.onRequestState || null;

    let closedByUser = false;
    let ws = null;
    let isConnected = false;
    let brokerIdx = 0;
    let brokerFailures = 0;
    let consecutiveFailures = 0;
    let packetId = 1;
    let rxBuffer = new Uint8Array(0);

    let reconnectTimer = null;
    let connectTimeout = null;
    let pingTimer = null;
    let pongDeadlineTimer = null;
    let syncRefreshTimer = null;
    let hostWatchdogTimer = null;
    let wakeLock = null;

    let latestRetainedPayload = null;
    let lastTs = 0;
    let lastMessageAt = 0;
    let lastReqHandledAt = 0;
    let hostOnline = false;
    let lastHostLiveAt = 0;
    let connectedAt = 0;

    async function acquireWakeLock() {
      if (role !== 'viewer' || closedByUser) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.wakeLock && navigator.wakeLock.request) {
          if (wakeLock) return;
          wakeLock = await navigator.wakeLock.request('screen');
          wakeLock.addEventListener('release', () => {
            wakeLock = null;
          });
        }
      } catch (_) {
        wakeLock = null;
      }
    }

    function releaseWakeLock() {
      if (wakeLock) {
        try { wakeLock.release(); } catch (_) {}
        wakeLock = null;
      }
    }

    function clearTimers() {
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      if (connectTimeout) { clearTimeout(connectTimeout); connectTimeout = null; }
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      if (pongDeadlineTimer) { clearTimeout(pongDeadlineTimer); pongDeadlineTimer = null; }
      if (syncRefreshTimer) { clearInterval(syncRefreshTimer); syncRefreshTimer = null; }
      if (hostWatchdogTimer) { clearInterval(hostWatchdogTimer); hostWatchdogTimer = null; }
    }

    function sendRaw(bytes) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(bytes);
          return true;
        } catch (_) {
          return false;
        }
      }
      return false;
    }

    function sendStateRequest() {
      if (closedByUser || role !== 'viewer') return;
      if (!isConnected) {
        connect();
        return;
      }
      const reqPayload = JSON.stringify({ kind: 'request_state', ts: Date.now() });
      if (!sendRaw(buildPublishPacket(reqTopic, reqPayload, false))) {
        forceReconnect();
      }
    }

    function sendHostPing() {
      if (closedByUser || role !== 'host' || !isConnected) return;
      sendRaw(buildPublishPacket(topic, JSON.stringify({ kind: 'ping', ts: Date.now() }), false));
    }

    function startHeartbeat() {
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (closedByUser || !isConnected) return;
        if (!sendRaw(PINGREQ_PACKET)) {
          forceReconnect();
          return;
        }
        if (role === 'host') {
          sendHostPing();
        }
        if (pongDeadlineTimer) clearTimeout(pongDeadlineTimer);
        pongDeadlineTimer = setTimeout(() => {
          // Keine PINGRESP-Antwort -> stille/tote Verbindung (z. B. Fire TV Stick / NAT)
          if (!closedByUser) forceReconnect();
        }, PONG_TIMEOUT_MS);
      }, PING_INTERVAL_MS);

      if (role === 'viewer' && !hostWatchdogTimer) {
        hostWatchdogTimer = setInterval(() => {
          if (closedByUser || !isConnected) return;
          const now = Date.now();
          const silenceMs = lastHostLiveAt > 0 ? now - lastHostLiveAt : Infinity;
          if (hostOnline && silenceMs >= HOST_STALE_MS) {
            hostOnline = false;
            connectedAt = now;
            onStatus('host_offline');
            sendStateRequest();
          } else if (hostOnline && silenceMs >= 25000) {
            sendStateRequest();
          } else if (!hostOnline) {
            if (BROKER_URLS.length > 1 && connectedAt > 0 && now - connectedAt >= 12000) {
              // Kein Host auf diesem Broker gefunden -> anderen Broker probieren (verhindert Broker-Split)
              switchBrokerNow();
            } else {
              sendStateRequest();
            }
          }
        }, 6000);
      }

      if (role === 'viewer' && !syncRefreshTimer) {
        syncRefreshTimer = setInterval(() => {
          if (closedByUser || !isConnected) return;
          if (Date.now() - lastMessageAt >= SYNC_REFRESH_MS) {
            sendStateRequest();
          }
        }, SYNC_REFRESH_MS);
      }
    }

    function handleMqttPacket(type, flags, body) {
      // Jedes eingehende Paket bestätigt, dass die Broker-Verbindung lebt
      if (pongDeadlineTimer) {
        clearTimeout(pongDeadlineTimer);
        pongDeadlineTimer = null;
      }

      if (type === 2) {
        // CONNACK
        if (connectTimeout) { clearTimeout(connectTimeout); connectTimeout = null; }
        if (body.length >= 2 && body[1] === 0) {
          isConnected = true;
          connectedAt = Date.now();
          consecutiveFailures = 0;
          brokerFailures = 0;
          startHeartbeat();

          if (role === 'viewer') {
            hostOnline = false;
            onStatus('waiting_host');
            packetId = (packetId % 65535) + 1;
            sendRaw(buildSubscribePacket(packetId, topic));
            // Sofort aktuellen Stand vom Host anfordern -> erst Antwort schaltet auf grün
            setTimeout(() => {
              if (!closedByUser && isConnected && !hostOnline) sendStateRequest();
            }, 250);
            setTimeout(() => {
              if (!closedByUser && isConnected && !hostOnline) sendStateRequest();
            }, 4000);
          } else {
            onStatus('connected');
            packetId = (packetId % 65535) + 1;
            sendRaw(buildSubscribePacket(packetId, reqTopic));
            if (latestRetainedPayload) {
              sendRaw(buildPublishPacket(topic, latestRetainedPayload, true));
            }
            sendHostPing();
          }
        } else {
          forceReconnect();
        }
        return;
      }

      if (type === 3) {
        // PUBLISH
        if (body.length < 2) return;
        const topicLen = (body[0] << 8) | body[1];
        if (2 + topicLen > body.length) return;
        const msgTopic = decoder.decode(body.subarray(2, 2 + topicLen));
        const qos = (flags >> 1) & 0x03;
        const isRetained = (flags & 0x01) === 1;
        let payloadStart = 2 + topicLen;
        if (qos > 0) payloadStart += 2;
        if (payloadStart > body.length) return;
        const text = decoder.decode(body.subarray(payloadStart));

        if (role === 'host' && msgTopic === reqTopic) {
          const now = Date.now();
          if (now - lastReqHandledAt < 1000) return;
          lastReqHandledAt = now;
          sendHostPing();
          if (onRequestState) {
            onRequestState();
          } else if (latestRetainedPayload) {
            sendRaw(buildPublishPacket(topic, latestRetainedPayload, true));
          }
          return;
        }

        if (role === 'viewer' && msgTopic === topic) {
          lastMessageAt = Date.now();
          try {
            const data = JSON.parse(text);
            if (!data) return;

            if (data.kind === 'host_offline') {
              hostOnline = false;
              connectedAt = Date.now();
              onStatus('host_offline');
              return;
            }

            // Nur echte Live-Pakete (nicht retained aus dem Broker-Speicher) bestätigen,
            // dass der Host aktuell tatsächlich verbunden ist!
            if (!isRetained) {
              lastHostLiveAt = Date.now();
              if (!hostOnline) {
                hostOnline = true;
                onStatus('connected');
              }
            }

            if (data.kind === 'ping') return;

            if (typeof data.ts === 'number' && data.ts < lastTs) return;
            if (typeof data.ts === 'number') lastTs = data.ts;
            onMessage(data);
          } catch (_) {}
        }
      }
    }

    function scheduleReconnect() {
      if (closedByUser) return;
      clearTimers();
      isConnected = false;
      hostOnline = false;
      onStatus('reconnecting');

      consecutiveFailures += 1;
      brokerFailures += 1;
      if (brokerFailures >= 2 && BROKER_URLS.length > 1) {
        brokerIdx = (brokerIdx + 1) % BROKER_URLS.length;
        brokerFailures = 0;
      }
      const delay = Math.min(5000, 1200 + consecutiveFailures * 800);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!closedByUser) connect();
      }, delay);
    }

    function switchBrokerNow() {
      if (closedByUser || BROKER_URLS.length < 2) return;
      clearTimers();
      isConnected = false;
      hostOnline = false;
      if (ws) {
        const old = ws;
        ws = null;
        try { old.onclose = null; old.onerror = null; old.onmessage = null; old.close(); } catch (_) {}
      }
      brokerIdx = (brokerIdx + 1) % BROKER_URLS.length;
      brokerFailures = 0;
      connect();
    }

    function forceReconnect() {
      if (ws) {
        const old = ws;
        ws = null;
        try { old.onclose = null; old.onerror = null; old.onmessage = null; old.close(); } catch (_) {}
      }
      scheduleReconnect();
    }

    function connect() {
      if (closedByUser) return;
      clearTimers();
      isConnected = false;
      rxBuffer = new Uint8Array(0);
      onStatus(consecutiveFailures > 0 ? 'reconnecting' : 'connecting');

      const brokerUrl = BROKER_URLS[brokerIdx];
      const roleTag = role === 'host' ? 'h' : 'v';
      const cid = `m3_${roleTag}_${code}_${Math.random().toString(36).slice(2, 6)}`;

      try {
        ws = new WebSocket(brokerUrl, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch (_) {
        scheduleReconnect();
        return;
      }

      connectTimeout = setTimeout(() => {
        if (!isConnected && !closedByUser) {
          forceReconnect();
        }
      }, 10500);

      ws.onopen = () => {
        if (closedByUser) return;
        sendRaw(buildConnectPacket(cid));
      };

      ws.onmessage = (ev) => {
        if (closedByUser || !(ev.data instanceof ArrayBuffer)) return;
        const incoming = new Uint8Array(ev.data);
        rxBuffer = rxBuffer.length > 0 ? concatBytes([rxBuffer, incoming]) : incoming;
        rxBuffer = parsePackets(rxBuffer, handleMqttPacket);
      };

      ws.onerror = () => {
        if (!closedByUser) forceReconnect();
      };

      ws.onclose = () => {
        if (!closedByUser) {
          ws = null;
          scheduleReconnect();
        }
      };
    }

    function publish(obj, publishOpts) {
      if (closedByUser) return;
      const retain = !publishOpts || publishOpts.retain !== false;
      const payload = JSON.stringify(obj);
      if (retain) {
        latestRetainedPayload = payload;
      }
      if (isConnected) {
        if (!sendRaw(buildPublishPacket(topic, payload, retain))) {
          forceReconnect();
        }
      }
    }

    function handleOnlineOrVisible() {
      if (closedByUser) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (role === 'viewer') acquireWakeLock();
      if (!isConnected) {
        connect();
      } else {
        if (!sendRaw(PINGREQ_PACKET)) {
          forceReconnect();
        } else if (role === 'viewer') {
          sendStateRequest();
        } else {
          sendHostPing();
        }
      }
    }

    connect();
    if (role === 'viewer') acquireWakeLock();

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnlineOrVisible);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleOnlineOrVisible);
    }

    function stop() {
      if (role === 'host' && isConnected) {
        sendRaw(buildPublishPacket(topic, JSON.stringify({ kind: 'host_offline', ts: Date.now() }), false));
      }
      closedByUser = true;
      clearTimers();
      releaseWakeLock();
      isConnected = false;
      hostOnline = false;
      if (ws) {
        try { ws.onclose = null; ws.onerror = null; ws.onmessage = null; ws.close(); } catch (_) {}
        ws = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnlineOrVisible);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleOnlineOrVisible);
      }
      onStatus('offline');
    }

    return {
      code,
      publish,
      requestState: sendStateRequest,
      stop
    };
  }

  global.MatheSync = {
    normalizeCode,
    generateCode,
    formatCode,
    createLiveClient
  };
})(window);
