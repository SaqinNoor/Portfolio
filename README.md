<div align="center">
  <a href="https://saqin.is-a.dev">
    <img src="public/og-image.png" alt="Saqin Noor · Frontend & WebGL" width="100%" />
  </a>
</div>

<p align="center">
  <a href="https://saqin.is-a.dev"><img src="https://img.shields.io/badge/LIVE-saqin.is--a.dev-FFFFFF?style=for-the-badge&labelColor=050505&logo=vercel&logoColor=FFFFFF" alt="Live site: saqin.is-a.dev" /></a>
  <img src="https://img.shields.io/badge/STACK-Vite%20%C2%B7%20Three.js%20%C2%B7%20GSAP-0A0A0A?style=for-the-badge" alt="Stack: Vite, Three.js, GSAP" />
  <img src="https://img.shields.io/badge/SHADERS-GLSL%20%C2%B7%20Bayer%208%C3%978-0A0A0A?style=for-the-badge" alt="Shaders: GLSL Bayer 8x8" />
  <img src="https://img.shields.io/badge/FRAMES-20%20Dhaka%20Archive-0A0A0A?style=for-the-badge" alt="20 Dhaka Archive Frames" />
</p>

<p align="center">
  Sterile monochrome portfolio inspired by <strong>ctOS</strong> optical interfaces.<br />
  Engineered with zero frontend frameworks: pure semantic HTML, OKLCH CSS, vanilla ES modules, custom WebGL shaders, and fluid scroll choreography.
</p>

---

### `01` · Visual & Engineering Highlights

| SYSTEM | IMPLEMENTATION |
|:--|:--|
| **Hero Optical Field** | Real-time Three.js GLSL fragment shader locked to **8×8 ordered Bayer dithering (`1.7×`)** with layered fBM topography, concentric radar ripples, scanlines, scroll depth, `THREE.Timer`, and desktop-only pointer aperture refraction. |
| **Calibration Loader** | Fullscreen WebGL boot sequence featuring concentric Bayer dither shockwaves, rotating radar sweep, degree ticks, CRT glitch slices, animated **Dither Prism** mark, and a GPU radial iris dissolve into the live hero. |
| **Optical Archive** | **20** curated Dhaka photographs rendered through DPR-scaled monochrome halftone (`2D Canvas` to avoid browser WebGL context caps). Hover sweeps a full-color optical scanline; click launches a shared-element **GSAP FLIP** fullscreen lightbox with decoded neighbor prefetching and balanced 3-column desktop masonry (`< 1.6%` variance). |
| **Dither Prism Identity** | Custom monochrome geometric mark (`favicon.svg`, multi-size PNG/ICO, and 2× supersampled procedural `og-image.png`) with stepped column-wave cascade, pixel flicker, and hover scatter fan. |
| **Typography & Motion** | `Geist` + `Geist Mono` (`tabular-nums`), steady halftone dot-matrix display name with stepped scatter echo, layout-locked periodic micro-scramble subtitle, Lenis smooth scrolling, and eased GSAP ScrollTrigger batch reveals (no competing CSS transform snaps). |
| **Optical Reticle Cursor** | Dual-layer frame-rate-independent smoothed reticle (dot, ring, live `X · Y` coordinates) with shape morphing over interactive elements and text inputs. Native cursor hidden on fine-pointer desktops. |
| **Interactive Dossier** | 6-axis SVG proficiency radar with bidirectional bar/node highlighting, live `saqin@dhk:~$` terminal shell (history + tab completion), filterable Honors ledger (`15` awards · `8` first places), and live GitHub telemetry with a 56-day pulse dot matrix. |

---

### `02` · Repository Map

