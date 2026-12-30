import * as THREE from 'three';

/**
 * Fullscreen ctOS WebGL Calibration & Dissolve Loader Shader.
 * Features:
 *   - 8x8 ordered Bayer dither radial aperture & rotating radar sweep
 *   - Concentric telemetry shockwave rings synchronized to boot progress
 *   - Subtle sterile monochrome scanline & horizontal glitch displacement bursts
 *   - GPU Bayer-dither radial iris dissolve into the live hero canvas on completion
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
  uniform float uProgress;   // 0..1 boot calibration progress
  uniform float uDissolve;   // 0..1 Bayer radial dissolve out

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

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

  void main() {
    vec2 frag = gl_FragCoord.xy;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // Subtle quantized CRT slice glitch pulses during boot
    float sliceRow = floor(vUv.y * 28.0);
    float burstTick = floor(uTime * 11.0);
    float glitchGate = step(0.88, hash11(burstTick * 1.73 + sliceRow * 3.17)) * (1.0 - smoothstep(0.85, 1.0, uProgress));
    float glitchShift = (hash11(burstTick + sliceRow) - 0.5) * 0.032 * glitchGate;

    vec2 uv = vec2(vUv.x + glitchShift, vUv.y);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float r = length(p);
    float angle = atan(p.y, p.x);

    // Bayer coordinate grid matching hero's crisp crispness
    vec2 bCoord = floor(frag / 2.0);
    float threshold = bayer8(bCoord);

    // Expanding aperture wave driven by boot progress
    float waveR = mix(0.06, 0.92, pow(uProgress, 0.85));
    float ringBand = exp(-pow((r - waveR) * 16.0, 2.0));
    float echoRing = exp(-pow((r - waveR * 0.68) * 28.0, 2.0)) * 0.45;

    // Secondary crisp calibrated concentric guide rings
    float guide1 = smoothstep(0.004, 0.0, abs(r - 0.16)) * 0.35;
    float guide2 = smoothstep(0.003, 0.0, abs(r - 0.30)) * 0.22 * smoothstep(0.25, 0.5, uProgress);
    float guide3 = smoothstep(0.003, 0.0, abs(r - 0.46)) * 0.14 * smoothstep(0.55, 0.85, uProgress);

    // Rotating angular radar sweep cone
    float sweepAng = mod(-uTime * 2.15, 6.2831853) - 3.1415926;
    float dAng = mod(angle - sweepAng + 9.424778, 6.2831853) - 3.1415926;
    float radarSweep = smoothstep(-0.95, 0.0, dAng) * step(dAng, 0.02) * exp(-r * 2.1) * 0.42;

    // Radial arc ticks along ring
    float tickPattern = step(0.92, cos(angle * 36.0)) * smoothstep(0.025, 0.0, abs(r - 0.21)) * smoothstep(0.1, 0.45, uProgress);

    // Precision crosshair hairlines
    float crossH = smoothstep(0.0022, 0.0, abs(p.y)) * step(0.06, abs(p.x)) * step(abs(p.x), 0.16 + uProgress * 0.22);
    float crossV = smoothstep(0.0022, 0.0, abs(p.x)) * step(0.06, abs(p.y)) * step(abs(p.y), 0.16 + uProgress * 0.22);

    // Sparse background ctOS dot grid
    vec2 gLocal = fract(p * 18.0) - 0.5;
    float bgDots = step(length(gLocal), 0.045) * 0.10 * smoothstep(0.95, 0.25, r);

    // Combine signal field and quantize through ordered 8x8 Bayer matrix
    float field =
      ringBand * 0.72 +
      echoRing +
      radarSweep +
      exp(-r * 3.8) * 0.24 * (0.6 + 0.4 * sin(r * 42.0 - uTime * 6.0));

    float ditherOn = step(threshold, clamp(field * 0.86, 0.0, 1.0));
    float lum = ditherOn * (0.28 + 0.62 * clamp(field, 0.0, 1.0));

    // Overlay razor-sharp vector telemetry lines & ticks
    lum = max(lum, guide1 + guide2 + guide3 + tickPattern * 0.55 + (crossH + crossV) * 0.42 + bgDots);

    // Scanline shimmer + flash at calibration lock
    float scan = 0.93 + 0.07 * sin(frag.y * 1.6 - uTime * 18.0);
    lum *= scan;
    lum += glitchGate * 0.08 * hash21(bCoord + uTime);

    float lockFlash = smoothstep(0.96, 1.0, uProgress) * (1.0 - smoothstep(0.0, 0.28, uDissolve));
    lum += lockFlash * ringBand * 0.45;

    // Slight radial vignette keeps focus tight
    lum *= smoothstep(1.25, 0.18, r);

    // Ordered Bayer radial iris dissolve out (reveals live hero seamlessly)
    float dissolveNoise = bayer8(floor(frag / 3.0)) * 0.28 + hash21(floor(frag / 6.0)) * 0.08;
    float openRadius = uDissolve * 1.55;
    float alpha = smoothstep(openRadius - 0.18, openRadius + 0.02, r + dissolveNoise * 0.65);

    // Keep solid black base until dissolve passes over each Bayer cell
    vec3 col = vec3(clamp(lum * 0.92, 0.0, 0.96));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

export function createLoaderShader(container) {
  if (!container) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uDissolve: { value: 0 },
  };

  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  scene.add(new THREE.Mesh(geometry, material));

  const timer = new THREE.Timer();
  timer.connect(document);

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
  }
  window.addEventListener('resize', resize);

  renderer.render(scene, camera);
  renderer.setAnimationLoop(() => {
    timer.update();
    uniforms.uTime.value += Math.min(timer.getDelta(), 0.05);
    renderer.render(scene, camera);
  });

  return {
    setProgress(v) {
      uniforms.uProgress.value = Math.max(0, Math.min(1, v));
    },
    setDissolve(v) {
      uniforms.uDissolve.value = Math.max(0, Math.min(1, v));
    },
    dispose() {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', resize);
      timer.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
