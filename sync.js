/* ==========================================================================
   Mathe-Trainer Klasse 3 — Live-Sync über MQTT-over-WSS (ohne Server/Account)
   Funktioniert im Mobilfunknetz (Tablet ↔ Tesla-Browser) über Port 443
   ========================================================================== */

(function (global) {
  'use strict';

  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  const TOPIC_PREFIX = 'mathe-kl3-live/v1/';
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function encodeRemLen(len) {
    const out = [];
    do {
      let d = len % 128;
      len = Math.floor(len / 128);
      if (len > 0) d |= 128;
      out.push(d);
    } while (len > 0);
    return out;
  }

  function encodeStr(str) {
    const bytes = enc.encode(str);
    const out = new Uint8Array(2 + bytes.length);
    out[0] = (bytes.length >> 8) & 0xff;
    out[1] = bytes.length & 0xff;
    out.set(bytes, 2);
    return out;
  }

  function concatBytes(arrays) {
    let total = 0;
    for (const a of arrays) total += a.length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const a of arrays) {
      out.set(a, offset);
      offset += a.length;
    }
    return out;
  }

  function buildConnect(clientId) {
    const varHeader = new Uint8Array([
      0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
      0x04,                               // Protocol Level 4 (3.1.1)
      0x02,                               // Clean Session
      0x00, 0x1e                          // Keep Alive = 30s
    ]);
    const payload = encodeStr(clientId);
    const remLen = new Uint8Array(encodeRemLen(varHeader.length + payload.length));
    return concatBytes([new Uint8Array([0x10]), remLen, varHeader, payload]);
  }

  function buildSubscribe(packetId, topic) {
    const varHeader = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
    const payload = concatBytes([encodeStr(topic), new Uint8Array([0x00])]);
    const remLen = new Uint8Array(encodeRemLen(varHeader.length + payload.length));
    return concatBytes([new Uint8Array([0x82]), remLen, varHeader, payload]);
  }

  function buildPublish(topic, text, retain) {
    const topicBytes = encodeStr(topic);
    const msgBytes = enc.encode(text);
    const remLen = new Uint8Array(encodeRemLen(topicBytes.length + msgBytes.length));
    const headerByte = retain ? 0x31 : 0x30; // QoS 0, optional RETAIN
    return concatBytes([new Uint8Array([headerByte]), remLen, topicBytes, msgBytes]);
  }

  function buildPingReq() {
    return new Uint8Array([0xc0, 0x00]);
  }

  function parsePackets(buf, onPublish, onConnAck) {
    const bytes = new Uint8Array(buf);
    let i = 0;
    while (i < bytes.length) {
      const header = bytes[i++];
      const type = header >> 4;
      let mult = 1;
      let remLen = 0;
      let b;
      do {
        if (i >= bytes.length) return;
        b = bytes[i++];
        remLen += (b & 127) * mult;
        mult *= 128;
      } while ((b & 128) !== 0);

      const end = i + remLen;
      if (end > bytes.length) return;

      if (type === 2 && onConnAck) {
        onConnAck(bytes[i + 1] === 0);
      } else if (type === 3 && onPublish) {
        const tLen = (bytes[i] << 8) | bytes[i + 1];
        const topic = dec.decode(bytes.subarray(i + 2, i + 2 + tLen));
        let pStart = i + 2 + tLen;
        if ((header & 0x06) !== 0) pStart += 2; // skip packetId if QoS > 0
        const text = dec.decode(bytes.subarray(pStart, end));
        onPublish(topic, text);
      }

      i = end;
    }
  }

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

  function createLiveClient(opts) {
    const role = opts.role; // 'host' | 'viewer'
    const code = normalizeCode(opts.code);
    const topic = TOPIC_PREFIX + code;
    const onStatus = opts.onStatus || function () {};
    const onMessage = opts.onMessage || function () {};

    let ws = null;
    let connected = false;
    let closedByUser = false;
    let brokerIdx = 0;
    let pingTimer = null;
    let reconnectTimer = null;
    let lastPayload = null;
    let packetId = 1;

    function clearTimers() {
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    }

    function connect() {
      if (closedByUser) return;
      clearTimers();
      connected = false;
      onStatus('connecting');

      const url = BROKERS[brokerIdx % BROKERS.length];
      try {
        ws = new WebSocket(url, ['mqtt']);
        ws.binaryType = 'arraybuffer';
      } catch (_) {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        const cid = `m3_${role}_${Math.random().toString(36).slice(2, 10)}`;
        ws.send(buildConnect(cid));
      };

      ws.onmessage = (ev) => {
        if (!(ev.data instanceof ArrayBuffer)) return;
        parsePackets(
          ev.data,
          (_topic, text) => {
            try {
              const data = JSON.parse(text);
              onMessage(data);
            } catch (_) {}
          },
          (ok) => {
            if (!ok) {
              scheduleReconnect();
              return;
            }
            connected = true;
            onStatus('connected');
            if (role === 'viewer') {
              ws.send(buildSubscribe(packetId++, topic));
            } else if (lastPayload) {
              ws.send(buildPublish(topic, lastPayload, true));
            }
            pingTimer = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(buildPingReq());
              }
            }, 25000);
          }
        );
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };

      ws.onclose = () => {
        connected = false;
        clearTimers();
        if (!closedByUser) {
          brokerIdx += 1;
          scheduleReconnect();
        }
      };
    }

    function scheduleReconnect() {
      if (closedByUser) return;
      onStatus('reconnecting');
      clearTimers();
      reconnectTimer = setTimeout(connect, 2500);
    }

    function publish(obj) {
      const text = JSON.stringify(obj);
      lastPayload = text;
      if (connected && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(buildPublish(topic, text, true));
      }
    }

    function stop() {
      closedByUser = true;
      connected = false;
      clearTimers();
      if (ws) {
        try { ws.close(); } catch (_) {}
        ws = null;
      }
      onStatus('offline');
    }

    connect();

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
    createLiveClient,
    _test: { buildConnect, buildSubscribe, buildPublish, parsePackets }
  };
})(window);
