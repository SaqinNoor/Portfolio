import * as THREE from 'three';

/**
 * Hero optical shader — real-time Three.js GLSL field.
 * Three modes:
 *   0 = Halftone (rotated 45° optical screen dots modulated by fBM + wave + sweep)
 *   1 = Matrix   (ctOS dot-matrix terrain with crosshairs + perspective pulses)
 *   2 = Dither   (8×8 ordered Bayer dither over fluid interference topology)
 */

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uPointer;       // normalized 0..1 with bottom-left origin
  uniform float uPointerAmt;   // damped hover strength 0..1
  uniform float uScroll;       // normalized scroll progress 0..1
  uniform float uDensity;      // cell size factor (0.5..1.8)
  uniform float uMode;         // 0 = halftone, 1 = matrix, 2 = bayer dither

  // Compact 2D hash & value noise
  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  // Exact 4x4 recursive Bayer matrix yielding 8x8 ordered threshold
  float bayer2(vec2 a) {
    a = floor(a);
    return fract(a.x * 0.5 + a.y * a.y * 0.75);
  }

  float bayer4(vec2 a) {
    return bayer2(0.5 * a) * 0.25 + bayer2(a);
  }

  float bayer8(vec2 a) {
    return bayer4(0.5 * a) * 0.25 + bayer2(a);
  }

  // Shared underlying signal topology (ctOS urban field + radar sweep + pointer lens)
  float sampleField(vec2 p, vec2 aspectUv, vec2 pointerUv) {
    float t = uTime * 0.22;

    // Layered topographic contour field
    vec2 drift = vec2(t * 0.35, -t * 0.18 + uScroll * 1.15);
    float n1 = fbm(p * 1.45 + drift);
    float n2 = fbm(p * 2.6 - drift * 0.7 + vec2(n1 * 1.6));
    float topo = smoothstep(0.18, 0.88, n2);

    // Subtle concentric signal wave from upper-right focal origin
    vec2 origin = vec2(0.76, 0.56);
    float dOrigin = length(aspectUv - origin);
    float ring = sin(dOrigin * 16.0 - uTime * 1.25) * 0.5 + 0.5;
    float radialMask = exp(-dOrigin * 1.15);

    // ctOS diagonal photometric scan sweep
    float sweepPos = fract(uTime * 0.085) * 2.4 - 0.7;
    float diag = (aspectUv.x * 0.65 + aspectUv.y * 0.35);
    float sweep = exp(-pow((diag - sweepPos) * 7.5, 2.0)) * 0.42;

    // Interactive optical aperture ripple around cursor
    float dPtr = length(aspectUv - pointerUv);
    float lens = exp(-dPtr * 3.8) * uPointerAmt * 0.62;
    float ripple = sin(dPtr * 28.0 - uTime * 4.2) * exp(-dPtr * 4.2) * uPointerAmt * 0.25;

    // Bias intensity toward right/outer zones so left display type stays razor crisp
    float composition = smoothstep(0.0, 0.9, length(aspectUv - vec2(0.24, 0.50)));

    float val = topo * 0.62 + ring * radialMask * 0.38 + sweep + lens + ripple;
    val *= mix(0.32, 1.08, composition);
    return clamp(val, 0.0, 1.0);
  }

  void main() {
    vec2 frag = gl_FragCoord.xy;
    float minDim = min(uResolution.x, uResolution.y);
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    vec2 uv = vUv;
    vec2 aspectUv = vec2(uv.x * aspect, uv.y);
    vec2 pointerUv = vec2(uPointer.x * aspect, uPointer.y);

    // Shift field slightly with scroll
    vec2 fieldP = (uv - 0.5) * vec2(aspect, 1.0) * 2.0;

    float lum = 0.0;

    if (uMode < 0.5) {
      // ── MODE 0: ROTATED OPTICAL HALFTONE SCREEN ──
      float cellPx = mix(18.0, 7.5, clamp((uDensity - 0.5) / 1.3, 0.0, 1.0));
      // 30° screen angle prevents moiré aliasing and looks authentically lithographic
      float ang = 0.5236;
      mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
      vec2 rFrag = rot * (frag - 0.5 * uResolution);
      vec2 cell = (fract(rFrag / cellPx) - 0.5);
      vec2 cellCenterFrag = (floor(rFrag / cellPx) + 0.5) * cellPx;
      vec2 origCenter = (transpose(rot) * cellCenterFrag) + 0.5 * uResolution;
      vec2 cUv = origCenter / uResolution;
      vec2 cAspect = vec2(cUv.x * aspect, cUv.y);
      vec2 cFieldP = (cUv - 0.5) * vec2(aspect, 1.0) * 2.0;

      float f = sampleField(cFieldP, cAspect, pointerUv);
      float radius = sqrt(f) * 0.44;
      float dist = length(cell);
      float aa = max(1.0 / cellPx, 0.03);
      float dotMask = 1.0 - smoothstep(radius - aa, radius + aa, dist);

      // Subtle contour ring luminance boost
      float grain = hash21(floor(rFrag / cellPx) + floor(uTime * 0.5)) * 0.08;
      lum = dotMask * mix(0.28, 0.88, f) + dotMask * grain;

      // Extra razor-sharp concentric ring pulse
      float dPtr = length(cAspect - pointerUv);
      float ringLine = smoothstep(0.015, 0.0, abs(dPtr - (0.14 + 0.04 * sin(uTime * 2.0)))) * uPointerAmt;
      lum += ringLine * 0.35;
    } else if (uMode < 1.5) {
      // ── MODE 1: ctOS DOT MATRIX & CROSSHAIR GRID ──
      float cellPx = mix(28.0, 12.0, clamp((uDensity - 0.5) / 1.3, 0.0, 1.0));
      vec2 gUv = frag / cellPx;
      vec2 gId = floor(gUv);
      vec2 gLocal = fract(gUv) - 0.5;

      vec2 cUv = (gId + 0.5) * cellPx / uResolution;
      vec2 cAspect = vec2(cUv.x * aspect, cUv.y);
      vec2 cFieldP = (cUv - 0.5) * vec2(aspect, 1.0) * 2.0;

      float f = sampleField(cFieldP, cAspect, pointerUv);

      // Crisp micro-square dot
      float boxSz = mix(0.04, 0.30, f * f);
      float box = step(max(abs(gLocal.x), abs(gLocal.y)), boxSz);

      // Sparse crosshair ticks every 4th cell for authentic ctOS telemetry vibe
      vec2 macroLocal = fract(gUv / 4.0) - 0.5;
      float isNode = step(mod(gId.x, 4.0), 0.1) * step(mod(gId.y, 4.0), 0.1);
      float crossH = step(abs(gLocal.y), 0.045) * step(abs(gLocal.x), 0.34);
      float crossV = step(abs(gLocal.x), 0.045) * step(abs(gLocal.y), 0.34);
      float crossMark = max(crossH, crossV) * isNode * 0.42;

      // Subtle traveling horizontal scan bar
      float scanY = fract(-uTime * 0.12);
      float scanBar = exp(-abs(cUv.y - scanY) * 32.0) * 0.32;

      // Thin architectural grid line flicker on active zones
      float edgeLine = (step(0.47, abs(gLocal.x)) + step(0.47, abs(gLocal.y))) * smoothstep(0.55, 0.95, f) * 0.12;

      // Random telemetry flicker on bright peaks
      float flicker = step(0.92, hash21(gId + floor(uTime * 3.0) * 0.13)) * step(0.5, f) * 0.35;

      lum = box * (0.2 + 0.72 * f) + crossMark + scanBar * box + edgeLine + flicker;
      // Add faint structural dot where matrix is inactive
      lum = max(lum, step(length(gLocal), 0.055) * 0.07);
      // Unused var guard
      macroLocal = macroLocal;
    } else {
      // ── MODE 2: 8×8 ORDERED BAYER DITHER FIELD ──
      float pxScale = mix(4.0, 2.0, clamp((uDensity - 0.5) / 1.3, 0.0, 1.0));
      vec2 dCoord = floor(frag / pxScale);
      vec2 dUv = (dCoord * pxScale) / uResolution;
      vec2 dAspect = vec2(dUv.x * aspect, dUv.y);
      vec2 dFieldP = (dUv - 0.5) * vec2(aspect, 1.0) * 2.0;

      float f = sampleField(dFieldP, dAspect, pointerUv);
      // Sculptural interference bands amplify Bayer pattern legibility
      float contour = sin(f * 18.0 - uTime * 0.4) * 0.12;
      float signal = clamp(f * 0.88 + contour, 0.0, 1.0);
      float threshold = bayer8(dCoord);

      float on = step(threshold, signal * 0.78);
      lum = on * mix(0.24, 0.74, signal);
    }

    // Subtle crisp CRT micro-scanline modulation (very light, sterile)
    float scanline = 0.94 + 0.06 * sin(frag.y * 1.45);
    lum *= scanline;

    // Gentle fade toward very bottom edge to merge seamlessly into pure black
    float bottomFade = smoothstep(0.0, 0.22, uv.y);
    lum *= bottomFade;

    // Keep maximum luminance refined & photographic, never harsh blinding white
    vec3 col = vec3(clamp(lum * 0.82, 0.0, 0.92));

    // Tiny neutral optical grain to prevent 8-bit banding in dark falloff
    col += (hash21(frag + fract(uTime) * 100.0) - 0.5) * 0.015;

    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;

export function createHeroShader(container, { onModeReady } = {}) {
  if (!container) return null;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    return null; // Graceful CSS fallback already painted on .hero-canvas-wrap
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
    uTime: { value: 2.4 },
    uPointer: { value: new THREE.Vector2(0.72, 0.54) },
    uPointerAmt: { value: 0.0 },
    uScroll: { value: 0.0 },
    uDensity: { value: 1.7 },
    uMode: { value: 2.0 },
  };

  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  const targetPointer = new THREE.Vector2(0.72, 0.54);
  let targetPointerAmt = 0;
  let isVisible = true;
  let targetMode = 2;

  const timer = new THREE.Timer();
  timer.connect(document);

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
    if (prefersReduced) {
      renderer.render(scene, camera);
    }
  }

  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function onPointerMove(e) {
    if (!canHover || (e.pointerType && e.pointerType !== 'mouse')) return;
    const rect = container.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = 1.0 - (e.clientY - rect.top) / Math.max(rect.height, 1);
    targetPointer.set(
      Math.max(0, Math.min(1, x)),
      Math.max(0, Math.min(1, y))
    );
    targetPointerAmt = 1.0;
  }

  function onPointerLeave() {
    targetPointerAmt = 0.0;
  }

  function onScroll() {
    const maxScroll = Math.max(container.clientHeight, 1);
    uniforms.uScroll.value = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const io = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
    },
    { threshold: 0.01 }
  );
  io.observe(container);

  if (canHover) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // Render initial frame immediately
  renderer.render(scene, camera);

  if (!prefersReduced) {
    renderer.setAnimationLoop(() => {
      if (!isVisible) return;
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      uniforms.uTime.value += dt;
      uniforms.uPointer.value.lerp(targetPointer, Math.min(1, dt * 8.0));
      uniforms.uPointerAmt.value += (targetPointerAmt - uniforms.uPointerAmt.value) * Math.min(1, dt * 4.5);
      uniforms.uMode.value = targetMode;
      renderer.render(scene, camera);
    });
  }

  if (onModeReady) onModeReady();

  return {
    setMode(modeIndex) {
      targetMode = Number(modeIndex) || 0;
      uniforms.uMode.value = targetMode;
      if (prefersReduced || !isVisible) renderer.render(scene, camera);
    },
    setDensity(val) {
      uniforms.uDensity.value = Math.max(0.5, Math.min(1.8, Number(val) || 1.7));
      if (prefersReduced || !isVisible) renderer.render(scene, camera);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      timer.dispose();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
