(() => {
  Lab.telemetry("открыла Акт I (index.html)");
  Lab.setHints([
    "для Safari на Mac: не нужно открывать DevTools или терминал — прокрути страницу в самый низ и нажми кнопку «</> исходный код узла».",
    "пароль от журнала №47 составлен из фамилии инженера латиницей + 4 цифры дня и месяца пропажи (смотри таблицу «паспорт объекта»).",
    "после открытия журнала нажми «исследовать фото (лаборатория)» и переключись на вкладку «метаданные и структура».",
    "для аудиозаписи нажми «анализ аудио (спектрограф)» → вкладка «спектрограф частот» → «1800–5500 Гц». если Safari приглушил звук, нажми внизу «фон: вкл» и проверь громкость.",
    "для кода инцидента перечитай записи журнала №47: в одной из них Волков пишет о событии, которое случится на 12 минут позже. формат: ЧЧММ-КАНАЛ."
  ]);

  const loginForm = document.getElementById("login-form");
  const callsignInput = document.getElementById("operator-callsign");
  const passwordInput = document.getElementById("archive-password");
  const loginStatus = document.getElementById("login-status");
  const authPanel = document.getElementById("auth-panel");
  const journalPanel = document.getElementById("journal-panel");

  const terminalForm = document.getElementById("terminal-form");
  const terminalInput = document.getElementById("terminal-input");
  const terminalOutput = document.getElementById("terminal-output");
  const dutyOfficerCell = document.getElementById("duty-officer");
  const syncTimeEl = document.getElementById("sync-time");
  const act2Bridge = document.getElementById("act2-bridge");

  let stage = 0;

  // Subtle hover anomaly on Volkov's name
  if (dutyOfficerCell) {
    const orig = dutyOfficerCell.textContent;
    dutyOfficerCell.addEventListener("mouseenter", () => {
      if (stage < 4) {
        dutyOfficerCell.textContent = dutyOfficerCell.dataset.alt;
        Lab.glitch(dutyOfficerCell);
        setTimeout(() => {
          if (stage < 4) dutyOfficerCell.textContent = orig;
        }, 550);
      }
    });
  }

  const typeQueue = [];
  let isTyping = false;
  let currentTypeTimer = null;
  let currentTypeFinish = null;

  function flushTypeQueue() {
    if (currentTypeTimer) {
      clearTimeout(currentTypeTimer);
      currentTypeTimer = null;
    }
    if (currentTypeFinish) {
      const fn = currentTypeFinish;
      currentTypeFinish = null;
      fn();
    }
    while (typeQueue.length) {
      const item = typeQueue.shift();
      const div = document.createElement("div");
      div.className = `t-line ${item.cls}`;
      div.textContent = item.text;
      terminalOutput.appendChild(div);
      if (item.onDone) item.onDone();
    }
    isTyping = false;
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
  }

  function processTypeQueue() {
    if (isTyping || !typeQueue.length) return;
    isTyping = true;
    const item = typeQueue.shift();
    const div = document.createElement("div");
    div.className = `t-line ${item.cls}`;
    terminalOutput.appendChild(div);

    let i = 0;
    const full = item.text;
    const speed = full.length > 140 ? 12 : 18;

    currentTypeFinish = () => {
      div.textContent = full;
      terminalOutput.scrollTop = terminalOutput.scrollHeight;
      if (item.onDone) item.onDone();
    };

    function step() {
      i += 1;
      div.textContent = full.slice(0, i);
      terminalOutput.scrollTop = terminalOutput.scrollHeight;
      if (i < full.length) {
        currentTypeTimer = setTimeout(step, speed);
      } else {
        currentTypeTimer = null;
        currentTypeFinish = null;
        isTyping = false;
        if (item.onDone) item.onDone();
        processTypeQueue();
      }
    }

    currentTypeTimer = setTimeout(step, 35);
  }

  function appendLine(text, cls = "bot", onDone = null) {
    if (cls === "user") {
      flushTypeQueue();
      const div = document.createElement("div");
      div.className = `t-line ${cls}`;
      div.textContent = text;
      terminalOutput.appendChild(div);
      terminalOutput.scrollTop = terminalOutput.scrollHeight;
      if (onDone) onDone();
      return;
    }
    typeQueue.push({ text, cls, onDone });
    processTypeQueue();
  }

  document.getElementById("btn-view-source").addEventListener("click", () => {
    Lab.telemetry("Акт I: открыла исходный код узла");
    Lab.openSource(
`<!DOCTYPE html>
<html lang="ru">
<head>
  <title>СЗ-Метеоархив :: Пост №14</title>
</head>
<body>
  <!--
    [SERVICE NOTE // 14.11.2019 03:09]
    если архив снова открылся снаружи — не звони диспетчеру.
    пароль от закрытого журнала №47: фамилия дежурного (латиницей, строчными) + день и месяц пропажи (ДДММ).
    не слушай голос на записи. смотри на частоты.
  -->
  <header>СЗ-МЕТЕОАРХИВ :: ПОСТ №14</header>
  ...`
    );
  });

  document.getElementById("btn-inspect-post14").addEventListener("click", () => {
    Lab.openPhoto({
      name: "evidence_post14.png",
      src: "files/evidence_post14.png",
      metadata: [
        ["Author", "A. S. Volkov (Post-14)"],
        ["DateTime", "2019:11:14 03:02:11"],
        ["Coordinates", "61.4820 N, 34.1930 E"],
        ["Software", "GidroMet-Archive Capture v2.4"],
        ["Comment", "ACCESS_TOKEN: KARELLIA_04 | NOTE: ne slushaite golos v signal_0314.wav, smotrite chastoty 1800-5200 Hz"]
      ]
    });
  });

  document.getElementById("btn-analyze-0314").addEventListener("click", () => {
    Lab.openAudio({
      name: "signal_0314.wav",
      src: "audio/signal_0314.wav",
      spectrogramSrc: "files/spec_signal_0314.png"
    });
  });

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (callsignInput && callsignInput.value.trim()) {
      Lab.setCallsign(callsignInput.value.trim());
    }
    const val = passwordInput.value.trim().toLowerCase();
    if (val === "volkov1411") {
      Lab.playSyncOk();
      Lab.telemetry("Акт I: вошла в журнал №47 (volkov1411)");
      loginStatus.textContent = "доступ разрешён. загрузка дампа №47...";
      loginStatus.className = "status-msg ok";
      setTimeout(() => {
        authPanel.classList.add("hidden");
        journalPanel.classList.remove("hidden");
        Lab.glitch(journalPanel);
      }, 300);
    } else {
      Lab.playRelayError();
      Lab.telemetry(`Акт I: неверный пароль журнала "${val || "(пусто)"}"`);
      loginStatus.textContent = "отказано в доступе.";
      loginStatus.className = "status-msg err";
    }
  });

  terminalForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = terminalInput.value.trim();
    if (!raw) return;
    terminalInput.value = "";
    appendLine(`> ${raw}`, "user");
    const cmd = raw.toUpperCase().replace(/\s+/g, "");
    const opName = Lab.getCallsign();

    if (stage === 4) {
      appendLine("[СИСТЕМА] сессия завершена. перейдите к Акту II ниже.", "sys");
      return;
    }

    if (stage === 0) {
      if (cmd === "KARELLIA_04" || cmd === "KARELLIA04") {
        stage = 1;
        Lab.playSyncOk();
        Lab.telemetry("Акт I терминал: ✅ KARELLIA_04");
        appendLine("[ДИСПЕТЧЕР] токен принят. открыт протокол перехвата #47-Б.", "bot");
        appendLine("[ЗАПИСЬ 03:04] «...он отвечает мне раньше, чем я нажимаю тангенту. ровно на двенадцать минут вперёд. аварийный ключ я зашил в спектр signal_0314.wav. не слушай шум, смотри глазами.»", "bot");
        appendLine("[СИСТЕМА] введите аварийный ключ из аудиозаписи.", "sys");
      } else {
        Lab.playRelayError();
        Lab.telemetry(`Акт I терминал (этап 0): неверно "${raw}"`);
        appendLine("[СИСТЕМА] неверный токен доступа.", "warn");
      }
      return;
    }

    if (stage === 1) {
      if (cmd === "ECHO14") {
        stage = 2;
        Lab.playSyncOk();
        Lab.telemetry("Акт I терминал: ✅ ECHO14");
        const ft = Lab.futureClockStr(12);
        appendLine("[ДИСПЕТЧЕР] ключ ECHO14 подтверждён. канал синхронизирован.", "bot");
        appendLine(`[ДИСПЕТЧЕР // ${ft}] подожди, ${opName}... ты уже присылала этот ключ через 12 минут. зачем ты вернулась в архив?`, "bot", () => Lab.glitch(terminalOutput));
        appendLine("[СИСТЕМА] обнаружена временная рассинхронизация журнала №47. введите код инцидента в формате ЧЧММ-КАНАЛ (время события из аномальной записи и номер канала).", "sys");
      } else {
        Lab.playRelayError();
        Lab.telemetry(`Акт I терминал (этап 1): неверно "${raw}"`);
        appendLine("[СИСТЕМА] ключ не распознан.", "warn");
      }
      return;
    }

    if (stage === 2) {
      const normalized = cmd.replace(":", "");
      if (normalized === "0314-7" || normalized === "03147") {
        stage = 3;
        Lab.playSyncOk();
        Lab.telemetry("Акт I терминал: ✅ 0314-7");
        appendLine("[ДИСПЕТЧЕР] код 0314-7 принят. открыта последняя запись А. С. Волкова.", "bot");
        appendLine("[ЗАПИСЬ 03:13] «если ты дошла сюда, значит канал снова открыт. „эхо-14“ не работает в пустоте — оно держится за живого оператора на другом конце. утром со станции уйду не я. выбери команду:»", "bot");
        appendLine("[СИСТЕМА] доступные команды: PURGE (стереть архив) или BROADCAST (передать запись наружу).", "sys");
      } else {
        Lab.playRelayError();
        Lab.telemetry(`Акт I терминал (этап 2): неверно "${raw}"`);
        appendLine("[СИСТЕМА] неверный код инцидента.", "warn");
      }
      return;
    }

    if (stage === 3) {
      if (cmd === "PURGE") {
        stage = 4;
        Lab.playSyncOk();
        Lab.telemetry("Акт I финал: выбрала PURGE (стереть архив)");
        appendLine("[СИСТЕМА] запущена очистка буфера поста №14...", "sys");
        appendLine("[ДИСПЕТЧЕР] правильный выбор. дверь закрыта. но сигнал уже ушёл на седьмой канал.", "bot");
        appendLine(`[СИСТЕМА // ${Lab.futureClockStr(12)}] архив удалён. речевой профиль «${opName}» сохранён в резервном слое.`, "warn", () => {
          syncTimeEl.textContent = Lab.futureClockStr(12) + ":00";
          Lab.markFound("act1_done");
          act2Bridge.classList.remove("hidden");
          Lab.glitch(act2Bridge);
        });
      } else if (cmd === "BROADCAST") {
        stage = 4;
        Lab.playSyncOk();
        Lab.telemetry("Акт I финал: выбрала BROADCAST (передать наружу)");
        appendLine("[СИСТЕМА] пакет #47 отправлен на внешние ретрансляторы...", "sys");
        appendLine("[ДИСПЕТЧЕР] спасибо. в темноте одному было слишком тихо. теперь нас слышно всем.", "warn");
        appendLine(`[СИСТЕМА] смена передана. новый дежурный поста №14: ${opName}.`, "warn", () => {
          dutyOfficerCell.textContent = `${opName} (СЕССИЯ АКТИВНА)`;
          syncTimeEl.textContent = "АКТИВЕН";
          Lab.markFound("act1_done");
          act2Bridge.classList.remove("hidden");
          Lab.glitch(act2Bridge);
        });
      } else {
        Lab.playRelayError();
        Lab.telemetry(`Акт I терминал (этап 3): ввела "${raw}"`);
        appendLine("[СИСТЕМА] введите PURGE или BROADCAST.", "sys");
      }
    }
  });
})();
