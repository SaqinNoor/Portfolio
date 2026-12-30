import './styles/tokens.css';
import './styles/base.css';
import './styles/sections.css';

import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  createIcons,
  Code,
  PenTool,
  NotebookPen,
  Telescope,
  BookOpen,
  Mountain,
  Briefcase,
  Languages,
  Image,
  Camera,
  Feather,
  MessageSquare,
  Landmark,
} from 'lucide';

import {
  PROFILE,
  HERO_TELEMETRY,
  PROJECTS,
  DEV_RECOGNITIONS,
  LEADERSHIP,
  HONORS,
} from './data/portfolio.js';
import { createHeroShader } from './shaders/heroShader.js';
import { createLoaderShader } from './shaders/loaderShader.js';
import { initSignalStrip } from './shaders/halftoneCanvas.js';
import { scrambleText, startPeriodicGlitch } from './components/textScramble.js';
import { initRadarChart } from './components/radarChart.js';
import { initTerminal } from './components/terminal.js';
import { initGithubTelemetry } from './components/githubTelemetry.js';
import { initGallery } from './components/gallery.js';
import { initContactForm } from './components/contactForm.js';

gsap.registerPlugin(ScrollTrigger);
document.documentElement.classList.add('js-anim');

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const LUCIDE_ICONS = {
  Code,
  PenTool,
  NotebookPen,
  Telescope,
  BookOpen,
  Mountain,
  Briefcase,
  Languages,
  Image,
  Camera,
  Feather,
  MessageSquare,
  Landmark,
};

function renderStaticSections() {
  const heroTel = document.getElementById('hero-telemetry');
  if (heroTel) {
    heroTel.innerHTML = HERO_TELEMETRY.map(
      (t) => `<div class="hero-stat"><span class="hero-stat-label">${t.label}</span><span class="hero-stat-val">${t.value}</span></div>`
    ).join('');
  }

  const workList = document.getElementById('work-list');
  if (workList) {
    workList.innerHTML = PROJECTS.map(
      (p) => `
      <a href="${p.url}" target="_blank" rel="noopener noreferrer" class="work-card reveal">
        <span class="work-idx">${p.index}</span>
        <div class="work-main">
          ${p.badges.length ? `<div class="work-chips">${p.badges.map((b) => `<span class="chip chip--bright">${b}</span>`).join('')}</div>` : ''}
          <h3 class="work-title">${p.title}</h3>
          <p class="work-desc">${p.description}</p>
        </div>
        <div class="work-meta-col">
          <span class="mono" style="font-size:0.72rem;color:var(--text-muted)">${p.role}</span>
          <div class="work-stack">
            ${p.stack.map((s) => `<span class="chip">${s}</span>`).join('')}
          </div>
        </div>
        <span class="work-arrow" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <line x1="7" y1="17" x2="17" y2="7"></line>
            <polyline points="7 7 17 7 17 17"></polyline>
          </svg>
        </span>
      </a>
    `
    ).join('');

    workList.querySelectorAll('.work-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });
  }

  const recGrid = document.getElementById('recognition-grid');
  if (recGrid) {
    recGrid.innerHTML = DEV_RECOGNITIONS.map(
      (r) => `
      <article class="recognition-cell">
        <span class="chip" style="width:fit-content">${r.tag}</span>
        <h3 class="recognition-rank">${r.rank}</h3>
        <p class="recognition-event">${r.event}</p>
        <div class="recognition-seg">
          ${r.segment}
          ${r.entryUrl ? `<br/><a class="inline-link" href="${r.entryUrl}" target="_blank" rel="noopener noreferrer">${r.entryLabel}</a>` : ''}
        </div>
      </article>
    `
    ).join('');
  }

  const leaderGrid = document.getElementById('leader-grid');
  if (leaderGrid) {
    leaderGrid.innerHTML = LEADERSHIP.map(
      (org) => `
      <article class="leader-card">
        <div class="leader-head">
          <div>
            <h3 class="leader-org">${org.org}</h3>
            <p class="leader-sub">${org.subtitle}</p>
          </div>
          <span class="chip">${org.tag}</span>
        </div>
        <div class="progression">
          ${org.roles
            .map(
              (r) => `
            <div class="prog-step ${r.current ? 'is-current' : ''}">
              <div class="prog-meta">
                <span>${r.period}</span>
                ${r.committee ? `<span class="chip ${r.current ? 'chip--bright' : ''}">${r.committee}</span>` : ''}
              </div>
              <div class="prog-role">${r.title}</div>
            </div>
          `
            )
            .join('')}
        </div>
        <p class="leader-note">${org.note}</p>
        ${org.badges.length ? `<div class="leader-badges">${org.badges.map((b) => `<span class="chip">${b}</span>`).join('')}</div>` : ''}
      </article>
    `
    ).join('');
  }

  const socialEl = document.getElementById('social-links');
  if (socialEl) {
    socialEl.innerHTML = PROFILE.socials.map(
      (s) => `<a href="${s.href}" target="_blank" rel="me noopener noreferrer" class="btn btn--ghost btn--compact">${s.label}</a>`
    ).join('');
  }
}

function initHonorsLedger() {
  const filtersEl = document.getElementById('honors-filters');
  const ledgerEl = document.getElementById('honors-ledger');
  const countEl = document.getElementById('honors-count');
  if (!filtersEl || !ledgerEl) return;

  const categories = ['All', 'Tech', 'Design', 'Science', 'Writing'];
  let active = 'All';

  filtersEl.innerHTML = categories
    .map(
      (c) => `<button type="button" class="filter-tab ${c === 'All' ? 'is-active' : ''}" data-cat="${c}" aria-pressed="${c === 'All'}">${c}</button>`
    )
    .join('');

  function render() {
    const filtered = active === 'All' ? HONORS : HONORS.filter((h) => h.category === active);
    if (countEl) countEl.textContent = `${filtered.length} of ${HONORS.length} listed`;
    ledgerEl.innerHTML = filtered
      .map(
        (h) => `
      <div class="honor-row">
        <span class="honor-icon" aria-hidden="true"><i data-lucide="${h.icon}"></i></span>
        <span class="honor-award">${h.award}</span>
        <div class="honor-event-col">
          <div class="honor-event">${h.event}</div>
          <div class="honor-org">${h.org}</div>
        </div>
        <div class="honor-badge-col">
          <span class="chip">${h.badge}</span>
        </div>
      </div>
    `
      )
      .join('');
    createIcons({ icons: LUCIDE_ICONS });
  }

  filtersEl.querySelectorAll('.filter-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      active = btn.dataset.cat;
      filtersEl.querySelectorAll('.filter-tab').forEach((b) => {
        const match = b.dataset.cat === active;
        b.classList.toggle('is-active', match);
        b.setAttribute('aria-pressed', String(match));
      });
      render();
    });
  });

  render();
}

