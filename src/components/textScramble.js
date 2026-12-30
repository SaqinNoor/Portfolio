const GLYPHS = '01█▓▒░/+*=-_#';

export function scrambleText(el, finalText, { duration = 620 } = {}) {
  if (!el) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    el.textContent = finalText;
    return;
  }

  const start = performance.now();
  const len = finalText.length;

  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    let out = '';
    for (let i = 0; i < len; i++) {
      const ch = finalText[i];
      if (ch === ' ' || ch === '—' || ch === '·') {
        out += ch;
        continue;
      }
      const threshold = (i + 1) / len;
      if (progress >= threshold) {
        out += ch;
      } else {
        out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
    }
    el.textContent = out;
    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      el.textContent = finalText;
    }
  }

  requestAnimationFrame(frame);
}
