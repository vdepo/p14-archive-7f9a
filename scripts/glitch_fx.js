/* Post 14 — shared visual glitch engine
 * Matches the "glitch" voice preset: ~90% clean UI, periodic mix of sharp
 * RGB/scanline bursts (200-400 ms), smooth signal smearing, and 1-2 char
 * heading swaps. Exposes window.P14Glitch.burst("soft" | "medium" | "heavy").
 */
(function () {
  "use strict";

  if (window.P14Glitch) return;

  const REDUCED_MOTION =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const GLYPHS = ["▓", "▒", "░", "Ø", "∆", "§", "≠", "7", "4", "1", "Ж", "Ф", "¤"];

  let layer = null;
  let ambientTimer = null;
  let clearTimer = null;
  let activeHeadNode = null;
  let activeHeadOriginal = null;
  let headRestoreTimer = null;
  let headEl = null;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(rand(min, max + 1));
  }

  function ensureLayer() {
    if (layer || !document.body) return layer;
    const el = document.createElement("div");
    el.className = "p14-glitch-layer";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
      '<div class="p14-glitch-smear"></div>' +
      '<div class="p14-glitch-scanlines"></div>' +
      '<div class="p14-glitch-tear"></div>' +
      '<div class="p14-glitch-tear p14-glitch-tear--b"></div>' +
      '<div class="p14-glitch-chroma"></div>';
    document.body.appendChild(el);
    layer = el;
    return layer;
  }

  function findHeadingTextNode() {
    const el = document.querySelector("h1, .os-title, .rcv-title");
    if (!el) return null;
    headEl = el;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.trim().length >= 4) {
        return node;
      }
    }
    return null;
  }

  function restoreHeading() {
    clearTimeout(headRestoreTimer);
    headRestoreTimer = null;
    if (activeHeadNode && activeHeadOriginal !== null) {
      activeHeadNode.nodeValue = activeHeadOriginal;
    }
    activeHeadNode = null;
    activeHeadOriginal = null;
    if (headEl) {
      headEl.classList.remove("p14-glitch-head-sharp", "p14-glitch-head-smear");
    }
  }

  function glitchHeading(count, durationMs, style) {
    restoreHeading();
    const node = findHeadingTextNode();
    if (!node || !headEl) return;

    const orig = node.nodeValue;
    const candidates = [];
    for (let i = 0; i < orig.length; i++) {
      if (!/\s/.test(orig[i])) candidates.push(i);
    }
    if (candidates.length < 3) return;

    const chars = orig.split("");
    const swaps = Math.min(count, Math.max(1, Math.floor(candidates.length / 4)));
    for (let s = 0; s < swaps; s++) {
      const idx = candidates[randInt(0, candidates.length - 1)];
      chars[idx] = GLYPHS[randInt(0, GLYPHS.length - 1)];
    }

    activeHeadNode = node;
    activeHeadOriginal = orig;
    node.nodeValue = chars.join("");

    if (style === "sharp") {
      headEl.style.setProperty("--g-hshift", (Math.random() < 0.5 ? -1 : 1) * rand(1.2, 2.6) + "px");
      headEl.classList.add("p14-glitch-head-sharp");
    } else if (style === "smear") {
      headEl.classList.add("p14-glitch-head-smear");
    }

    headRestoreTimer = setTimeout(restoreHeading, durationMs);
  }

  function randomizeVars(el, smearDur) {
    el.style.setProperty("--g-y1", randInt(8, 72) + "%");
    el.style.setProperty("--g-y2", randInt(18, 86) + "%");
    el.style.setProperty("--g-h1", randInt(10, 34) + "px");
    el.style.setProperty("--g-h2", randInt(6, 18) + "px");
    el.style.setProperty("--g-shift", (Math.random() < 0.5 ? -1 : 1) * randInt(4, 12) + "px");
    el.style.setProperty("--g-wave", randInt(25, 70) + "%");
    if (smearDur) el.style.setProperty("--g-smear-dur", smearDur + "ms");
  }

  function clearClasses() {
    if (!layer) return;
    layer.classList.remove("is-sharp", "is-smear", "is-heavy");
  }

  function triggerSharp(durationMs, swapChars) {
    const el = ensureLayer();
    if (!el || REDUCED_MOTION) return;
    clearTimeout(clearTimer);
    clearClasses();
    randomizeVars(el);
    el.classList.add("is-sharp");
    if (swapChars > 0) glitchHeading(swapChars, Math.min(durationMs, 320), "sharp");
    clearTimer = setTimeout(clearClasses, durationMs);
  }

  function triggerSmear(durationMs, swapChars) {
    const el = ensureLayer();
    if (!el || REDUCED_MOTION) return;
    clearTimeout(clearTimer);
    clearClasses();
    randomizeVars(el, durationMs);
    el.classList.add("is-smear");
    if (swapChars > 0) glitchHeading(swapChars, Math.min(durationMs * 0.45, 360), "smear");
    clearTimer = setTimeout(clearClasses, durationMs);
  }

  function triggerHeavy() {
    const el = ensureLayer();
    if (!el || REDUCED_MOTION) return;
    clearTimeout(clearTimer);
    clearClasses();
    randomizeVars(el, 1100);
    el.classList.add("is-heavy");
    glitchHeading(3, 380, "sharp");
    setTimeout(() => {
      if (!layer) return;
      randomizeVars(layer, 750);
      glitchHeading(2, 300, "sharp");
    }, 420);
    setTimeout(() => {
      if (!layer) return;
      layer.classList.remove("is-heavy");
      layer.classList.add("is-smear");
    }, 820);
    clearTimer = setTimeout(clearClasses, 1450);
  }

  function runAmbientTick() {
    if (REDUCED_MOTION) return;
    if (!document.hidden) {
      const roll = Math.random();
      if (roll < 0.45) {
        // Sharp RGB/scanline snap (200-400 ms)
        triggerSharp(randInt(210, 390), Math.random() < 0.7 ? randInt(1, 2) : 0);
      } else if (roll < 0.8) {
        // Smooth signal smear/drift
        triggerSmear(randInt(720, 1120), Math.random() < 0.55 ? 1 : 0);
      } else {
        // Hybrid: brief sharp snap followed by smooth smear tail
        triggerSharp(randInt(200, 280), randInt(1, 2));
        setTimeout(() => {
          if (!document.hidden) triggerSmear(randInt(650, 900), 0);
        }, 260);
      }
    }
    scheduleNext();
  }

  function scheduleNext() {
    clearTimeout(ambientTimer);
    if (REDUCED_MOTION) return;
    // ~90% clean UI: 7.5s to 16.5s between brief ambient anomalies
    const delay = randInt(7500, 16500);
    ambientTimer = setTimeout(runAmbientTick, delay);
  }

  function burst(level) {
    if (REDUCED_MOTION) return;
    const mode = level || "medium";
    if (mode === "heavy") {
      triggerHeavy();
    } else if (mode === "soft") {
      triggerSharp(randInt(220, 320), 1);
    } else {
      triggerSharp(280, 2);
      setTimeout(() => triggerSmear(700, 0), 260);
    }
  }

  function init() {
    if (REDUCED_MOTION) return;
    ensureLayer();
    scheduleNext();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearTimeout(ambientTimer);
        clearTimeout(clearTimer);
        clearClasses();
        restoreHeading();
      } else {
        scheduleNext();
      }
    });
    window.addEventListener("p14:glitch", (e) => {
      const detail = e && e.detail ? e.detail : {};
      burst(detail.level || "medium");
    });
  }

  window.P14Glitch = {
    burst,
    sharp: (ms) => triggerSharp(ms || 300, 2),
    smear: (ms) => triggerSmear(ms || 900, 1),
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
