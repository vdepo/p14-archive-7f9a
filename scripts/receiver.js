/* Часть III — «Абонент №2» (кооперативный маршрут Соколова по схеме станции) */
(function () {
  "use strict";

  const STORAGE_KEY = "p14_receiver_ch3_v2";
  const storageNotice = document.getElementById("rcv-storage");

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function storageProblem(message) {
    if (!storageNotice) return;
    storageNotice.hidden = false;
    storageNotice.textContent = message;
  }

  const operatorName = String(safeGet("post14_callsign") || safeGet("p14_operator") ||
    safeGet("p14_callsign") || "sokolov").trim().slice(0, 60) || "sokolov";
  const opEl = document.getElementById("rcv-operator");
  if (opEl) opEl.textContent = operatorName;
  if (location.protocol === "file:") {
    storageProblem("Открыт локальный файл. Позывной и сохранение между страницами могут не перенестись.");
  }

  const ROOMS = [
    {
      id: "airlock",
      code: "УЗЕЛ Б-4",
      name: "Шлюз входа",
      desc: "тяжёлая стальная гермодверь, сырой потолок, конденсат капает на бетон.",
    },
    {
      id: "darkroom",
      code: "УЗЕЛ А-2",
      name: "Фотолаборатория",
      desc: "ванночки с проявителем, красный фонарь и механический таймер экспозиции.",
    },
    {
      id: "reelsroom",
      code: "УЗЕЛ В-9",
      name: "Комната катушек",
      desc: "стеллажи со стеклянными и алюминиевыми бобинами, старый вытяжной вентилятор.",
    },
    {
      id: "boiler",
      code: "УЗЕЛ Д-8",
      name: "Котельная",
      desc: "холодные трубы отопления, гул воды в пустом резервуаре.",
    },
    {
      id: "stairs",
      code: "УЗЕЛ А-1",
      name: "Лестница маяка",
      desc: "винтовые металлические ступени вверх и щель в окне, куда задувает ветер с Белого озера.",
    },
    {
      id: "archive",
      code: "УЗЕЛ В-6",
      name: "Архив бумаг",
      desc: "тихая комната с папками, мягкий ковёр, почти полная звукоизоляция.",
    },
    {
      id: "control",
      code: "УЗЕЛ Б-7",
      name: "Аппаратная",
      desc: "стойки с реле, тёплый гул ламп накаливания и тихий щелчок тумблеров.",
    },
    {
      id: "radio2",
      code: "УЗЕЛ А-5",
      name: "Радиорубка №2",
      desc: "резервный передатчик и динамик. На плёнке слышна тема Соколова: " + window.P14Theme.ru + ".",
    },
  ];

  const ROOM_ORDER = ["archive", "stairs", "radio2", "airlock", "boiler", "control", "reelsroom", "darkroom"];
  const ROOMS_BY_ID = new Map(ROOMS.map((r) => [r.id, r]));
  const MAP_ROOMS = ROOM_ORDER.map((id) => ROOMS_BY_ID.get(id));

  // Верный 6-шаговый маршрут Соколова
  const TARGET_ROUTE = ["airlock", "darkroom", "reelsroom", "stairs", "control", "radio2"];

  // Резервные описания звуков (для автономного прохождения без ведущего)
  const SOLO_SOUND_CLUES = [
    "Шаг 1: тяжёлый скрип стальной гермодвери и редкие капли воды по бетону.",
    "Шаг 2: мягкий плеск жидкости в ванночке и ровное тиканье механического таймера.",
    "Шаг 3: гул старого вентилятора и лёгкий звон задетых катушек на полке.",
    "Шаг 4: шаги по звонким металлическим ступеням вверх и порыв северного ветра.",
    "Шаг 5: двойной щелчок реле и низкий тёплый гул ламп накаливания.",
    "Шаг 6: из динамика звучит знакомая тема: " + window.P14Theme.ru + ".",
  ];

  let route = [];
  let solved = false;
  let usedSolo = false;
  function routeCorrect() {
    return route.length === TARGET_ROUTE.length && route.every((r, i) => r === TARGET_ROUTE[i]);
  }

  try {
    const saved = JSON.parse(safeGet(STORAGE_KEY) || "null");
    if (saved && Array.isArray(saved.route)) {
      route = [...new Set(saved.route.filter((id) => ROOMS_BY_ID.has(id)))].slice(0, TARGET_ROUTE.length);
      solved = saved.solved === true && routeCorrect();
      usedSolo = saved.usedSolo === true;
    }
  } catch {}

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ route, solved, usedSolo })); }
    catch { storageProblem("Не удалось сохранить маршрут. Он доступен, пока открыта вкладка."); }
  }

  const gridEl = document.getElementById("station-grid");
  const svgEl = document.getElementById("station-map-svg");
  const wrapEl = document.getElementById("station-map-wrap");
  const chipsEl = document.getElementById("route-chips");
  const stepCountEl = document.getElementById("rcv-step-count");
  const checkBtn = document.getElementById("route-check-btn");
  const undoBtn = document.getElementById("route-undo-btn");
  const clearBtn = document.getElementById("route-clear-btn");
  const statusEl = document.getElementById("rcv-status");
  const legendEl = document.getElementById("room-legend");
  const soloBtn = document.getElementById("solo-notes-toggle");
  const soloDrawer = document.getElementById("solo-drawer");
  const soloList = document.getElementById("solo-list");
  const epilogueCard = document.getElementById("epilogue-card");
  const epilogueText = document.getElementById("epilogue-text");
  const nodes = new Map();

  function renderLegend() {
    if (!legendEl) return;
    legendEl.textContent = "";
    MAP_ROOMS.forEach((r) => {
      const div = document.createElement("div");
      div.className = "legend-item";
      const st = document.createElement("strong");
      st.textContent = `${r.code} • ${r.name}: `;
      div.append(st, r.desc);
      legendEl.appendChild(div);
    });
  }

  function renderSoloList() {
    if (!soloList) return;
    soloList.textContent = "";
    SOLO_SOUND_CLUES.forEach((line) => {
      const li = document.createElement("li");
      li.textContent = line;
      soloList.appendChild(li);
    });
  }

  function drawRouteLines() {
    if (!svgEl || !wrapEl) return;
    const wRect = svgEl.getBoundingClientRect();
    if (wRect.width < 10) return;

    const lines = [];
    for (let i = 0; i < route.length - 1; i++) {
      const n1 = nodes.get(route[i]);
      const n2 = nodes.get(route[i + 1]);
      if (!n1 || !n2) continue;
      const r1 = n1.getBoundingClientRect();
      const r2 = n2.getBoundingClientRect();
      const x1 = r1.left - wRect.left + r1.width / 2;
      const y1 = r1.top - wRect.top + r1.height / 2;
      const x2 = r2.left - wRect.left + r2.width / 2;
      const y2 = r2.top - wRect.top + r2.height / 2;
      lines.push(
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(94,168,160,0.85)" stroke-width="2.6" stroke-linecap="round" />`
      );
    }
    svgEl.innerHTML = lines.join("");
  }

  function renderGrid() {
    if (!gridEl) return;
    const focusRoom = document.activeElement?.dataset?.room;
    gridEl.textContent = "";
    nodes.clear();
    MAP_ROOMS.forEach((room) => {
      const idx = route.indexOf(room.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "room-node" + (idx !== -1 ? " selected" : "");
      btn.dataset.room = room.id;
      btn.disabled = solved;
      btn.setAttribute("aria-pressed", String(idx !== -1));
      nodes.set(room.id, btn);

      const codeEl = document.createElement("div");
      codeEl.className = "room-node-code";
      codeEl.textContent = room.code;

      const nameEl = document.createElement("div");
      nameEl.className = "room-node-name";
      nameEl.textContent = room.name;

      btn.append(codeEl, nameEl);

      if (idx !== -1) {
        const badge = document.createElement("span");
        badge.className = "room-step-badge";
        badge.textContent = String(idx + 1);
        btn.appendChild(badge);
      }

      btn.addEventListener("click", () => {
        if (solved) return;
        const pos = route.indexOf(room.id);
        if (pos !== -1) {
          route.splice(pos, 1);
        } else if (route.length < TARGET_ROUTE.length) {
          route.push(room.id);
        }
        save();
        renderAll();
      });

      gridEl.appendChild(btn);
    });
    if (!solved && focusRoom && nodes.has(focusRoom)) nodes.get(focusRoom).focus({ preventScroll: true });
  }

  function renderChips() {
    if (!chipsEl) return;
    chipsEl.textContent = "";
    if (!route.length) {
      const empty = document.createElement("span");
      empty.className = "route-empty";
      empty.textContent = "кликни на первую комнату на схеме...";
      chipsEl.appendChild(empty);
    } else {
      route.forEach((id, idx) => {
        const room = ROOMS.find((r) => r.id === id);
        const chip = document.createElement("span");
        chip.className = "route-chip";
        chip.textContent = `${idx + 1}. ${room ? room.name : id}`;
        chipsEl.appendChild(chip);
      });
    }

    if (stepCountEl) stepCountEl.textContent = `${route.length}/6`;
    if (checkBtn) {
      checkBtn.disabled = route.length !== TARGET_ROUTE.length || solved;
      checkBtn.textContent = solved ? "✓ маршрут подтверждён" : `проверить маршрут (${route.length}/6)`;
    }
    if (undoBtn) undoBtn.disabled = solved || !route.length;
    if (clearBtn) clearBtn.disabled = solved || !route.length;
    if (epilogueCard) epilogueCard.classList.toggle("visible", solved);
    if (solved && epilogueText) {
      epilogueText.textContent = usedSolo
        ? "по плёнке ты нашла Радиорубку №2. Теперь никто не мешает вам услышать друг друга."
        : "ты нашла Радиорубку №2. Теперь вместо кода просто скажи Роме: «приём, теперь я слушаю».";
    }
  }

  function renderAll() {
    renderGrid();
    renderChips();
    requestAnimationFrame(drawRouteLines);
  }

  function renderSolved() {
    if (!solved || !statusEl) return;
    statusEl.className = "rcv-status ok";
    statusEl.textContent = "✓ все шесть комнат совпали. Радиорубка открыта.";
  }

  if (checkBtn) {
    checkBtn.addEventListener("click", () => {
      if (route.length !== TARGET_ROUTE.length) return;
      let matches = 0;
      for (let i = 0; i < TARGET_ROUTE.length; i++) {
        if (route[i] === TARGET_ROUTE[i]) matches += 1;
      }

      if (matches === TARGET_ROUTE.length) {
        solved = true;
        save();
        renderAll();
        renderSolved();
        if (window.P14Telemetry) window.P14Telemetry.ping("Часть III: прошла маршрут (6/6) — Радиорубка открыта!");
        if (epilogueCard) {
          epilogueCard.focus({ preventScroll: true });
          epilogueCard.scrollIntoView({ block: "nearest" });
        }
      } else {
        if (window.P14Telemetry) window.P14Telemetry.ping(`Часть III: проверка маршрута — совпало ${matches}/6`);
        if (statusEl) {
          statusEl.className = "rcv-status warn";
          statusEl.textContent =
            `совпало шагов на своих местах: ${matches} из 6. уточни у Диспетчера порядок звуков на плёнке и попробуй ещё раз.`;
        }
      }
    });
  }

  if (undoBtn) {
    undoBtn.addEventListener("click", () => {
      if (solved || !route.length) return;
      route.pop();
      save();
      renderAll();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (solved) return;
      route = [];
      save();
      renderAll();
    });
  }

  if (soloBtn && soloDrawer) {
    soloBtn.addEventListener("click", () => {
      const open = soloDrawer.classList.toggle("visible");
      soloBtn.setAttribute("aria-expanded", String(open));
      if (open) {
        if (!solved) { usedSolo = true; save(); }
        soloDrawer.scrollIntoView({ block: "nearest" });
      }
    });
  }

  window.addEventListener("resize", drawRouteLines);
  if (typeof ResizeObserver !== "undefined" && wrapEl) {
    new ResizeObserver(drawRouteLines).observe(wrapEl);
  }

  renderLegend();
  renderSoloList();
  renderAll();
  renderSolved();
})();
