(() => {
  Lab.telemetry("открыла Форум Акта II (forum.html)");
  Lab.setHints([
    "совет для Safari на Mac: все файлы уже подключены внутри страницы — просто нажимай кнопки «открыть в аудио-анализаторе», «исследовать фото» и «HEX-анализатор», ничего скачивать не нужно.",
    "ключ I: открой intercept_01_volkov.wav в аудио-анализаторе и нажми «перевернуть плёнку (REVERSE)», затем нажми Play.",
    "пароль для НИИ «Сфера-9»: открой intercept_02_numbers.wav → вкладка «спектрограф частот» → «1800–5500 Гц».",
    "ключ II: открой фото вышки (tower_night.png) → «исследовать фото» → потяни трекпадом ползунки «контраст» и «насыщенность» почти до максимума и смотри на небо справа от вышки.",
    "ключ III и вход в финал: открой фото коридора (corridor_b.png) → вкладка «метаданные и структура» → нажми «извлечь скрытый документ».",
    "фамилия 1989 года: открой corrupted_dump.bin в HEX-анализаторе и введи маску из строки XOR_MASK (или послушай запись в деле №409 на сайте НИИ)."
  ]);

  // Fourth-wall anomaly: op_02's post displays the user's real Mac time +12 min & addresses their callsign
  const tsEl = document.getElementById("future-ts");
  const anomalyPost = document.querySelector(".post-anomaly .post-body p");
  const opName = Lab.getCallsign();
  if (tsEl) {
    const now = new Date(Date.now() + 12 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    tsEl.textContent = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }
  if (anomalyPost && opName !== "ОПЕРАТОР #2") {
    anomalyPost.textContent = `${opName}, не трать время на открытый реестр. всё, что тебе нужно, уже лежит в файлах выше. три контура и фамилия того, кто заступил на смену в восемьдесят девятом. встретимся в ядре.`;
  }

  document.getElementById("btn-audio-1").addEventListener("click", () => {
    Lab.openAudio({
      name: "intercept_01_volkov.wav",
      src: "audio/intercept_01_volkov.wav",
      reversedSrc: "audio/intercept_01_volkov_rev.wav",
      trackOnReverse: "ev_rev"
    });
  });

  document.getElementById("btn-audio-2").addEventListener("click", () => {
    Lab.openAudio({
      name: "intercept_02_numbers.wav",
      src: "audio/intercept_02_numbers.wav",
      spectrogramSrc: "files/spec_numbers.png"
    });
  });

  document.getElementById("btn-photo-tower").addEventListener("click", () => {
    Lab.openPhoto({
      name: "tower_night.png",
      src: "files/tower_night.png",
      trackOnBoost: "ev_tower",
      metadata: [
        ["Camera", "Zenit-D / ISO 3200"],
        ["ExposureNote", "underexposed_sky_sector_NE (тёмный сектор неба справа от вышки)"],
        ["Resolution", "1280 × 720"]
      ]
    });
  });

  document.getElementById("btn-photo-corridor").addEventListener("click", () => {
    Lab.openPhoto({
      name: "corridor_b.png",
      src: "files/corridor_b.png",
      trackOnExtract: "ev_polyglot",
      metadata: [
        ["Object", "Post-14 / B-Tier Corridor"],
        ["Integrity", "WARNING: trailing bytes detected after IEND"]
      ],
      hiddenArchive: {
        filename: "protocol_409.txt",
        content: `============================================================
НИИ РАДИОФИЗИКИ «СФЕРА-9» // СЕКРЕТНЫЙ ПРОТОКОЛ №409
============================================================
ДАТА: 19.11.2019
ОБЪЕКТ: Пост №14, подземный ярус «Блок-В»

1. При вскрытии аппаратной Поста №14 следов борьбы не обнаружено.
   Гермодверь нижнего яруса была открыта изнутри в 03:14.
2. Зафиксирован феномен «десятилетнего замещения»:
   каждые 10 лет (1989, 1999, 2009, 2019) дежурный инженер исчезает,
   а его речевой профиль начинает транслироваться с опережением +12 мин.
3. Первым пропавшим в 1989 году числится инженер-акустик И. П. Соколов,
   создавший прототип ретранслятора «Эхо-14». Его имя вымарали из реестра.
4. В 2009 году инженер Д. А. Лебедев оставил скрытый аварийный узел
   для полной очистки ядра: core.html
5. КЛЮЧ ТРЕТЬЕГО КОНТУРА: LADOZHSKIY-3`,
        linkHtml: `<a href="core.html" class="lab-btn lab-btn-danger">→ перейти в аварийное ядро Контура-9 (core.html)</a>`
      }
    });
  });

  document.getElementById("btn-hex-dump").addEventListener("click", () => {
    Lab.openHex();
  });
})();
