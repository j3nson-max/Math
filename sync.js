/* ==========================================================================
   Mathe-Trainer Klasse 3 — Live-Sync über MQTT 3.1.1 auf WSS Port 443
   Primär: wss://mqtt.eclipseprojects.io:443/mqtt (Standard-HTTPS-Port 443,
   funktioniert im Mobilfunknetz, über getrennte Subnetze/VLANs und dauerhaft
   auf Fire TV Stick dank 20s-PING-Heartbeat + Zombie-Erkennung, ohne 250/Tag-Limit).
   ========================================================================== */

(function (global) {
  'use strict';

  const BROKERS = [
    'wss://mqtt.eclipseprojects.io:443/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  const TOPIC_PREFIX = 'mathe-kl3-live-v3/';
  const KEEPALIVE_SEC = 25;
  const PING_INTERVAL_MS = 18000;
  const PONG_TIMEOUT_MS = 12000;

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
    const onStatus = opts.onStatus || function () {};
    const onMessage = opts.onMessage || function () {};

    let closedByUser = false;
    let ws = null;
    let isConnected = false;
    let brokerIdx = 0;
    let consecutiveFailures = 0;
    let packetId = 1;
    let rxBuffer = new Uint8Array(0);

    let reconnectTimer = null;
    let connectTimeout = null;
    let pingTimer = null;
    let pongDeadlineTimer = null;

    let latestPayload = null;
    let lastTs = 0;

    function clearTimers() {
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      if (connectTimeout) { clearTimeout(connectTimeout); connectTimeout = null; }
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      if (pongDeadlineTimer) { clearTimeout(pongDeadlineTimer); pongDeadlineTimer = null; }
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

    function startHeartbeat() {
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (closedByUser || !isConnected) return;
        if (!sendRaw(PINGREQ_PACKET)) {
          forceReconnect();
          return;
        }
        if (pongDeadlineTimer) clearTimeout(pongDeadlineTimer);
        pongDeadlineTimer = setTimeout(() => {
          // Keine PINGRESP-Antwort -> stille/tote Verbindung (z. B. Fire TV Stick / NAT)
          if (!closedByUser) forceReconnect();
        }, PONG_TIMEOUT_MS);
      }, PING_INTERVAL_MS);
    }

    function handleMqttPacket(type, flags, body) {
      // Jedes eingehende Paket bestätigt, dass die Verbindung lebt
      if (pongDeadlineTimer) {
        clearTimeout(pongDeadlineTimer);
        pongDeadlineTimer = null;
      }

      if (type === 2) {
        // CONNACK
        if (connectTimeout) { clearTimeout(connectTimeout); connectTimeout = null; }
        if (body.length >= 2 && body[1] === 0) {
          isConnected = true;
          consecutiveFailures = 0;
          onStatus('connected');
          startHeartbeat();

          if (role === 'viewer') {
            packetId = (packetId % 65535) + 1;
            sendRaw(buildSubscribePacket(packetId, topic));
          } else if (latestPayload) {
            sendRaw(buildPublishPacket(topic, latestPayload, true));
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
        const qos = (flags >> 1) & 0x03;
        let payloadStart = 2 + topicLen;
        if (qos > 0) payloadStart += 2; // Packet Identifier bei QoS 1/2 überspringen
        if (payloadStart > body.length) return;
        const payloadBytes = body.subarray(payloadStart);
        const text = decoder.decode(payloadBytes);
        try {
          const data = JSON.parse(text);
          if (data && typeof data.ts === 'number' && data.ts < lastTs) return;
          if (data && typeof data.ts === 'number') lastTs = data.ts;
          onMessage(data);
        } catch (_) {}
      }
    }

    function scheduleReconnect() {
      if (closedByUser) return;
      clearTimers();
      isConnected = false;
      onStatus('reconnecting');

      consecutiveFailures += 1;
      // Primär-Broker (Port 443) 2× versuchen, bevor auf Ersatz-Broker gewechselt wird
      if (consecutiveFailures >= 2) {
        brokerIdx = (brokerIdx + 1) % BROKERS.length;
        consecutiveFailures = 0;
      }

      const delay = Math.min(5000, 1500 + consecutiveFailures * 1200);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!closedByUser) connect();
      }, delay);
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

      const url = BROKERS[brokerIdx];
      const cid = `mkl3_${role}_${code}_${Math.random().toString(36).slice(2, 8)}`;

      try {
        ws = new WebSocket(url, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch (_) {
        scheduleReconnect();
        return;
      }

      connectTimeout = setTimeout(() => {
        if (!isConnected && !closedByUser) {
          forceReconnect();
        }
      }, 6500);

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

    function publish(obj) {
      if (closedByUser) return;
      const payload = JSON.stringify(obj);
      latestPayload = payload;
      if (isConnected) {
        if (!sendRaw(buildPublishPacket(topic, payload, true))) {
          forceReconnect();
        }
      }
    }

    function handleOnlineOrVisible() {
      if (closedByUser) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!isConnected) {
        connect();
      } else {
        // Sofortigen Ping auslösen, um halbtote Verbindung nach Aufwachen direkt zu prüfen
        if (!sendRaw(PINGREQ_PACKET)) {
          forceReconnect();
        }
      }
    }

    connect();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnlineOrVisible);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleOnlineOrVisible);
    }

    function stop() {
      closedByUser = true;
      clearTimers();
      isConnected = false;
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
