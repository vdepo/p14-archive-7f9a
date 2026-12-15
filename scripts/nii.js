(() => {
  Lab.telemetry("открыла архив НИИ «Сфера-9» (nii.html)");
  Lab.setHints([
    "кодовое слово дела №409 спрятано на форуме: вернись по ссылке «← вернуться на архив форума», открой запись номерной станции (intercept_02_numbers.wav) в аудио-анализаторе и посмотри «спектрограф частот» → «1800–5500 Гц».",
    "после открытия дела №409 прослушай аудиодокумент №409-3 (в Safari нажми Play прямо в плеере) и изучи таблицу цикла 1989–2019."
  ]);

  const form = document.getElementById("case-form");
  const input = document.getElementById("case-key");
  const status = document.getElementById("case-status");
  const lockBox = document.getElementById("case-lock");
  const contentBox = document.getElementById("case-content");

  function norm(s) {
    return s.trim().toUpperCase().replace(/[^A-Z0-9А-ЯЁ]/g, "");
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = norm(input.value);
    const target = [66, 69, 76, 79, 77, 79, 82].map((c) => String.fromCharCode(c)).join("");
    if (val === target) {
      Lab.playSyncOk();
      Lab.telemetry("НИИ: ✅ открыла дело №409 (BELOMOR)");
      status.textContent = "ДОСТУП ПОДТВЕРЖДЁН. РАСШИФРОВКА ДЕЛА №409...";
      status.className = "msg ok";
      Lab.markFound("ev_nii");
      setTimeout(() => {
        lockBox.classList.add("hidden");
        contentBox.classList.remove("hidden");
        Lab.glitch(contentBox);
      }, 300);
    } else {
      Lab.playRelayError();
      Lab.telemetry(`НИИ: неверный код дела №409 "${val || "(пусто)"}"`);
      status.textContent = "ДОСТУП ЗАПРЕЩЁН. НЕВЕРНЫЙ ИДЕНТИФИКАТОР.";
      status.className = "msg err";
    }
  });

  // Interactive Karelia sector radar: clicking Post-14 reveals Lebedev's 2009 note
  const radarTarget = document.getElementById("radar-post14");
  const lebedevNote = document.getElementById("lebedev-note");
  if (radarTarget && lebedevNote) {
    const toggleLebedevNote = () => {
      const opening = lebedevNote.classList.contains("hidden");
      lebedevNote.classList.toggle("hidden");
      if (opening) {
        Lab.playSyncOk();
        Lab.glitch(lebedevNote);
        Lab.telemetry("НИИ: 📡 нашла скрытую заметку Лебедева на радаре");
      }
    };
    radarTarget.addEventListener("click", toggleLebedevNote);
    radarTarget.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleLebedevNote();
      }
    });
  }
})();
