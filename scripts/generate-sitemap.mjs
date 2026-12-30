import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHOTOGRAPHS } from '../src/data/portfolio.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const SITE_URL = 'https://saqin.is-a.dev';
const SITEMAP_FILE = 'sitemap.xml';

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function getLastModified() {
  // Use the latest commit that touched indexable content so <lastmod> reflects
  // a real content change instead of every deploy.
  try {
    const date = execFileSync(
      'git',
      ['log', '-1', '--format=%cs', '--', 'index.html', 'src', 'Photographs', 'public/og-image.png'],
      { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  } catch {
    // Git metadata unavailable (e.g. source archive): fall back to today's UTC date.
  }
  return new Date().toISOString().slice(0, 10);
}

function renderImage(image) {
  return [
    '    <image:image>',
    `      <image:loc>${escapeXml(image.loc)}</image:loc>`,
    `      <image:title>${escapeXml(image.title)}</image:title>`,
    '    </image:image>',
  ].join('\n');
}

function buildSitemap() {
  const images = [
    { loc: `${SITE_URL}/og-image.png`, title: 'Saqin Noor · Frontend & WebGL' },
    ...PHOTOGRAPHS.map((photo) => ({
      loc: `${SITE_URL}${photo.full}`,
      title: photo.title,
    })),
  ];

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    '  <url>',
    `    <loc>${SITE_URL}/</loc>`,
    `    <lastmod>${getLastModified()}</lastmod>`,
    ...images.map(renderImage),
    '  </url>',
    '</urlset>',
    '',
  ].join('\n');
}

const sitemap = buildSitemap();
const publicOnly = process.argv.includes('--public');
const targets = publicOnly
  ? [resolve(rootDir, 'public', SITEMAP_FILE)]
  : [resolve(rootDir, 'dist', SITEMAP_FILE)];

for (const target of targets) {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, sitemap);
}

console.log(`✓ ${SITEMAP_FILE} written to ${targets.map((target) => target.replace(`${rootDir}/`, '')).join(', ')}`);
