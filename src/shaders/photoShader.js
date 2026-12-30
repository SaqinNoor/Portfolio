/**
 * High-speed optical raster shader renderer for the Sony DSC-W110 archive.
 * Runs directly on DPR-scaled 2D Canvas so 11+ cards never hit WebGL's
 * ~16 simultaneous context ceiling.
 *
 * Supported modes:
 *   'halftone' — angled monochrome halftone screen dots
 *   'matrix'   — ctOS square LED dot-matrix sampling
 *   'dither'   — authentic 4x4 ordered Bayer dithering
 *   'optical'  — raw color photograph (handled by CSS overlay reveal)
 */

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function sampleLuminanceGrid(img, targetW, targetH) {
  const off = document.createElement('canvas');
  off.width = targetW;
  off.height = targetH;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, targetW, targetH);
  const data = octx.getImageData(0, 0, targetW, targetH).data;
  const lum = new Float32Array(targetW * targetH);
  for (let i = 0; i < targetW * targetH; i++) {
    const idx = i * 4;
    const raw = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
    // Slight sterile S-curve contrast boost
    lum[i] = Math.min(1, Math.max(0, (raw - 0.5) * 1.18 + 0.52));
  }
  return { lum, width: targetW, height: targetH };
}

export function renderPhotoShader(canvas, img, mode = 'halftone', maxRes = 560, forceWidth = 0) {
  if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;

  const rect = canvas.getBoundingClientRect();
  const baseW = forceWidth > 0
    ? Math.round(forceWidth)
    : Math.min(maxRes, Math.max(320, Math.round(rect.width || img.naturalWidth)));
  const ratio = img.naturalHeight / img.naturalWidth;
  const baseH = Math.max(120, Math.round(baseW * ratio));

  if (mode === 'optical') {
    canvas.width = baseW;
    canvas.height = baseH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, baseW, baseH);
    return;
  }

  canvas.width = baseW;
  canvas.height = baseH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#060606';
  ctx.fillRect(0, 0, baseW, baseH);

  if (mode === 'halftone') {
    const cell = Math.max(4, Math.round(baseW / 86));
    const gridW = Math.max(8, Math.ceil(baseW / cell));
    const gridH = Math.max(8, Math.ceil(baseH / cell));
    const { lum } = sampleLuminanceGrid(img, gridW, gridH);

    ctx.fillStyle = '#f2f2f2';
    for (let y = 0; y < gridH; y++) {
      const offsetX = y % 2 === 1 ? cell * 0.5 : 0;
      for (let x = 0; x < gridW; x++) {
        const l = lum[y * gridW + x];
        if (l < 0.06) continue;
        const r = Math.sqrt(l) * cell * 0.49;
        ctx.beginPath();
        ctx.arc(x * cell + cell * 0.5 + offsetX * 0.45, y * cell + cell * 0.5, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (mode === 'matrix') {
    const cell = Math.max(5, Math.round(baseW / 72));
    const gridW = Math.max(8, Math.ceil(baseW / cell));
    const gridH = Math.max(8, Math.ceil(baseH / cell));
    const { lum } = sampleLuminanceGrid(img, gridW, gridH);

    const gap = Math.max(1, Math.round(cell * 0.22));
    const inner = cell - gap;
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const l = lum[y * gridW + x];
        if (l < 0.07) continue;
        const scale = 0.25 + 0.75 * l;
        const sz = inner * scale;
        const px = x * cell + (cell - sz) * 0.5;
        const py = y * cell + (cell - sz) * 0.5;
        const tone = Math.round(80 + l * 170);
        ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
        ctx.fillRect(px, py, sz, sz);
      }
    }
    return;
  }

  if (mode === 'dither') {
    const px = Math.max(2, Math.round(baseW / 180));
    const gridW = Math.max(16, Math.ceil(baseW / px));
    const gridH = Math.max(16, Math.ceil(baseH / px));
    const { lum } = sampleLuminanceGrid(img, gridW, gridH);

    ctx.fillStyle = '#efefef';
    for (let y = 0; y < gridH; y++) {
      const by = (y & 3) * 4;
      for (let x = 0; x < gridW; x++) {
        const threshold = (BAYER_4X4[by + (x & 3)] + 0.5) / 16;
        if (lum[y * gridW + x] > threshold) {
          ctx.fillRect(x * px, y * px, px, px);
        }
      }
    }
  }
}
