/* Телеметрия Поста №14 — лёгкие сигналы ведущему через ntfy.sh */
(function () {
  "use strict";

  const TOPIC_URL = "https://ntfy.sh/" + "p14-sig-7d4k9m2q";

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

  function ping(eventText, onceKey) {
    try {
      if (!location || (location.protocol !== "http:" && location.protocol !== "https:")) return;
      if (onceKey) {
        const k = "p14_tel_" + onceKey;
        if (sessionStorage.getItem(k) === "1") return;
        sessionStorage.setItem(k, "1");
      }
      const body = `[${getCallsign()}] ${eventText}`;
      fetch(TOPIC_URL, {
        method: "POST",
        body,
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }

  window.P14Telemetry = { ping };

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
