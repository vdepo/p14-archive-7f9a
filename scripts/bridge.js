/* Публичный транспорт, но только подписанные сообщения ведущего. */
(function () {
  "use strict";

  function bytes(s) {
    if (typeof s !== "string" || !/^[A-Za-z0-9_-]+$/.test(s)) throw new Error("encoding");
    return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  }

  window.P14Bridge = {
    connect({ onStatus, onCommand }) {
      const cfg = window.P14BridgeConfig;
      const crypto = window.crypto;
      const validId = (v) => typeof v === "string" && /^[a-f0-9]{32}$/.test(v);
      if (!cfg || !validId(cfg.sid) || !/^[a-zA-Z0-9_-]{20,80}$/.test(cfg.topic || "") ||
          !crypto || !crypto.subtle || typeof EventSource === "undefined") {
        onStatus("канал: автономный режим");
        return;
      }

      const memory = new Map();
      const storageKey = "p14_bridge_seen_" + cfg.sid;
      function seenAt(id, exp, now) {
        try {
          const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
          if (Array.isArray(saved)) {
            for (const pair of saved) {
              if (Array.isArray(pair) && validId(pair[0]) && Number.isInteger(pair[1]) && pair[1] > now) {
                memory.set(pair[0], pair[1]);
              }
            }
          }
        } catch { /* In-memory fallback; game transitions are idempotent. */ }
        if (memory.has(id)) return true;
        for (const [k, t] of memory) if (t <= now) memory.delete(k);
        if (memory.size >= 256) return true;
        memory.set(id, exp);
        try { localStorage.setItem(storageKey, JSON.stringify([...memory])); } catch {}
        return false;
      }

      const supported = new Set(["UNLOCK", "LIVE", "FLASH"]);
      const decoder = new TextDecoder("utf-8", { fatal: true });
      let stream = null;
      let retry = null;
      let key = null;
      let visiblePage = true;

      async function receive(event, source) {
        try {
          if (!visiblePage || source !== stream || typeof event.data !== "string" || event.data.length > 2048) return;
          const data = JSON.parse(event.data);
          if (!data || data.event !== "message" || typeof data.message !== "string" || data.message.length > 1024) return;
          const parts = data.message.split(".");
          if (parts.length !== 2) return;
          const body = bytes(parts[0]);
          const signature = bytes(parts[1]);
          if (signature.length !== 64) return;
          const m = JSON.parse(decoder.decode(body));
          if (!m || m.v !== 1 || m.sid !== cfg.sid || !validId(m.id) || !supported.has(m.kind) ||
              !Number.isInteger(m.iat) || !Number.isInteger(m.exp) || m.exp <= m.iat || m.exp - m.iat > 180) return;
          const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, signature, body);
          const now = Math.floor(Date.now() / 1000);
          if (!ok || !visiblePage || source !== stream || m.iat > now + 30 || m.exp <= now ||
              seenAt(m.id, m.exp, now)) return;
          onCommand(m.kind);
        } catch { /* Malformed or unverifiable broadcasts are ignored. */ }
      }

      function close() {
        clearTimeout(retry);
        retry = null;
        if (stream) stream.close();
        stream = null;
      }

      function connect() {
        if (!key || stream || !visiblePage) return;
        onStatus("канал: подключение…");
        try {
          const source = new EventSource("https://ntfy.sh/" + cfg.topic + "/sse?since=3m");
          stream = source;
          source.onopen = () => { if (source === stream) onStatus("канал: онлайн"); };
          source.onmessage = (e) => { void receive(e, source); };
          source.onerror = () => {
            if (source !== stream) return;
            onStatus("канал: нет связи. доступен автономный режим");
            if (source.readyState === EventSource.CLOSED && !retry) {
              close();
              retry = setTimeout(() => { retry = null; connect(); }, 6000);
            }
          };
        } catch {
          onStatus("канал: автономный режим");
        }
      }

      window.addEventListener("pagehide", () => { visiblePage = false; close(); });
      window.addEventListener("pageshow", () => { visiblePage = true; connect(); });
      crypto.subtle.importKey("jwk", cfg.publicKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])
        .then((imported) => { key = imported; connect(); })
        .catch(() => onStatus("канал: неверная настройка. автономный режим"));
    },
  };
})();
