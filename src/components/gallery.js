import { PHOTOGRAPHS } from '../data/portfolio.js';
import { renderPhotoShader } from '../shaders/photoShader.js';

export function initGallery(gridEl, modeButtons, lightboxEl) {
  if (!gridEl) return;

  let activeMode = 'halftone';
  let activeIndex = 0;

  gridEl.innerHTML = PHOTOGRAPHS.map(
    (p, idx) => `
    <button type="button" class="lens-card" data-idx="${idx}" aria-label="Inspect photograph: ${p.title}">
      <div class="lens-frame" style="aspect-ratio: ${p.ratio};">
        <canvas class="lens-canvas" aria-hidden="true"></canvas>
        <img class="lens-img-color" src="${p.thumb}" alt="${p.title} — shot on Sony DSC-W110" loading="eager" decoding="async" />
        <div class="lens-scanline" aria-hidden="true"></div>
        <div class="lens-caption">
          <span>${p.title}</span>
          <span>${p.meta}</span>
        </div>
      </div>
    </button>
  `
  ).join('');

  const cards = [...gridEl.querySelectorAll('.lens-card')];

  function paintCard(card) {
    const img = card.querySelector('.lens-img-color');
    const canvas = card.querySelector('.lens-canvas');
    const frame = card.querySelector('.lens-frame');
    frame.classList.toggle('mode-optical', activeMode === 'optical');
    if (img.complete && img.naturalWidth > 0) {
      renderPhotoShader(canvas, img, activeMode, 520);
    }
  }

  cards.forEach((card) => {
    const img = card.querySelector('.lens-img-color');
    if (img.complete && img.naturalWidth > 0) {
      paintCard(card);
    } else {
      img.addEventListener('load', () => paintCard(card), { once: true });
    }
    card.addEventListener('click', () => openLightbox(Number(card.dataset.idx)));
  });

  function setMode(mode) {
    activeMode = mode;
    modeButtons.forEach((btn) => {
      const isMatch = btn.dataset.lensMode === mode;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });
    cards.forEach(paintCard);
    if (lightboxEl?.classList.contains('is-open')) {
      paintLightbox();
    }
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.lensMode));
  });

  // Lightbox wiring
  const lbTitle = lightboxEl?.querySelector('#lb-title');
  const lbCounter = lightboxEl?.querySelector('#lb-counter');
  const lbImg = lightboxEl?.querySelector('#lb-img');
  const lbCanvas = lightboxEl?.querySelector('#lb-canvas');
  const lbClose = lightboxEl?.querySelector('#lb-close');
  const lbPrev = lightboxEl?.querySelector('#lb-prev');
  const lbNext = lightboxEl?.querySelector('#lb-next');
  const lbModeBtns = lightboxEl ? [...lightboxEl.querySelectorAll('[data-lb-mode]')] : [];

  let lbMode = 'optical';

  function paintLightbox() {
    if (!lightboxEl || !lbImg || !lbCanvas) return;
    lbModeBtns.forEach((b) => {
      const active = b.dataset.lbMode === lbMode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });

    if (lbMode === 'optical') {
      lbImg.style.display = 'block';
      lbCanvas.style.display = 'none';
    } else {
      lbImg.style.display = 'none';
      lbCanvas.style.display = 'block';
      if (lbImg.complete && lbImg.naturalWidth > 0) {
        const maxStageW = Math.min(window.innerWidth * 0.88, 1020);
        const maxStageH = Math.max(260, window.innerHeight - 190);
        const naturalRatio = lbImg.naturalWidth / lbImg.naturalHeight;
        const fittedW = Math.round(Math.min(maxStageW, maxStageH * naturalRatio));
        const fittedH = Math.round(fittedW / naturalRatio);
        lbCanvas.style.width = `${fittedW}px`;
        lbCanvas.style.height = `${fittedH}px`;
        renderPhotoShader(lbCanvas, lbImg, lbMode, 1020, Math.min(1020, Math.max(640, fittedW)));
      }
    }
  }

  function showPhoto(idx) {
    activeIndex = (idx + PHOTOGRAPHS.length) % PHOTOGRAPHS.length;
    const item = PHOTOGRAPHS[activeIndex];
    if (!lbImg) return;
    lbTitle.textContent = `${item.title} · Sony DSC-W110`;
    lbCounter.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(PHOTOGRAPHS.length).padStart(2, '0')}`;
    lbImg.alt = item.title;
    lbImg.src = item.full;
    lbImg.onload = () => paintLightbox();
    if (lbImg.complete && lbImg.naturalWidth > 0) {
      paintLightbox();
    }
  }

  function openLightbox(idx) {
    if (!lightboxEl) return;
    lbMode = activeMode === 'optical' ? 'optical' : activeMode;
    showPhoto(idx);
    lightboxEl.classList.add('is-open');
    lightboxEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    lbClose?.focus();
  }

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.remove('is-open');
    lightboxEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    cards[activeIndex]?.focus();
  }

  lbClose?.addEventListener('click', closeLightbox);
  lbPrev?.addEventListener('click', () => showPhoto(activeIndex - 1));
  lbNext?.addEventListener('click', () => showPhoto(activeIndex + 1));
  lbModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      lbMode = btn.dataset.lbMode;
      paintLightbox();
    });
  });

  lightboxEl?.addEventListener('click', (e) => {
    if (e.target === lightboxEl || e.target.classList.contains('lightbox-stage')) {
      closeLightbox();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (!lightboxEl?.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showPhoto(activeIndex - 1);
    if (e.key === 'ArrowRight') showPhoto(activeIndex + 1);
  });

  // Repaint on width changes
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => cards.forEach(paintCard), 180);
  });
}
