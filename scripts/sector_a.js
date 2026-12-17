/* Сектор А — Пост №14 (Часть 2: «Вторая сторона плёнки») */
(function () {
  "use strict";

  const STORAGE_KEY = "p14_sector_a_v3";
  const MODULE_ORDER = ["gallery", "tuner", "negative", "reels", "journal", "mirror", "board", "final"];
  const { notes: TARGET_PHRASE, code: THEME_CODE } = window.P14Theme;
  const notice = document.getElementById("storage-notice");

  function safeGetStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  const operatorName = String(safeGetStorage("post14_callsign") || safeGetStorage("p14_operator") ||
    safeGetStorage("p14_callsign") || "sokolov").trim().slice(0, 60) || "sokolov";

  function normalizeInputCode(str) {
    return String(str || "").normalize("NFKC").trim().toUpperCase().replace(/[\s_\-‐‑–—]+/g, "");
  }

  function validWindows(w) {
    return Array.isArray(w) && w.length === 3 && new Set(w).size === 3 &&
      w.every((n) => Number.isInteger(n) && n >= 0 && n < 9);
  }

  function validRhythm(r) {
    return Array.isArray(r) && r.length === 4 && r.every((n) => Number.isFinite(n) && n > 0) &&
      Math.abs(r.reduce((a, n) => a + n, 0) - 1) <= 0.01;
  }

  function validNotes(n) {
    return Array.isArray(n) && n.length === 5 && n.every((v) =>
      typeof v === "string" && Object.prototype.hasOwnProperty.call(window.P14Piano.KEY_MAP, v));
  }

  function loadState() {
    let saved = {};
    try { saved = JSON.parse(safeGetStorage(STORAGE_KEY) || "{}") || {}; } catch {}
    const gallery = saved.gallery === true;
    const windows = gallery && validWindows(saved.windows) ? saved.windows : [];
    const tuner = windows.length === 3 && saved.tuner === true;
    const ready = tuner && validNotes(saved.improvNotes) && validRhythm(saved.rhythm);
    const negative = ready && saved.negative === true;
    const reels = negative && saved.reels === true;
    const journal = reels && saved.journal === true;
    const mirror = journal && saved.mirror === true;
    const dispatchKey = mirror && saved.dispatchKey === true;
    const ending = dispatchKey && ["KEEP", "SYNC", "LIVE"].includes(saved.ending) ? saved.ending : null;
    const visitedMods = Array.isArray(saved.visitedMods) ? [...new Set(saved.visitedMods.filter((m) =>
      MODULE_ORDER.includes(m)))] : ["gallery"];
    return {
      gallery, windows, tuner,
      rhythm: ready ? saved.rhythm : [], improvNotes: ready ? saved.improvNotes : [],
      negative, reels, journal, mirror, dispatchKey, ending,
      liveConfirmed: ending === "LIVE" && saved.liveConfirmed === true,
      journalVisits: Number.isSafeInteger(saved.journalVisits) && saved.journalVisits >= 0 ? saved.journalVisits : 0,
      visitedMods,
      startedAt: Number.isSafeInteger(saved.startedAt) && saved.startedAt > 0 ? saved.startedAt : Date.now(),
    };
  }

  const state = loadState();
  let timeOffsetMin = state.ending === "SYNC" || state.liveConfirmed ? 0 : 12;

  function noteStorage(text) {
    if (!notice) return;
    notice.hidden = false;
    notice.textContent = text;
  }

  if (location.protocol === "file:") {
    noteStorage("Открыт локальный файл. Позывной и сохранение между страницами могут не перенестись.");
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch { noteStorage("Не удалось сохранить прогресс. Игра продолжится, пока открыта эта вкладка."); }
  }

  function hasCalibration() {
    return state.gallery && validWindows(state.windows) && state.tuner &&
      validNotes(state.improvNotes) && validRhythm(state.rhythm);
  }

  function hasAllEvidence() {
    return hasCalibration() && state.negative && state.reels && state.journal && state.mirror;
  }

  function finalAllowed() { return hasAllEvidence() && state.dispatchKey; }

  function canOpen(name) {
    switch (name) {
      case "gallery": case "board": return true;
      case "tuner": return state.gallery && validWindows(state.windows);
      case "negative": return hasCalibration();
      case "reels": return hasCalibration() && state.negative;
      case "journal": return hasCalibration() && state.negative && state.reels;
      case "mirror": return hasCalibration() && state.negative && state.reels && state.journal;
      case "final": return finalAllowed();
      default: return false;
    }
  }

  function formatClock(offsetMin) {
    const d = new Date(Date.now() + offsetMin * 60000);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  // ===== ЧАСЫ И ВЕРХНЯЯ ПАНЕЛЬ =====
  const clockEl = document.getElementById("os-clock");
  const opEl = document.getElementById("dock-operator");
  const finalOpEl = document.getElementById("final-op-name");
  if (opEl) opEl.textContent = `оператор: ${operatorName}`;
  if (finalOpEl) finalOpEl.textContent = operatorName;

  function tickClock() {
    if (clockEl) {
      clockEl.textContent =
        timeOffsetMin > 0
          ? `${formatClock(timeOffsetMin)} (+${timeOffsetMin}м)`
          : `${formatClock(0)} (синхр.)`;
    }
  }
  tickClock();
  setInterval(tickClock, 1000);

  // ===== МЯГКИЙ WEB AUDIO =====
  let audioCtx = null;
  let ambientOn = false;
  let ambientTimer = null;

  function ensureAudio() {
    try {
      if (!audioCtx || audioCtx.state === "closed") {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return Promise.resolve(null);
        audioCtx = new AC();
      }
      const ctx = audioCtx;
      if (ctx.state === "running") return Promise.resolve(ctx);
      if (ctx.state === "suspended" || ctx.state === "interrupted") {
        return ctx.resume().then(() => ctx.state === "running" ? ctx : null, () => null);
      }
    } catch { /* The same puzzle stays usable without sound. */ }
    return Promise.resolve(null);
  }

  function getAudio() { return audioCtx?.state === "running" ? audioCtx : null; }

  // Safari/iOS может вернуть игру из Telegram в interrupted, а не suspended.
  for (const gesture of ["click", "pointerup", "keydown"]) {
    window.addEventListener(gesture, (event) => {
      if (event.isTrusted && !event.repeat) void ensureAudio();
    }, { capture: true });
  }

  function createPlayback() {
    let runId = 0;
    let timers = new Set();
    let stops = new Set();
    function cancel() {
      runId++;
      timers.forEach(clearTimeout);
      stops.forEach((stop) => stop());
      timers = new Set();
      stops = new Set();
    }
    function start(run) {
      cancel();
      const id = runId;
      const later = (fn, delay) => {
        const timer = setTimeout(() => {
          timers.delete(timer);
          if (runId === id) fn();
        }, delay);
        timers.add(timer);
      };
      const track = (stop) => { if (typeof stop === "function") stops.add(stop); };
      let started = false;
      const begin = (ctx) => {
        if (started || runId !== id) return;
        started = true;
        run(ctx, later, track);
      };
      if (getAudio()) begin(getAudio());
      else {
        void ensureAudio().then(begin);
        later(() => begin(null), 420);
      }
    }
    return { start, cancel };
  }

  const melodyPlayback = createPlayback();
  const finalePlayback = createPlayback();

  function playSoftNote(freq, duration = 1.4, volume = 0.08, type = "triangle") {
    try {
      const ctx = getAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const g2 = ctx.createGain();
      g2.gain.value = 0.22;

      osc.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
    } catch {}
  }

  const AMBIENT_CHORDS = [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 392.0],
    [261.63, 329.63, 392.0, 493.88],
  ];
  let chordIdx = 0;

  function playAmbientChord() {
    if (!ambientOn) return;
    const chord = AMBIENT_CHORDS[chordIdx % AMBIENT_CHORDS.length];
    chordIdx += 1;
    chord.forEach((f, idx) => {
      setTimeout(() => {
        if (ambientOn) playSoftNote(f, 4.2, 0.028, "sine");
      }, idx * 240);
    });
  }

  const ambientBtn = document.getElementById("ambient-toggle");
  ambientBtn.addEventListener("click", () => {
    ambientOn = !ambientOn;
    ambientBtn.classList.toggle("active", ambientOn);
    ambientBtn.textContent = ambientOn ? "♪ эмбиент: вкл" : "♪ эмбиент: выкл";
    if (ambientOn) {
      void ensureAudio().then(() => { if (ambientOn) playAmbientChord(); });
      ambientTimer = setInterval(playAmbientChord, 5800);
    } else if (ambientTimer) {
      clearInterval(ambientTimer);
      ambientTimer = null;
    }
  });

  // ===== НАВИГАЦИЯ ПО МОДУЛЯМ (FAUX-OS) =====
  const MOD_PATHS = {
    gallery: "/sector_a/01_restorer.app",
    tuner: "/sector_a/02_tuner_946.app",
    negative: "/sector_a/03_negative_1989.lab",
    reels: "/sector_a/04_dual_reels.tape",
    journal: "/sector_a/05_memory_log.txt",
    mirror: "/sector_a/06_double_desk.sys",
    board: "/sector_a/07_threads_board.map",
    final: "/sector_a/08_sokolov_room.exhibit",
  };

  let activeMod = "gallery";
  let scopeRafId = null;
  let negativeMod = null;
  let reelsMod = null;
  let mirrorMod = null;

  function openModule(modName) {
    if (!canOpen(modName)) {
      showToast(modName === "final" && hasAllEvidence()
        ? "Введи ключ Диспетчера на Доске нитей."
        : "Модуль закрыт. Закончи предыдущий этап и проверь Доску нитей.");
      return;
    }
    if (modName !== "tuner") melodyPlayback.cancel();
    if (modName !== "reels" && reelsMod) reelsMod.stopPlayback();
    if (modName !== "mirror" && mirrorMod) mirrorMod.stopPlayback();
    if (modName !== "final") finalePlayback.cancel();
    activeMod = modName;
    document.querySelectorAll(".module-view").forEach((el) => {
      el.classList.toggle("active", el.id === `mod-${modName}`);
    });
    document.querySelectorAll(".dock-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.mod === modName);
    });
    document.getElementById("win-path").textContent = MOD_PATHS[modName] || "/sector_a";

    if (modName === "tuner") {
      startScope();
    } else {
      stopScope();
    }

    if (!state.visitedMods.includes(modName)) {
      state.visitedMods.push(modName);
    }
    if (window.P14Telemetry) window.P14Telemetry.ping(`Сектор А → модуль: ${modName}`, `sa_mod_${modName}`);
    if (modName === "negative" && negativeMod) negativeMod.render();
    if (modName === "reels" && reelsMod) reelsMod.render();
    if (modName === "mirror" && mirrorMod) mirrorMod.render();
    if (modName === "journal") {
      state.journalVisits += 1;
      renderJournalDynamic();
    }
    if (modName === "board") {
      requestAnimationFrame(() => requestAnimationFrame(drawBoardThreads));
    }
    if (modName === "final") {
      renderMiniBeacon();
    }
    saveState();
    if (window.matchMedia && window.matchMedia("(max-width: 900px)").matches) {
      document.getElementById("workspace").scrollIntoView({ block: "start" });
    }
  }

  document.querySelectorAll(".dock-item").forEach((btn) => {
    btn.addEventListener("click", () => openModule(btn.dataset.mod));
  });

  // ===== ОБНОВЛЕНИЕ ПРОГРЕССА И ДОСКИ НИТЕЙ =====
  function hasTapeEvidence() {
    return state.negative && state.reels;
  }

  function updateProgressUI() {
    const tapeOk = hasTapeEvidence();
    const solved = [
      state.gallery && validWindows(state.windows),
      hasCalibration(),
      tapeOk,
      state.journal,
      state.mirror,
      state.dispatchKey,
    ].filter(Boolean).length;

    document.getElementById("progress-count").textContent = `${solved}/6`;
    document.getElementById("badge-board").textContent = `${solved}/6`;

    const setBadge = (id, done, textDone, textWait) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = done ? textDone : textWait;
      el.classList.toggle("done", done);
    };

    setBadge("badge-gallery", state.gallery && validWindows(state.windows), "готово", state.gallery ? "3 окна" : "новая");
    setBadge("badge-tuner", hasCalibration(), "готово", canOpen("tuner") ? "доступен" : "ждёт");
    setBadge("badge-negative", state.negative, "готово", state.windows.length === 3 ? "негатив" : "ждёт");
    setBadge("badge-reels", state.reels, "готово", state.rhythm.length === 4 ? "катушки" : "ждёт");
    setBadge("badge-journal", state.journal, "готово", "ждёт");
    setBadge("badge-mirror", state.mirror, "готово", "ждёт");
    setBadge("badge-final", finalAllowed(), "открыто", "закрыто");
    document.querySelectorAll(".dock-item").forEach((btn) => {
      const allowed = canOpen(btn.dataset.mod);
      btn.classList.toggle("locked", !allowed);
      btn.setAttribute("aria-disabled", String(!allowed));
    });

    const setClue = (idx, done, codeText) => {
      const card = document.getElementById(`clue-${idx}`);
      const code = document.getElementById(`clue-${idx}-code`);
      if (card) card.classList.toggle("solved", done);
      if (code) code.textContent = done ? `✓ подтверждено: ${codeText}` : "статус: не найдено";
    };
    setClue(1, state.gallery && validWindows(state.windows), "KADR-011 (94.6 МГц)");
    setClue(2, hasCalibration(), THEME_CODE);
    setClue(3, tapeOk, "DUBL-02 + TAPE-12");
    setClue(4, state.journal, "MIRROR-12");
    setClue(5, state.mirror, "IMP-89 (записка Соколова)");
    setClue(6, state.dispatchKey, "OTKRYT");

    // Резервная кнопка без ведущего, если собраны все основные улики
    const soloBtn = document.getElementById("solo-unlock-btn");
    if (soloBtn) {
      soloBtn.style.display = hasAllEvidence() && !state.dispatchKey ? "inline-flex" : "none";
    }

    drawBoardThreads();
    renderMiniBeacon();
  }

  function drawBoardThreads() {
    const svg = document.getElementById("board-svg");
    const wrap = document.getElementById("board-wrap");
    if (!svg || !wrap) return;
    const wRect = wrap.getBoundingClientRect();
    if (wRect.width < 10) return;

    const centers = [1, 2, 3, 4, 5, 6].map((i) => {
      const el = document.getElementById(`clue-${i}`);
      if (!el) return { x: 0, y: 0 };
      const r = el.getBoundingClientRect();
      return {
        x: r.left - wRect.left + r.width / 2,
        y: r.top - wRect.top + r.height / 2,
      };
    });

    const tapeOk = hasTapeEvidence();
    const pairs = [
      [0, 1, state.gallery && state.tuner],
      [0, 2, state.gallery && tapeOk],
      [1, 2, state.tuner && tapeOk],
      [2, 3, tapeOk && state.journal],
      [3, 4, state.journal && state.mirror],
      [4, 5, state.mirror && state.dispatchKey],
      [2, 4, tapeOk && state.mirror],
    ];

    svg.innerHTML = pairs
      .map(([a, b, lit]) => {
        const p1 = centers[a];
        const p2 = centers[b];
        const stroke = lit ? "rgba(216,155,72,0.75)" : "rgba(234,227,210,0.12)";
        const dash = lit ? "" : 'stroke-dasharray="5 6"';
        const width = lit ? "2.2" : "1.2";
        return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${stroke}" stroke-width="${width}" ${dash} />`;
      })
      .join("");
  }
  window.addEventListener("resize", drawBoardThreads);
  if (typeof ResizeObserver !== "undefined") {
    const bw = document.getElementById("board-wrap");
    if (bw) new ResizeObserver(drawBoardThreads).observe(bw);
  }

  // ===== МОДУЛЬ 1: ПРОЦЕДУРНАЯ КАРТИНА + УФ / ИК РЕСТАВРАТОР + 3 ОКНА =====
  const pCanvas = document.getElementById("painting-canvas");
  const pCtx = pCanvas.getContext("2d");
  let lensMode = "normal";
  let exposure = 1.0;
  let pointer = { x: 410, y: 220, inside: false };

  function drawBasePainting(ctx, w, h) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, "#15202b");
    sky.addColorStop(0.55, "#263b47");
    sky.addColorStop(1, "#5c5346");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.62);

    const moon = ctx.createRadialGradient(620, 105, 8, 620, 105, 110);
    moon.addColorStop(0, "rgba(242, 224, 184, 0.85)");
    moon.addColorStop(0.35, "rgba(216, 155, 72, 0.25)");
    moon.addColorStop(1, "rgba(216, 155, 72, 0)");
    ctx.fillStyle = moon;
    ctx.fillRect(480, 0, 300, 240);

    ctx.fillStyle = "#141d22";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += 18) {
      const treeH = 14 + Math.sin(x * 0.09) * 9 + ((x * 13) % 11);
      ctx.lineTo(x, h * 0.62 - treeH);
    }
    ctx.lineTo(w, h * 0.62);
    ctx.closePath();
    ctx.fill();

    const lake = ctx.createLinearGradient(0, h * 0.62, 0, h);
    lake.addColorStop(0, "#1b2831");
    lake.addColorStop(1, "#0d1318");
    ctx.fillStyle = lake;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    ctx.fillStyle = "rgba(216, 155, 72, 0.16)";
    for (let i = 0; i < 14; i++) {
      const rw = 50 - i * 2.4;
      ctx.fillRect(245 - rw / 2 + Math.sin(i * 1.4) * 5, h * 0.64 + i * 10, rw, 2.5);
    }

    ctx.fillStyle = "#0e1217";
    ctx.beginPath();
    ctx.moveTo(222, h * 0.62);
    ctx.lineTo(238, 128);
    ctx.lineTo(254, 128);
    ctx.lineTo(270, h * 0.62);
    ctx.closePath();
    ctx.fill();

    const beacon = ctx.createRadialGradient(246, 122, 2, 246, 122, 48);
    beacon.addColorStop(0, "rgba(255, 214, 140, 1)");
    beacon.addColorStop(0.35, "rgba(216, 155, 72, 0.45)");
    beacon.addColorStop(1, "rgba(216, 155, 72, 0)");
    ctx.fillStyle = beacon;
    ctx.beginPath();
    ctx.arc(246, 122, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(234, 227, 210, 0.42)";
    ctx.font = '12px "SF Mono", monospace';
    ctx.fillText("ЭТЮД №011 // МАЯК НА БЕЛОМ (И. СОКОЛОВ, 1989)", 22, h - 18);
  }

  function drawHiddenLayer(ctx, w, h, colorAccent) {
    ctx.save();
    ctx.strokeStyle = colorAccent;
    ctx.fillStyle = colorAccent;
    ctx.lineWidth = 1.4;

    ctx.setLineDash([4, 4]);
    ctx.strokeRect(195, 92, 108, 190);
    ctx.beginPath();
    ctx.moveTo(246, 70);
    ctx.lineTo(246, 310);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 20px "SF Mono", monospace';
    ctx.fillText("KADR-011", 204, 178);

    ctx.font = 'bold 18px "SF Mono", monospace';
    ctx.fillText("ЧАСТОТА: 94.6 МГц", 455, 336);
    ctx.font = '13px "SF Mono", monospace';
    ctx.fillText("«не бойся тишины — настрой тюнер»", 455, 360);

    ctx.font = '12px "SF Mono", monospace';
    ctx.fillText(`АНОМАЛИЯ 011 :: ОПЕРАТОР [${operatorName}] УЖЕ БЫЛ ЗДЕСЬ`, 380, 96);
    ctx.restore();
  }

  function renderPainting() {
    if (!pCtx) return;
    const w = pCanvas.width;
    const h = pCanvas.height;
    pCtx.save();
    pCtx.clearRect(0, 0, w, h);

    if (lensMode === "ir") {
      pCanvas.style.filter = `sepia(0.85) hue-rotate(-32deg) contrast(${(1.2 * exposure).toFixed(2)}) brightness(${(0.9 * exposure).toFixed(2)})`;
      drawBasePainting(pCtx, w, h);
      drawHiddenLayer(pCtx, w, h, "rgba(255, 190, 110, 0.88)");
    } else {
      pCanvas.style.filter = `brightness(${exposure.toFixed(2)}) contrast(${(0.92 + exposure * 0.12).toFixed(2)})`;
      drawBasePainting(pCtx, w, h);

      if (lensMode === "uv") {
        pCtx.fillStyle = "rgba(8, 12, 22, 0.58)";
        pCtx.fillRect(0, 0, w, h);

        pCtx.save();
        pCtx.beginPath();
        pCtx.arc(pointer.x, pointer.y, 118, 0, Math.PI * 2);
        pCtx.clip();

        const glow = pCtx.createRadialGradient(pointer.x, pointer.y, 10, pointer.x, pointer.y, 118);
        glow.addColorStop(0, "rgba(115, 220, 215, 0.24)");
        glow.addColorStop(1, "rgba(60, 120, 190, 0.04)");
        pCtx.fillStyle = glow;
        pCtx.fillRect(0, 0, w, h);

        drawHiddenLayer(pCtx, w, h, "rgba(148, 245, 236, 0.95)");
        pCtx.restore();

        pCtx.strokeStyle = "rgba(148, 245, 236, 0.5)";
        pCtx.lineWidth = 1.5;
        pCtx.beginPath();
        pCtx.arc(pointer.x, pointer.y, 118, 0, Math.PI * 2);
        pCtx.stroke();
      }
    }
    pCtx.restore();
  }

  function updatePointerFromEvent(e) {
    if (lensMode !== "uv") return;
    const rect = pCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    pointer.x = ((clientX - rect.left) / rect.width) * pCanvas.width;
    pointer.y = ((clientY - rect.top) / rect.height) * pCanvas.height;
    pointer.inside = true;
    renderPainting();
  }

  pCanvas.addEventListener("mousemove", updatePointerFromEvent);
  pCanvas.addEventListener("pointerdown", updatePointerFromEvent);
  pCanvas.addEventListener("touchstart", (e) => updatePointerFromEvent(e), { passive: true });
  pCanvas.addEventListener("touchmove", (e) => {
    if (lensMode === "uv") e.preventDefault();
    updatePointerFromEvent(e);
  }, { passive: false });

  document.querySelectorAll("[data-lens]").forEach((btn) => {
    btn.addEventListener("click", () => {
      lensMode = btn.dataset.lens;
      document.querySelectorAll("[data-lens]").forEach((b) => b.classList.toggle("active-tool", b === btn));
      renderPainting();
    });
  });

  const exposureSlider = document.getElementById("exposure-slider");
  const onExposureChange = (e) => {
    exposure = Number(e.target.value) / 100;
    renderPainting();
  };
  exposureSlider.addEventListener("input", onExposureChange);
  exposureSlider.addEventListener("change", onExposureChange);

  // Калибровка 3 окон из 9
  const winCalibCard = document.getElementById("windows-calib-card");
  const winGrid = document.getElementById("windows-grid");
  const winCountPill = document.getElementById("windows-count-pill");
  const winSaveBtn = document.getElementById("windows-save-btn");
  const winStatusNote = document.getElementById("windows-status-note");
  let selectedWindows = [...state.windows];

  function renderWindowsGrid() {
    if (!winGrid) return;
    const saved = validWindows(state.windows);
    Array.from(winGrid.children).forEach((btn, i) => {
      const lit = selectedWindows.includes(i);
      btn.classList.toggle("lit", lit);
      btn.setAttribute("aria-pressed", String(lit));
      btn.disabled = saved;
    });
    if (winCountPill) winCountPill.textContent = "выбрано: " + selectedWindows.length + "/3";
    if (winSaveBtn) winSaveBtn.disabled = saved || selectedWindows.length !== 3;
    if (saved && winStatusNote) winStatusNote.textContent = "✓ окна зафиксированы. Переходи к тюнеру.";
  }

  if (winGrid) {
    for (let i = 0; i < 9; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "win-cell";
      btn.textContent = String(i + 1);
      btn.setAttribute("aria-label", "окно " + (i + 1));
      btn.addEventListener("click", () => {
        if (!state.gallery || validWindows(state.windows)) return;
        if (selectedWindows.includes(i)) selectedWindows = selectedWindows.filter((x) => x !== i);
        else if (selectedWindows.length < 3) selectedWindows.push(i);
        else {
          if (winStatusNote) winStatusNote.textContent = "сначала погаси одно из выбранных окон";
          return;
        }
        if (winStatusNote) winStatusNote.textContent = "выбери ровно три окна";
        playSoftNote(300 + i * 28, 0.25, 0.05, "sine");
        renderWindowsGrid();
      });
      winGrid.appendChild(btn);
    }
  }

  const WINDOWS_SIGNAL_URL = "https://smee.io/" + "p14sig7d4k9m2qx9";
  const WINDOWS_SIGNAL_KEY = "p14_win3_sig_sent";

  function sendWindowsSignal() {
    try {
      if (!location || (location.protocol !== "http:" && location.protocol !== "https:")) return;
      if (localStorage.getItem(WINDOWS_SIGNAL_KEY) === "1") return;
      localStorage.setItem(WINDOWS_SIGNAL_KEY, "1");
      if (window.P14Telemetry && typeof window.P14Telemetry.sendRaw === "function") {
        window.P14Telemetry.sendRaw("windows_3");
        return;
      }
      const params = new URLSearchParams({ msg: "windows_3" });
      if (navigator.sendBeacon && navigator.sendBeacon(WINDOWS_SIGNAL_URL, params)) return;
      fetch(WINDOWS_SIGNAL_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: params.toString(),
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }

  if (winSaveBtn) {
    winSaveBtn.addEventListener("click", () => {
      if (!state.gallery || validWindows(state.windows) || !validWindows(selectedWindows)) return;
      state.windows = [...selectedWindows].sort((a, b) => a - b);
      saveState();
      renderWindowsGrid();
      updateProgressUI();
      playSoftNote(493.88, 0.8, 0.08, "sine");
      if (window.P14Glitch) window.P14Glitch.burst("soft");
      sendWindowsSignal();
    });
  }

  if (state.gallery && winCalibCard) {
    winCalibCard.classList.add("visible");
  }
  renderWindowsGrid();
  renderPainting();

  const galleryInput = document.getElementById("gallery-input");
  const galleryStatus = document.getElementById("gallery-status");
  if (!pCtx) galleryStatus.textContent = "Холст недоступен. Резервная подпись: KADR-011 • 94.6 МГц.";
  if (state.gallery) galleryStatus.textContent = "✓ штамп KADR-011 и частота 94.6 МГц подтверждены.";
  if (state.gallery) galleryStatus.className = "status-box ok";
  document.getElementById("gallery-submit").addEventListener("click", () => {
    const val = normalizeInputCode(galleryInput.value);
    if (val === "KADR011" || val === "КАДР011") {
      state.gallery = true;
      saveState();
      updateProgressUI();
      if (winCalibCard) winCalibCard.classList.add("visible");
      galleryStatus.className = "status-box ok";
      galleryStatus.textContent =
        "✓ улика I зафиксирована (KADR-011). зажги 3 окна ниже для калибровки маяка, затем переходи в «02. Тюнер частот» (94.6 МГц) и отправь KADR-011 в Telegram-бот!";
      playSoftNote(523.25, 0.9, 0.08);
      if (window.P14Telemetry) window.P14Telemetry.ping("Сектор А: прошла Реставратор (KADR-011)", "sa_kadr");
    } else {
      galleryStatus.className = "status-box warn";
      galleryStatus.textContent = "код не совпадает. включи УФ-фонарик или инфракрасный фильтр и посмотри на башню.";
    }
  });

  // ===== МОДУЛЬ 2: АКУСТИЧЕСКИЙ ТЮНЕР + ПИАНИНО «КРАСНЫЙ ОКТЯБРЬ» + ИМПРОВИЗАЦИЯ =====
  const TARGET_FREQ = 94.6;
  let currentFreq = state.tuner ? TARGET_FREQ : 91.2;
  let synthBuffer = [];
  let showStaffHints = false;
  let recordingImprov = false;
  let improvBuffer = [];
  let tapTimes = [];
  let entryMode = null;

  const freqSlider = document.getElementById("freq-slider");
  freqSlider.value = currentFreq.toFixed(1);
  const freqVal = document.getElementById("freq-val");
  const signalPill = document.getElementById("signal-pill");
  const playMelodyBtn = document.getElementById("play-melody-btn");
  const pianoHintBtn = document.getElementById("piano-hint-btn");
  const pianoSustainBtn = document.getElementById("piano-sustain-btn");
  const melodyHint = document.getElementById("melody-notes-hint");
  const synthSeqEl = document.getElementById("synth-seq");
  const tunerStatus = document.getElementById("tuner-status");
  const staffSheet = document.getElementById("staff-sheet");
  const staffSvgWrap = document.getElementById("staff-svg-wrap");
  const pianoModeLabel = document.getElementById("piano-mode-label");
  const easterCard = document.getElementById("piano-easter-card");
  const easterTitle = document.getElementById("piano-easter-title");
  const easterText = document.getElementById("piano-easter-text");
  const scopeCanvas = document.getElementById("scope-canvas");
  const sCtx = scopeCanvas.getContext("2d");

  function isFreqLocked() {
    return Math.abs(currentFreq - TARGET_FREQ) < 0.01;
  }

  function renderStaff(activeIdx = -1) {
    if (window.P14Piano && staffSvgWrap) {
      window.P14Piano.renderStaffSVG(staffSvgWrap, TARGET_PHRASE, activeIdx, showStaffHints);
    }
  }

  let scopePhase = 0;
  function drawScope() {
    if (activeMod !== "tuner") {
      scopeRafId = null;
      return;
    }
    if (!sCtx) { scopeRafId = null; return; }
    const w = scopeCanvas.width;
    const h = scopeCanvas.height;
    const dist = Math.abs(currentFreq - TARGET_FREQ);
    const locked = isFreqLocked();

    sCtx.fillStyle = "#080a0d";
    sCtx.fillRect(0, 0, w, h);

    sCtx.strokeStyle = "rgba(255,255,255,0.06)";
    sCtx.beginPath();
    sCtx.moveTo(0, h / 2);
    sCtx.lineTo(w, h / 2);
    sCtx.stroke();

    sCtx.strokeStyle = locked ? "#5ea8a0" : "#d89b48";
    sCtx.lineWidth = locked ? 2.4 : 1.6;
    sCtx.beginPath();
    for (let x = 0; x < w; x += 4) {
      const t = x * 0.03 + scopePhase;
      const noise = locked ? 0 : Math.sin(x * 0.37 + scopePhase * 4) * Math.min(18, dist * 9);
      const amp = locked ? 26 : 12;
      const y = h / 2 + Math.sin(t) * amp + noise;
      if (x === 0) sCtx.moveTo(x, y);
      else sCtx.lineTo(x, y);
    }
    sCtx.stroke();

    scopePhase += locked ? 0.07 : 0.14;
    scopeRafId = requestAnimationFrame(drawScope);
  }

  function startScope() {
    if (!scopeRafId) scopeRafId = requestAnimationFrame(drawScope);
  }

  function stopScope() {
    if (scopeRafId) {
      cancelAnimationFrame(scopeRafId);
      scopeRafId = null;
    }
  }

  function updateTunerUI() {
    freqVal.textContent = currentFreq.toFixed(1);
    const dist = Math.abs(currentFreq - TARGET_FREQ);
    const locked = isFreqLocked();
    signalPill.classList.toggle("locked", locked);
    if (locked) {
      if (staffSheet) staffSheet.classList.add("visible");
      renderStaff(-1);
    } else if (staffSheet) {
      staffSheet.classList.remove("visible");
    }

    if (locked) {
      signalPill.textContent = "НЕСУЩАЯ ЗАХВАЧЕНА (94.6 МГц)";
      playMelodyBtn.disabled = false;
      if (pianoHintBtn) pianoHintBtn.disabled = false;
      melodyHint.textContent = showStaffHints
        ? "ноты: " + TARGET_PHRASE.map((n) => n.replace("#", "♯")).join(" – ")
        : "нотный лист открыт • сыграй с листа или на слух";
    } else if (dist < 1.5) {
      melodyHint.textContent = "нотный лист: ждёт частоту";
      signalPill.textContent = "близко... ловится гармоника";
      playMelodyBtn.disabled = true;
      if (pianoHintBtn) pianoHintBtn.disabled = true;
    } else {
      melodyHint.textContent = "нотный лист: ждёт частоту";
      signalPill.textContent = "поиск несущей...";
      playMelodyBtn.disabled = true;
      if (pianoHintBtn) pianoHintBtn.disabled = true;
    }
  }

  function changeFrequency() {
    const next = parseFloat(freqSlider.value);
    if (currentFreq !== next && (!isFreqLocked() || next !== TARGET_FREQ)) {
      synthBuffer = [];
      synthSeqEl.textContent = "сыграно: —";
      melodyPlayback.cancel();
    }
    currentFreq = next;
    updateTunerUI();
  }
  freqSlider.addEventListener("input", changeFrequency);
  freqSlider.addEventListener("change", changeFrequency);

  // Калибровка импровизации (5 нот на пианино или ритм)
  const rhythmCard = document.getElementById("rhythm-calib-card");
  const rhythmDots = document.querySelectorAll("#rhythm-dots span");
  const rhythmCountPill = document.getElementById("rhythm-count-pill");
  const improvRecBtn = document.getElementById("improv-rec-btn");
  const rhythmTapBtn = document.getElementById("rhythm-tap-btn");
  const rhythmResetBtn = document.getElementById("rhythm-reset-btn");
  const rhythmNote = document.getElementById("rhythm-status-note");

  function renderRhythmDots() {
    const saved = hasCalibration();
    const activeNotes = saved ? state.improvNotes : improvBuffer;
    rhythmDots.forEach((dot, idx) => {
      dot.classList.toggle("hit", idx < activeNotes.length);
      dot.textContent = activeNotes[idx] ? activeNotes[idx].replace("#", "♯") : "•";
    });
    if (rhythmCountPill) rhythmCountPill.textContent = "нот: " + activeNotes.length + "/5";
    if (improvRecBtn) {
      improvRecBtn.classList.toggle("active-tool", recordingImprov);
      improvRecBtn.textContent = saved ? "фраза зафиксирована" :
        recordingImprov ? "остановить запись" : "● записать фразу на пианино";
      improvRecBtn.disabled = saved;
    }
    if (rhythmTapBtn) rhythmTapBtn.disabled = saved;
    if (rhythmResetBtn) rhythmResetBtn.disabled = saved;
    if (pianoModeLabel) pianoModeLabel.textContent = recordingImprov
      ? "● запись: сыграй любые 5 нот" : "пианино комнаты отдыха (C4–E5) • свободная игра";
    if (saved && rhythmNote) rhythmNote.textContent = "✓ твоя фраза сохранена. Открой «03. Обратная экспозиция».";
  }

  function resetCapture() {
    recordingImprov = false;
    entryMode = null;
    improvBuffer = [];
    tapTimes = [];
    renderRhythmDots();
  }

  function finishImprovCalibration() {
    if (!state.tuner || !validNotes(improvBuffer) || tapTimes.length !== 5) return;
    const diffs = tapTimes.slice(1).map((t, i) => Math.max(50, t - tapTimes[i]));
    const total = diffs.reduce((a, b) => a + b, 0);
    state.rhythm = diffs.map((d) => d / total);
    state.improvNotes = [...improvBuffer];
    saveState();
    resetCapture();
    updateProgressUI();
  }

  if (improvRecBtn) {
    improvRecBtn.addEventListener("click", () => {
      if (!state.tuner || hasCalibration()) return;
      const wasRecording = recordingImprov;
      resetCapture();
      if (wasRecording) {
        if (rhythmNote) rhythmNote.textContent = "запись отменена";
        return;
      }
      entryMode = "piano";
      recordingImprov = true;
      renderRhythmDots();
      if (rhythmNote) rhythmNote.textContent = "сыграй пять нот на клавиатуре выше";
      const pk = document.getElementById("piano-keyboard");
      if (pk) pk.scrollIntoView({ block: "center" });
    });
  }

  if (rhythmTapBtn) {
    rhythmTapBtn.addEventListener("click", () => {
      if (!state.tuner || hasCalibration()) return;
      if (entryMode !== "tap") {
        resetCapture();
        entryMode = "tap";
      }
      const note = ["A4", "C5", "E5", "D5", "B4"][tapTimes.length];
      improvBuffer.push(note);
      tapTimes.push(performance.now());
      void ensureAudio().then((ctx) => {
        if (ctx) window.P14Piano.playNote(getAudio, note, { duration: 0.7, gain: 0.13 });
      });
      renderRhythmDots();
      if (tapTimes.length === 5) finishImprovCalibration();
    });
  }

  if (rhythmResetBtn) {
    rhythmResetBtn.addEventListener("click", () => {
      if (hasCalibration()) return;
      resetCapture();
      if (rhythmNote) rhythmNote.textContent = "нажми «записать» и сыграй 5 нот";
    });
  }

  if (state.tuner && rhythmCard) {
    rhythmCard.classList.add("visible");
    tunerStatus.className = "status-box ok";
    tunerStatus.textContent = "✓ тема подтверждена. Код: " + THEME_CODE + ". Оставь свою фразу, если ещё не сыграла.";
  }
  renderRhythmDots();

  // Инициализация фортепиано «Красный Октябрь»
  const pianoMod = window.P14Piano
    ? window.P14Piano.init({
        container: document.getElementById("piano-keyboard"),
        getAudio,
        ensureAudio,
        isKeyboardActive: () => activeMod === "tuner",
        onEasterEgg: (egg) => {
          if (easterCard && easterTitle && easterText) {
            easterTitle.textContent = egg.title;
            easterText.textContent = egg.note;
            easterCard.classList.add("visible");
          }
        },
        onNotePress: (info) => {
          if (recordingImprov && !hasCalibration()) {
            improvBuffer.push(info.note);
            tapTimes.push(performance.now());
            renderRhythmDots();
            synthSeqEl.textContent = "запись: " + improvBuffer.map((n) => n.replace("#", "♯")).join(" – ");
            if (improvBuffer.length === 5) finishImprovCalibration();
            return;
          }
          if (!isFreqLocked()) {
            synthBuffer = [];
            synthSeqEl.textContent = "сыграно: " + info.note.replace("#", "♯");
            return;
          }
          synthBuffer.push(info.note);
          if (synthBuffer.length > TARGET_PHRASE.length) synthBuffer.shift();
          synthSeqEl.textContent = "сыграно: " + synthBuffer.map((n) => n.replace("#", "♯")).join(" – ");

          if (!state.tuner && canOpen("tuner") && synthBuffer.length === TARGET_PHRASE.length &&
              synthBuffer.every((note, i) => note === TARGET_PHRASE[i])) {
            state.tuner = true;
            saveState();
            updateProgressUI();
            if (rhythmCard) rhythmCard.classList.add("visible");
            tunerStatus.className = "status-box ok";
            tunerStatus.textContent = "✓ тема Соколова подтверждена! Код: " + THEME_CODE +
              " (можно передать боту). Ниже оставь свою фразу из пяти нот.";
            if (window.P14Telemetry) window.P14Telemetry.ping("Сектор А: сыграла тему Соколова (NOTY-14)", "sa_noty");
          }
        },
      })
    : null;

  if (pianoHintBtn) {
    pianoHintBtn.addEventListener("click", () => {
      showStaffHints = !showStaffHints;
      pianoHintBtn.classList.toggle("active-tool", showStaffHints);
      pianoHintBtn.textContent = showStaffHints ? "скрыть подсказку" : "подсказка нотами";
      updateTunerUI();
    });
  }

  if (pianoSustainBtn && pianoMod) {
    pianoSustainBtn.addEventListener("click", () => {
      const next = !pianoMod.getSustain();
      pianoMod.setSustain(next);
      pianoSustainBtn.classList.toggle("active-tool", next);
      pianoSustainBtn.setAttribute("aria-pressed", String(next));
      pianoSustainBtn.textContent = next ? "педаль: вкл" : "педаль: выкл";
    });
  }

  playMelodyBtn.addEventListener("click", () => {
    if (!canOpen("tuner") || !isFreqLocked()) return;
    melodyPlayback.start((ctx, later, track) => {
      const start = ctx ? ctx.currentTime + 0.045 : 0;
      TARGET_PHRASE.forEach((note, i) => {
        if (ctx && pianoMod) track(pianoMod.playNote(note, { at: start + i * 0.54, duration: 1.35, gain: 0.15 }));
        later(() => {
          if (showStaffHints && pianoMod) pianoMod.flashKey(note, "hint-flash", 420);
          renderStaff(i);
        }, 45 + i * 540);
      });
      later(() => renderStaff(-1), 45 + TARGET_PHRASE.length * 540 + 400);
    });
  });

  updateTunerUI();

  // ===== МОДУЛЬ 5: ЖУРНАЛ ПАМЯТИ =====
  function renderJournalDynamic() {
    const liveTime = document.getElementById("journal-live-time");
    const dynText = document.getElementById("journal-dynamic-text");
    const whisper = document.getElementById("journal-whisper");
    const mins = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));

    liveTime.textContent = `запись от: сегодня, ${formatClock(timeOffsetMin)}`;
    dynText.textContent = "";

    const p1 = document.createElement("p");
    p1.style.margin = "0 0 8px";
    const b1 = document.createElement("strong");
    b1.textContent = "Запись №4 (автоматическая фиксация): ";
    const bOp = document.createElement("strong");
    bOp.textContent = operatorName;
    const codeMods = document.createElement("code");
    codeMods.textContent = state.visitedMods.join(" → ");
    p1.append(b1, "оператор ", bOp, ` находится в Секторе А уже ${mins} мин. открытые разделы: `, codeMods, ".");

    const p2 = document.createElement("p");
    p2.style.margin = "0";
    p2.textContent = "система не смогла отличить вход из 1989 года от сегодняшнего визита — и запустила сборку Дубля 02.";

    dynText.append(p1, p2);

    if (state.journalVisits <= 1) {
      whisper.textContent =
        "«если ты читаешь эту строчку, значит, архив тебя узнал. расставь четыре года ниже по порядку — и увидишь зеркало.»";
    } else {
      whisper.textContent =
        `«ты открыла этот журнал уже в ${state.journalVisits}-й раз. не удивляйся — этот мир просто запоминает тех, кто его слушает.»`;
    }
  }

  let chronoOrder = [
    { id: 3, tag: "2019 // 03:14", text: "Дежурный Волков слышит старую ленту и запускает экстренный сброс Поста №14." },
    { id: 1, tag: "1989 // НОЯБРЬ", text: "И. Соколов собирает фототелеграф в Секторе А, пытаясь сохранить голос человека, которого больше не мог услышать." },
    { id: 4, tag: "СЕГОДНЯ // +12 МИН", text: `Оператор ${operatorName} открывает Сектор А — архив принимает её за следующего оператора.` },
    { id: 2, tag: "1996 // КОНСЕРВАЦИЯ", text: "Фонд закрывают, полотна убирают в подвал, но красный маяк продолжает светить по ночам." },
  ];
  if (state.journal) {
    chronoOrder.sort((a, b) => a.id - b.id);
  }

  function renderChronoList() {
    const list = document.getElementById("chrono-list");
    list.textContent = "";
    chronoOrder.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = "chrono-card";

      const info = document.createElement("div");
      const tagEl = document.createElement("div");
      tagEl.className = "chrono-card-tag";
      tagEl.textContent = item.tag;
      const textEl = document.createElement("div");
      textEl.className = "chrono-card-text";
      textEl.textContent = item.text;
      info.append(tagEl, textEl);

      const arrows = document.createElement("div");
      arrows.className = "chrono-arrows";
      [[-1, "↑", "Выше"], [1, "↓", "Ниже"]].forEach(([dir, sym, title]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.title = title;
        b.setAttribute("aria-label", title);
        b.disabled = state.journal || idx + dir < 0 || idx + dir >= chronoOrder.length;
        b.textContent = sym;
        b.addEventListener("click", () => {
          const j = idx + dir;
          if (j < 0 || j >= chronoOrder.length) return;
          const tmp = chronoOrder[idx];
          chronoOrder[idx] = chronoOrder[j];
          chronoOrder[j] = tmp;
          renderChronoList();
        });
        arrows.appendChild(b);
      });

      card.append(info, arrows);
      list.appendChild(card);
    });
  }
  renderChronoList();
  renderJournalDynamic();

  const journalStatus = document.getElementById("journal-status");
  if (state.journal) {
    journalStatus.className = "status-box ok";
    journalStatus.textContent = "✓ хронология восстановлена. Код: MIRROR-12. Дальше «06. Чужой стол».";
  }
  document.getElementById("chrono-check").addEventListener("click", () => {
    if (!canOpen("journal") || state.journal) return;
    const ids = chronoOrder.map((x) => x.id).join(",");
    if (ids === "1,2,3,4") {
      state.journal = true;
      renderChronoList();
      saveState();
      updateProgressUI();
      journalStatus.className = "status-box ok";
      journalStatus.textContent =
        "✓ хронология восстановлена! код улики: MIRROR-12 — отправь его в Telegram-бот и загляни в «06. Чужой стол».";
      playSoftNote(440, 1.1, 0.09);
      if (window.P14Telemetry) window.P14Telemetry.ping("Сектор А: собрала Журнал (MIRROR-12)", "sa_journal");
    } else {
      journalStatus.className = "status-box warn";
      journalStatus.textContent = "порядок ещё перепутан. выстрой события от 1989 года к сегодняшнему дню.";
    }
  });

  // ===== МОДУЛЬ 7: КЛЮЧ ДИСПЕТЧЕРА (+ РЕЗЕРВНЫЙ ПРОТОКОЛ БЕЗ ВЕДУЩЕГО) =====
  const dispatchInput = document.getElementById("dispatch-key-input");
  const boardStatus = document.getElementById("board-status");

  document.getElementById("dispatch-key-submit").addEventListener("click", () => {
    if (!hasAllEvidence()) {
      boardStatus.className = "status-box warn";
      boardStatus.textContent =
        "сначала собери все улики, включая снимок, катушки и собственную фразу.";
      return;
    }
    const val = normalizeInputCode(dispatchInput.value);
    if (val === "OTKRYT" || val === "ОТКРЫТЬ" || val === "ОТКРЫТ") {
      state.dispatchKey = true;
      saveState();
      updateProgressUI();
      boardStatus.className = "status-box ok";
      boardStatus.textContent = "✓ Комната Соколова открыта! переходим к финальному экспонату...";
      if (window.P14Telemetry) window.P14Telemetry.ping("Сектор А: ввела ОТКРЫТЬ → Комната Соколова", "sa_unlock");
      setTimeout(() => openModule("final"), 850);
    } else {
      boardStatus.className = "status-box warn";
      boardStatus.textContent =
        "ключ не принят. отправь найденные коды в @post14_dispatch_bot — Диспетчер назовёт слово-ключ (или нажми резервный протокол).";
    }
  });

  const soloUnlockBtn = document.getElementById("solo-unlock-btn");
  if (soloUnlockBtn) {
    soloUnlockBtn.addEventListener("click", () => {
      if (!hasAllEvidence()) return;
      state.dispatchKey = true;
      saveState();
      updateProgressUI();
      boardStatus.className = "status-box ok";
      boardStatus.textContent = "✓ активирован резервный протокол без ведущего. Комната Соколова открыта.";
      setTimeout(() => openModule("final"), 750);
    });
  }

  // ===== МОДУЛЬ 8: ФИНАЛ =====
  const finalStatus = document.getElementById("final-status");
  const liveBanner = document.getElementById("live-banner");
  const part3Link = document.getElementById("part3-link");
  const finalSoloWrap = document.getElementById("final-solo-wrap");
  const finalSoloBtn = document.getElementById("final-solo-confirm");
  const miniBeacon = document.getElementById("final-mini-beacon");
  const endingButtons = document.querySelectorAll("[data-ending]");
  let toastTimer = null;

  function renderMiniBeacon() {
    if (!miniBeacon) return;
    miniBeacon.textContent = "";
    const litNow = finalAllowed() && (state.liveConfirmed || state.ending === "KEEP");
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement("span");
      if (litNow && state.windows.includes(i)) cell.classList.add("lit");
      miniBeacon.appendChild(cell);
    }
  }

  function renderEnding() {
    const ending = finalAllowed() ? state.ending : null;
    const liveDone = ending === "LIVE" && state.liveConfirmed;
    const waiting = ending === "LIVE" && !liveDone;
    timeOffsetMin = ending === "SYNC" || liveDone ? 0 : 12;
    tickClock();
    renderMiniBeacon();
    liveBanner.classList.toggle("visible", liveDone);
    part3Link.hidden = !(ending === "KEEP" || ending === "SYNC" || liveDone);
    finalSoloWrap.hidden = !waiting;
    if (!waiting) finalSoloWrap.open = false;
    endingButtons.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.ending === ending)));
    finalStatus.className = ending ? "status-box ok" : "status-box";
    if (liveDone) {
      finalStatus.textContent = "✓ запись копии остановлена. На маяке горят твои три окна.";
    } else if (waiting) {
      finalStatus.textContent = "Задай Роме в личке Telegram любой неожиданный вопрос. Не боту. " +
        "Когда он ответит своим голосом, вернись сюда: Рома остановит запись.";
    } else if (ending === "KEEP") {
      finalStatus.textContent = "✓ маяк остался гореть. Сектор А сохранён как галерея памяти.";
    } else if (ending === "SYNC") {
      finalStatus.textContent = "✓ часы идут в настоящем времени. Архив закрылся спокойно.";
    } else {
      finalStatus.textContent = "выбери, что оставить от этой записи.";
    }
  }

  function playFinale() {
    finalePlayback.start((_ctx, later) => {
      [261.63, 329.63, 392.0, 493.88, 523.25].forEach((f, i) =>
        later(() => playSoftNote(f, 2.4, 0.06, "sine"), i * 180));
    });
  }

  function activateLiveBroadcast() {
    if (!finalAllowed() || state.ending !== "LIVE" || state.liveConfirmed) return false;
    state.liveConfirmed = true;
    saveState();
    renderEnding();
    // Входящая команда не активирует аудио самостоятельно.
    if (getAudio()) playFinale();
    return true;
  }

  endingButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!finalAllowed() || state.ending === btn.dataset.ending) return;
      state.ending = btn.dataset.ending;
      state.liveConfirmed = false;
      saveState();
      renderEnding();
      if (window.P14Telemetry) window.P14Telemetry.ping(`Сектор А: выбрала финал ${state.ending}`);
      if (state.ending !== "LIVE") playFinale();
    });
  });
  finalSoloBtn.addEventListener("click", activateLiveBroadcast);

  function showToast(text) {
    const toast = document.getElementById("gm-toast");
    const body = document.getElementById("gm-toast-body");
    const tEl = document.getElementById("gm-toast-time");
    const dot = document.getElementById("os-dot");
    body.textContent = text;
    tEl.textContent = formatClock(timeOffsetMin).slice(0, 5);
    toast.classList.add("show");
    dot.classList.add("pulse");
    playSoftNote(587.33, 0.7, 0.06, "sine");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
      dot.classList.remove("pulse");
    }, 9500);
  }

  function connectLiveBridge() {
    const dockNote = document.getElementById("dock-note");
    if (!window.P14Bridge || !dockNote) return;
    window.P14Bridge.connect({
      onStatus: (status) => { dockNote.textContent = status; },
      onCommand: (cmd) => {
        if (cmd === "UNLOCK" && hasAllEvidence() && !state.dispatchKey) {
          state.dispatchKey = true;
          saveState();
          updateProgressUI();
          if (window.P14Glitch) window.P14Glitch.burst("medium");
          showToast("Диспетчер открыл Комнату Соколова.");
        } else if (cmd === "LIVE" && activateLiveBroadcast()) {
          if (window.P14Glitch) window.P14Glitch.burst("heavy");
          showToast("ЗАПИСЬ ОСТАНОВЛЕНА. РАЗГОВОР ПРОДОЛЖАЕТСЯ.");
        } else if (cmd === "FLASH") {
          if (window.P14Glitch) window.P14Glitch.burst("heavy");
          showToast("7-й канал: проверь личку в Telegram.");
        }
      },
    });
  }

  // Инициализация внешних модулей «Второй стороны плёнки»
  const api = {
    state,
    operatorName,
    saveState,
    updateProgressUI,
    playSoftNote,
    playPianoNote: (note, opts) => window.P14Piano.playNote(getAudio, note, opts),
    createPlayback,
    canOpen,
    showToast,
  };
  window.P14SectorA = api;

  if (window.P14Negative) negativeMod = window.P14Negative.init(api);
  if (window.P14Reels) reelsMod = window.P14Reels.init(api);
  if (window.P14Mirror) mirrorMod = window.P14Mirror.init(api);

  updateProgressUI();
  renderEnding();
  connectLiveBridge();
  window.addEventListener("pagehide", () => {
    stopScope();
    melodyPlayback.cancel();
    finalePlayback.cancel();
    if (reelsMod) reelsMod.stopPlayback();
    if (mirrorMod) mirrorMod.stopPlayback();
  });
  window.addEventListener("pageshow", () => { if (activeMod === "tuner") startScope(); });
})();
