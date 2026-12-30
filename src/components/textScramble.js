const GLYPHS = '01/+*=-_#▓▒░\\';

export function scrambleText(el, finalText, { duration = 840 } = {}) {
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
    const eased = 1 - Math.pow(1 - progress, 3);
    let out = '';
    for (let i = 0; i < len; i++) {
      const ch = finalText[i];
      if (ch === ' ' || ch === '—' || ch === '·' || ch === '&') {
        out += ch;
        continue;
      }
      const threshold = (i + 1) / len;
      if (eased >= threshold) {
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

/**
 * Organic, non-repetitive ctOS micro-scramble for the hero subtitle.
 * Mostly touches just 1–2 distinct letters at varied cadences so it stays
 * alive and crisp without ever feeling loud or mechanical.
 */
export function startPeriodicGlitch(el, finalText) {
  if (!el) return () => {};
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return () => {};

  let isVisible = true;
  let timerId = null;
  let burstId = null;
  let stopped = false;
  let lastIndices = new Set();

  const io = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
    },
    { threshold: 0.05 }
  );
  io.observe(el);

  const mutableIndices = [];
  for (let i = 0; i < finalText.length; i++) {
    const ch = finalText[i];
    if (ch !== ' ' && ch !== '&' && ch !== '—' && ch !== '·') {
      mutableIndices.push(i);
    }
  }

  function pickFreshIndices(count) {
    const pool = mutableIndices.filter((i) => !lastIndices.has(i));
    const source = pool.length >= count ? pool : mutableIndices;
    const picked = [];
    const used = new Set();
    while (picked.length < count && used.size < source.length) {
      const idx = source[Math.floor(Math.random() * source.length)];
      if (!used.has(idx)) {
        used.add(idx);
        picked.push(idx);
      }
    }
    lastIndices = used;
    return picked;
  }

  function runMicroGlitch() {
    if (stopped) return;
    if (!isVisible || document.hidden) {
      scheduleNext();
      return;
    }

    const roll = Math.random();
    const isRareWave = roll > 0.91;
    const isPair = roll > 0.42 && !isRareWave;
    const targets = isRareWave ? mutableIndices : pickFreshIndices(isPair ? 2 : 1);
    const totalTicks = isRareWave ? 8 : isPair ? 4 : 3;
    let tick = 0;

    // Only apply tiny horizontal micro-shift on multi-letter bursts
    const doShift = isRareWave || (isPair && Math.random() < 0.45);
    if (doShift) el.classList.add('is-glitching');

    const step = () => {
      if (stopped) return;
      tick++;
      if (tick >= totalTicks) {
        el.textContent = finalText;
        el.classList.remove('is-glitching');
        el.style.transform = '';
        scheduleNext();
        return;
      }

      const chars = finalText.split('');
      if (isRareWave) {
        const head = (tick / totalTicks) * (mutableIndices.length + 2) - 1;
        mutableIndices.forEach((charIdx, pos) => {
          if (Math.abs(pos - head) < 1.35) {
            chars[charIdx] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
        });
        const jx = (Math.random() - 0.5) * 3;
        el.style.transform = `translate3d(${jx.toFixed(1)}px, 0, 0)`;
      } else {
        // Quick staggered settle so letters don't flip in robotic unison
        targets.forEach((idx, i) => {
          const active = i === 0 || tick < totalTicks - 1;
          if (active && Math.random() < 0.85) {
            chars[idx] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
        });
        if (doShift) {
          const jx = (Math.random() - 0.5) * 2.2;
          el.style.transform = `translate3d(${jx.toFixed(1)}px, 0, 0)`;
        }
      }

      el.textContent = chars.join('');
      const frameMs = isRareWave ? 48 : 55 + Math.floor(Math.random() * 45);
      burstId = setTimeout(step, frameMs);
    };

    step();
  }

  function scheduleNext() {
    if (stopped) return;
    // Irregular organic cadence: frequent subtle flickers mixed with brief calm pauses
    const delay =
      Math.random() < 0.65
        ? 850 + Math.random() * 1150
        : 2200 + Math.random() * 1900;
    timerId = setTimeout(runMicroGlitch, delay);
  }

  scheduleNext();

  return () => {
    stopped = true;
    clearTimeout(timerId);
    clearTimeout(burstId);
    io.disconnect();
    el.textContent = finalText;
    el.classList.remove('is-glitching');
    el.style.transform = '';
  };
}
