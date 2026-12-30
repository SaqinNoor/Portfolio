import gsap from 'gsap';
import { PHOTOGRAPHS } from '../data/portfolio.js';
import { renderPhotoShader } from '../shaders/photoShader.js';

export function initGallery(gridEl, lightboxEl, { onLockScroll } = {}) {
  if (!gridEl) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeIndex = 0;
  let isAnimating = false;

  gridEl.innerHTML = PHOTOGRAPHS.map(
    (p, idx) => `
    <button type="button" class="lens-card" data-idx="${idx}" aria-label="Open photograph fullscreen: ${p.title}">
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
    if (img.complete && img.naturalWidth > 0) {
      renderPhotoShader(canvas, img, 'halftone', 520);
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

  // Fullscreen Optical Lightbox with smooth shared-element FLIP zoom
  const lbMediaWrap = lightboxEl?.querySelector('#lb-media-wrap');
  const lbTitle = lightboxEl?.querySelector('#lb-title');
  const lbCounter = lightboxEl?.querySelector('#lb-counter');
  const lbImg = lightboxEl?.querySelector('#lb-img');
  const lbClose = lightboxEl?.querySelector('#lb-close');
  const lbPrev = lightboxEl?.querySelector('#lb-prev');
  const lbNext = lightboxEl?.querySelector('#lb-next');

  function updateMeta(idx) {
    const item = PHOTOGRAPHS[idx];
    if (lbTitle) lbTitle.textContent = `${item.title} · Sony DSC-W110`;
    if (lbCounter) lbCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(PHOTOGRAPHS.length).padStart(2, '0')}`;
  }

  function computeFittedRect(ratio) {
    const padX = Math.max(24, window.innerWidth * 0.04);
    const stageTop = 58;
    const stageBottom = 66;
    const maxW = Math.min(window.innerWidth - padX * 2, 1200);
    const maxH = Math.max(240, window.innerHeight - stageTop - stageBottom - 48);
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    const left = (window.innerWidth - w) / 2;
    const top = stageTop + (window.innerHeight - stageTop - stageBottom - h) / 2;
    return { left, top, width: w, height: h };
  }

  function createClone(src, rect) {
    const clone = document.createElement('img');
    clone.src = src;
    clone.className = 'lb-flip-clone';
    clone.alt = '';
    clone.style.left = `${rect.left}px`;
    clone.style.top = `${rect.top}px`;
    clone.style.width = `${rect.width}px`;
    clone.style.height = `${rect.height}px`;
    document.body.appendChild(clone);
    return clone;
  }

  function openLightbox(idx) {
    if (!lightboxEl || !lbImg || !lbMediaWrap || isAnimating) return;
    isAnimating = true;
    activeIndex = (idx + PHOTOGRAPHS.length) % PHOTOGRAPHS.length;
    const item = PHOTOGRAPHS[activeIndex];
    const sourceCard = cards[activeIndex];
    const fromRect = sourceCard.querySelector('.lens-frame').getBoundingClientRect();

    updateMeta(activeIndex);
    lbImg.alt = item.title;
    lbImg.src = item.full;
    document.body.style.overflow = 'hidden';
    onLockScroll?.(true);

    if (prefersReduced) {
      lightboxEl.classList.add('is-open');
      gsap.set(lightboxEl, { autoAlpha: 1 });
      gsap.set(lbMediaWrap, { opacity: 1, scale: 1 });
      isAnimating = false;
      lbClose?.focus();
      return;
    }

    const toRect = computeFittedRect(item.ratio);
    const clone = createClone(item.thumb, fromRect);

    // Upgrade clone to full-res optical image once loaded mid-flight
    const preload = new Image();
    preload.onload = () => {
      if (clone.isConnected) clone.src = item.full;
    };
    preload.src = item.full;

    lightboxEl.classList.add('is-open');
    gsap.set(lightboxEl, { opacity: 0 });
    gsap.set(lbMediaWrap, { opacity: 0, scale: 0.985 });
    sourceCard.style.visibility = 'hidden';

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(lbMediaWrap, { opacity: 1, scale: 1 });
        clone.remove();
        sourceCard.style.visibility = '';
        isAnimating = false;
        lbClose?.focus();
      },
    });

    tl.to(lightboxEl, {
      opacity: 1,
      duration: 0.44,
      ease: 'power2.out',
    }, 0)
      .fromTo(
        clone,
        {
          left: fromRect.left,
          top: fromRect.top,
          width: fromRect.width,
          height: fromRect.height,
          borderRadius: 4,
          filter: 'contrast(1.1) brightness(0.95)',
        },
        {
          left: toRect.left,
          top: toRect.top,
          width: toRect.width,
          height: toRect.height,
          borderRadius: 2,
          filter: 'contrast(1) brightness(1)',
          duration: 0.72,
          ease: 'expo.inOut',
        },
        0
      );
  }

  function closeLightbox() {
    if (!lightboxEl || !lbImg || !lbMediaWrap || isAnimating || !lightboxEl.classList.contains('is-open')) return;
    isAnimating = true;

    const item = PHOTOGRAPHS[activeIndex];
    const sourceCard = cards[activeIndex];
    const toRect = sourceCard?.querySelector('.lens-frame')?.getBoundingClientRect();
    const fromRect = lbMediaWrap.getBoundingClientRect();

    if (prefersReduced || !toRect || toRect.bottom < 0 || toRect.top > window.innerHeight) {
      gsap.to(lightboxEl, {
        opacity: 0,
        duration: 0.22,
        ease: 'power2.out',
        onComplete: () => {
          lightboxEl.classList.remove('is-open');
          document.body.style.overflow = '';
          onLockScroll?.(false);
          isAnimating = false;
          sourceCard?.focus();
        },
      });
      return;
    }

    const clone = createClone(item.full, fromRect);
    gsap.set(lbMediaWrap, { opacity: 0 });
    sourceCard.style.visibility = 'hidden';

    const tl = gsap.timeline({
      onComplete: () => {
        lightboxEl.classList.remove('is-open');
        clone.remove();
        sourceCard.style.visibility = '';
        document.body.style.overflow = '';
        onLockScroll?.(false);
        isAnimating = false;
        sourceCard?.focus();
      },
    });

    tl.to(lightboxEl, {
      opacity: 0,
      duration: 0.42,
      ease: 'power2.inOut',
    }, 0)
      .to(
        clone,
        {
          left: toRect.left,
          top: toRect.top,
          width: toRect.width,
          height: toRect.height,
          borderRadius: 4,
          duration: 0.58,
          ease: 'expo.inOut',
        },
        0
      );
  }

  function stepPhoto(delta) {
    if (!lightboxEl || !lbImg || !lbMediaWrap || isAnimating) return;
    const nextIdx = (activeIndex + delta + PHOTOGRAPHS.length) % PHOTOGRAPHS.length;
    activeIndex = nextIdx;
    const item = PHOTOGRAPHS[activeIndex];

    if (prefersReduced) {
      updateMeta(activeIndex);
      lbImg.alt = item.title;
      lbImg.src = item.full;
      return;
    }

    isAnimating = true;
    gsap.to(lbMediaWrap, {
      opacity: 0,
      x: delta > 0 ? -22 : 22,
      duration: 0.22,
      ease: 'power3.inOut',
      onComplete: () => {
        updateMeta(activeIndex);
        lbImg.alt = item.title;
        lbImg.src = item.full;
        gsap.fromTo(
          lbMediaWrap,
          { opacity: 0, x: delta > 0 ? 22 : -22 },
          {
            opacity: 1,
            x: 0,
            duration: 0.42,
            ease: 'expo.out',
            onComplete: () => {
              isAnimating = false;
            },
          }
        );
      },
    });
  }

  lbClose?.addEventListener('click', closeLightbox);
  lbPrev?.addEventListener('click', () => stepPhoto(-1));
  lbNext?.addEventListener('click', () => stepPhoto(1));

  lightboxEl?.addEventListener('click', (e) => {
    if (e.target === lightboxEl || e.target.classList.contains('lightbox-stage')) {
      closeLightbox();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (!lightboxEl?.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') stepPhoto(-1);
    if (e.key === 'ArrowRight') stepPhoto(1);
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => cards.forEach(paintCard), 180);
  });
}
