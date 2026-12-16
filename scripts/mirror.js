/* «Чужой стол»: две записи без подписи автора и отдельное решение. */
(function () {
  "use strict";

  function initMirror(api) {
    const grid = document.getElementById("mirror-compare-grid");
    const status = document.getElementById("mirror-status");
    const note = document.getElementById("sokolov-improv-note");
    if (!grid || !status || !note) return null;
    const playback = api.createPlayback();
    let rendered = false;

    function el(tag, label, cls) {
      const n = document.createElement(tag);
      if (label) n.textContent = label;
      if (cls) n.className = cls;
      return n;
    }

    function play(samples, gaps) {
      playback.start((audio, _later, track) => {
        if (!audio) {
          status.textContent = "Звук недоступен. Открой расшифровку под записью.";
          return;
        }
        const start = audio.currentTime + 0.04;
        let t = 0;
        samples.forEach((n, i) => {
          track(api.playPianoNote(n, { at: start + t, duration: 0.6, gain: 0.13 }));
          t += (gaps[i] || 0) * 1.9;
        });
      });
    }

    function reveal() {
      note.classList.add("visible");
      status.className = "status-box ok";
      status.textContent = "✓ расхождение найдено. Код: IMP-89. Передай его боту и открой «07. Доска нитей».";
      if (!document.getElementById("mirror-appendix")) {
        const appendix = el("details", "", "mirror-transcript");
        appendix.id = "mirror-appendix";
        appendix.append(
          el("summary", "вложение: два сообщения"),
          el("p", "ПРОТОКОЛ: КОММУНИСТИЧЕСКИЙ ТЕРМИНАТОР", "mirror-stamp"),
          el("p", "Дубль 02: «и я тебя люблю»."),
          el("p", "Живой оператор: «ия. можно залезть в окно?»")
        );
        note.appendChild(appendix);
      }
    }

    function render() {
      if (!api.canOpen("mirror") || rendered) return;
      const data = window.P14Piano.buildCopyVersion(api.state.improvNotes);
      if (!data) return;
      rendered = true;
      const seed = api.state.windows.reduce((a, n) => a + n, 0);
      const copyIndex = seed % 2;
      const recordings = ["А", "Б"].map((letter, i) => ({
        letter, notes: i === copyIndex ? data.copy : data.real,
        gaps: i === copyIndex ? [0.25, 0.25, 0.25, 0.25] : api.state.rhythm,
      }));
      const choiceButtons = [];
      grid.textContent = "";
      recordings.forEach(({ letter, notes, gaps }, i) => {
        const card = el("section", "", "mirror-card");
        const actions = el("div", "", "mirror-audio-row");
        const playBtn = el("button", "▶ прослушать " + letter, "btn btn-teal");
        playBtn.type = "button";
        playBtn.addEventListener("click", () => play(notes, gaps));
        const choose = el("button", "запись " + letter + " принадлежит архиву", "btn");
        choose.type = "button";
        choose.disabled = api.state.mirror;
        choose.addEventListener("click", () => {
          if (api.state.mirror || !api.canOpen("mirror")) return;
          if (i !== copyIndex) {
            status.className = "status-box warn";
            status.textContent = "В этой записи архив ничего не исправлял. Послушай вторую, вспомни свои паузы и ноты.";
            return;
          }
          api.state.mirror = true;
          api.saveState();
          api.updateProgressUI();
          stopPlayback();
          choiceButtons.forEach((b) => { b.disabled = true; });
          reveal();
          note.scrollIntoView({ block: "nearest" });
        });
        choiceButtons.push(choose);
        actions.append(playBtn, choose);
        const transcript = el("details", "", "mirror-transcript");
        transcript.append(
          el("summary", "расшифровка записи " + letter),
          el("p", "Ноты: " + notes.map((n) => n.replace("#", "♯")).join(" – ")),
          el("p", "Доли пауз: " + gaps.map((g) => g.toFixed(2)).join(" / "))
        );
        card.append(el("h3", "Запись " + letter, "mirror-card-title"), actions, transcript);
        grid.appendChild(card);
      });
      if (api.state.mirror) reveal();
    }

    function stopPlayback() { playback.cancel(); }
    render();
    return { render, stopPlayback };
  }

  window.P14Mirror = { init: initMirror };
})();
