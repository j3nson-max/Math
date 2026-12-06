/* ==========================================================================
   Mathe-Trainer Klasse 3 — Live-Sync über reines HTTPS Port 443 (ntfy.sh)
   Funktioniert zuverlässig im WLAN (auch über getrennte Subnetze/VLANs),
   im Mobilfunknetz sowie auf Smart-TVs / Fire TV Stick – ohne Sonder-Ports.
   ========================================================================== */

(function (global) {
  'use strict';

  const BASE_URL = 'https://ntfy.sh';
  const TOPIC_PREFIX = 'mathe-kl3-live-v2-';

  // ntfy.sh sendet SSE-Keepalives ca. alle 45s; >70s Stille = stille/tote Verbindung
  const SSE_STALE_MS = 70000;
  // Schonendes Sicherheits-Polling (alle 8s = 7,5 Req/Min, sicher unter ntfy-Rate-Limit)
  const SAFETY_POLL_MS = 8000;
  const FETCH_TIMEOUT_MS = 8000;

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

  function fetchWithTimeout(url, options, timeoutMs) {
    if (typeof AbortController === 'undefined') {
      return fetch(url, options);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || FETCH_TIMEOUT_MS);
    const opts = Object.assign({}, options || {}, { signal: ctrl.signal });
    return fetch(url, opts).finally(() => clearTimeout(timer));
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
    let watchdogTimer = null;
    let reconnectTimer = null;
    let publishRetryTimer = null;

    let lastMsgId = null;
    let lastTs = 0;
    const seenIds = new Set();

    let lastSseActivityAt = 0;
    let pollInFlight = false;
    let backoffUntil = 0;
    let latestHostPayload = null;
    let hostRetryCount = 0;

    function clearTimers() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      if (watchdogTimer) { clearInterval(watchdogTimer); watchdogTimer = null; }
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      if (publishRetryTimer) { clearTimeout(publishRetryTimer); publishRetryTimer = null; }
    }

    function rememberId(id) {
      if (!id) return;
      seenIds.add(id);
      if (seenIds.size > 200) {
        const first = seenIds.values().next().value;
        seenIds.delete(first);
      }
    }

    function handleIncomingEnvelope(env) {
      if (!env) return;
      if (env.event === 'open' || env.event === 'keepalive') {
        lastSseActivityAt = Date.now();
        onStatus('connected');
        return;
      }
      if (env.event !== 'message' || !env.message) return;
      if (env.id) {
        lastMsgId = env.id;
        if (seenIds.has(env.id)) return;
        rememberId(env.id);
      }
      try {
        const data = JSON.parse(env.message);
        if (data && typeof data.ts === 'number' && data.ts < lastTs) return;
        if (data && typeof data.ts === 'number') lastTs = data.ts;
        onMessage(data);
      } catch (_) {}
    }

    /* ---------- HOST (sendet per HTTPS POST auf Port 443 mit Auto-Retry) ---------- */
    async function sendHostPayload(payloadStr) {
      if (closedByUser) return;
      try {
        const res = await fetchWithTimeout(`${BASE_URL}/${topic}`, {
          method: 'POST',
          body: payloadStr
        }, FETCH_TIMEOUT_MS);
        if (res.ok) {
          hostRetryCount = 0;
          onStatus('connected');
          return;
        }
        onStatus('reconnecting');
      } catch (_) {
        onStatus('reconnecting');
      }

      if (!closedByUser && hostRetryCount < 3) {
        hostRetryCount += 1;
        const delay = hostRetryCount * 2500;
        if (publishRetryTimer) clearTimeout(publishRetryTimer);
        publishRetryTimer = setTimeout(() => {
          if (!closedByUser && latestHostPayload) {
            sendHostPayload(latestHostPayload);
          }
        }, delay);
      }
    }

    async function publish(obj) {
      if (closedByUser) return;
      const payload = JSON.stringify(obj);
      latestHostPayload = payload;
      hostRetryCount = 0;
      if (publishRetryTimer) {
        clearTimeout(publishRetryTimer);
        publishRetryTimer = null;
      }
      return sendHostPayload(payload);
    }

    /* ---------- VIEWER (HTTPS SSE + Keepalive-Watchdog + sanftes Sicherheits-Polling) ---------- */
    async function pollOnce() {
      if (closedByUser || pollInFlight) return;
      if (Date.now() < backoffUntil) return;
      pollInFlight = true;
      const since = lastMsgId ? lastMsgId : '10m';
      try {
        const res = await fetchWithTimeout(
          `${BASE_URL}/${topic}/json?poll=1&since=${encodeURIComponent(since)}`,
          { cache: 'no-store' },
          FETCH_TIMEOUT_MS
        );
        if (res.status === 429) {
          backoffUntil = Date.now() + 20000;
          return;
        }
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
        // Nur auf reconnecting setzen, wenn auch SSE nicht frisch aktiv ist
        if (Date.now() - lastSseActivityAt > SSE_STALE_MS) {
          onStatus('reconnecting');
        }
      } finally {
        pollInFlight = false;
      }
    }

    function ensureSafetyLoops() {
      if (!pollTimer) {
        pollTimer = setInterval(() => {
          if (closedByUser) return;
          pollOnce();
        }, SAFETY_POLL_MS);
      }
      if (!watchdogTimer) {
        watchdogTimer = setInterval(() => {
          if (closedByUser) return;
          if (es && Date.now() - lastSseActivityAt > SSE_STALE_MS) {
            // Stille/abgebrochene SSE-Verbindung (z. B. Fire TV Stick / NAT-Timeout) sauber neu aufbauen
            startSSE(true);
          }
        }, 10000);
      }
    }

    function startSSE(isSilentReconnect) {
      if (closedByUser) return;
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      if (es) {
        try { es.close(); } catch (_) {}
        es = null;
      }

      if (!isSilentReconnect) {
        onStatus('connecting');
      }
      lastSseActivityAt = Date.now();
      ensureSafetyLoops();
      pollOnce();

      if (typeof EventSource === 'undefined') {
        return;
      }

      try {
        const since = lastMsgId ? lastMsgId : '10m';
        es = new EventSource(`${BASE_URL}/${topic}/sse?since=${encodeURIComponent(since)}`);

        const touchAlive = () => {
          lastSseActivityAt = Date.now();
          onStatus('connected');
        };

        es.onopen = touchAlive;
        es.addEventListener('open', touchAlive);
        es.addEventListener('keepalive', touchAlive);

        es.onmessage = (ev) => {
          lastSseActivityAt = Date.now();
          onStatus('connected');
          try {
            handleIncomingEnvelope(JSON.parse(ev.data));
          } catch (_) {}
        };

        es.onerror = () => {
          if (closedByUser) return;
          try { es.close(); } catch (_) {}
          es = null;
          // Sicherheits-Polling läuft weiter; SSE nach kurzer Pause neu aufbauen
          if (!reconnectTimer) {
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              if (!closedByUser) startSSE(true);
            }, 12000);
          }
        };
      } catch (_) {
        // Sicherheits-Polling übernimmt automatisch
      }
    }

    function handleOnlineOrVisible() {
      if (closedByUser || role !== 'viewer') return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      pollOnce();
      if (!es || Date.now() - lastSseActivityAt > 30000) {
        startSSE(true);
      }
    }

    if (role === 'host') {
      onStatus('connected');
    } else {
      startSSE(false);
      if (typeof window !== 'undefined') {
        window.addEventListener('online', handleOnlineOrVisible);
      }
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleOnlineOrVisible);
      }
    }

    function stop() {
      closedByUser = true;
      clearTimers();
      if (es) {
        try { es.close(); } catch (_) {}
        es = null;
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
