/* Модуль: Обратная экспозиция (совмещение двух негативов 1989 года с окнами игрока) */
(function () {
  "use strict";

  function initNegative(api) {
    const canvas = document.getElementById("negative-canvas");
    const shiftSlider = document.getElementById("neg-shift-slider");
    const tiltSlider = document.getElementById("neg-tilt-slider");
    const alignPill = document.getElementById("neg-align-pill");
    const statusBox = document.getElementById("negative-status");
    const flipBtn = document.getElementById("neg-flip-btn");
    const backCard = document.getElementById("neg-back-card");
    if (!canvas || !shiftSlider || !tiltSlider) return;

    const ctx = canvas.getContext("2d");
    const TARGET_SHIFT = 0;
    const TARGET_TILT = 0;

    let shiftX = Number(shiftSlider.value);
    let tiltDeg = Number(tiltSlider.value);
    let showingBack = false;

    function getChosenWindows() {
      const w = api.state.windows;
      return Array.isArray(w) && w.length === 3 ? w : [];
    }

    function isAligned() {
      return Math.abs(shiftX - TARGET_SHIFT) <= 6 && Math.abs(tiltDeg - TARGET_TILT) <= 1.2;
    }

    function drawCoastline(c, w, h, offsetX, angleDeg, strokeColor, fillColor, showWindows, revealed) {
      c.save();
      c.translate(w / 2 + offsetX, h / 2);
      c.rotate((angleDeg * Math.PI) / 180);
      c.translate(-w / 2, -h / 2);

      // Линия горизонта и берег Белого озера
      c.strokeStyle = strokeColor;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, h * 0.62);
      for (let x = 0; x <= w; x += 22) {
        const y = h * 0.62 - Math.sin(x * 0.015) * 14 - Math.cos(x * 0.043) * 7;
        c.lineTo(x, y);
      }
      c.stroke();

      // Силуэт здания Поста №14 (фасад с 9 окнами 3x3)
      const bx = w * 0.56;
      const by = h * 0.28;
      const bw = 156;
      const bh = 132;

      c.fillStyle = fillColor;
      c.strokeStyle = strokeColor;
      c.lineWidth = 1.6;
      c.fillRect(bx, by, bw, bh);
      c.strokeRect(bx, by, bw, bh);

      // Крыша и антенна
      c.beginPath();
      c.moveTo(bx - 10, by);
      c.lineTo(bx + bw / 2, by - 26);
      c.lineTo(bx + bw + 10, by);
      c.closePath();
      c.fill();
      c.stroke();

      c.beginPath();
      c.moveTo(bx + bw / 2, by - 26);
      c.lineTo(bx + bw / 2, by - 58);
      c.stroke();

      // 9 окон (3x3)
      if (showWindows) {
        const chosen = getChosenWindows();
        for (let i = 0; i < 9; i++) {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const wx = bx + 22 + col * 42;
          const wy = by + 18 + row * 36;
          const isLit = chosen.includes(i);

          if (isLit && revealed) {
            c.fillStyle = "rgba(255, 206, 118, 0.96)";
            c.shadowColor = "rgba(255, 194, 92, 0.85)";
            c.shadowBlur = 16;
          } else {
            c.fillStyle = "rgba(18, 24, 32, 0.65)";
            c.shadowBlur = 0;
          }
          c.fillRect(wx, wy, 26, 22);
          c.shadowBlur = 0;
          c.strokeStyle = "rgba(234, 227, 210, 0.28)";
          c.lineWidth = 1;
          c.strokeRect(wx, wy, 26, 22);
        }
      }

      // Силуэт маяка слева для ориентира совмещения
      c.beginPath();
      c.moveTo(158, h * 0.61);
      c.lineTo(170, 120);
      c.lineTo(182, 120);
      c.lineTo(194, h * 0.61);
      c.closePath();
      c.stroke();

      c.restore();
    }

    function render() {
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const aligned = isAligned() || api.state.negative;

      ctx.clearRect(0, 0, w, h);

      // Фон: негатив до совмещения, тёплый проявленный снимок 1989 после
      if (aligned) {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, "#1c1a17");
        bg.addColorStop(0.62, "#2f2820");
        bg.addColorStop(1, "#141210");
        ctx.fillStyle = bg;
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, "#0b1116");
        bg.addColorStop(1, "#131c24");
        ctx.fillStyle = bg;
      }
      ctx.fillRect(0, 0, w, h);

      // Перфорация фотоплёнки сверху и снизу
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      for (let x = 18; x < w - 12; x += 38) {
        ctx.fillRect(x, 8, 16, 10);
        ctx.fillRect(x, h - 18, 16, 10);
      }

      // Негатив А (фиксированный, 1989)
      drawCoastline(
        ctx,
        w,
        h,
        0,
        0,
        aligned ? "rgba(234, 214, 178, 0.72)" : "rgba(94, 168, 160, 0.55)",
        aligned ? "rgba(38, 32, 26, 0.85)" : "rgba(18, 28, 36, 0.45)",
        true,
        aligned
      );

      // Негатив Б (подвижный, совмещается пользователем)
      if (!aligned) {
        drawCoastline(
          ctx,
          w,
          h,
          shiftX,
          tiltDeg,
          "rgba(216, 155, 72, 0.68)",
          "rgba(42, 32, 18, 0.25)",
          false,
          false
        );
      }

      // Маркировка плёнки
      ctx.fillStyle = aligned ? "rgba(240, 210, 156, 0.85)" : "rgba(152, 146, 133, 0.7)";
      ctx.font = '12px "SF Mono", monospace';
      ctx.fillText("ПЛЁНКА СВЕМА-64 // ПОСТ №14 // НОЯБРЬ 1989", 24, 38);
      if (aligned) {
        ctx.fillStyle = "rgba(255, 214, 140, 0.92)";
        ctx.fillText("ЭКСПОЗИЦИЯ СОВПАЛА • ГОРЯТ ТЕ ЖЕ 3 ОКНА", 24, h - 44);
        ctx.fillStyle = "rgba(240, 210, 156, 0.76)";
        ctx.fillText("КАДР 14-05 // СЕРИЯ 13-08", 24, h - 26);
      }
    }

    function updateStatus() {
      const aligned = isAligned() || api.state.negative;
      if (alignPill) {
        alignPill.classList.toggle("locked", aligned);
        alignPill.textContent = aligned
          ? "совмещение: 100% (проявлено)"
          : `сдвиг: ${shiftX > 0 ? "+" : ""}${shiftX}px • наклон: ${tiltDeg.toFixed(1)}°`;
      }
      if (flipBtn) flipBtn.disabled = !aligned;

      if (aligned && api.canOpen("negative") && !api.state.negative) {
        api.state.negative = true;
        shiftSlider.value = "0";
        tiltSlider.value = "0";
        shiftX = tiltDeg = 0;
        shiftSlider.disabled = tiltSlider.disabled = true;
        render();
        api.saveState();
        api.updateProgressUI();
        api.playSoftNote(392.0, 1.3, 0.08, "sine");
        setTimeout(() => api.playSoftNote(493.88, 1.5, 0.08, "sine"), 180);

        const winHuman = getChosenWindows().map((i) => i + 1).join(", ");
        if (statusBox) {
          statusBox.className = "status-box ok";
          statusBox.textContent =
            `✓ негативы совпали! на снимке 1989 года горят твои окна (${winHuman}). переверни фото, чтобы прочесть штамп на обороте.`;
        }
      }
    }

    const onShift = () => {
      if (!api.canOpen("negative") || api.state.negative) return;
      shiftX = Number(shiftSlider.value);
      render();
      updateStatus();
    };
    const onTilt = () => {
      if (!api.canOpen("negative") || api.state.negative) return;
      tiltDeg = Number(tiltSlider.value);
      render();
      updateStatus();
    };
    shiftSlider.addEventListener("input", onShift);
    shiftSlider.addEventListener("change", onShift);
    tiltSlider.addEventListener("input", onTilt);
    tiltSlider.addEventListener("change", onTilt);

    if (flipBtn && backCard) {
      flipBtn.addEventListener("click", () => {
        if (!api.state.negative) return;
        showingBack = !showingBack;
        backCard.classList.toggle("visible", showingBack);
        flipBtn.textContent = showingBack ? "показать лицевую сторону" : "перевернуть снимок (оборот)";
        if (showingBack && statusBox) statusBox.textContent = "✓ оригинал не должен был запомнить эти окна. Передай DUBL-02 боту, затем проверь катушку.";
      });
    }

    if (api.state.negative) {
      shiftSlider.value = "0";
      tiltSlider.value = "0";
      shiftX = 0;
      tiltDeg = 0;
      shiftSlider.disabled = tiltSlider.disabled = true;
      if (flipBtn) flipBtn.disabled = false;
      if (statusBox) {
        statusBox.className = "status-box ok";
        statusBox.textContent =
          "✓ обратная экспозиция проявлена. на обороте штамп «Второй оператор вышел на связь» (код: DUBL-02).";
      }
    }

    render();
    updateStatus();

    return { render };
  }

  window.P14Negative = { init: initNegative };
})();
