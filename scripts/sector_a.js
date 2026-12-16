/* Сектор А — Пост №14 (Часть 2: «Вторая сторона плёнки») */
(function () {
  "use strict";

  const TELEMETRY_OUT = "https://ntfy.sh/p14-sig-7d4k9m2q";
  const TELEMETRY_IN = "https://ntfy.sh/p14-cmd-7d4k9m2q/sse";
  const STORAGE_KEY = "p14_sector_a_v2";

  function safeGetStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function normalizeInputCode(str) {
    return String(str || "")
      .trim()
      .toUpperCase()
      .replace(/[\s\-–—_]+/g, "");
  }

  const operatorName =
    safeGetStorage("post14_callsign") ||
    safeGetStorage("p14_operator") ||
    safeGetStorage("p14_callsign") ||
    "sokolov";

  function defaultState() {
    return {
      gallery: false,
      windows: [], // 3 индекса 0..8
      tuner: false,
      rhythm: [], // 4 нормированных интервала
      improvNotes: [], // 5 сыгранных нот игрока
      negative: false,
      reels: false,
      journal: false,
      mirror: false,
      dispatchKey: false,
      ending: null,
      liveConfirmed: false,
      journalVisits: 0,
      visitedMods: ["gallery"],
      startedAt: Date.now(),
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("p14_sector_a_v1");
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

  const state = loadState();
  let timeOffsetMin = state.ending === "SYNC" || state.liveConfirmed ? 0 : 12;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function sendTelemetry(msg) {
    try {
      fetch(TELEMETRY_OUT, {
        method: "POST",
        body: `[СЕКТОР А] [${operatorName}] ${msg}`,
      }).catch(() => {});
    } catch {}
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

  function getAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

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
      getAudio();
      playAmbientChord();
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
    if (modName === "final" && !state.dispatchKey) {
      showToast("Комната Соколова ещё закрыта. собери улики и введи ключ Диспетчера на Доске нитей.");
      return;
    }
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
    sendTelemetry(`открыла модуль: ${modName}`);
  }

  document.querySelectorAll(".dock-item").forEach((btn) => {
    btn.addEventListener("click", () => openModule(btn.dataset.mod));
  });

  // ===== ОБНОВЛЕНИЕ ПРОГРЕССА И ДОСКИ НИТЕЙ =====
  function hasTapeEvidence() {
    return state.negative && state.reels;
  }

  function allCoreCluesReady() {
    return state.gallery && state.tuner && state.journal && state.mirror;
  }

  function updateProgressUI() {
    const tapeOk = hasTapeEvidence();
    const solved = [
      state.gallery,
      state.tuner,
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

    setBadge("badge-gallery", state.gallery && state.windows.length === 3, "готово", state.gallery ? "3 окна" : "новая");
    setBadge("badge-tuner", state.tuner && state.rhythm.length === 4, "готово", state.gallery ? "94.6 МГц" : "ждёт");
    setBadge("badge-negative", state.negative, "готово", state.windows.length === 3 ? "негатив" : "ждёт");
    setBadge("badge-reels", state.reels, "готово", state.rhythm.length === 4 ? "катушки" : "ждёт");
    setBadge("badge-journal", state.journal, "готово", "ждёт");
    setBadge("badge-mirror", state.mirror, "готово", "дубль 02");
    setBadge("badge-final", state.dispatchKey, "открыто", "закрыто");

    const dockFinal = document.getElementById("dock-final");
    dockFinal.classList.toggle("locked", !state.dispatchKey);

    const setClue = (idx, done, codeText) => {
      const card = document.getElementById(`clue-${idx}`);
      const code = document.getElementById(`clue-${idx}-code`);
      if (card) card.classList.toggle("solved", done);
      if (code) code.textContent = done ? `✓ подтверждено: ${codeText}` : "статус: не найдено";
    };
    setClue(1, state.gallery, "KADR-011 (94.6 МГц)");
    setClue(2, state.tuner, "NOTY-EABD");
    setClue(3, tapeOk, "DUBL-02 + TAPE-12");
    setClue(4, state.journal, "MIRROR-12");
    setClue(5, state.mirror, "IMP-89 (записка Соколова)");
    setClue(6, state.dispatchKey, "OTKRYT");

    // Резервная кнопка без ведущего, если собраны все основные улики
    const soloBtn = document.getElementById("solo-unlock-btn");
    if (soloBtn) {
      soloBtn.style.display = allCoreCluesReady() && !state.dispatchKey ? "inline-flex" : "none";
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

    // Силуэт станции справа с 3 выбранными окнами (если уже откалиброваны)
    if (Array.isArray(state.windows) && state.windows.length === 3) {
      const sx = 540;
      const sy = h * 0.62 - 64;
      ctx.fillStyle = "#0d1116";
      ctx.fillRect(sx, sy, 84, 64);
      for (let i = 0; i < 9; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const lit = state.windows.includes(i);
        ctx.fillStyle = lit ? "rgba(255, 212, 128, 0.92)" : "rgba(255, 255, 255, 0.07)";
        ctx.fillRect(sx + 12 + col * 22, sy + 10 + row * 17, 14, 11);
      }
    }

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
    const rect = pCanvas.getBoundingClientRect();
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
    e.preventDefault();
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
  let selectedWindows = Array.isArray(state.windows) ? [...state.windows] : [];

  function renderWindowsGrid() {
    if (!winGrid) return;
    winGrid.textContent = "";
    for (let i = 0; i < 9; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      const lit = selectedWindows.includes(i);
      btn.className = "win-cell" + (lit ? " lit" : "");
      btn.textContent = String(i + 1);
      btn.addEventListener("click", () => {
        if (selectedWindows.includes(i)) {
          selectedWindows = selectedWindows.filter((x) => x !== i);
        } else if (selectedWindows.length < 3) {
          selectedWindows.push(i);
        } else {
          selectedWindows.shift();
          selectedWindows.push(i);
        }
        playSoftNote(300 + i * 28, 0.25, 0.05, "sine");
        renderWindowsGrid();
      });
      winGrid.appendChild(btn);
    }
    if (winCountPill) winCountPill.textContent = `выбрано: ${selectedWindows.length}/3`;
    if (winSaveBtn) winSaveBtn.disabled = selectedWindows.length !== 3;
  }

  if (winSaveBtn) {
    winSaveBtn.addEventListener("click", () => {
      if (selectedWindows.length !== 3) return;
      state.windows = [...selectedWindows].sort((a, b) => a - b);
      saveState();
      renderPainting();
      updateProgressUI();
      if (negativeMod) negativeMod.render();
      if (mirrorMod) mirrorMod.render();
      const human = state.windows.map((i) => i + 1).join(", ");
      if (winStatusNote) winStatusNote.textContent = `✓ окна ${human} зафиксированы — переходи в «02. Тюнер частот»`;
      playSoftNote(493.88, 0.8, 0.08, "sine");
      sendTelemetry(`выбрала 3 окна калибровки: [${human}]`);
    });
  }

  if (state.gallery && winCalibCard) {
    winCalibCard.classList.add("visible");
  }
  renderWindowsGrid();
  renderPainting();

  const galleryInput = document.getElementById("gallery-input");
  const galleryStatus = document.getElementById("gallery-status");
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
      sendTelemetry("решила Модуль 1 (KADR-011)");
    } else {
      galleryStatus.className = "status-box warn";
      galleryStatus.textContent = "код не совпадает. включи УФ-фонарик или инфракрасный фильтр и посмотри на башню.";
    }
  });

  // ===== МОДУЛЬ 2: АКУСТИЧЕСКИЙ ТЮНЕР + ПИАНИНО «КРАСНЫЙ ОКТЯБРЬ» + ИМПРОВИЗАЦИЯ =====
  const TARGET_FREQ = 94.6;
  const TARGET_PHRASE = window.P14Piano ? window.P14Piano.TARGET_PHRASE : ["E4", "A4", "B4", "C5", "G#4", "A4"];
  const TARGET_PCS = TARGET_PHRASE.map((n) => n.replace(/[0-9]/g, ""));
  let currentFreq = 91.2;
  let synthBuffer = [];
  let showStaffHints = false;
  let recordingImprov = false;
  let improvBuffer = [];
  let tapTimes = [];

  const freqSlider = document.getElementById("freq-slider");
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
    return Math.abs(currentFreq - TARGET_FREQ) <= 0.25;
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
    if (locked || state.tuner) {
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
        ? "ноты: E – A – B – C – G♯ – A"
        : "нотный лист открыт • сыграй с листа или на слух";
    } else if (dist < 1.5) {
      signalPill.textContent = "близко... ловится гармоника";
      playMelodyBtn.disabled = true;
      if (pianoHintBtn) pianoHintBtn.disabled = true;
    } else {
      signalPill.textContent = "поиск несущей...";
      playMelodyBtn.disabled = true;
      if (pianoHintBtn) pianoHintBtn.disabled = true;
    }
  }

  freqSlider.addEventListener("input", () => {
    currentFreq = parseFloat(freqSlider.value);
    updateTunerUI();
  });
  freqSlider.addEventListener("change", () => {
    currentFreq = parseFloat(freqSlider.value);
    updateTunerUI();
  });

  // Калибровка импровизации (5 нот на пианино или ритм)
  const rhythmCard = document.getElementById("rhythm-calib-card");
  const rhythmDots = document.querySelectorAll("#rhythm-dots span");
  const rhythmCountPill = document.getElementById("rhythm-count-pill");
  const improvRecBtn = document.getElementById("improv-rec-btn");
  const rhythmTapBtn = document.getElementById("rhythm-tap-btn");
  const rhythmResetBtn = document.getElementById("rhythm-reset-btn");
  const rhythmNote = document.getElementById("rhythm-status-note");

  function renderRhythmDots() {
    const activeNotes = improvBuffer.length > 0
      ? improvBuffer
      : (Array.isArray(state.improvNotes) && state.improvNotes.length === 5 ? state.improvNotes : []);
    const activeCount = improvBuffer.length > 0
      ? improvBuffer.length
      : (tapTimes.length > 0 ? tapTimes.length : (state.rhythm.length === 4 ? 5 : 0));

    rhythmDots.forEach((dot, idx) => {
      const filled = idx < activeCount;
      dot.classList.toggle("hit", filled);
      if (activeNotes[idx]) {
        dot.textContent = activeNotes[idx].replace("#", "♯");
      } else {
        dot.textContent = filled ? "♪" : "•";
      }
    });
    if (rhythmCountPill) {
      rhythmCountPill.textContent = `нот: ${activeCount}/5`;
    }
  }

  function finishImprovCalibration(notesArr, timesArr) {
    const diffs = [];
    for (let i = 1; i < timesArr.length; i++) {
      diffs.push(Math.max(80, timesArr[i] - timesArr[i - 1]));
    }
    const total = diffs.reduce((a, b) => a + b, 0);
    state.rhythm = diffs.map((d) => Number((d / total).toFixed(3)));
    state.improvNotes = [...notesArr];
    recordingImprov = false;
    if (improvRecBtn) {
      improvRecBtn.classList.remove("active-tool");
      improvRecBtn.textContent = "● перезаписать фразу (5 нот)";
    }
    if (pianoModeLabel) {
      pianoModeLabel.textContent = "пианино комнаты отдыха (C4–E5) • свободная игра:";
    }
    saveState();
    updateProgressUI();
    renderRhythmDots();
    if (reelsMod) reelsMod.render();
    if (mirrorMod) mirrorMod.render();
    const pretty = notesArr.map((n) => n.replace("#", "♯")).join(" – ");
    if (rhythmNote) {
      rhythmNote.textContent = `✓ твоя фраза (${pretty}) сохранена! открой «03. Обратная экспозиция» и «04. Две катушки».`;
    }
    sendTelemetry(`сыграла свою фразу-импровизацию (5 нот): [${notesArr.join(", ")}] | ритм: [${state.rhythm.join(", ")}]`);
  }

  if (improvRecBtn) {
    improvRecBtn.addEventListener("click", () => {
      recordingImprov = !recordingImprov;
      if (recordingImprov) {
        improvBuffer = [];
        tapTimes = [];
        improvRecBtn.classList.add("active-tool");
        improvRecBtn.textContent = "● идёт запись... играй 5 нот на пианино";
        if (pianoModeLabel) {
          pianoModeLabel.textContent = "● ЗАПИСЬ ИМПРОВИЗАЦИИ: сыграй любые 5 нот на пианино выше!";
        }
        if (rhythmNote) rhythmNote.textContent = "сыграй 5 любых нот в своём темпе на клавиатуре выше";
        renderRhythmDots();
        const pk = document.getElementById("piano-keyboard");
        if (pk) pk.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        improvRecBtn.classList.remove("active-tool");
        improvRecBtn.textContent = "● записать фразу на пианино";
        if (pianoModeLabel) {
          pianoModeLabel.textContent = "пианино комнаты отдыха (C4–E5) • свободная игра:";
        }
      }
    });
  }

  if (rhythmTapBtn) {
    rhythmTapBtn.addEventListener("click", () => {
      recordingImprov = false;
      if (tapTimes.length >= 5) {
        tapTimes = [];
        improvBuffer = [];
      }
      const fallbackNotes = ["A4", "C5", "E5", "D5", "B4"];
      const idx = tapTimes.length;
      const now = performance.now();
      tapTimes.push(now);
      improvBuffer.push(fallbackNotes[idx]);
      if (window.P14Piano) {
        window.P14Piano.playNote(getAudio, fallbackNotes[idx], { duration: 0.7, gain: 0.13 });
      } else {
        playSoftNote(392.0, 0.18, 0.08, "triangle");
      }
      renderRhythmDots();

      if (tapTimes.length === 5) {
        finishImprovCalibration(improvBuffer, tapTimes);
      }
    });
  }

  if (rhythmResetBtn) {
    rhythmResetBtn.addEventListener("click", () => {
      recordingImprov = false;
      tapTimes = [];
      improvBuffer = [];
      if (improvRecBtn) {
        improvRecBtn.classList.remove("active-tool");
        improvRecBtn.textContent = "● записать фразу на пианино";
      }
      renderRhythmDots();
      if (rhythmNote) rhythmNote.textContent = "нажми «записать» и сыграй 5 нот";
    });
  }

  if (state.tuner && rhythmCard) {
    rhythmCard.classList.add("visible");
  }
  renderRhythmDots();

  // Инициализация фортепиано «Красный Октябрь»
  const pianoMod = window.P14Piano
    ? window.P14Piano.init({
        container: document.getElementById("piano-keyboard"),
        getAudio,
        isKeyboardActive: () => activeMod === "tuner",
        onEasterEgg: (egg) => {
          if (easterCard && easterTitle && easterText) {
            easterTitle.textContent = egg.title;
            easterText.textContent = egg.note;
            easterCard.classList.add("visible");
          }
          sendTelemetry(`сыграла пасхалку на пианино: ${egg.title}!`);
        },
        onNotePress: (info) => {
          // Режим записи 5-нотной импровизации
          if (recordingImprov) {
            improvBuffer.push(info.note);
            tapTimes.push(performance.now());
            renderRhythmDots();
            synthSeqEl.textContent = `запись: ${improvBuffer.map((n) => n.replace("#", "♯")).join(" – ")}`;
            if (improvBuffer.length === 5) {
              finishImprovCalibration(improvBuffer, tapTimes);
            }
            return;
          }

          // Обычная игра / подбор темы Соколова
          synthBuffer.push(info.pc);
          if (synthBuffer.length > TARGET_PCS.length) synthBuffer.shift();
          synthSeqEl.textContent = `сыграно: ${synthBuffer.map((n) => n.replace("#", "♯")).join(" – ")}`;

          if (!isFreqLocked() && !state.tuner) {
            return;
          }

          if (!state.tuner && synthBuffer.length === TARGET_PCS.length) {
            if (synthBuffer.join("|") === TARGET_PCS.join("|")) {
              state.tuner = true;
              saveState();
              updateProgressUI();
              if (rhythmCard) rhythmCard.classList.add("visible");
              tunerStatus.className = "status-box ok";
              tunerStatus.textContent =
                "✓ тема Соколова подтверждена! код улики II: NOTY-EABD (отправь в Telegram-бот). ниже запиши свою 5-нотную фразу на этом пианино.";
              sendTelemetry("сыграла тему Соколова на пианино (Модуль 2, NOTY-EABD)");
            }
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
      pianoSustainBtn.textContent = next ? "педаль: вкл" : "педаль: выкл";
    });
  }

  playMelodyBtn.addEventListener("click", () => {
    getAudio();
    const stepMs = 540;
    TARGET_PHRASE.forEach((n, idx) => {
      setTimeout(() => {
        if (pianoMod) {
          pianoMod.playNote(n, { duration: 1.35, gain: 0.15 });
          if (showStaffHints) pianoMod.flashKey(n, "hint-flash", 420);
        } else {
          playSoftNote(440, 0.85, 0.1, "triangle");
        }
        renderStaff(idx);
      }, idx * stepMs);
    });
    setTimeout(() => renderStaff(-1), TARGET_PHRASE.length * stepMs + 400);
    sendTelemetry("поймала частоту 94.6 МГц и прослушала тему Соколова на пианино");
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
  document.getElementById("chrono-check").addEventListener("click", () => {
    const ids = chronoOrder.map((x) => x.id).join(",");
    if (ids === "1,2,3,4") {
      state.journal = true;
      saveState();
      updateProgressUI();
      journalStatus.className = "status-box ok";
      journalStatus.textContent =
        "✓ хронология восстановлена! код улики: MIRROR-12 — отправь его в Telegram-бот и загляни в «06. Чужой стол».";
      playSoftNote(440, 1.1, 0.09);
      sendTelemetry("решила Модуль 5 (MIRROR-12)");
    } else {
      journalStatus.className = "status-box warn";
      journalStatus.textContent = "порядок ещё перепутан. выстрой события от 1989 года к сегодняшнему дню.";
    }
  });

  // ===== МОДУЛЬ 7: КЛЮЧ ДИСПЕТЧЕРА (+ РЕЗЕРВНЫЙ ПРОТОКОЛ БЕЗ ВЕДУЩЕГО) =====
  const dispatchInput = document.getElementById("dispatch-key-input");
  const boardStatus = document.getElementById("board-status");

  document.getElementById("dispatch-key-submit").addEventListener("click", () => {
    if (!allCoreCluesReady()) {
      boardStatus.className = "status-box warn";
      boardStatus.textContent =
        "сначала собери основные улики (Реставратор, Тюнер, Журнал и расхождение на Чужом столе), чтобы замкнуть нити.";
      return;
    }
    const val = normalizeInputCode(dispatchInput.value);
    if (val === "OTKRYT" || val === "ОТКРЫТЬ" || val === "ОТКРЫТ" || val === "SVET89" || val === "IMP89") {
      state.dispatchKey = true;
      saveState();
      updateProgressUI();
      boardStatus.className = "status-box ok";
      boardStatus.textContent = "✓ Комната Соколова открыта! переходим к финальному экспонату...";
      sendTelemetry("ввела ключ Диспетчера и открыла Комнату Соколова");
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
      if (!allCoreCluesReady()) return;
      state.dispatchKey = true;
      saveState();
      updateProgressUI();
      boardStatus.className = "status-box ok";
      boardStatus.textContent = "✓ активирован резервный протокол без ведущего. Комната Соколова открыта.";
      sendTelemetry("открыла Комнату Соколова по резервному протоколу");
      setTimeout(() => openModule("final"), 750);
    });
  }

  // ===== МОДУЛЬ 8: ФИНАЛ (KEEP / SYNC / LIVE «ПРЯМОЙ ЭФИР») =====
  const finalStatus = document.getElementById("final-status");
  const liveBanner = document.getElementById("live-banner");
  const finalSoloWrap = document.getElementById("final-solo-wrap");
  const finalSoloBtn = document.getElementById("final-solo-confirm");
  const miniBeacon = document.getElementById("final-mini-beacon");

  function renderMiniBeacon() {
    if (!miniBeacon) return;
    miniBeacon.textContent = "";
    const chosen = Array.isArray(state.windows) && state.windows.length === 3 ? state.windows : [0, 4, 8];
    const litNow = state.liveConfirmed || state.ending === "KEEP";
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement("span");
      if (litNow && chosen.includes(i)) cell.classList.add("lit");
      miniBeacon.appendChild(cell);
    }
  }

  function activateLiveBroadcast() {
    state.ending = "LIVE";
    state.liveConfirmed = true;
    timeOffsetMin = 0;
    saveState();
    tickClock();
    renderMiniBeacon();
    if (liveBanner) liveBanner.classList.add("visible");
    if (finalSoloWrap) finalSoloWrap.style.display = "none";
    if (finalStatus) {
      finalStatus.className = "status-box ok";
      finalStatus.textContent =
        "✓ прямой эфир подтверждён. запись копии остановлена, часы больше не спешат, а на маяке горят твои три окна.";
    }
    [261.63, 329.63, 392.0, 493.88, 523.25].forEach((f, i) => {
      setTimeout(() => playSoftNote(f, 2.8, 0.08, "sine"), i * 190);
    });
  }

  if (state.liveConfirmed) {
    if (liveBanner) liveBanner.classList.add("visible");
  }

  document.querySelectorAll("[data-ending]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.ending;
      state.ending = choice;
      saveState();

      if (choice === "LIVE") {
        if (finalStatus) {
          finalStatus.className = "status-box ok";
          finalStatus.textContent =
            "✓ выбран «Прямой эфир». задай Диспетчеру в Telegram любой неожиданный вопрос — он ответит тебе своим настоящим голосом без радиоэффектов и остановит запись.";
        }
        if (finalSoloWrap) finalSoloWrap.style.display = "flex";
        sendTelemetry("выбрала финал III: LIVE (Прямой эфир) — ждёт твоего живого ответа без эффектов и команды /live!");
      } else if (choice === "SYNC") {
        timeOffsetMin = 0;
        tickClock();
        if (finalStatus) {
          finalStatus.className = "status-box ok";
          finalStatus.textContent =
            "✓ время синхронизировано. аномалия +12 минут отпущена. можешь также заглянуть в Часть III: «Абонент №2».";
        }
        if (liveBanner) liveBanner.classList.add("visible");
        sendTelemetry("выбрала финал Части 2: SYNC");
      } else {
        timeOffsetMin = 12;
        tickClock();
        renderMiniBeacon();
        if (finalStatus) {
          finalStatus.className = "status-box ok";
          finalStatus.textContent =
            "✓ маяк остался гореть. Сектор А сохранён как живая галерея памяти. ниже доступен переход в Часть III.";
        }
        if (liveBanner) liveBanner.classList.add("visible");
        sendTelemetry("выбрала финал Части 2: KEEP");
      }

      [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
        setTimeout(() => playSoftNote(f, 2.4, 0.08, "sine"), i * 180);
      });
    });
  });

  if (finalSoloBtn) {
    finalSoloBtn.addEventListener("click", () => {
      activateLiveBroadcast();
      sendTelemetry("подтвердила финал LIVE автономно");
    });
  }

  // ===== ЖИВАЯ ТЕЛЕГРАММА ОТ GM (ОБРАТНЫЙ КАНАЛ NTFY SSE) =====
  let toastTimer = null;
  let sseReconnectTimer = null;
  const dockNoteEl = document.getElementById("dock-note");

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
    if (typeof EventSource === "undefined") return;
    try {
      const es = new EventSource(TELEMETRY_IN);
      es.onopen = () => {
        if (dockNoteEl) dockNoteEl.textContent = "канал с диспетчером активен";
      };
      es.onerror = () => {
        if (dockNoteEl) dockNoteEl.textContent = "связь с 7-м каналом восстанавливается...";
        if (es.readyState === EventSource.CLOSED && !sseReconnectTimer) {
          sseReconnectTimer = setTimeout(() => {
            sseReconnectTimer = null;
            connectLiveBridge();
          }, 5000);
        }
      };
      es.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.event !== "message" || !data.message) return;
          const msg = String(data.message).trim();
          if (msg === "UNLOCK") {
            state.dispatchKey = true;
            saveState();
            updateProgressUI();
            showToast("Диспетчер снял блокировку Комнаты Соколова. раздел 08 открыт.");
          } else if (msg === "LIVE") {
            activateLiveBroadcast();
            showToast("ЗАПИСЬ ОСТАНОВЛЕНА. РАЗГОВОР ПРОДОЛЖАЕТСЯ.");
          } else if (msg.startsWith("FLASH|")) {
            showToast(msg.slice(6).trim());
          } else {
            showToast(msg);
          }
        } catch {}
      };
    } catch {}
  }

  // Инициализация внешних модулей «Второй стороны плёнки»
  const api = {
    state,
    operatorName,
    saveState,
    updateProgressUI,
    playSoftNote,
    playPianoNote: (note, opts) =>
      window.P14Piano ? window.P14Piano.playNote(getAudio, note, opts) : playSoftNote(440, 0.5, 0.08, "triangle"),
    sendTelemetry,
    showToast,
  };
  window.P14SectorA = api;

  if (window.P14Negative) negativeMod = window.P14Negative.init(api);
  if (window.P14Reels) reelsMod = window.P14Reels.init(api);
  if (window.P14Mirror) mirrorMod = window.P14Mirror.init(api);

  updateProgressUI();
  connectLiveBridge();
  sendTelemetry("вошла в Сектор А — Вторая сторона плёнки (Часть 2)");
})();
