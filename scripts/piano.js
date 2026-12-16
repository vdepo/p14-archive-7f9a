/* Модуль: Пианино «Красный Октябрь» (C4–E5), нотный стан SVG и пасхалки для пианиста */
(function () {
  "use strict";

  const KEYS = [
    { note: "C4", pc: "C", ru: "до", freq: 261.63, black: false, kbd: "a" },
    { note: "C#4", pc: "C#", ru: "до♯", freq: 277.18, black: true, afterWhite: 0, kbd: "w" },
    { note: "D4", pc: "D", ru: "ре", freq: 293.66, black: false, kbd: "s" },
    { note: "D#4", pc: "D#", ru: "ре♯", freq: 311.13, black: true, afterWhite: 1, kbd: "e" },
    { note: "E4", pc: "E", ru: "ми", freq: 329.63, black: false, kbd: "d" },
    { note: "F4", pc: "F", ru: "фа", freq: 349.23, black: false, kbd: "f" },
    { note: "F#4", pc: "F#", ru: "фа♯", freq: 369.99, black: true, afterWhite: 3, kbd: "t" },
    { note: "G4", pc: "G", ru: "соль", freq: 392.00, black: false, kbd: "g" },
    { note: "G#4", pc: "G#", ru: "соль♯", freq: 415.30, black: true, afterWhite: 4, kbd: "y" },
    { note: "A4", pc: "A", ru: "ля", freq: 440.00, black: false, kbd: "h" },
    { note: "A#4", pc: "A#", ru: "ля♯", freq: 466.16, black: true, afterWhite: 5, kbd: "u" },
    { note: "B4", pc: "B", ru: "си", freq: 493.88, black: false, kbd: "j" },
    { note: "C5", pc: "C", ru: "до²", freq: 523.25, black: false, kbd: "k" },
    { note: "C#5", pc: "C#", ru: "до♯²", freq: 554.37, black: true, afterWhite: 7, kbd: "o" },
    { note: "D5", pc: "D", ru: "ре²", freq: 587.33, black: false, kbd: "l" },
    { note: "D#5", pc: "D#", ru: "ре♯²", freq: 622.25, black: true, afterWhite: 8, kbd: "p" },
    { note: "E5", pc: "E", ru: "ми²", freq: 659.25, black: false, kbd: ";" },
  ];

  const KEY_MAP = Object.fromEntries(KEYS.map((k) => [k.note, k]));
  const KBD_MAP = Object.fromEntries(KEYS.map((k) => [k.kbd, k.note]));
  const PHYSICAL_MAP = Object.fromEntries(KEYS.map((k) => [k.kbd === ";" ? "Semicolon" : "Key" + k.kbd.toUpperCase(), k.note]));

  // Гармонический ля-минор: E4 — A4 — B4 — C5 — G#4 — A4
  const TARGET_PHRASE = window.P14Theme.notes;

  // Позиции на скрипичном стане (y в viewBox 420x104; линейки на y=24, 36, 48, 60, 72)
  // Нижняя линейка (y=72) = E4, между 1-2 (66)=F4, 2-я (60)=G4, между 2-3 (54)=A4, 3-я (48)=B4, между 3-4 (42)=C5
  const STAFF_Y = {
    C4: 84,
    "C#4": 84,
    D4: 78,
    "D#4": 78,
    E4: 72,
    F4: 66,
    "F#4": 66,
    G4: 60,
    "G#4": 60,
    A4: 54,
    "A#4": 54,
    B4: 48,
    C5: 42,
    "C#5": 42,
    D5: 36,
    "D#5": 36,
    E5: 30,
  };

  const EASTER_EGGS = [
    {
      id: "fur_elise",
      title: "Бетховен — «К Элизе»",
      pattern: ["E", "D#", "E", "D#", "E", "B"],
      note: "на внутренней крышке пианино «Красный Октябрь» кто-то нацарапал карандашом: «Людвиг бы простил нам эту слегка расстроенную деку».",
    },
    {
      id: "moonlight",
      title: "Бетховен — «Лунная соната»",
      pattern: ["G#", "C#", "E", "G#", "C#", "E"],
      note: "архив Поста №14 узнал первую часть. соколов часто играл её ночью, когда на Белом озере вставал тонкий лёд.",
    },
    {
      id: "moonlight_alt",
      title: "Бетховен — «Лунная соната»",
      pattern: ["C#", "E", "G#", "C#", "E", "G#"],
      note: "архив Поста №14 узнал первую часть. соколов часто играл её ночью, когда на Белом озере вставал тонкий лёд.",
    },
    {
      id: "interstellar",
      title: "Ханс Циммер — «Интерстеллар»",
      pattern: ["A", "E", "B", "E", "C", "E"],
      note: "«время — не прямая, а комната, в которую можно вернуться». стрелки часов на Посту №14 на секунду замерли.",
    },
    {
      id: "dog_waltz",
      title: "«Собачий вальс»",
      pattern: ["D#", "C#", "F#", "D#", "C#", "F#"],
      note: "из динамика послышался тихий смешок диспетчера: «классика музыкальной школы. даже в 1989-м от неё никуда не деться».",
    },
  ];

  // Короткий буфер шума для стука молоточка
  let hammerBuffer = null;
  function getHammerBuffer(ac) {
    if (hammerBuffer && hammerBuffer.sampleRate === ac.sampleRate) return hammerBuffer;
    const len = Math.floor(ac.sampleRate * 0.018);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    hammerBuffer = buf;
    return buf;
  }

  function playPianoNote(getAudio, noteName, opts = {}) {
    const info = KEY_MAP[noteName] || KEY_MAP[noteName + "4"] || KEY_MAP.A4;
    const freq = info.freq;
    const sustain = opts.sustain !== false;
    const dur = Math.max(0.26, opts.duration ?? (sustain ? 1.85 : 0.65));
    const vol = Math.max(0.001, opts.gain ?? 0.16);
    const detuneBase = opts.detuneCents ?? 0;

    try {
      const ac = getAudio();
      if (!ac) return;
      const now = Math.max(ac.currentTime, opts.at ?? ac.currentTime);

      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(vol, now + 0.009);
      master.gain.exponentialRampToValueAtTime(vol * 0.34, now + 0.24);
      master.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Math.min(4200, freq * 6.5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.9), now + Math.min(0.75, dur * 0.6));

      filter.connect(master);
      master.connect(ac.destination);

      // 1. Основной тон (тёплый triangle + лёгкий винтажный детюн)
      const o1 = ac.createOscillator();
      const g1 = ac.createGain();
      o1.type = "triangle";
      o1.frequency.setValueAtTime(freq, now);
      o1.detune.setValueAtTime(detuneBase + 1.4, now);
      g1.gain.setValueAtTime(0.72, now);
      o1.connect(g1);
      g1.connect(filter);

      // 2. Вторая струна (эффект двойного хора фортепиано)
      const o1b = ac.createOscillator();
      const g1b = ac.createGain();
      o1b.type = "sine";
      o1b.frequency.setValueAtTime(freq, now);
      o1b.detune.setValueAtTime(detuneBase - 2.1, now);
      g1b.gain.setValueAtTime(0.45, now);
      o1b.connect(g1b);
      g1b.connect(filter);

      // 3. Обертон ×2 (октава выше, быстрее затухает)
      const o2 = ac.createOscillator();
      const g2 = ac.createGain();
      o2.type = "sine";
      o2.frequency.setValueAtTime(freq * 2, now);
      o2.detune.setValueAtTime(detuneBase + 2.8, now);
      g2.gain.setValueAtTime(0.24, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.6, dur * 0.5));
      o2.connect(g2);
      g2.connect(filter);

      // 4. Обертон ×3 (лёгкая звонкость струны при атаке)
      const o3 = ac.createOscillator();
      const g3 = ac.createGain();
      o3.type = "sine";
      o3.frequency.setValueAtTime(freq * 3, now);
      g3.gain.setValueAtTime(0.08, now);
      g3.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
      o3.connect(g3);
      g3.connect(filter);

      // 5. Мягкий молоточковый щелчок
      const noise = ac.createBufferSource();
      noise.buffer = getHammerBuffer(ac);
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(950, now);
      bp.Q.setValueAtTime(1.4, now);
      const ng = ac.createGain();
      ng.gain.setValueAtTime(vol * 0.28, now);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(ac.destination);

      o1.start(now);
      o1b.start(now);
      o2.start(now);
      o3.start(now);
      noise.start(now);

      const stopAt = now + dur + 0.04;
      o1.stop(stopAt);
      o1b.stop(stopAt);
      o2.stop(stopAt);
      o3.stop(stopAt);
      noise.stop(now + 0.025);
      return () => {
        master.disconnect();
        ng.disconnect();
        for (const source of [o1, o1b, o2, o3, noise]) {
          try { source.stop(); } catch { /* an already finished note */ }
        }
      };
    } catch (_) {
      // Без звука продолжаем без сбоя
    }
  }

  function renderStaffSVG(container, notes, activeIdx = -1, showLetters = false) {
    if (!container) return;
    const ns = "http://www.w3.org/2000/svg";
    container.textContent = "";

    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 440 104");
    svg.setAttribute("class", "staff-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", showLetters ? "Нотный стан: " + notes.join(" – ") : "Нотный стан со скрипичным ключом");

    // 5 линеек стана
    [24, 36, 48, 60, 72].forEach((y) => {
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", "16");
      line.setAttribute("x2", "424");
      line.setAttribute("y1", String(y));
      line.setAttribute("y2", String(y));
      line.setAttribute("class", "staff-line");
      svg.appendChild(line);
    });

    // Скрипичный ключ (типографский глиф; темп свободный)
    const clef = document.createElementNS(ns, "text");
    clef.setAttribute("x", "22");
    clef.setAttribute("y", "69");
    clef.setAttribute("class", "staff-clef");
    clef.textContent = "𝄞";
    svg.appendChild(clef);

    // Тактовая черта в конце (двойная)
    const bar1 = document.createElementNS(ns, "line");
    bar1.setAttribute("x1", "416");
    bar1.setAttribute("x2", "416");
    bar1.setAttribute("y1", "24");
    bar1.setAttribute("y2", "72");
    bar1.setAttribute("class", "staff-line");
    svg.appendChild(bar1);

    const bar2 = document.createElementNS(ns, "line");
    bar2.setAttribute("x1", "422");
    bar2.setAttribute("x2", "422");
    bar2.setAttribute("y1", "24");
    bar2.setAttribute("y2", "72");
    bar2.setAttribute("class", "staff-bar-thick");
    svg.appendChild(bar2);

    // Ноты
    const startX = 96;
    const stepX = 52;
    notes.forEach((n, idx) => {
      const x = startX + idx * stepX;
      const y = STAFF_Y[n] ?? 54;
      const isSharp = n.includes("#");
      const isActive = idx === activeIdx;

      const g = document.createElementNS(ns, "g");
      g.setAttribute("class", "staff-note" + (isActive ? " active" : ""));

      // Добавочная линейка для C4
      if (y >= 84) {
        const ledger = document.createElementNS(ns, "line");
        ledger.setAttribute("x1", String(x - 11));
        ledger.setAttribute("x2", String(x + 11));
        ledger.setAttribute("y1", "84");
        ledger.setAttribute("y2", "84");
        ledger.setAttribute("class", "staff-line");
        g.appendChild(ledger);
      }

      // Знак диеза перед нотой
      if (isSharp) {
        const sharp = document.createElementNS(ns, "text");
        sharp.setAttribute("x", String(x - 19));
        sharp.setAttribute("y", String(y + 5));
        sharp.setAttribute("class", "staff-accidental");
        sharp.textContent = "♯";
        g.appendChild(sharp);
      }

      // Головка ноты (слегка наклонённый овал)
      const head = document.createElementNS(ns, "ellipse");
      head.setAttribute("cx", String(x));
      head.setAttribute("cy", String(y));
      head.setAttribute("rx", "7.2");
      head.setAttribute("ry", "5.2");
      head.setAttribute("transform", `rotate(-18 ${x} ${y})`);
      head.setAttribute("class", "staff-note-head");
      g.appendChild(head);

      // Штиль (вниз для B4 и выше, вверх для ниже B4)
      const stemDown = y <= 48;
      const stem = document.createElementNS(ns, "line");
      const sx = stemDown ? x - 6.4 : x + 6.4;
      stem.setAttribute("x1", String(sx));
      stem.setAttribute("x2", String(sx));
      stem.setAttribute("y1", String(y));
      stem.setAttribute("y2", String(stemDown ? y + 30 : y - 30));
      stem.setAttribute("class", "staff-stem");
      g.appendChild(stem);

      // Подпись буквой (только если игрок сам включил подсказку)
      if (showLetters) {
        const lbl = document.createElementNS(ns, "text");
        lbl.setAttribute("x", String(x));
        lbl.setAttribute("y", "96");
        lbl.setAttribute("text-anchor", "middle");
        lbl.setAttribute("class", "staff-letter");
        lbl.textContent = n.replace(/[0-9]/g, "").replace("#", "♯");
        g.appendChild(lbl);
      }

      svg.appendChild(g);
    });

    container.appendChild(svg);
  }

  function buildCopyVersion(playerNotes) {
    if (!Array.isArray(playerNotes) || playerNotes.length !== 5 ||
        !playerNotes.every((n) => Object.prototype.hasOwnProperty.call(KEY_MAP, n))) return null;
    const base = [...playerNotes];
    // Дубль 02 «исправляет» 4-ю ноту (индекс 3) на соседнюю академическую ступень
    const whites = KEYS.filter((k) => !k.black).map((k) => k.note);
    const orig = base[3];
    const idx = whites.indexOf(orig);
    let altered;
    if (idx >= 0) {
      altered = whites[idx === whites.length - 1 ? idx - 1 : idx + 1];
    } else {
      // Если была чёрная клавиша — «выпрямляет» в ближайшую белую
      altered = orig.replace("#", "");
    }
    const copy = [...base];
    copy[3] = altered;
    return { real: base, copy, changedIndex: 3, origNote: orig, alteredNote: altered };
  }

  function initPiano(opts) {
    const {
      container,
      getAudio,
      ensureAudio,
      onNotePress,
      onEasterEgg,
      isKeyboardActive,
    } = opts;
    if (!container) return null;

    let sustain = true;
    const keyEls = {};
    const pcHistory = [];
    const triggeredEggs = new Set();
    const flashes = new WeakMap();

    // Построение реалистичной клавиатуры: 10 белых клавиш + 7 чёрных
    container.textContent = "";
    const whiteWrap = document.createElement("div");
    whiteWrap.className = "piano-whites";

    const whites = KEYS.filter((k) => !k.black);
    const blacks = KEYS.filter((k) => k.black);

    whites.forEach((k) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "piano-key white";
      btn.dataset.note = k.note;
      btn.setAttribute("aria-label", `${k.note} (${k.ru})`);

      const lbl = document.createElement("span");
      lbl.className = "pk-label";
      lbl.textContent = k.note.replace("4", "").replace("5", "²");

      const kbd = document.createElement("span");
      kbd.className = "pk-kbd";
      kbd.textContent = k.kbd.toUpperCase();

      btn.append(lbl, kbd);
      whiteWrap.appendChild(btn);
      keyEls[k.note] = btn;
    });

    const blackWrap = document.createElement("div");
    blackWrap.className = "piano-blacks";

    const whiteCount = whites.length;
    blacks.forEach((k) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "piano-key black";
      btn.dataset.note = k.note;
      btn.setAttribute("aria-label", `${k.note} (${k.ru})`);
      // Позиционируем точно на стыке белых клавиш
      const leftPct = ((k.afterWhite + 1) / whiteCount) * 100;
      btn.style.left = `${leftPct}%`;

      const lbl = document.createElement("span");
      lbl.className = "pk-label";
      lbl.textContent = k.pc.replace("#", "♯");

      btn.appendChild(lbl);
      blackWrap.appendChild(btn);
      keyEls[k.note] = btn;
    });

    container.append(whiteWrap, blackWrap);

    function flashKey(noteName, cls = "hit", ms = 260) {
      const el = keyEls[noteName];
      if (!el) return;
      const perClass = flashes.get(el) || new Map();
      flashes.set(el, perClass);
      clearTimeout(perClass.get(cls));
      el.classList.add(cls);
      perClass.set(cls, setTimeout(() => { el.classList.remove(cls); perClass.delete(cls); }, ms));
    }

    function checkEasterEggs(pc) {
      pcHistory.push(pc);
      if (pcHistory.length > 18) pcHistory.shift();
      for (const egg of EASTER_EGGS) {
        if (triggeredEggs.has(egg.id)) continue;
        const len = egg.pattern.length;
        if (pcHistory.length < len) continue;
        const tail = pcHistory.slice(-len);
        if (tail.every((val, i) => val === egg.pattern[i])) {
          triggeredEggs.add(egg.id);
          if (onEasterEgg) onEasterEgg(egg);
          break;
        }
      }
    }

    function triggerNote(noteName) {
      const info = KEY_MAP[noteName];
      if (!info) return;
      if (getAudio()) playPianoNote(getAudio, noteName, { sustain });
      else if (ensureAudio) {
        const startedAt = performance.now();
        void ensureAudio().then((ctx) => {
          if (ctx && performance.now() - startedAt < 400 && (!isKeyboardActive || isKeyboardActive())) {
            playPianoNote(getAudio, noteName, { sustain });
          }
        });
      }
      flashKey(noteName, "pressed", 210);
      checkEasterEggs(info.pc);
      if (onNotePress) onNotePress(info);
    }

    Object.entries(keyEls).forEach(([noteName, btn]) => {
      btn.addEventListener("click", () => triggerNote(noteName));
    });

    window.addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
      if (isKeyboardActive && !isKeyboardActive()) return;
      const noteName = PHYSICAL_MAP[e.code] || KBD_MAP[String(e.key || "").toLowerCase()];
      if (noteName) {
        e.preventDefault();
        triggerNote(noteName);
      }
    });

    return {
      playNote: (noteName, o) => playPianoNote(getAudio, noteName, { sustain, ...o }),
      flashKey,
      setSustain: (val) => { sustain = Boolean(val); },
      getSustain: () => sustain,
      TARGET_PHRASE,
      KEY_MAP,
    };
  }

  window.P14Piano = {
    init: initPiano,
    playNote: playPianoNote,
    renderStaffSVG,
    buildCopyVersion,
    TARGET_PHRASE,
    KEY_MAP,
  };
})();
