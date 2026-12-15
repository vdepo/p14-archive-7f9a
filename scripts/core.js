(() => {
  Lab.telemetry("открыла финал — Ядро Контура-9 (core.html)");
  Lab.setHints([
    "открой кнопку «улики» внизу справа — там видно, какие файлы ты уже разобрала, а какие ещё нет.",
    "ключ I: на форуме открой intercept_01_volkov.wav в аудио-анализаторе → «перевернуть плёнку (REVERSE)». можно писать и по-русски, и латиницей.",
    "ключ II: фото вышки (tower_night.png) → «исследовать фото» → контраст и насыщенность вверх.",
    "ключ III: фото коридора (corridor_b.png) → вкладка «метаданные и структура» → «извлечь скрытый документ».",
    "субъект 1989: фамилия первого инженера (в протоколе №409, в HEX-дампе или в деле №409 на сайте НИИ)."
  ]);

  const form = document.getElementById("core-form");
  const status = document.getElementById("core-status");
  const unlockPanel = document.getElementById("unlock-panel");
  const finalPanel = document.getElementById("final-panel");
  const choiceGrid = document.getElementById("choice-grid");
  const endingBox = document.getElementById("ending-box");
  const replayWrap = document.getElementById("replay-wrap");
  const replayBtn = document.getElementById("btn-replay-choice");

  const opName = Lab.getCallsign();
  const ft = Lab.futureClockStr(12);

  const opLine = document.getElementById("final-op-line");
  const voiceLine = document.getElementById("final-voice-line");
  if (opLine) {
    opLine.textContent = `[ЯДРО] активная сессия: ${opName} (синхронизация ${ft}). до фиксации нового цикла осталось 12 минут.`;
  }
  if (voiceLine && opName !== "ОПЕРАТОР #2") {
    voiceLine.textContent = `[ГОЛОС В ЭФИРЕ] «${opName}, ты собрала все куски. теперь реши, что останется на седьмом канале, когда часы дойдут до ${ft}.»`;
  }

  const norm = (s) => s.trim().toUpperCase().replace(/[\s_-]+/g, "");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v1 = norm(document.getElementById("k1").value);
    const v2 = norm(document.getElementById("k2").value);
    const v3 = norm(document.getElementById("k3").value);
    const vs = norm(document.getElementById("subj").value);

    const ok1 = v1 === "VORONA782" || v1 === "ВОРОНА782";
    const ok2 = v2 === "SFERA91" || v2 === "СФЕРА91";
    const ok3 = v3 === "LADOZHSKIY3" || v3 === "ЛАДОЖСКИЙ3";
    const ok4 = vs === "СОКОЛОВ" || vs === "SOKOLOV";

    const passed = [ok1, ok2, ok3, ok4].filter(Boolean).length;

    if (passed === 4) {
      Lab.playSyncOk();
      Lab.telemetry("Ядро: ✅ все 4 ключа подошли! открыт финальный выбор");
      status.textContent = "ДОПУСК УРОВНЯ 4 ПОДТВЕРЖДЁН. ОТКРЫТИЕ ЯДРА...";
      status.className = "core-status ok";
      setTimeout(() => {
        unlockPanel.classList.add("hidden");
        finalPanel.classList.remove("hidden");
        Lab.glitch(finalPanel);
      }, 350);
    } else {
      Lab.playRelayError();
      Lab.telemetry(`Ядро: попытка ввода — совпадений ${passed} из 4`);
      status.textContent = `ОШИБКА ВЕРИФИКАЦИИ: СОВПАДЕНИЙ ${passed} ИЗ 4. ПРОВЕРЬТЕ КЛЮЧИ КОНТУРОВ.`;
      status.className = "core-status err";
    }
  });

  const endings = {
    SEVER: {
      title: "КОНЦОВКА I :: «РАЗРЫВ ЦИКЛА» (ИСТИННАЯ)",
      lines: [
        "[ЯДРО] буферы 1989, 1999, 2009 и 2019 очищены. несущая частота на 7-м канале упала до нуля.",
        "[ЭФИР] в последний момент сквозь тишину слышен спокойный выдох — на этот раз без задержки и без искажений.",
        "[СИСТЕМА] вышка Поста №14 обесточена. красный маяк в Карелии погас впервые за семь лет."
      ]
    },
    MERGE: {
      title: "КОНЦОВКА II :: «НОВЫЙ ГОЛОС»",
      lines: [
        `[ЯДРО] синхронизация завершена. профиль «${opName}» записан поверх слепка 2019 года.`,
        `[ЭФИР] ровно в ${ft} на форуме «Радиосканер-СЗ» появится новое сообщение от твоего имени — ты сама ещё не знаешь, что напишешь.`,
        "[СИСТЕМА] следующая смена назначена на 14.11.2036."
      ]
    },
    COLLAPSE: {
      title: "КОНЦОВКА III :: «МЁРТВАЯ ЗОНА»",
      lines: [
        "[ЯДРО] перегрузка генератора Блока-В. потеря телеметрии...",
        "[СВОДКА] утром в 40 км от ближайшего посёлка сейсмодатчики зафиксировали локальный провал грунта под заброшенной метеовышкой.",
        "[ПРИМЕЧАНИЕ] на 7-м канале теперь только белый шум. но ровно в 03:14 кто-то трижды стучит по металлу из-под земли."
      ]
    }
  };

  let endingTimer = null;

  function stopEndingTypewriter() {
    if (endingTimer) {
      clearTimeout(endingTimer);
      endingTimer = null;
    }
  }

  function typeEnding(data) {
    stopEndingTypewriter();
    endingBox.innerHTML = "";
    const titleEl = document.createElement("strong");
    endingBox.appendChild(titleEl);
    endingBox.appendChild(document.createElement("br"));
    endingBox.appendChild(document.createElement("br"));

    const queue = [{ el: titleEl, text: data.title, speed: 20 }];
    data.lines.forEach((line, idx) => {
      const span = document.createElement("span");
      endingBox.appendChild(span);
      if (idx < data.lines.length - 1) {
        endingBox.appendChild(document.createElement("br"));
      }
      queue.push({ el: span, text: line, speed: 16 });
    });

    let qIdx = 0;
    let cIdx = 0;

    function tick() {
      if (qIdx >= queue.length) {
        endingTimer = null;
        replayWrap.classList.remove("hidden");
        return;
      }
      const cur = queue[qIdx];
      cIdx += 1;
      cur.el.textContent = cur.text.slice(0, cIdx);
      if (cIdx < cur.text.length) {
        endingTimer = setTimeout(tick, cur.speed);
      } else {
        qIdx += 1;
        cIdx = 0;
        endingTimer = setTimeout(tick, 220);
      }
    }

    endingTimer = setTimeout(tick, 80);
  }

  choiceGrid.addEventListener("click", (e) => {
    const btn = e.target.closest(".choice-btn");
    if (!btn) return;
    const key = btn.dataset.end;
    const data = endings[key];
    if (!data) return;
    Lab.playSyncOk();
    Lab.telemetry(`🏁 ФИНАЛ: выбрала концовку ${key} (${data.title})`);
    choiceGrid.classList.add("hidden");
    replayWrap.classList.add("hidden");
    endingBox.classList.remove("hidden");
    Lab.glitch(endingBox);
    typeEnding(data);
  });

  if (replayBtn) {
    replayBtn.addEventListener("click", () => {
      stopEndingTypewriter();
      endingBox.classList.add("hidden");
      replayWrap.classList.add("hidden");
      choiceGrid.classList.remove("hidden");
    });
  }
})();