```text
Portfolio/
├── index.html                  # Semantic markup, SEO @graph, OG/Twitter tags & noscript fallback
├── vite.config.js              # Asset copy plugin (Photographs/*.webp), manual chunks & /api dev proxy
├── vercel.json                 # Canonical 301 redirect, security headers & immutable photo caching
├── favicon.svg                 # Perfected Dither Prism vector mark
├── api/
│   ├── dev-server.mjs          # Local Vite middleware mounting /api/*
│   ├── github.mjs              # Cached GitHub stats, languages, top repos & activity feed
│   └── contact.mjs             # Resend-powered contact endpoint with server validation
├── scripts/
│   └── generate-sitemap.mjs    # Automated sitemap.xml + image sitemap on build
├── public/
│   ├── favicon.{svg,ico,png}   # Regenerated Dither Prism multi-resolution icons
│   ├── og-image.png            # 1200×630 procedural Bayer 8×8 + Dither Prism social preview
│   ├── robots.txt              # Crawler rules (API excluded) & sitemap pointer
│   └── sitemap.xml             # Committed sitemap mirror; refreshed in dist on build
├── Photographs/                # 20 curated full-res WebP frames + 500px thumbnails
└── src/
    ├── main.js                 # App bootstrap, Lenis/GSAP reveals, clock, nav spy & reticle loop
    ├── data/portfolio.js       # Single source of truth for projects, roles, honors, skills & gallery
    ├── styles/
    │   ├── tokens.css          # Pure achromatic OKLCH tokens, fluid type scale & easing curves
    │   ├── base.css            # Reset, hairline guide rails, accessibility & custom cursor styles
    │   └── sections.css        # All section layouts, Dither Prism animations & lightbox framing
    ├── shaders/
    │   ├── heroShader.js       # Three.js GLSL Bayer 8×8 optical field
    │   ├── loaderShader.js     # Three.js GLSL calibration aperture & radial iris dissolve
    │   ├── halftoneCanvas.js   # DPR-scaled halftone signal strip divider
    │   └── photoShader.js      # Monochrome halftone rasterizer for archive cards
    └── components/
        ├── gallery.js          # Balanced masonry layout, prefetching & FLIP fullscreen lightbox
        ├── radarChart.js       # Interactive 6-axis SVG proficiency matrix
        ├── terminal.js         # saqin@dhk:~$ shell with history & tab completion
        ├── textScramble.js     # Initial decode + non-repetitive micro-glitch engine
        ├── githubTelemetry.js  # Live API/proxy telemetry dashboard & graceful rate-limit fallback
        └── contactForm.js      # Clipboard email copy & async contact submission
```

---

### `03` · Development

#### Prerequisites
- **Node.js** 18+ and **pnpm** (or npm)
- **Python 3 / uv** *(optional, for image optimization scripts)*

#### Commands

```bash
pnpm install        # install dependencies
pnpm run dev        # dev server + local /api middleware (http://localhost:5173)
pnpm run build      # production build + copy Photographs/*.webp + generate sitemap.xml
pnpm run preview    # preview dist/ locally (http://localhost:4173)
```

#### Optional Environment Variables (`.env`)
```env
RESEND_API_KEY=...  # enables email delivery via /api/contact
GITHUB_TOKEN=...    # raises GitHub API rate limit for /api/github
```

---

### `04` · SEO & Indexing
- Canonical `https://saqin.is-a.dev/` with 301 redirect from `saqinnoor.vercel.app`.
- Validated JSON-LD `@graph` (`Person`, `WebSite`, `ProfilePage`), Open Graph `profile` metadata, Twitter `summary_large_image`, `robots.txt`, and a last-modified image `sitemap.xml` (derived from git history on build).
- Full semantic `<noscript>` fallback containing biography, projects, leadership, and contact links.

---

<p align="center">
  <a href="https://saqin.is-a.dev"><img src="favicon.svg" width="38" height="38" alt="Dither Prism mark" /></a>
</p>

<p align="center">
  <sub><a href="https://saqin.is-a.dev">saqin.is-a.dev</a> &nbsp;·&nbsp; <a href="mailto:contact@saqin.is-a.dev">contact@saqin.is-a.dev</a> &nbsp;·&nbsp; Dhaka, Bangladesh &nbsp;·&nbsp; © 2026 Saqin Noor</sub>
</p>
