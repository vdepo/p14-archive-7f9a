/* Модуль: Чужой рабочий стол (сравнение реальной сессии Нины и её архивной копии) */
(function () {
  "use strict";

  function initMirror(api) {
    const compareGrid = document.getElementById("mirror-compare-grid");
    const statusBox = document.getElementById("mirror-status");
    const noteCard = document.getElementById("sokolov-improv-note");
    if (!compareGrid) return;

    function formatWindows() {
      const w = api.state.windows;
      const arr = Array.isArray(w) && w.length === 3 ? w : [0, 4, 8];
      return arr.map((i) => `#${i + 1}`).join(", ");
    }

    function formatRhythmDiff() {
      const r = api.state.rhythm;
      if (!Array.isArray(r) || r.length !== 4) {
        return "живые паузы (0.22 / 0.31 / 0.19 / 0.28)";
      }
      return `живые паузы (${r.map((x) => x.toFixed(2)).join(" / ")})`;
    }

    function renderCards() {
      compareGrid.textContent = "";
      const items = [
        {
          id: "windows",
          title: "1. Калибровка окон маяка",
          real: `твоя сессия (${api.operatorName}): окна ${formatWindows()}`,
          copy: `сессия Дубля 02: окна ${formatWindows()} (точное совпадение)`,
          isDiff: false,
        },
        {
          id: "melody",
          title: "2. Акустический след и ритм",
          real: `твоя сессия: ${formatRhythmDiff()}, живые паузы и пробы клавиш`,
          copy: "сессия Дубля 02: только идеальные E–A–B–D без единой ошибки и ровный метроном 0.25 / 0.25 / 0.25 / 0.25",
          isDiff: true,
        },
        {
          id: "clock",
          title: "3. Смещение часов Поста №14",
          real: "твоя сессия: +12 минут (несущая 94.6 МГц)",
          copy: "сессия Дубля 02: +12 минут (несущая 94.6 МГц)",
          isDiff: false,
        },
      ];

      items.forEach((item) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "mirror-card" + (api.state.mirror && item.isDiff ? " solved" : "");
        card.dataset.diffId = item.id;

        const h = document.createElement("div");
        h.className = "mirror-card-title";
        h.textContent = item.title;

        const r1 = document.createElement("div");
        r1.className = "mirror-row real";
        r1.textContent = item.real;

        const r2 = document.createElement("div");
        r2.className = "mirror-row copy";
        r2.textContent = item.copy;

        card.append(h, r1, r2);
        card.addEventListener("click", () => {
          if (item.isDiff) {
            api.state.mirror = true;
            api.saveState();
            api.updateProgressUI();
            renderCards();
            if (noteCard) noteCard.classList.add("visible");
            if (statusBox) {
              statusBox.className = "status-box ok";
              statusBox.textContent =
                "✓ расхождение зафиксировано и перенесено на Доску нитей! открыта скрытая записка Соколова (код: IMP-89).";
            }
            api.playSoftNote(329.63, 1.0, 0.08, "sine");
            setTimeout(() => api.playSoftNote(440.0, 1.4, 0.08, "sine"), 200);
            api.sendTelemetry("нашла расхождение на Чужом рабочем столе (копия не умеет импровизировать, IMP-89)");
          } else {
            if (statusBox) {
              statusBox.className = "status-box warn";
              statusBox.textContent =
                "здесь копия повторила тебя один в один. ищи строчку, где «Дубль 02» стал слишком идеальным.";
            }
          }
        });
        compareGrid.appendChild(card);
      });
    }

    if (api.state.mirror && noteCard) {
      noteCard.classList.add("visible");
      if (statusBox) {
        statusBox.className = "status-box ok";
        statusBox.textContent =
          "✓ расхождение перенесено на Доску нитей (код: IMP-89). копия умеет повторять, но не умеет импровизировать.";
      }
    }

    renderCards();
    return { render: renderCards };
  }

  window.P14Mirror = { init: initMirror };
})();
