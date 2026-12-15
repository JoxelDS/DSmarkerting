#!/usr/bin/env node
// Regenerates the raster images in static/ from the vector logo:
//   favicon.ico, assets/apple-touch-icon.png, assets/icon-192.png, assets/icon-512.png,
//   assets/og-en.png, assets/og-es.png
// Only needed when the logo or the headline changes. The results are committed, so the
// normal build (build.mjs) never needs this script or Playwright.
//
//   node website/tools/make-images.mjs        (needs the "playwright" package and Chromium)

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const st = (p) => join(root, 'static', p);
const copy = (lang) => JSON.parse(readFileSync(join(root, 'src', 'copy', `${lang}.json`), 'utf8'));
const font = readFileSync(st('assets/inter.woff2')).toString('base64');
const icon = readFileSync(st('assets/icon.svg'), 'utf8');
const logo = readFileSync(st('assets/logo.svg'), 'utf8');

const browser = await chromium.launch();

// Square icons.
for (const [size, file] of [[32, 'favicon-32.png'], [180, 'assets/apple-touch-icon.png'], [192, 'assets/icon-192.png'], [512, 'assets/icon-512.png']]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;background:#0A0A0A">${icon.replace('<svg', `<svg width="${size}" height="${size}"`)}</body>`);
  const png = await page.screenshot({ type: 'png' });
  if (size === 32) writeFileSync(st('favicon.ico'), ico(png, 32));
  else writeFileSync(st(file), png);
  await page.close();
}

// Share images, 1200 x 630, one per language.
for (const lang of ['en', 'es']) {
  const c = copy(lang);
  const strip = (s) => s.replace(/<[^>]+>/g, '');
  const offer = strip(c['hero.offer']).split('. ').slice(0, 2).join('. ') + '.';
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<!doctype html><html lang="${lang}"><style>
    @font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:400 900}
    *{margin:0;box-sizing:border-box}
    body{width:1200px;height:630px;background:#0A0A0A;color:#fff;font-family:Inter,sans-serif;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between;-webkit-font-smoothing:antialiased;font-feature-settings:"ss01","cv11"}
    .logo svg{height:88px;width:auto;display:block}
    h1{font-size:${lang === 'es' ? 60 : 64}px;line-height:1;letter-spacing:-.05em;font-weight:800;max-width:900px;text-wrap:balance}
    h1 span{display:block;font-weight:400;color:#A6A6A6;letter-spacing:-.045em;margin-top:.1em}
    .row{display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid #292929;padding-top:26px;font-size:30px;letter-spacing:-.02em}
    .row b{font-weight:650}.row span{color:#A6A6A6}
  </style><body>
    <div class="logo">${logo}</div>
    <h1>${c['hero.h1a']}<span>${c['hero.h1b']}</span></h1>
    <div class="row"><b>${offer}</b><span>dsmarketing.company</span></div>
  </body></html>`);
  await page.evaluate(() => document.fonts.ready);
  writeFileSync(st(`assets/og-${lang}.png`), await page.screenshot({ type: 'png' }));
  await page.close();
}

await browser.close();
console.log('images written to static/');

// A .ico file that wraps one PNG. Every current browser reads this form.
function ico(png, size) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
  head.writeUInt8(size, 6); head.writeUInt8(size, 7); head.writeUInt8(0, 8); head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
  head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}