function initClock() {
  const el = document.getElementById('dhk-clock');
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const tick = () => {
    el.textContent = fmt.format(new Date());
  };
  tick();
  setInterval(tick, 1000);
}

function initHeaderAndNav() {
  const header = document.getElementById('site-header');
  const navPill = document.getElementById('nav-pill');
  const navLinks = [...document.querySelectorAll('.site-nav .nav-link')];
  const toggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  function updatePill(link) {
    if (!navPill || !link) {
      if (navPill) navPill.style.opacity = '0';
      return;
    }
    navPill.style.opacity = '1';
    navPill.style.width = `${link.offsetWidth}px`;
    navPill.style.transform = `translateX(${link.offsetLeft}px)`;
  }

  document.fonts?.ready?.then(() => {
    const active = navLinks.find((l) => l.classList.contains('is-active'));
    if (active) updatePill(active);
  });

  window.addEventListener(
    'scroll',
    () => {
      header?.classList.toggle('is-scrolled', window.scrollY > 24);
    },
    { passive: true }
  );

  const sections = navLinks.map((l) => document.getElementById(l.dataset.nav)).filter(Boolean);
  const spy = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      navLinks.forEach((l) => {
        const active = l.dataset.nav === visible.target.id;
        l.classList.toggle('is-active', active);
        if (active) updatePill(l);
      });
    },
    { rootMargin: '-30% 0px -55% 0px', threshold: [0.05, 0.25, 0.5] }
  );
  sections.forEach((s) => spy.observe(s));

  window.addEventListener('resize', () => {
    const active = navLinks.find((l) => l.classList.contains('is-active'));
    if (active) updatePill(active);
  });

  if (toggle && mobileMenu) {
    const closeMenu = () => {
      toggle.setAttribute('aria-expanded', 'false');
      mobileMenu.classList.remove('is-open');
      mobileMenu.setAttribute('aria-hidden', 'true');
    };
    toggle.addEventListener('click', () => {
      const open = mobileMenu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      mobileMenu.setAttribute('aria-hidden', String(!open));
    });
    mobileMenu.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
  }
}

