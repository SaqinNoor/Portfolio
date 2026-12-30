import gsap from 'gsap';
import { RADAR_DATA } from '../data/portfolio.js';

const RADIUS = 112;
const NS = 'http://www.w3.org/2000/svg';

function polar(angleDeg, radius) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: radius * Math.cos(rad), y: radius * Math.sin(rad) };
}

function el(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

export function initRadarChart(svg, barsContainer) {
  if (!svg || !barsContainer) return;

  svg.setAttribute('viewBox', '-228 -166 456 332');
  svg.innerHTML = '';

  // Concentric reference polygons
  [0.25, 0.5, 0.75, 1].forEach((level) => {
    const pts = RADAR_DATA.map((d) => {
      const p = polar(d.angle, RADIUS * level);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');
    svg.appendChild(
      el('polygon', {
        points: pts,
        class: level === 1 ? 'radar-grid-poly radar-grid-poly--outer' : 'radar-grid-poly',
      })
    );
  });

  // Subtle radial axis ticks
  RADAR_DATA.forEach((d) => {
    const p = polar(d.angle, RADIUS);
    svg.appendChild(el('line', { x1: 0, y1: 0, x2: p.x.toFixed(1), y2: p.y.toFixed(1), class: 'radar-axis-line' }));
  });

  // Center crosshair
  svg.appendChild(el('line', { x1: -5, y1: 0, x2: 5, y2: 0, stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1 }));
  svg.appendChild(el('line', { x1: 0, y1: -5, x2: 0, y2: 5, stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1 }));

  const dataPoly = el('polygon', {
    points: RADAR_DATA.map(() => '0,0').join(' '),
    class: 'radar-data-area',
  });
  svg.appendChild(dataPoly);

  const dots = new Map();
  const labels = new Map();

  RADAR_DATA.forEach((d) => {
    const lp = polar(d.angle, RADIUS + 20);
    const anchor = Math.cos((d.angle * Math.PI) / 180) > 0.2 ? 'start' : Math.cos((d.angle * Math.PI) / 180) < -0.2 ? 'end' : 'middle';
    const text = el('text', {
      x: lp.x.toFixed(1),
      y: (lp.y + 3).toFixed(1),
      'text-anchor': anchor,
      class: 'radar-label-text',
    });
    text.textContent = d.label;
    svg.appendChild(text);
    labels.set(d.key, text);

    const dot = el('circle', {
      cx: 0,
      cy: 0,
      r: 4,
      class: 'radar-node',
      tabindex: 0,
      role: 'button',
      'aria-label': `${d.label}: ${d.value}% — ${d.sub}`,
    });
    svg.appendChild(dot);
    dots.set(d.key, dot);
  });

  // Build side readout bars
  barsContainer.innerHTML = RADAR_DATA.map(
    (d) => `
    <div class="radar-bar-item" data-key="${d.key}" tabindex="0">
      <div class="radar-bar-top">
        <span class="radar-bar-name">${d.label}</span>
        <span class="radar-bar-val" data-target="${d.value}">0</span>
      </div>
      <div class="radar-bar-track">
        <div class="radar-bar-fill" data-value="${d.value}"></div>
      </div>
      <span class="radar-bar-sub">${d.sub}</span>
    </div>
  `
  ).join('');

  const barItems = new Map();
  barsContainer.querySelectorAll('.radar-bar-item').forEach((item) => {
    barItems.set(item.dataset.key, item);
  });

  function setActive(key) {
    RADAR_DATA.forEach((d) => {
      const active = d.key === key;
      dots.get(d.key)?.classList.toggle('is-active', active);
      dots.get(d.key)?.setAttribute('r', active ? '6' : '4');
      labels.get(d.key)?.classList.toggle('is-active', active);
      barItems.get(d.key)?.classList.toggle('is-active', active);
    });
  }

  RADAR_DATA.forEach((d) => {
    const dot = dots.get(d.key);
    const label = labels.get(d.key);
    const bar = barItems.get(d.key);
    [dot, label, bar].forEach((node) => {
      if (!node) return;
      node.addEventListener('pointerenter', () => setActive(d.key));
      node.addEventListener('pointerleave', () => setActive(null));
      node.addEventListener('focus', () => setActive(d.key));
      node.addEventListener('blur', () => setActive(null));
    });
  });

  function applyProgress(t) {
    const pts = RADAR_DATA.map((d) => {
      const p = polar(d.angle, RADIUS * (d.value / 100) * t);
      dots.get(d.key)?.setAttribute('cx', p.x.toFixed(1));
      dots.get(d.key)?.setAttribute('cy', p.y.toFixed(1));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');
    dataPoly.setAttribute('points', pts);
  }

  let animated = false;
  function animateIn() {
    if (animated) return;
    animated = true;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      applyProgress(1);
      barsContainer.querySelectorAll('.radar-bar-fill').forEach((b) => {
        b.style.width = `${b.dataset.value}%`;
      });
      barsContainer.querySelectorAll('.radar-bar-val').forEach((v) => {
        v.textContent = v.dataset.target;
      });
      return;
    }

    const proxy = { t: 0 };
    gsap.to(proxy, {
      t: 1,
      duration: 0.9,
      ease: 'power3.out',
      onUpdate: () => applyProgress(proxy.t),
    });

    barsContainer.querySelectorAll('.radar-bar-fill').forEach((bar, i) => {
      setTimeout(() => {
        bar.style.width = `${bar.dataset.value}%`;
      }, 90 + i * 60);
    });

    barsContainer.querySelectorAll('.radar-bar-val').forEach((valEl, i) => {
      const target = Number(valEl.dataset.target);
      const p = { n: 0 };
      gsap.to(p, {
        n: target,
        duration: 0.75,
        delay: 0.08 + i * 0.06,
        ease: 'power2.out',
        onUpdate: () => {
          valEl.textContent = String(Math.round(p.n));
        },
      });
    });
  }

  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        animateIn();
        io.disconnect();
      }
    },
    { threshold: 0.25 }
  );
  io.observe(svg);
}
