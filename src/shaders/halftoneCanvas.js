/**
 * Procedural halftone signal strip divider.
 * Lightweight DPR-aware 2D canvas wave matrix that responds to pointer position.
 */
export function initSignalStrip(canvas) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let isVisible = true;
  let pointerX = 0.5;
  let pointerActive = false;
  let time = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (prefersReduced) draw(0);
  }

  function draw(t) {
    ctx.clearRect(0, 0, width, height);
    const stepX = 12;
    const stepY = 8;
    const cols = Math.floor(width / stepX);
    const rows = Math.floor(height / stepY);

    for (let r = 0; r < rows; r++) {
      const ny = r / Math.max(1, rows - 1);
      for (let c = 0; c < cols; c++) {
        const nx = c / Math.max(1, cols - 1);
        const wave =
          Math.sin(nx * 14.0 - t * 1.4 + ny * 2.2) * 0.5 +
          Math.cos(nx * 6.5 + t * 0.8 - ny * 1.4) * 0.5;
        const focus = canHover && pointerActive ? Math.exp(-Math.pow((nx - pointerX) * 5.2, 2)) : 0;
        const envelope = Math.sin(ny * Math.PI);
        const amp = Math.max(0, Math.min(1, (wave * 0.5 + 0.5) * 0.65 * envelope + focus * 0.55 * envelope));
        if (amp < 0.08) continue;

        const rad = amp * 2.45;
        const alpha = 0.08 + amp * 0.55;
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(c * stepX + stepX * 0.5, r * stepY + stepY * 0.5, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function loop(now) {
    if (!isVisible) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    time = now * 0.001;
    draw(time);
    rafId = requestAnimationFrame(loop);
  }

  function onMove(e) {
    if (!canHover || (e.pointerType && e.pointerType !== 'mouse')) return;
    const rect = canvas.getBoundingClientRect();
    pointerX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)));
    pointerActive = true;
  }

  function onLeave() {
    pointerActive = false;
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
    },
    { threshold: 0.01 }
  );
  io.observe(canvas);
  if (canHover) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
  }

  resize();
  if (!prefersReduced) {
    rafId = requestAnimationFrame(loop);
  }

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
  };
}