function initReticle() {
  if (prefersReduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const dot = document.getElementById('reticle-dot');
  const reticle = document.getElementById('reticle');
  const coords = document.getElementById('reticle-coords');
  if (!dot || !reticle || !coords) return;

  let tx = -120, ty = -120;
  let dx = -120, dy = -120;
  let rx = -120, ry = -120;
  let lx = -120, ly = -120;
  let visible = false;
  let lastTime = performance.now();

  window.addEventListener(
    'pointermove',
    (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        visible = true;
        dx = rx = lx = tx;
        dy = ry = ly = ty;
        dot.classList.add('is-visible');
        reticle.classList.add('is-visible');
        coords.classList.add('is-visible');
      }
      coords.textContent = `${String(Math.round(tx)).padStart(4, '0')} · ${String(Math.round(ty)).padStart(4, '0')}`;
      const isText = Boolean(e.target.closest('input:not([type="range"]), textarea'));
      const isInteractive = !isText && Boolean(e.target.closest('a, button, [role="button"], .radar-bar-item'));
      reticle.classList.toggle('is-text', isText);
      reticle.classList.toggle('is-active', isInteractive);
    },
    { passive: true }
  );

  window.addEventListener('pointerdown', () => reticle.classList.add('is-pressed'), { passive: true });
  window.addEventListener('pointerup', () => reticle.classList.remove('is-pressed'), { passive: true });

  document.addEventListener('pointerleave', () => {
    visible = false;
    dot.classList.remove('is-visible');
    reticle.classList.remove('is-visible');
    coords.classList.remove('is-visible');
  });

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    // Frame-rate independent silky exponential smoothing
    const kDot = 1 - Math.exp(-32 * dt);
    const kRing = 1 - Math.exp(-8.2 * dt);
    const kLabel = 1 - Math.exp(-6.2 * dt);

    dx += (tx - dx) * kDot;
    dy += (ty - dy) * kDot;
    rx += (tx - rx) * kRing;
    ry += (ty - ry) * kRing;
    lx += (tx - lx) * kLabel;
    ly += (ty - ly) * kLabel;

    dot.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    reticle.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;
    coords.style.transform = `translate3d(${lx.toFixed(2)}px, ${(ly + 18).toFixed(2)}px, 0)`;

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

function initReveals() {
  const targets = gsap.utils.toArray('.reveal').filter((el) => !el.parentElement?.closest('.reveal'));
  if (prefersReduced) {
    gsap.set(targets, { autoAlpha: 1, y: 0 });
    return;
  }

  // Set initial hidden state strictly through GSAP (zero competing CSS transforms)
  gsap.set(targets, { autoAlpha: 0, y: 22, force3D: true });

  ScrollTrigger.batch(targets, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        duration: 0.92,
        stagger: 0.08,
        ease: 'expo.out',
        force3D: true,
        overwrite: 'auto',
      });
    },
  });

  // Refresh trigger measurements after fonts and images settle
  document.fonts?.ready?.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

