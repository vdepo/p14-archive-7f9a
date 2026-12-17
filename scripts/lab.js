window.Lab = (() => {
  let hintsList = [];
  let hintIdx = 0;

  // Procedural Web Audio ambient hum & UI SFX (100% Safari file:// safe, zero external files)
  let audioCtx = null;
  let ambGain = null;
  let ambOn = false;
  let sfxCtx = null;

  function getSfxContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!sfxCtx) sfxCtx = new Ctx();
    if (sfxCtx.state === "suspended") {
      sfxCtx.resume().catch(() => {});
    }
    return sfxCtx;
  }

  // Quiet procedural relay crackle on wrong password / code
  function playRelayError() {
    try {
      const ctx = getSfxContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Short filtered noise burst (mechanical relay click / static)
      const dur = 0.095;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 2.2);
        const snap = i < 180 ? 1.0 : 0.45;
        ch[i] = (Math.random() * 2 - 1) * env * snap;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1150;
      bp.Q.value = 1.4;

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.085, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(bp).connect(ng).connect(ctx.destination);
      noise.start(now);

      // Low muted buzzer thump
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(142, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.14);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 420;

      const og = ctx.createGain();
      og.gain.setValueAtTime(0.045, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(lp).connect(og).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch (_) {}
  }

  // Quiet procedural sync ping on valid password / code
  function playSyncOk() {
    try {
      const ctx = getSfxContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const notes = [
        { freq: 528, start: 0.0, dur: 0.11, gain: 0.042 },
        { freq: 792, start: 0.085, dur: 0.19, gain: 0.048 }
      ];

      notes.forEach(({ freq, start, dur, gain }) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + start);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + start);
        g.gain.linearRampToValueAtTime(gain, now + start + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);

        osc.connect(g).connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      });
    } catch (_) {}
  }

  const BOARD_ITEMS = [
    ["act1_done", "Акт I: расследование архива Поста №14"],
    ["ev_rev", "Акт II: реверс перехвата Волкова (Ключ I)"],
    ["ev_tower", "Акт II: скрытая надпись на фото вышки (Ключ II)"],
    ["ev_polyglot", "Акт II: секретный протокол в фото коридора (Ключ III)"],
    ["ev_nii", "Акт II: закрытое дело №409 в НИИ «Сфера-9»"],
    ["ev_hex", "Акт II: расшифровка бинарного дампа 1989–2026"]
  ];

  function getProgress() {
    try {
      return JSON.parse(localStorage.getItem("post14_progress") || "{}");
    } catch (_) {
      return {};
    }
  }

  const TELEMETRY_URL = "https://smee.io/" + "p14sig7d4k9m2qx9";

  function telemetry(eventText) {
    try {
      if (window.P14Telemetry && typeof window.P14Telemetry.ping === "function") {
        window.P14Telemetry.ping(eventText);
        return;
      }
      if (!location || (location.protocol !== "http:" && location.protocol !== "https:")) return;
      const params = new URLSearchParams({ msg: `[${getCallsign()}] ${eventText}` });
      if (navigator.sendBeacon && navigator.sendBeacon(TELEMETRY_URL, params)) return;
      fetch(TELEMETRY_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: params.toString(),
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
  }

  function markFound(key) {
    let isNew = false;
    try {
      const p = getProgress();
      isNew = !p[key];
      p[key] = true;
      localStorage.setItem("post14_progress", JSON.stringify(p));
    } catch (_) {}
    if (isNew) telemetry(`нашла улику: ${key}`);
    renderBoard();
  }

  function getCallsign() {
    try {
      const v = (localStorage.getItem("post14_callsign") || "").trim();
      return v || "ОПЕРАТОР #2";
    } catch (_) {
      return "ОПЕРАТОР #2";
    }
  }

  function setCallsign(name) {
    try {
      const clean = (name || "").trim().slice(0, 24);
      if (clean) localStorage.setItem("post14_callsign", clean);
    } catch (_) {}
  }

  function futureClockStr(offsetMin = 12) {
    const d = new Date(Date.now() + offsetMin * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function glitch(el) {
    if (!el) return;
    el.classList.remove("glitch-flash");
    void el.offsetWidth;
    el.classList.add("glitch-flash");
  }

  function toggleAmbient() {
    const btn = document.getElementById("lab-amb-btn");
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
      ambGain = audioCtx.createGain();
      ambGain.gain.value = 0.0;
      ambGain.connect(audioCtx.destination);

      // Low 55Hz station transformer drone
      const osc1 = audioCtx.createOscillator();
      osc1.type = "sine";
      osc1.frequency.value = 55;
      const g1 = audioCtx.createGain();
      g1.gain.value = 0.055;
      osc1.connect(g1).connect(ambGain);
      osc1.start();

      // Subtle eerie detuned overtone
      const osc2 = audioCtx.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.value = 110.6;
      const g2 = audioCtx.createGain();
      g2.gain.value = 0.015;
      osc2.connect(g2).connect(ambGain);
      osc2.start();

      // Soft filtered radio room air noise
      const bufSize = audioCtx.sampleRate * 2;
      const nBuf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
      const data = nBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = audioCtx.createBufferSource();
      noise.buffer = nBuf;
      noise.loop = true;
      const filt = audioCtx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = 650;
      filt.Q.value = 1.8;
      const gn = audioCtx.createGain();
      gn.gain.value = 0.022;
      noise.connect(filt).connect(gn).connect(ambGain);
      noise.start();
    }

    if (audioCtx.state === "suspended") audioCtx.resume();
    ambOn = !ambOn;
    ambGain.gain.setTargetAtTime(ambOn ? 1.0 : 0.0, audioCtx.currentTime, 0.25);
    if (btn) {
      btn.textContent = ambOn ? "фон: вкл" : "фон: выкл";
      btn.classList.toggle("active-on", ambOn);
    }
  }

  function renderBoard() {
    const p = getProgress();
    const doneCount = BOARD_ITEMS.filter(([k]) => p[k]).length;
    const btn = document.getElementById("lab-board-btn");
    if (btn) btn.textContent = `улики (${doneCount}/${BOARD_ITEMS.length})`;

    const list = document.getElementById("lab-board-list");
    if (!list) return;
    list.innerHTML = BOARD_ITEMS.map(([k, label]) => {
      const ok = !!p[k];
      return `<li class="lab-board-item ${ok ? "done" : ""}"><span>${ok ? "[✓]" : "[ ]"}</span><span>${label}</span></li>`;
    }).join("");
  }

  function closeFloaters() {
    ["lab-notebook", "lab-hint-toast", "lab-board"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
  }

  function ensureUI() {
    if (document.getElementById("lab-overlay")) return;

    const dock = document.createElement("div");
    dock.className = "lab-dock";
    dock.innerHTML = `
      <button type="button" class="lab-dock-btn" id="lab-amb-btn" title="тихий фон радиорубки (рекомендуется в наушниках)">фон: выкл</button>
      <button type="button" class="lab-dock-btn" id="lab-board-btn">улики (0/6)</button>
      <button type="button" class="lab-dock-btn" id="lab-hint-btn">? подсказка</button>
      <button type="button" class="lab-dock-btn" id="lab-nb-btn">блокнот</button>
    `;
    document.body.appendChild(dock);

    const nb = document.createElement("div");
    nb.id = "lab-notebook";
    nb.className = "lab-panel-float hidden";
    nb.innerHTML = `
      <div class="lab-nb-head">
        <span>блокнот детектива (сохраняется сам)</span>
        <button type="button" class="lab-nb-close" data-close="lab-notebook">×</button>
      </div>
      <textarea id="lab-nb-text" placeholder="записывай сюда пароли, ключи, даты и фамилии..."></textarea>
    `;
    document.body.appendChild(nb);

    const board = document.createElement("div");
    board.id = "lab-board";
    board.className = "lab-panel-float hidden";
    board.innerHTML = `
      <div class="lab-nb-head">
        <span>доска улик // прогресс</span>
        <button type="button" class="lab-nb-close" data-close="lab-board">×</button>
      </div>
      <ul id="lab-board-list" class="lab-board-list"></ul>
    `;
    document.body.appendChild(board);

    const toast = document.createElement("div");
    toast.id = "lab-hint-toast";
    toast.className = "lab-panel-float hidden";
    toast.innerHTML = `
      <div class="lab-nb-head">
        <span id="lab-hint-title">подсказка (macOS / Safari)</span>
        <button type="button" class="lab-nb-close" data-close="lab-hint-toast">×</button>
      </div>
      <div id="lab-hint-body" class="lab-hint-body"></div>
      <div class="lab-hint-foot">
        <span>нажми «? подсказка» ещё раз для следующей</span>
      </div>
    `;
    document.body.appendChild(toast);

    const overlay = document.createElement("div");
    overlay.id = "lab-overlay";
    overlay.className = "lab-overlay hidden";
    overlay.innerHTML = `
      <div class="lab-modal" role="dialog" aria-modal="true">
        <div class="lab-modal-head">
          <span class="lab-modal-title" id="lab-modal-title">лаборатория</span>
          <button type="button" class="lab-nb-close" id="lab-modal-close">×</button>
        </div>
        <div class="lab-modal-body" id="lab-modal-body"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    const nbText = document.getElementById("lab-nb-text");
    try {
      nbText.value = localStorage.getItem("post14_notebook") || "";
      nbText.addEventListener("input", () => {
        localStorage.setItem("post14_notebook", nbText.value);
      });
    } catch (_) {}

    document.getElementById("lab-amb-btn").addEventListener("click", toggleAmbient);

    document.getElementById("lab-nb-btn").addEventListener("click", () => {
      const wasHidden = nb.classList.contains("hidden");
      closeFloaters();
      if (wasHidden) nb.classList.remove("hidden");
    });

    document.getElementById("lab-board-btn").addEventListener("click", () => {
      const wasHidden = board.classList.contains("hidden");
      closeFloaters();
      renderBoard();
      if (wasHidden) board.classList.remove("hidden");
    });

    document.getElementById("lab-hint-btn").addEventListener("click", () => {
      if (!hintsList.length) return;
      closeFloaters();
      const num = hintIdx + 1;
      document.getElementById("lab-hint-title").textContent = `подсказка ${num} из ${hintsList.length}`;
      document.getElementById("lab-hint-body").textContent = hintsList[hintIdx];
      hintIdx = (hintIdx + 1) % hintsList.length;
      toast.classList.remove("hidden");
      telemetry(`открыла подсказку #${num}/${hintsList.length} (${location.pathname.split("/").pop() || "index.html"})`);
    });

    document.querySelectorAll("[data-close]").forEach((b) => {
      b.addEventListener("click", () => {
        const t = document.getElementById(b.dataset.close);
        if (t) t.classList.add("hidden");
      });
    });

    document.getElementById("lab-modal-close").addEventListener("click", closeModal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal();
    });

    renderBoard();
  }

  function closeModal() {
    const overlay = document.getElementById("lab-overlay");
    if (!overlay) return;
    overlay.querySelectorAll("audio").forEach((a) => a.pause());
    overlay.classList.add("hidden");
  }

  function openModal(title, html) {
    ensureUI();
    document.getElementById("lab-modal-title").textContent = title;
    document.getElementById("lab-modal-body").innerHTML = html;
    document.getElementById("lab-overlay").classList.remove("hidden");
  }

  function setHints(list) {
    ensureUI();
    hintsList = list || [];
    hintIdx = 0;
  }

  function openPhoto(opts) {
    const metaRows = (opts.metadata || [])
      .map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`)
      .join("");

    const polyglotBlock = opts.hiddenArchive
      ? `
        <div class="lab-alert-box">
          <strong>[АНАЛИЗ СТРУКТУРЫ]</strong> обнаружены лишние данные после маркера конца PNG (<code>IEND</code>): найден приклеенный ZIP-архив (<code>${opts.hiddenArchive.filename}</code>).
          <div><button type="button" class="lab-btn lab-btn-danger" id="lab-extract-btn">извлечь скрытый документ</button></div>
          <div id="lab-extracted-wrap" class="hidden" style="margin-top:12px;"></div>
        </div>
      `
      : "";

    openModal(
      `инспектор фото :: ${opts.name}`,
      `
        <div class="lab-tabs">
          <button type="button" class="lab-tab active" data-tab="visual">яркость и контраст</button>
          <button type="button" class="lab-tab" data-tab="meta">метаданные и структура</button>
        </div>

        <div class="lab-pane" id="pane-visual">
          <div class="lab-img-stage">
            <img id="lab-photo-img" src="${opts.src}" alt="${opts.name}">
          </div>
          <div class="lab-sliders">
            <label>яркость: <span id="val-b">100%</span>
              <input type="range" id="sl-b" min="50" max="320" value="100">
            </label>
            <label>контраст: <span id="val-c">100%</span>
              <input type="range" id="sl-c" min="50" max="400" value="100">
            </label>
            <label>насыщенность: <span id="val-s">100%</span>
              <input type="range" id="sl-s" min="0" max="500" value="100">
            </label>
          </div>
          <button type="button" class="lab-btn" id="lab-reset-filters">сбросить фильтры</button>
        </div>

        <div class="lab-pane hidden" id="pane-meta">
          <table class="lab-meta-table"><tbody>${metaRows}</tbody></table>
          ${polyglotBlock}
        </div>
      `
    );

    const body = document.getElementById("lab-modal-body");
    body.querySelectorAll(".lab-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        body.querySelectorAll(".lab-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = btn.dataset.tab;
        document.getElementById("pane-visual").classList.toggle("hidden", target !== "visual");
        document.getElementById("pane-meta").classList.toggle("hidden", target !== "meta");
      });
    });

    const img = document.getElementById("lab-photo-img");
    const slB = document.getElementById("sl-b");
    const slC = document.getElementById("sl-c");
    const slS = document.getElementById("sl-s");

    function updateFilter() {
      document.getElementById("val-b").textContent = slB.value + "%";
      document.getElementById("val-c").textContent = slC.value + "%";
      document.getElementById("val-s").textContent = slS.value + "%";
      img.style.filter = `brightness(${slB.value}%) contrast(${slC.value}%) saturate(${slS.value}%)`;
      if (opts.trackOnBoost && Number(slC.value) >= 200 && Number(slS.value) >= 220) {
        markFound(opts.trackOnBoost);
      }
    }
    slB.addEventListener("input", updateFilter);
    slC.addEventListener("input", updateFilter);
    slS.addEventListener("input", updateFilter);

    document.getElementById("lab-reset-filters").addEventListener("click", () => {
      slB.value = 100;
      slC.value = 100;
      slS.value = 100;
      updateFilter();
    });

    if (opts.hiddenArchive) {
      document.getElementById("lab-extract-btn").addEventListener("click", () => {
        const wrap = document.getElementById("lab-extracted-wrap");
        wrap.classList.remove("hidden");
        wrap.innerHTML = `
          <div class="lab-pre">${opts.hiddenArchive.content}</div>
          ${opts.hiddenArchive.linkHtml || ""}
        `;
        if (opts.trackOnExtract) markFound(opts.trackOnExtract);
      });
    }
  }

  function openAudio(opts) {
    openModal(
      `аудио-анализатор :: ${opts.name}`,
      `
        <div class="lab-tabs">
          <button type="button" class="lab-tab active" data-tab="player">плёнка и реверс</button>
          <button type="button" class="lab-tab" data-tab="spec">спектрограф частот</button>
        </div>

        <div class="lab-pane" id="pane-player">
          <div class="lab-audio-box">
            <div id="lab-audio-mode">режим воспроизведения: <strong>обычный (прямой)</strong></div>
            <audio id="lab-audio-el" controls src="${opts.src}"></audio>
            <div>
              <button type="button" class="lab-btn" id="lab-rev-btn">перевернуть плёнку (REVERSE)</button>
            </div>
            <div id="lab-rev-note" style="font-size:12px;color:#8ba0a6;">совет для Safari: если звук тихий, проверь громкость в плеере и значок динамика во вкладке.</div>
          </div>
        </div>

        <div class="lab-pane hidden" id="pane-spec">
          <div class="lab-audio-box">
            <div>выберите диапазон частот для сканирования записи:</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="lab-btn" id="band-low">0–1500 Гц (низкий шум)</button>
              <button type="button" class="lab-btn" id="band-high">1800–5500 Гц (верхний спектр)</button>
            </div>
            <div id="lab-spec-out" class="lab-spec-frame">
              <span style="color:#7b8c90;font-size:12px;">нажмите на диапазон частот выше.</span>
            </div>
          </div>
        </div>
      `
    );

    const body = document.getElementById("lab-modal-body");
    body.querySelectorAll(".lab-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        body.querySelectorAll(".lab-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = btn.dataset.tab;
        document.getElementById("pane-player").classList.toggle("hidden", target !== "player");
        document.getElementById("pane-spec").classList.toggle("hidden", target !== "spec");
      });
    });

    let isReversed = false;
    const audioEl = document.getElementById("lab-audio-el");
    const modeEl = document.getElementById("lab-audio-mode");
    const revNote = document.getElementById("lab-rev-note");

    document.getElementById("lab-rev-btn").addEventListener("click", () => {
      audioEl.pause();
      if (!opts.reversedSrc) {
        revNote.textContent = "при обратном проигрывании этой записи слышен только неразборчивый шум.";
        return;
      }
      isReversed = !isReversed;
      audioEl.src = isReversed ? opts.reversedSrc : opts.src;
      modeEl.innerHTML = isReversed
        ? 'режим воспроизведения: <strong style="color:#ff8585;">ОБРАТНЫЙ (REVERSE)</strong>'
        : "режим воспроизведения: <strong>обычный (прямой)</strong>";
      revNote.textContent = isReversed
        ? "плёнка перевёрнута — нажми play, голос прозвучит в самом начале записи."
        : "возвращён обычный ход плёнки.";
      audioEl.load();
      if (isReversed && opts.trackOnReverse) markFound(opts.trackOnReverse);
    });

    const specOut = document.getElementById("lab-spec-out");
    document.getElementById("band-low").addEventListener("click", () => {
      specOut.innerHTML = `<div style="padding:18px;color:#83979e;font-size:12px;">[0–1500 Гц] зафиксирован только фоновый гул сети (50–60 Гц) и обычная речь.</div>`;
    });
    document.getElementById("band-high").addEventListener("click", () => {
      if (opts.spectrogramSrc) {
        specOut.innerHTML = `<img src="${opts.spectrogramSrc}" alt="Спектрограмма">`;
      } else {
        specOut.innerHTML = `<div style="padding:18px;color:#83979e;font-size:12px;">[1800–5500 Гц] графических аномалий в этой записи не обнаружено.</div>`;
      }
    });
  }

  function openHex() {
    const headerText =
      "SFERA9_TELEMETRY_DUMP_V4.2\nSTATUS=CORRUPTED\nPAYLOAD_OFFSET=128\nXOR_MASK=0x2A\n\n[00000080] 71 79 6C 6F 78 6B 07 13 0A 05 05 0A ... (635 байт зашифрованных данных)";

    const decodedRoster = `[SFERA-9 // РЕЕСТР ЗАМЕЩЕНИЙ ПОСТА №14]
1989-11-14 | И. П. Соколов  | акустик (автор «Эхо-14»)      | статус: ЗАМЕЩЁН
1999-11-14 | М. В. Громов   | радист (попытка поджога)      | статус: ЗАМЕЩЁН
2009-11-14 | Д. А. Лебедев  | программист (оставил бэкдор)  | статус: ЗАМЕЩЁН
2019-11-14 | А. С. Волков   | дежурный инженер              | статус: ЗАМЕЩЁН
2026-12-15 | ${getCallsign()} | активная сессия               | статус: ОЖИДАНИЕ

ПРИМЕЧАНИЕ ЛЕБЕДЕВА (2009): я прошил аварийный выход в core.html. чтобы разорвать петлю, потребуется фамилия того, кто запустил её первым (1989).`;

    openModal(
      "HEX-анализатор :: corrupted_dump.bin",
      `
        <div class="lab-pre">${headerText}</div>
        <form id="lab-hex-form" class="lab-hex-form" autocomplete="off">
          <input type="text" id="lab-xor-in" placeholder="введите XOR-маску из заголовка (например, 0x00)...">
          <button type="submit" class="lab-btn" style="margin-top:0;">декодировать</button>
        </form>
        <div id="lab-hex-out"></div>
      `
    );

    document.getElementById("lab-hex-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("lab-xor-in").value.trim().toUpperCase().replace(/^0X/, "");
      const out = document.getElementById("lab-hex-out");
      if (val === "2A") {
        playSyncOk();
        out.innerHTML = `<div class="lab-pre" style="border-color:#38a169;color:#a7f3d0;">${decodedRoster}</div>`;
        markFound("ev_hex");
      } else {
        playRelayError();
        telemetry(`HEX-дамп: неверная маска "${val || "(пусто)"}"`);
        out.innerHTML = `<div style="color:#ff8585;font-size:12px;">результат нечитаем. посмотри значение после <code>XOR_MASK=</code> в заголовке выше.</div>`;
      }
    });
  }

  function openSource(codeText) {
    openModal(
      "исходный код узла (HTML)",
      `<div class="lab-pre">${codeText.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>`
    );
  }

  return {
    setHints,
    openPhoto,
    openAudio,
    openHex,
    openSource,
    markFound,
    getCallsign,
    setCallsign,
    futureClockStr,
    glitch,
    playRelayError,
    playSyncOk,
    telemetry
  };
})();
