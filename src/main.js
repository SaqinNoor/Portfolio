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
import { initSignalStrip } from './shaders/halftoneCanvas.js';
import { scrambleText } from './components/textScramble.js';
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
      (s) => `<a href="${s.href}" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--compact">${s.label}</a>`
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
  const reticle = document.getElementById('reticle');
  const coords = document.getElementById('reticle-coords');
  if (!reticle || !coords) return;

  let tx = -100, ty = -100, cx = -100, cy = -100;
  let visible = false;

  window.addEventListener(
    'pointermove',
    (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        visible = true;
        reticle.classList.add('is-visible');
        coords.classList.add('is-visible');
      }
      coords.textContent = `${String(Math.round(tx)).padStart(4, '0')} · ${String(Math.round(ty)).padStart(4, '0')}`;
      const interactive = e.target.closest('a, button, input, textarea, [role="button"]');
      reticle.classList.toggle('is-active', Boolean(interactive));
    },
    { passive: true }
  );

  document.addEventListener('pointerleave', () => {
    visible = false;
    reticle.classList.remove('is-visible');
    coords.classList.remove('is-visible');
  });

  function loop() {
    cx += (tx - cx) * 0.22;
    cy += (ty - cy) * 0.22;
    reticle.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    coords.style.transform = `translate3d(${cx}px, ${cy + 16}px, 0)`;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

function initReveals() {
  if (prefersReduced) return;
  gsap.utils.toArray('.reveal').forEach((el) => {
    gsap.fromTo(
      el,
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: 0.65,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          once: true,
        },
      }
    );
  });
}

function runBootSequence(onComplete) {
  const overlay = document.getElementById('boot-overlay');
  const bar = document.getElementById('boot-bar');
  const pct = document.getElementById('boot-pct');
  const status = document.getElementById('boot-status');

  if (!overlay || prefersReduced) {
    overlay?.classList.add('is-done');
    onComplete?.();
    return;
  }

  const prog = { n: 0 };
  const tl = gsap.timeline({
    onComplete: () => {
      overlay.classList.add('is-done');
      onComplete?.();
    },
  });

  tl.to(prog, {
    n: 100,
    duration: 0.68,
    ease: 'power2.inOut',
    onUpdate: () => {
      const v = Math.round(prog.n);
      if (pct) pct.textContent = `${String(v).padStart(2, '0')}%`;
      if (bar) bar.style.transform = `scaleX(${prog.n / 100})`;
      if (status && v > 70) status.textContent = 'ONLINE';
    },
  }).to(overlay, {
    clipPath: 'inset(0 0 100% 0)',
    duration: 0.52,
    ease: 'power4.inOut',
  });
}

// ── Boot everything ──
renderStaticSections();
initHonorsLedger();
initClock();
initHeaderAndNav();
initReticle();

// Smooth scrolling via Lenis (disabled when reduced motion requested)
if (!prefersReduced) {
  const lenis = new Lenis({
    duration: 1.05,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Anchor smooth scroll integration
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: id === '#top' ? 0 : -40 });
    });
  });
}

// Live WebGL hero shader + console controls
const shader = createHeroShader(document.getElementById('hero-shader'));
const modeBtns = [...document.querySelectorAll('[data-shader-mode]')];
const modeReadout = document.getElementById('shader-mode-readout');
const densityInput = document.getElementById('shader-density');
const densityVal = document.getElementById('shader-density-val');

const MODE_LABELS = ['MODE 01 / HALFTONE', 'MODE 02 / MATRIX', 'MODE 03 / DITHER'];

function setShaderMode(idx) {
  shader?.setMode(idx);
  modeBtns.forEach((b) => {
    const active = Number(b.dataset.shaderMode) === idx;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  if (modeReadout) modeReadout.textContent = MODE_LABELS[idx] || MODE_LABELS[0];
}

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => setShaderMode(Number(btn.dataset.shaderMode)));
});

densityInput?.addEventListener('input', () => {
  const val = Number(densityInput.value);
  shader?.setDensity(val);
  if (densityVal) densityVal.textContent = `${val.toFixed(2)}×`;
});

// Signal divider canvas
initSignalStrip(document.getElementById('signal-strip-canvas'));

// Radar & Shell
initRadarChart(document.getElementById('radar-chart'), document.getElementById('radar-bars'));
initTerminal(
  document.getElementById('terminal-output'),
  document.getElementById('terminal-input'),
  document.getElementById('terminal-suggestions'),
  {
    onSetShaderMode: (idx) => setShaderMode(idx),
  }
);

// GitHub telemetry
initGithubTelemetry(document.getElementById('telemetry'));

// Optical archive gallery + lightbox
initGallery(
  document.getElementById('lens-grid'),
  [...document.querySelectorAll('[data-lens-mode]')],
  document.getElementById('lightbox')
);

// Contact form + copy button
initContactForm(document.getElementById('contact-form'), document.getElementById('copy-email-btn'));

// Boot sequence & hero title decode
runBootSequence(() => {
  if (!prefersReduced) {
    gsap.from('.hero-title-row > span', {
      yPercent: 105,
      duration: 0.72,
      stagger: 0.08,
      ease: 'power4.out',
      clearProps: 'transform',
    });
    scrambleText(document.getElementById('hero-scramble'), 'Frontend & WebGL', { duration: 760 });
  }
  initReveals();
  ScrollTrigger.refresh();
});
