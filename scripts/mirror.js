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

    function playSequence(notes, intervals, sterile) {
      const totalMs = 1900;
      let t = 0;
      notes.forEach((n, idx) => {
        const delay = t;
        setTimeout(() => {
          if (api.playPianoNote) {
            api.playPianoNote(n, {
              duration: sterile ? 0.35 : 0.95,
              gain: 0.14,
              sustain: !sterile,
              detuneCents: sterile ? 0 : 2,
            });
          } else {
            api.playSoftNote(440, 0.4, 0.08, "triangle");
          }
        }, delay);
        if (idx < intervals.length) {
          t += intervals[idx] * totalMs;
        }
      });
    }

    function renderCards() {
      compareGrid.textContent = "";
      const copyData = window.P14Piano
        ? window.P14Piano.buildCopyVersion(api.state.improvNotes)
        : { real: ["A4", "C5", "E5", "D5", "B4"], copy: ["A4", "C5", "E5", "E5", "B4"], origNote: "D5", alteredNote: "E5" };
      const realIntervals = Array.isArray(api.state.rhythm) && api.state.rhythm.length === 4
        ? api.state.rhythm
        : [0.22, 0.31, 0.19, 0.28];
      const sterileIntervals = [0.25, 0.25, 0.25, 0.25];
      const fmtNotes = (arr) => arr.map((n) => n.replace("#", "♯")).join(" – ");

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
          title: "2. Акустический след и импровизация",
          real: `твоя фраза: ${fmtNotes(copyData.real)} • ${formatRhythmDiff()}`,
          copy: `фраза Дубля 02: ${fmtNotes(copyData.copy)} • ровный метроном 0.25 / 0.25 / 0.25 / 0.25 (выправил 4-ю ноту и стёр живые паузы)`,
          isDiff: true,
          hasAudio: true,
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
        const card = document.createElement("div");
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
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

        if (item.hasAudio) {
          const audioRow = document.createElement("div");
          audioRow.className = "mirror-audio-row";

          const btnReal = document.createElement("button");
          btnReal.type = "button";
          btnReal.className = "btn btn-teal";
          btnReal.textContent = "▶ твоя живая запись";
          btnReal.addEventListener("click", (e) => {
            e.stopPropagation();
            playSequence(copyData.real, realIntervals, false);
          });

          const btnCopy = document.createElement("button");
          btnCopy.type = "button";
          btnCopy.className = "btn";
          btnCopy.textContent = "▶ запись «Дубля 02»";
          btnCopy.addEventListener("click", (e) => {
            e.stopPropagation();
            playSequence(copyData.copy, sterileIntervals, true);
          });

          audioRow.append(btnReal, btnCopy);
          card.appendChild(audioRow);
        }

        const selectCard = () => {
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
            if (api.playPianoNote) {
              api.playPianoNote("A4", { duration: 1.2, gain: 0.13 });
              setTimeout(() => api.playPianoNote("E5", { duration: 1.5, gain: 0.13 }), 200);
            } else {
              api.playSoftNote(329.63, 1.0, 0.08, "sine");
              setTimeout(() => api.playSoftNote(440.0, 1.4, 0.08, "sine"), 200);
            }
            api.sendTelemetry("нашла расхождение на Чужом рабочем столе (копия не умеет импровизировать, IMP-89)");
          } else {
            if (statusBox) {
              statusBox.className = "status-box warn";
              statusBox.textContent =
                "здесь копия повторила тебя один в один. ищи строчку, где «Дубль 02» стал слишком идеальным.";
            }
          }
        };

        card.addEventListener("click", selectCard);
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectCard();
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
