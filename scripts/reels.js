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
    let speed = Number(speedSlider.value) || 1.24;
    let offsetMs = Number(offsetSlider.value) || 120;
    let playhead = -1;
    let playAnim = null;

    function getPlayerNotes() {
      const n = api.state.improvNotes;
      if (Array.isArray(n) && n.length === 5) return n;
      return ["A4", "C5", "E5", "D5", "B4"];
    }

    function getPlayerRhythmNormalized() {
      const r = api.state.rhythm;
      if (Array.isArray(r) && r.length === 4) return r;
      return [0.22, 0.31, 0.19, 0.28];
    }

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
        : getBeatPositions(norm, speed, (offsetMs / 1000) * 0.6);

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

      if (aligned && !api.state.reels) {
        api.state.reels = true;
        api.saveState();
        api.updateProgressUI();
        api.playSoftNote(440.0, 1.0, 0.08, "sine");
        setTimeout(() => api.playSoftNote(554.37, 1.2, 0.08, "sine"), 170);

        if (statusBox) {
          statusBox.className = "status-box ok";
          statusBox.textContent =
            "✓ это твой собственный ритм! на катушке подпись «Дубль 02 / +12:00» — архив готовит следующий разговор на 12 минут вперёд. код: TAPE-12.";
        }
        api.sendTelemetry("совместила две катушки — узнала свой ритм («Дубль 02 / +12:00», TAPE-12)");
      }
    }

    function playBothTracks() {
      if (playAnim) cancelAnimationFrame(playAnim);
      const norm = getPlayerRhythmNormalized();
      const aligned = isAligned() || api.state.reels;
      const basePts = getBeatPositions(norm, 1.0, 0);
      const dubPts = aligned ? basePts : getBeatPositions(norm, speed, (offsetMs / 1000) * 0.6);

      const totalMs = 2400;
      const start = performance.now();
      const pNotes = getPlayerNotes();

      basePts.forEach((p, idx) => {
        setTimeout(() => {
          if (api.playPianoNote) {
            api.playPianoNote(pNotes[idx] || "A4", { duration: 0.75, gain: 0.13, sustain: false });
          } else {
            api.playSoftNote(329.63, 0.22, 0.07, "triangle");
          }
        }, Math.max(0, p * totalMs));
      });
      dubPts.forEach((p, idx) => {
        if (p < 0 || p > 1.05) return;
        setTimeout(() => {
          if (api.playPianoNote) {
            // Пока катушки не совпали — плёнка тянет строй (detune зависит от speed)
            const detune = aligned ? 0 : Math.round((speed - 1.0) * 320);
            api.playPianoNote(pNotes[idx] || "A4", { duration: 0.65, gain: 0.09, sustain: false, detuneCents: detune });
          } else {
            api.playSoftNote(aligned ? 493.88 : 277.18, 0.22, 0.06, "sine");
          }
        }, Math.max(0, p * totalMs));
      });

      function step(now) {
        const elapsed = now - start;
        playhead = elapsed / totalMs;
        render();
        if (playhead <= 1.02) {
          playAnim = requestAnimationFrame(step);
        } else {
          playhead = -1;
          playAnim = null;
          render();
        }
      }
      playAnim = requestAnimationFrame(step);
    }

    speedSlider.addEventListener("input", () => {
      speed = Number(speedSlider.value);
      render();
      updateStatus();
    });

    offsetSlider.addEventListener("input", () => {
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
      if (statusBox) {
        statusBox.className = "status-box ok";
        statusBox.textContent =
          "✓ катушки совмещены: «Дубль 02 / +12:00» (код: TAPE-12). архив заранее собирает копию следующего разговора.";
      }
    }

    render();
    updateStatus();

    return { render };
  }

  window.P14Reels = { init: initReels };
})();
