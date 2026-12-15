/* Сектор А — Пост №14 (Часть 2): Faux-OS, реставратор, тюнер, журнал памяти, двусторонний ntfy */
(function () {
  "use strict";

  const TELEMETRY_OUT = "https://ntfy.sh/p14-sig-7d4k9m2q";
  const TELEMETRY_IN = "https://ntfy.sh/p14-cmd-7d4k9m2q/sse";
  const STORAGE_KEY = "p14_sector_a_v1";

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

  const state = loadState();
  let timeOffsetMin = state.ending === "SYNC" ? 0 : 12;

  function defaultState() {
    return {
      gallery: false,
      tuner: false,
      journal: false,
      dispatchKey: false,
      ending: null,
      journalVisits: 0,
      visitedMods: ["gallery"],
      startedAt: Date.now(),
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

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

  // ===== МЯГКИЙ WEB AUDIO (C418-СТИЛЬ + ТЮНЕР + СИНТЕЗАТОР) =====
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
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.06);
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
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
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
    journal: "/sector_a/03_memory_log.txt",
    board: "/sector_a/04_threads_board.map",
    final: "/sector_a/05_sokolov_room.exhibit",
  };

  let activeMod = "gallery";
  let scopeRafId = null;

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
    if (modName === "journal") {
      state.journalVisits += 1;
      renderJournalDynamic();
    }
    if (modName === "board") {
      requestAnimationFrame(() => requestAnimationFrame(drawBoardThreads));
    }
    saveState();
    sendTelemetry(`открыла модуль: ${modName}`);
  }

  document.querySelectorAll(".dock-item").forEach((btn) => {
    btn.addEventListener("click", () => openModule(btn.dataset.mod));
  });

  // ===== ОБНОВЛЕНИЕ ПРОГРЕССА И ДОСКИ НИТЕЙ =====
  function updateProgressUI() {
    const solved = [state.gallery, state.tuner, state.journal, state.dispatchKey].filter(Boolean).length;
    document.getElementById("progress-count").textContent = `${solved}/4`;
    document.getElementById("badge-board").textContent = `${solved}/4`;

    const setBadge = (id, done, textDone, textWait) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = done ? textDone : textWait;
      el.classList.toggle("done", done);
    };

    setBadge("badge-gallery", state.gallery, "готово", "новая");
    setBadge("badge-tuner", state.tuner, "готово", state.gallery ? "94.6 МГц" : "ждёт");
    setBadge("badge-journal", state.journal, "готово", "ждёт");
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
    setClue(3, state.journal, "MIRROR-12");
    setClue(4, state.dispatchKey, "OTKRYT");

    drawBoardThreads();
  }

  function drawBoardThreads() {
    const svg = document.getElementById("board-svg");
    const wrap = document.getElementById("board-wrap");
    if (!svg || !wrap) return;
    const wRect = wrap.getBoundingClientRect();
    if (wRect.width < 10) return;

    const centers = [1, 2, 3, 4].map((i) => {
      const r = document.getElementById(`clue-${i}`).getBoundingClientRect();
      return {
        x: r.left - wRect.left + r.width / 2,
        y: r.top - wRect.top + r.height / 2,
      };
    });

    const pairs = [
      [0, 1, state.gallery && state.tuner],
      [1, 2, state.tuner && state.journal],
      [0, 2, state.gallery && state.journal],
      [2, 3, state.journal && state.dispatchKey],
      [0, 3, state.gallery && state.dispatchKey],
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

  // ===== МОДУЛЬ 1: ПРОЦЕДУРНАЯ КАРТИНА + УФ / ИК РЕСТАВРАТОР =====
  const pCanvas = document.getElementById("painting-canvas");
  const pCtx = pCanvas.getContext("2d");
  let lensMode = "normal";
  let exposure = 1.0;
  let pointer = { x: 410, y: 220, inside: false };

  function drawBasePainting(ctx, w, h) {
    // Северное сумеречное небо
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, "#15202b");
    sky.addColorStop(0.55, "#263b47");
    sky.addColorStop(1, "#5c5346");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.62);

    // Мягкая луна / отсвет
    const moon = ctx.createRadialGradient(620, 105, 8, 620, 105, 110);
    moon.addColorStop(0, "rgba(242, 224, 184, 0.85)");
    moon.addColorStop(0.35, "rgba(216, 155, 72, 0.25)");
    moon.addColorStop(1, "rgba(216, 155, 72, 0)");
    ctx.fillStyle = moon;
    ctx.fillRect(480, 0, 300, 240);

    // Дальний берег и сосны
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

    // Вода Белого озера
    const lake = ctx.createLinearGradient(0, h * 0.62, 0, h);
    lake.addColorStop(0, "#1b2831");
    lake.addColorStop(1, "#0d1318");
    ctx.fillStyle = lake;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    // Отражение света на воде
    ctx.fillStyle = "rgba(216, 155, 72, 0.16)";
    for (let i = 0; i < 14; i++) {
      const rw = 50 - i * 2.4;
      ctx.fillRect(245 - rw / 2 + Math.sin(i * 1.4) * 5, h * 0.64 + i * 10, rw, 2.5);
    }

    // Силуэт вышки / маяка Поста №14
    ctx.fillStyle = "#0e1217";
    ctx.beginPath();
    ctx.moveTo(222, h * 0.62);
    ctx.lineTo(238, 128);
    ctx.lineTo(254, 128);
    ctx.lineTo(270, h * 0.62);
    ctx.closePath();
    ctx.fill();

    // Тёплый огонёк маяка
    const beacon = ctx.createRadialGradient(246, 122, 2, 246, 122, 48);
    beacon.addColorStop(0, "rgba(255, 214, 140, 1)");
    beacon.addColorStop(0.35, "rgba(216, 155, 72, 0.45)");
    beacon.addColorStop(1, "rgba(216, 155, 72, 0)");
    ctx.fillStyle = beacon;
    ctx.beginPath();
    ctx.arc(246, 122, 48, 0, Math.PI * 2);
    ctx.fill();

    // Музейная подпись в углу
    ctx.fillStyle = "rgba(234, 227, 210, 0.42)";
    ctx.font = '12px "SF Mono", monospace';
    ctx.fillText("ЭТЮД №011 // МАЯК НА БЕЛОМ (И. СОКОЛОВ, 1989)", 22, h - 18);
  }

  function drawHiddenLayer(ctx, w, h, colorAccent) {
    ctx.save();
    ctx.strokeStyle = colorAccent;
    ctx.fillStyle = colorAccent;
    ctx.lineWidth = 1.4;

    // Сетка чертежа поверх маяка
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(195, 92, 108, 190);
    ctx.beginPath();
    ctx.moveTo(246, 70);
    ctx.lineTo(246, 310);
    ctx.stroke();
    ctx.setLineDash([]);

    // Главный код на башне
    ctx.font = 'bold 20px "SF Mono", monospace';
    ctx.fillText("KADR-011", 204, 178);

    // Частота для Модуля 2 на воде
    ctx.font = 'bold 18px "SF Mono", monospace';
    ctx.fillText("ЧАСТОТА: 94.6 МГц", 455, 336);
    ctx.font = '13px "SF Mono", monospace';
    ctx.fillText("«не бойся тишины — настрой тюнер»", 455, 360);

    // Пасхалка Zachobuilds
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
      pCtx.filter = `sepia(0.85) hue-rotate(-32deg) contrast(${1.2 * exposure}) brightness(${0.9 * exposure})`;
      drawBasePainting(pCtx, w, h);
      pCtx.filter = "none";
      drawHiddenLayer(pCtx, w, h, "rgba(255, 190, 110, 0.88)");
    } else {
      pCtx.filter = `brightness(${exposure}) contrast(${0.92 + exposure * 0.12})`;
      drawBasePainting(pCtx, w, h);
      pCtx.filter = "none";

      if (lensMode === "uv") {
        // Затемнение вне луча УФ-фонарика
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

        // Ободок линзы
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
  pCanvas.addEventListener("touchstart", (e) => {
    updatePointerFromEvent(e);
  }, { passive: true });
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

  document.getElementById("exposure-slider").addEventListener("input", (e) => {
    exposure = Number(e.target.value) / 100;
    renderPainting();
  });

  renderPainting();

  const galleryInput = document.getElementById("gallery-input");
  const galleryStatus = document.getElementById("gallery-status");
  document.getElementById("gallery-submit").addEventListener("click", () => {
    const val = normalizeInputCode(galleryInput.value);
    if (val === "KADR011" || val === "КАДР011") {
      state.gallery = true;
      saveState();
      updateProgressUI();
      galleryStatus.className = "status-box ok";
      galleryStatus.textContent =
        "✓ улика I зафиксирована (KADR-011). переходи в «02. Тюнер частот» на 94.6 МГц и отправь KADR-011 в Telegram-бот!";
      playSoftNote(523.25, 0.9, 0.08);
      sendTelemetry("решила Модуль 1 (KADR-011)");
    } else {
      galleryStatus.className = "status-box warn";
      galleryStatus.textContent = "код не совпадает. включи УФ-фонарик или инфракрасный фильтр и посмотри на башню.";
    }
  });

  // ===== МОДУЛЬ 2: АКУСТИЧЕСКИЙ ТЮНЕР + СИНТЕЗАТОР =====
  const TARGET_FREQ = 94.6;
  const NOTE_FREQS = {
    C: 261.63,
    D: 293.66,
    E: 329.63,
    G: 392.0,
    A: 440.0,
    B: 493.88,
  };
  const TARGET_MELODY = ["E", "A", "B", "D"];
  let currentFreq = 91.2;
  let synthBuffer = [];

  const freqSlider = document.getElementById("freq-slider");
  const freqVal = document.getElementById("freq-val");
  const signalPill = document.getElementById("signal-pill");
  const playMelodyBtn = document.getElementById("play-melody-btn");
  const melodyHint = document.getElementById("melody-notes-hint");
  const synthSeqEl = document.getElementById("synth-seq");
  const tunerStatus = document.getElementById("tuner-status");
  const scopeCanvas = document.getElementById("scope-canvas");
  const sCtx = scopeCanvas.getContext("2d");

  function isFreqLocked() {
    return Math.abs(currentFreq - TARGET_FREQ) <= 0.25;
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

    // Средняя линия
    sCtx.strokeStyle = "rgba(255,255,255,0.06)";
    sCtx.beginPath();
    sCtx.moveTo(0, h / 2);
    sCtx.lineTo(w, h / 2);
    sCtx.stroke();

    // Волна
    sCtx.strokeStyle = locked ? "#5ea8a0" : "#d89b48";
    sCtx.lineWidth = locked ? 2.4 : 1.6;
    sCtx.beginPath();
    for (let x = 0; x < w; x += 4) {
      const t = x * 0.03 + scopePhase;
      const noise = locked ? 0 : (Math.sin(x * 0.37 + scopePhase * 4) * Math.min(18, dist * 9));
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
      signalPill.textContent = "НЕСУЩАЯ ЗАХВАЧЕНА (94.6 МГц)";
      playMelodyBtn.disabled = false;
      melodyHint.textContent = "сигнал чистый • нажми ▶";
    } else if (dist < 1.5) {
      signalPill.textContent = "близко... ловится гармоника";
      playMelodyBtn.disabled = true;
    } else {
      signalPill.textContent = "поиск несущей...";
      playMelodyBtn.disabled = true;
    }
  }

  freqSlider.addEventListener("input", () => {
    currentFreq = parseFloat(freqSlider.value);
    updateTunerUI();
  });
  updateTunerUI();

  playMelodyBtn.addEventListener("click", () => {
    getAudio();
    melodyHint.textContent = "ноты: E — A — B — D (ми — ля — си — ре)";
    TARGET_MELODY.forEach((n, idx) => {
      setTimeout(() => {
        playSoftNote(NOTE_FREQS[n], 0.85, 0.1, "triangle");
        const k = document.querySelector(`.synth-key[data-note="${n}"]`);
        if (k) {
          k.classList.add("hit");
          setTimeout(() => k.classList.remove("hit"), 360);
        }
      }, idx * 520);
    });
    sendTelemetry("поймала частоту 94.6 МГц и прослушала 4 ноты");
  });

  document.querySelectorAll(".synth-key").forEach((keyBtn) => {
    keyBtn.addEventListener("click", () => {
      const note = keyBtn.dataset.note;
      playSoftNote(NOTE_FREQS[note], 0.75, 0.1, "triangle");
      keyBtn.classList.add("hit");
      setTimeout(() => keyBtn.classList.remove("hit"), 220);

      if (!isFreqLocked() && !state.tuner) {
        tunerStatus.className = "status-box warn";
        tunerStatus.textContent = "сначала поймай несущую на тюнере (ползунок выше), чтобы клавиши записали сигнал.";
        return;
      }

      synthBuffer.push(note);
      if (synthBuffer.length > 4) synthBuffer.shift();
      synthSeqEl.textContent = `введено: ${synthBuffer.join(" – ")}`;

      if (synthBuffer.join("") === TARGET_MELODY.join("")) {
        state.tuner = true;
        saveState();
        updateProgressUI();
        tunerStatus.className = "status-box ok";
        tunerStatus.textContent =
          "✓ гармоника подтверждена! код улики II: NOTY-EABD (или просто EABD) — отправь его в Telegram-бот и переходи в «03. Журнал памяти».";
        sendTelemetry("решила Модуль 2 (NOTY-EABD)");
      } else if (synthBuffer.length === 4) {
        tunerStatus.className = "status-box warn";
        tunerStatus.textContent = "не та последовательность. нажми «▶ прослушать перехват» на частоте 94.6 МГц и повтори 4 ноты.";
      }
    });
  });

  // ===== МОДУЛЬ 3: ЖУРНАЛ ПАМЯТИ (ЭФФЕКТ ZACHOBUILDS, БЕЗ innerHTML XSS) =====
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
    p2.textContent = "система не смогла отличить вход из 1989 года от сегодняшнего визита — подписи совпали.";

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
    { id: 1, tag: "1989 // НОЯБРЬ", text: "И. Соколов собирает фототелеграф в Секторе А, переводя этюды Белого озера в мягкий звук." },
    { id: 4, tag: "СЕГОДНЯ // +12 МИН", text: `Оператор ${operatorName} открывает Сектор А — архив наконец дождался ответа из будущего.` },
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
        "✓ хронология восстановлена! код улики III: MIRROR-12 — отправь его в Telegram-бот, чтобы получить финальный ключ Диспетчера.";
      playSoftNote(440, 1.1, 0.09);
      sendTelemetry("решила Модуль 3 (MIRROR-12)");
    } else {
      journalStatus.className = "status-box warn";
      journalStatus.textContent = "порядок ещё перепутан. выстрой события от 1989 года к сегодняшнему дню.";
    }
  });

  // ===== МОДУЛЬ 4: КЛЮЧ ДИСПЕТЧЕРА =====
  const dispatchInput = document.getElementById("dispatch-key-input");
  const boardStatus = document.getElementById("board-status");

  document.getElementById("dispatch-key-submit").addEventListener("click", () => {
    if (!state.gallery || !state.tuner || !state.journal) {
      boardStatus.className = "status-box warn";
      boardStatus.textContent = "сначала собери все три первые улики (Реставратор, Тюнер и Журнал), чтобы замкнуть нити.";
      return;
    }
    const val = normalizeInputCode(dispatchInput.value);
    if (val === "OTKRYT" || val === "ОТКРЫТЬ" || val === "ОТКРЫТ" || val === "SVET89") {
      state.dispatchKey = true;
      saveState();
      updateProgressUI();
      boardStatus.className = "status-box ok";
      boardStatus.textContent = "✓ Комната Соколова открыта! переходим к финальному экспонату...";
      sendTelemetry("ввела ключ Диспетчера и открыла Комнату Соколова");
      setTimeout(() => openModule("final"), 850);
    } else {
      boardStatus.className = "status-box warn";
      boardStatus.textContent = "ключ не принят. отправь все найденные коды в @post14_dispatch_bot — Диспетчер назовёт слово-ключ.";
    }
  });

  // ===== МОДУЛЬ 5: ФИНАЛ =====
  const finalStatus = document.getElementById("final-status");
  document.querySelectorAll("[data-ending]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.ending;
      state.ending = choice;
      saveState();

      if (choice === "SYNC") {
        timeOffsetMin = 0;
        tickClock();
        finalStatus.className = "status-box ok";
        finalStatus.textContent =
          "✓ время синхронизировано. аномалия +12 минут отпущена — посмотри на часы в правом верхнем углу. загляни в Telegram: Диспетчер скоро выйдет на связь без помех.";
      } else {
        timeOffsetMin = 12;
        tickClock();
        finalStatus.className = "status-box ok";
        finalStatus.textContent =
          "✓ маяк остался гореть. Сектор А сохранён как живая галерея памяти. загляни в Telegram: Диспетчер скоро выйдет на связь без помех.";
      }

      [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
        setTimeout(() => playSoftNote(f, 2.4, 0.08, "sine"), i * 180);
      });
      sendTelemetry(`выбрала финал Части 2: ${choice}`);
    });
  });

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
            showToast("Диспетчер снял блокировку Комнаты Соколова. раздел 05 открыт.");
          } else if (msg.startsWith("FLASH|")) {
            showToast(msg.slice(6).trim());
          } else {
            showToast(msg);
          }
        } catch {}
      };
    } catch {}
  }

  updateProgressUI();
  connectLiveBridge();
  sendTelemetry("вошла в Сектор А (Часть 2)");
})();
