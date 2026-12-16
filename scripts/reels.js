/* Модуль: Две катушки (совмещение скорости и сдвига с ритмом игрока -> «Дубль 02 / +12:00») */
(function () {
  "use strict";

  function initReels(api) {
    const canvas = document.getElementById("reels-canvas");
    const speedSlider = document.getElementById("reels-speed-slider");
    const offsetSlider = document.getElementById("reels-offset-slider");
    const speedVal = document.getElementById("reels-speed-val");
    const offsetVal = document.getElementById("reels-offset-val");
    const alignPill = document.getElementById("reels-align-pill");
    const playBtn = document.getElementById("reels-play-btn");
    const statusBox = document.getElementById("reels-status");
    const labelCard = document.getElementById("reels-label-card");
    if (!canvas || !speedSlider || !offsetSlider) return;

    const ctx = canvas.getContext("2d");
    const TRACK_MS = 2400;
    const playback = api.createPlayback();
    let speed = Number(speedSlider.value);
    let offsetMs = Number(offsetSlider.value);
    let playhead = -1;
    let playAnim = null;

    function getPlayerNotes() { return api.state.improvNotes; }
    function getPlayerRhythmNormalized() { return api.state.rhythm; }

    function getBeatPositions(normIntervals, scale, shiftNorm) {
      const pts = [0.12];
      let acc = 0.12;
      normIntervals.forEach((d) => {
        acc += d * 0.72 * scale;
        pts.push(acc);
      });
      return pts.map((p) => p + shiftNorm);
    }

    function isAligned() {
      return Math.abs(speed - 1.0) <= 0.04 && Math.abs(offsetMs) <= 18;
    }

    function render() {
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const aligned = isAligned() || api.state.reels;
      const norm = getPlayerRhythmNormalized();

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#090c10";
      ctx.fillRect(0, 0, w, h);

      // Сетка таймлайна
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 1;
      for (let x = 40; x < w; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      const track1Y = h * 0.34;
      const track2Y = h * 0.70;

      // Линии двух дорожек
      ctx.strokeStyle = "rgba(94, 168, 160, 0.3)";
      ctx.beginPath();
      ctx.moveTo(24, track1Y);
      ctx.lineTo(w - 24, track1Y);
      ctx.stroke();

      ctx.strokeStyle = "rgba(216, 155, 72, 0.3)";
      ctx.beginPath();
      ctx.moveTo(24, track2Y);
      ctx.lineTo(w - 24, track2Y);
      ctx.stroke();

      // Подписи дорожек
      const pNotes = getPlayerNotes();
      ctx.font = '11px "SF Mono", monospace';
      ctx.fillStyle = "#8bc9c1";
      ctx.fillText(`КАТУШКА A // ТВОЯ ФРАЗА (${pNotes.map((n) => n.replace("#", "♯")).join(" – ")})`, 24, 24);
      ctx.fillStyle = aligned ? "#9be6dc" : "#e5b268";
      ctx.fillText(
        aligned ? "КАТУШКА B // ДУБЛЬ 02 (+12:00) — СОВПАДЕНИЕ 100%" : "КАТУШКА B // НЕИЗВЕСТНАЯ ЛЕНТА",
        24,
        h * 0.56
      );

      const basePts = getBeatPositions(norm, 1.0, 0);
      const dubPts = aligned
        ? basePts
        : getBeatPositions(norm, speed, offsetMs / TRACK_MS);

      // Импульсы дорожки A
      basePts.forEach((p, idx) => {
        const x = 24 + p * (w - 48);
        const active = playhead >= 0 && Math.abs(playhead - p) < 0.035;
        ctx.fillStyle = active ? "#ffffff" : "#5ea8a0";
        ctx.fillRect(x - 3, track1Y - (active ? 22 : 16), 6, active ? 44 : 32);
        ctx.font = '10px "SF Mono", monospace';
        ctx.fillStyle = "rgba(234,227,210,0.72)";
        ctx.fillText((pNotes[idx] || String(idx + 1)).replace("#", "♯"), x - 8, track1Y + 28);
      });

      // Импульсы дорожки B
      dubPts.forEach((p) => {
        const x = 24 + p * (w - 48);
        if (x < 12 || x > w - 12) return;
        const active = playhead >= 0 && Math.abs(playhead - p) < 0.035;
        ctx.fillStyle = active ? "#ffffff" : aligned ? "#5ea8a0" : "#d89b48";
        ctx.fillRect(x - 3, track2Y - (active ? 22 : 16), 6, active ? 44 : 32);
      });

      // Вертикальные линии совпадения
      if (aligned) {
        ctx.strokeStyle = "rgba(94, 168, 160, 0.35)";
        ctx.setLineDash([3, 4]);
        basePts.forEach((p) => {
          const x = 24 + p * (w - 48);
          ctx.beginPath();
          ctx.moveTo(x, track1Y - 18);
          ctx.lineTo(x, track2Y + 18);
          ctx.stroke();
        });
        ctx.setLineDash([]);
      }

      // Бегунок воспроизведения
      if (playhead >= 0) {
        const px = 24 + playhead * (w - 48);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, 10);
        ctx.lineTo(px, h - 10);
        ctx.stroke();
      }
    }

    function updateStatus() {
      if (api.canOpen("reels") && isAligned() && !api.state.reels) {
        api.state.reels = true;
        speedSlider.value = "1.00";
        offsetSlider.value = "0";
        speed = 1;
        offsetMs = 0;
        speedSlider.disabled = offsetSlider.disabled = true;
        api.saveState();
        api.updateProgressUI();
        api.playSoftNote(440.0, 1.0, 0.08, "sine");
        if (statusBox) {
          statusBox.className = "status-box ok";
          statusBox.textContent = "✓ узнала свою фразу? На катушке написано «Дубль 02 / +12:00». Передай TAPE-12 боту и открой «05. Журнал памяти».";
        }
        render();
      }
      if (speedVal) speedVal.textContent = `${speed.toFixed(2)}×`;
      if (offsetVal) offsetVal.textContent = `${offsetMs > 0 ? "+" : ""}${offsetMs} мс`;
      const aligned = isAligned() || api.state.reels;

      if (alignPill) {
        alignPill.classList.toggle("locked", aligned);
        alignPill.textContent = aligned ? "метки совпали • ДУБЛЬ 02 / +12:00" : "дорожки расходятся";
      }
      if (labelCard) {
        labelCard.classList.toggle("visible", aligned);
      }

    }

    function stopPlayback() {
      playback.cancel();
      if (playAnim !== null) cancelAnimationFrame(playAnim);
      playAnim = null;
      playhead = -1;
      render();
    }

    function playBothTracks() {
      if (!api.canOpen("reels")) return;
      stopPlayback();
      const pNotes = getPlayerNotes().slice();
      const norm = getPlayerRhythmNormalized().slice();
      const aligned = api.state.reels;
      const beatA = getBeatPositions(norm, 1, 0);
      const beatB = aligned ? beatA : getBeatPositions(norm, speed, offsetMs / TRACK_MS);
      const detune = aligned ? 0 : Math.round((speed - 1) * 320);
      playback.start((audio, _later, track) => {
        const start = audio ? audio.currentTime + 0.045 : performance.now() / 1000;
        function schedule(beat, gain, detuneCents) {
          beat.forEach((p, i) => {
            if (!audio || p < 0 || p > 1.05) return;
            track(api.playPianoNote(pNotes[i], {
              at: start + (p * TRACK_MS) / 1000, duration: 0.55, gain, detuneCents, sustain: false,
            }));
          });
        }
        schedule(beatA, 0.13, 0);
        schedule(beatB, 0.09, detune);
        function step() {
          const now = audio && audio.state === "running" ? audio.currentTime : performance.now() / 1000;
          if (audio && audio.state !== "running") { stopPlayback(); return; }
          playhead = ((now - start) * 1000) / TRACK_MS;
          render();
          if (playhead <= 1.05) playAnim = requestAnimationFrame(step);
          else { playhead = -1; playAnim = null; render(); }
        }
        playAnim = requestAnimationFrame(step);
      });
    }

    speedSlider.addEventListener("input", () => {
      if (!api.canOpen("reels") || api.state.reels) return;
      stopPlayback();
      speed = Number(speedSlider.value);
      render();
      updateStatus();
    });

    offsetSlider.addEventListener("input", () => {
      if (!api.canOpen("reels") || api.state.reels) return;
      stopPlayback();
      offsetMs = Number(offsetSlider.value);
      render();
      updateStatus();
    });

    if (playBtn) {
      playBtn.addEventListener("click", playBothTracks);
    }

    if (api.state.reels) {
      speedSlider.value = "1.00";
      offsetSlider.value = "0";
      speed = 1.0;
      offsetMs = 0;
      speedSlider.disabled = offsetSlider.disabled = true;
      if (statusBox) {
        statusBox.className = "status-box ok";
        statusBox.textContent =
          "✓ катушки совмещены: «Дубль 02 / +12:00» (код: TAPE-12). архив заранее собирает копию следующего разговора.";
      }
    }

    render();
    updateStatus();

    return { render, stopPlayback };
  }

  window.P14Reels = { init: initReels };
})();
