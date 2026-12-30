import gsap from 'gsap';
import { PHOTOGRAPHS } from '../data/portfolio.js';
import { renderPhotoShader } from '../shaders/photoShader.js';

export function initGallery(gridEl, lightboxEl, { onLockScroll } = {}) {
  if (!gridEl) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeIndex = 0;
  let isAnimating = false;
  let stepToken = 0;
  const loadedFull = new Set();

  function preloadFull(idx) {
    const wrapped = (idx + PHOTOGRAPHS.length) % PHOTOGRAPHS.length;
    const src = PHOTOGRAPHS[wrapped].full;
    if (loadedFull.has(src)) return Promise.resolve(src);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (img.decode) {
          img.decode().catch(() => {}).finally(() => {
            loadedFull.add(src);
            resolve(src);
          });
        } else {
          loadedFull.add(src);
          resolve(src);
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    });
  }

  // Build card buttons once; lay them into balanced masonry columns per breakpoint
  const cards = PHOTOGRAPHS.map((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lens-card';
    btn.dataset.idx = String(idx);
    btn.setAttribute('aria-label', `Open photograph fullscreen: ${p.title}`);
    btn.innerHTML = `
      <div class="lens-frame" style="aspect-ratio: ${p.ratio};">
        <canvas class="lens-canvas" aria-hidden="true"></canvas>
        <img class="lens-img-color" src="${p.thumb}" alt="${p.title} — Dhaka photography" loading="eager" decoding="async" />
        <div class="lens-scanline" aria-hidden="true"></div>
        <div class="lens-caption">
          <span>${p.title}</span>
          <span>${p.meta}</span>
        </div>
      </div>
    `;
    return btn;
  });

  // Mathematically balanced 3-column desktop distribution (<1.6% height variance across ~2950px)
  // while keeping curated showcase photos across the top row and alternating orientations.
  const DESKTOP_COLS = [
    [0, 6, 4, 14, 8, 16, 12],
    [1, 5, 7, 13, 11, 17, 19],
    [2, 3, 10, 9, 15, 18],
  ];

  let currentColCount = 0;

  function getColCount() {
    if (window.innerWidth >= 920) return 3;
    if (window.innerWidth >= 560) return 2;
    return 1;
  }

  function layoutColumns() {
    const count = getColCount();
    if (count === currentColCount) return;
    currentColCount = count;

    gridEl.innerHTML = '';
    const colEls = Array.from({ length: count }, () => {
      const col = document.createElement('div');
      col.className = 'lens-col';
      gridEl.appendChild(col);
      return col;
    });

    if (count === 3 && PHOTOGRAPHS.length === 20) {
      DESKTOP_COLS.forEach((indices, ci) => {
        indices.forEach((idx) => colEls[ci].appendChild(cards[idx]));
      });
    } else if (count === 2) {
      const heights = [0, 0];
      PHOTOGRAPHS.forEach((p, idx) => {
        const ci = heights[0] <= heights[1] ? 0 : 1;
        colEls[ci].appendChild(cards[idx]);
        heights[ci] += (1 / p.ratio) + 0.036;
      });
    } else {
      cards.forEach((card) => colEls[0].appendChild(card));
    }
  }

  layoutColumns();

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

  // Fullscreen Optical Lightbox with airtight mobile portrait sizing & zero-flash transitions
  const lbMediaWrap = lightboxEl?.querySelector('#lb-media-wrap');
  const lbTitle = lightboxEl?.querySelector('#lb-title');
  const lbCounter = lightboxEl?.querySelector('#lb-counter');
  const lbImg = lightboxEl?.querySelector('#lb-img');
  const lbClose = lightboxEl?.querySelector('#lb-close');
  const lbPrev = lightboxEl?.querySelector('#lb-prev');
  const lbNext = lightboxEl?.querySelector('#lb-next');

  function updateMeta(idx) {
    const item = PHOTOGRAPHS[idx];
    if (lbTitle) lbTitle.textContent = `${item.title} · Optical Archive`;
    if (lbCounter) lbCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(PHOTOGRAPHS.length).padStart(2, '0')}`;
  }

  function computeFittedRect(ratio) {
    const stageEl = lightboxEl?.querySelector('.lightbox-stage');
    const stageRect = stageEl?.getBoundingClientRect();
    const topBarH = lightboxEl?.querySelector('.lightbox-top')?.getBoundingClientRect().height || 52;
    const botBarH = lightboxEl?.querySelector('.lightbox-bottom')?.getBoundingClientRect().height || 52;

    const padX = Math.max(20, window.innerWidth * 0.04);
    const padY = Math.max(12, Math.min(24, window.innerHeight * 0.022));

    const availW = Math.max(160, (stageRect?.width || window.innerWidth) - padX * 2);
    const availH = Math.max(160, (stageRect?.height || (window.innerHeight - topBarH - botBarH)) - padY * 2);

    let w = availW;
    let h = w / ratio;
    if (h > availH) {
      h = availH;
      w = h * ratio;
    }
    const left = (stageRect?.left || 0) + ((stageRect?.width || window.innerWidth) - w) / 2;
    const top = (stageRect?.top || topBarH) + ((stageRect?.height || (window.innerHeight - topBarH - botBarH)) - h) / 2;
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
    stepToken++;
    activeIndex = (idx + PHOTOGRAPHS.length) % PHOTOGRAPHS.length;
    const item = PHOTOGRAPHS[activeIndex];
    const sourceCard = cards[activeIndex];
    const fromRect = sourceCard.querySelector('.lens-frame').getBoundingClientRect();

    updateMeta(activeIndex);
    lbImg.alt = item.title;
    lbImg.src = loadedFull.has(item.full) ? item.full : item.thumb;
    document.body.style.overflow = 'hidden';
    onLockScroll?.(true);

    // Warm up current, next, and previous full-res images
    preloadFull(activeIndex).then(() => {
      if (activeIndex === idx && lbImg.src !== item.full) {
        lbImg.src = item.full;
      }
    });
    preloadFull(activeIndex + 1);
    preloadFull(activeIndex - 1);

    if (prefersReduced) {
      lightboxEl.classList.add('is-open');
      gsap.set(lightboxEl, { autoAlpha: 1 });
      gsap.set(lbMediaWrap, { opacity: 1, scale: 1, x: 0 });
      isAnimating = false;
      lbClose?.focus();
      return;
    }

    lightboxEl.classList.add('is-open');
    gsap.set(lightboxEl, { opacity: 0 });
    gsap.set(lbMediaWrap, { opacity: 0, scale: 0.985, x: 0 });

    const toRect = computeFittedRect(item.ratio);
    const clone = createClone(loadedFull.has(item.full) ? item.full : item.thumb, fromRect);
    sourceCard.style.visibility = 'hidden';

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(lbMediaWrap, { opacity: 1, scale: 1, x: 0 });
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
    stepToken++;

    const item = PHOTOGRAPHS[activeIndex];
    const sourceCard = cards[activeIndex];
    const toRect = sourceCard?.querySelector('.lens-frame')?.getBoundingClientRect();
    const fromRect = lbImg.getBoundingClientRect();

    if (prefersReduced || !toRect || toRect.bottom < 0 || toRect.top > window.innerHeight || fromRect.width === 0) {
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

    const clone = createClone(lbImg.currentSrc || item.thumb, fromRect);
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
    const token = ++stepToken;
    const nextIdx = (activeIndex + delta + PHOTOGRAPHS.length) % PHOTOGRAPHS.length;
    activeIndex = nextIdx;
    const item = PHOTOGRAPHS[activeIndex];

    // Prefetch the next neighbor in the direction of travel
    preloadFull(activeIndex + delta);

    if (prefersReduced) {
      updateMeta(activeIndex);
      lbImg.alt = item.title;
      lbImg.src = loadedFull.has(item.full) ? item.full : item.thumb;
      preloadFull(activeIndex).then(() => {
        if (token === stepToken) lbImg.src = item.full;
      });
      return;
    }

    isAnimating = true;
    const fullReady = preloadFull(activeIndex);

    gsap.to(lbMediaWrap, {
      opacity: 0,
      x: delta > 0 ? -24 : 24,
      duration: 0.22,
      ease: 'power3.inOut',
      onComplete: async () => {
        if (token !== stepToken) {
          isAnimating = false;
          return;
        }
        updateMeta(activeIndex);
        lbImg.alt = item.title;

        // Swap immediately to already-loaded full image, OR instant cached thumb (NEVER the old image!)
        if (loadedFull.has(item.full)) {
          lbImg.src = item.full;
        } else {
          lbImg.src = item.thumb;
          // Upgrade seamlessly once full-res finishes decoding
          fullReady.then(() => {
            if (token === stepToken) lbImg.src = item.full;
          });
        }

        // Wait one frame for the new image bitmap to commit before fading back in
        if (lbImg.decode) {
          await lbImg.decode().catch(() => {});
        }
        if (token !== stepToken) {
          isAnimating = false;
          return;
        }

        gsap.fromTo(
          lbMediaWrap,
          { opacity: 0, x: delta > 0 ? 24 : -24 },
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
    resizeTimer = setTimeout(() => {
      layoutColumns();
      cards.forEach(paintCard);
    }, 180);
  });
}
