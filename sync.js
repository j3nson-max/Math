/* ==========================================================================
   Mathe-Trainer Klasse 3 — Live-Sync über reines HTTPS Port 443 (ntfy.sh)
   Funktioniert zuverlässig im deutschen Mobilfunknetz (Telekom/Vodafone/O2)
   sowie im Tesla-Browser – ganz ohne Sonder-Ports (8084/8884) oder Account!
   ========================================================================== */

(function (global) {
  'use strict';

  const BASE_URL = 'https://ntfy.sh';
  const TOPIC_PREFIX = 'mathe-kl3-live-v2-';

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

    let closedByUser = false;
    let es = null;
    let pollTimer = null;
    let reconnectTimer = null;
    let lastMsgId = null;
    let lastTs = 0;

    function clearTimers() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    }

    function handleIncomingEnvelope(env) {
      if (!env || env.event !== 'message' || !env.message) return;
      if (env.id) lastMsgId = env.id;
      try {
        const data = JSON.parse(env.message);
        if (data && typeof data.ts === 'number' && data.ts < lastTs) return;
        if (data && typeof data.ts === 'number') lastTs = data.ts;
        onMessage(data);
      } catch (_) {}
    }

    /* ---------- HOST (Tablet sendet per HTTPS POST auf Port 443) ---------- */
    async function publish(obj) {
      if (closedByUser) return;
      const payload = JSON.stringify(obj);
      try {
        const res = await fetch(`${BASE_URL}/${topic}`, {
          method: 'POST',
          body: payload
        });
        if (res.ok) {
          onStatus('connected');
        } else {
          onStatus('reconnecting');
        }
      } catch (_) {
        onStatus('reconnecting');
      }
    }

    /* ---------- VIEWER (Tesla empfängt per HTTPS SSE + Polling-Fallback auf Port 443) ---------- */
    async function pollOnce() {
      if (closedByUser) return;
      const since = lastMsgId ? lastMsgId : '10m';
      try {
        const res = await fetch(`${BASE_URL}/${topic}/json?poll=1&since=${encodeURIComponent(since)}`, {
          cache: 'no-store'
        });
        if (!res.ok) return;
        onStatus('connected');
        const text = await res.text();
        const lines = text.trim().split('\n').filter(Boolean);
        for (const line of lines) {
          try {
            handleIncomingEnvelope(JSON.parse(line));
          } catch (_) {}
        }
      } catch (_) {
        onStatus('reconnecting');
      }
    }

    function startPollingFallback() {
      if (closedByUser || pollTimer) return;
      pollOnce();
      pollTimer = setInterval(pollOnce, 2500);
    }

    function startSSE() {
      if (closedByUser) return;
      clearTimers();
      if (es) {
        try { es.close(); } catch (_) {}
        es = null;
      }

      onStatus('connecting');
      // Sofort einmal per HTTPS abrufen, damit aktuelle Aufgabe ohne Verzögerung erscheint
      pollOnce();

      if (typeof EventSource === 'undefined') {
        startPollingFallback();
        return;
      }

      try {
        const since = lastMsgId ? lastMsgId : '10m';
        es = new EventSource(`${BASE_URL}/${topic}/sse?since=${encodeURIComponent(since)}`);
        es.onopen = () => {
          onStatus('connected');
        };
        es.onmessage = (ev) => {
          try {
            handleIncomingEnvelope(JSON.parse(ev.data));
          } catch (_) {}
        };
        es.onerror = () => {
          if (closedByUser) return;
          onStatus('reconnecting');
          try { es.close(); } catch (_) {}
          es = null;
          // Sanft auf zuverlässiges HTTPS-Polling umschalten & später SSE neu probieren
          startPollingFallback();
          reconnectTimer = setTimeout(() => {
            if (!closedByUser) startSSE();
          }, 15000);
        };
      } catch (_) {
        startPollingFallback();
      }
    }

    if (role === 'host') {
      onStatus('connected');
    } else {
      startSSE();
    }

    function stop() {
      closedByUser = true;
      clearTimers();
      if (es) {
        try { es.close(); } catch (_) {}
        es = null;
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
