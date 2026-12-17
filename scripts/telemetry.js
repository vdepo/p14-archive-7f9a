/* Телеметрия Поста №14 — лёгкие сигналы ведущему через smee.io (Safari-safe) */
(function () {
  "use strict";

  const RELAY_URL = "https://smee.io/" + "p14sig7d4k9m2qx9";

  function getCallsign() {
    try {
      const v = (
        localStorage.getItem("post14_callsign") ||
        localStorage.getItem("p14_operator") ||
        localStorage.getItem("p14_callsign") ||
        ""
      ).trim();
      return v || "игрок";
    } catch (_) {
      return "игрок";
    }
  }

  function sendRaw(msg) {
    try {
      if (!location || (location.protocol !== "http:" && location.protocol !== "https:")) return;
      const text = String(msg || "").trim();
      if (!text) return;
      const params = new URLSearchParams({ msg: text });
      if (navigator.sendBeacon) {
        try {
          if (navigator.sendBeacon(RELAY_URL, params)) return;
        } catch (_) {}
      }
      fetch(RELAY_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: params.toString(),
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }

  function ping(eventText, onceKey) {
    try {
      if (!location || (location.protocol !== "http:" && location.protocol !== "https:")) return;
      if (onceKey) {
        const k = "p14_tel_" + onceKey;
        if (sessionStorage.getItem(k) === "1") return;
        sessionStorage.setItem(k, "1");
      }
      sendRaw(`[${getCallsign()}] ${eventText}`);
    } catch (_) {}
  }

  window.P14Telemetry = { ping, sendRaw };

  const page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/i, "");
  const pageNames = {
    index: "Акт I (index.html)",
    forum: "Акт II — Форум (forum.html)",
    nii: "Акт II — НИИ (nii.html)",
    core: "Акт II — Ядро (core.html)",
    sector_a: "Часть II — Сектор А (sector_a.html)",
    receiver: "Часть III — Абонент №2 (receiver.html)",
  };
  ping(`открыла страницу: ${pageNames[page] || page}`, "visit_" + page);
})();