function runBootSequence(onComplete) {
  const overlay = document.getElementById('boot-overlay');
  const canvasWrap = document.getElementById('loader-canvas');
  const inner = overlay?.querySelector('.boot-inner');
  const corners = overlay?.querySelectorAll('.boot-corner');
  const bar = document.getElementById('boot-bar');
  const pct = document.getElementById('boot-pct');
  const status = document.getElementById('boot-status');

  if (!overlay || prefersReduced) {
    overlay?.classList.add('is-done');
    onComplete?.();
    return;
  }

  const glLoader = createLoaderShader(canvasWrap);
  if (glLoader && canvasWrap) {
    canvasWrap.classList.add('is-gl');
  }

  const state = { progress: 0, dissolve: 0 };
  const tl = gsap.timeline({
    onComplete: () => {
      glLoader?.dispose();
      overlay.classList.add('is-done');
    },
  });

  // Trigger hero reveal partway through the GPU iris dissolve for seamless handoff
  let revealed = false;

  tl.to(state, {
    progress: 0.32,
    duration: 0.95,
    ease: 'power2.out',
    onUpdate: () => {
      const v = Math.round(state.progress * 100);
      glLoader?.setProgress(state.progress);
      if (pct) pct.textContent = `${String(v).padStart(3, '0')}%`;
      if (bar) bar.style.transform = `scaleX(${state.progress})`;
      if (status) status.textContent = 'INIT';
    },
  })
    .to(state, {
      progress: 0.70,
      duration: 1.25,
      ease: 'power2.inOut',
      onUpdate: () => {
        const v = Math.round(state.progress * 100);
        glLoader?.setProgress(state.progress);
        if (pct) pct.textContent = `${String(v).padStart(3, '0')}%`;
        if (bar) bar.style.transform = `scaleX(${state.progress})`;
        if (status) status.textContent = v < 54 ? 'SYNC' : 'MESH';
      },
    })
    .to(state, {
      progress: 1,
      duration: 1.05,
      ease: 'expo.out',
      onUpdate: () => {
        const v = Math.round(state.progress * 100);
        glLoader?.setProgress(state.progress);
        if (pct) pct.textContent = `${String(v).padStart(3, '0')}%`;
        if (bar) bar.style.transform = `scaleX(${state.progress})`;
        if (status) status.textContent = v < 96 ? 'CALIBRATING' : 'ONLINE';
      },
    })
    .to(
      [inner, ...(corners || [])],
      {
        opacity: 0,
        scale: 0.96,
        duration: 0.45,
        ease: 'power3.inOut',
      },
      '+=0.42'
    )
    .to(
      state,
      {
        dissolve: 1,
        duration: 1.25,
        ease: 'expo.inOut',
        onUpdate: () => {
          glLoader?.setDissolve(state.dissolve);
          if (!revealed && state.dissolve > 0.36) {
            revealed = true;
            onComplete?.();
          }
        },
      },
      '<0.1'
    );

  // Fallback if GL context was unavailable
  if (!glLoader) {
    tl.to(overlay, { opacity: 0, duration: 0.45, ease: 'power2.out' }, '-=0.5');
  }
}

// ── Boot everything ──
renderStaticSections();
initHonorsLedger();
initClock();
initHeaderAndNav();
initReticle();

// Smooth scrolling via Lenis (disabled when reduced motion requested)
let lenisInstance = null;
if (!prefersReduced) {
  lenisInstance = new Lenis({
    duration: 1.35,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenisInstance.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenisInstance.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Anchor smooth scroll integration
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenisInstance.scrollTo(target, { offset: id === '#top' ? 0 : -40 });
    });
  });
}

// Live WebGL hero shader — locked to ordered Bayer Dither at 1.7x density
createHeroShader(document.getElementById('hero-shader'));

// Signal divider canvas
initSignalStrip(document.getElementById('signal-strip-canvas'));

// Radar & Shell
initRadarChart(document.getElementById('radar-chart'), document.getElementById('radar-bars'));
initTerminal(
  document.getElementById('terminal-output'),
  document.getElementById('terminal-input'),
  document.getElementById('terminal-suggestions')
);

// GitHub telemetry
initGithubTelemetry(document.getElementById('telemetry'));

// Optical archive gallery (halftone + hover optical + FLIP zoom lightbox)
initGallery(
  document.getElementById('lens-grid'),
  document.getElementById('lightbox'),
  {
    onLockScroll: (locked) => {
      if (!lenisInstance) return;
      if (locked) lenisInstance.stop();
      else lenisInstance.start();
    },
  }
);

// Contact form + copy button
initContactForm(document.getElementById('contact-form'), document.getElementById('copy-email-btn'));

// Boot sequence & hero title decode (no clearProps to avoid GPU layer-drop snap)
runBootSequence(() => {
  const scrambleEl = document.getElementById('hero-scramble');
  if (!prefersReduced) {
    gsap.fromTo(
      '.hero-title-row > span',
      { yPercent: 105 },
      {
        yPercent: 0,
        duration: 1.05,
        stagger: 0.11,
        ease: 'expo.out',
        force3D: true,
      }
    );
    scrambleText(scrambleEl, 'Frontend & WebGL', { duration: 840 });
    setTimeout(() => startPeriodicGlitch(scrambleEl, 'Frontend & WebGL'), 920);
  }
  initReveals();
});
