#!/usr/bin/env node
// Builds the two static pages (English at /, Spanish at /es/) from one template.
// No dependencies. Run:  node website/build.mjs
//
//   src/template.html   page structure, shared by both languages
//   src/styles.css      inlined into each page
//   src/app.js          inlined into each page
//   src/copy/en.json    every English string
//   src/copy/es.json    every Spanish string (same keys)
//   static/             copied into dist/ as-is (fonts, icons, robots.txt, ...)
//
// Output goes to dist/, which is the folder to deploy.

import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const dist = join(here, 'dist');

const SITE = 'https://dsmarketing.company';
const WA_NUMBER = '17865689299';
const TEL = 'tel:+17865689299';
const PHONE = '(786) 568-9299';

// Live Stripe checkout links, as supplied by the owner. They must match character for character.
const STRIPE = {
  97: 'https://buy.stripe.com/bJe7sL7XQedOfFh4HG1oI0o',
  149: 'https://buy.stripe.com/cNi4gz1zsb1C0Kn8XW1oI0p',
  400: 'https://buy.stripe.com/eVq28r1zs0mY78L1vu1oI0j',
};
// The offer. JSON-LD is generated from this list so its numbers cannot drift from the page.
const PLANS = [
  { price: 97, key: 'plan.a' },
  { price: 149, key: 'plan.b' },
  { price: 400, key: 'plan.c' },
];
const LANGS = {
  en: { path: '/', root: './', other: 'es', otherHref: 'es/', ogLocale: 'en_US' },
  es: { path: '/es/', root: '../', other: 'en', otherHref: '../', ogLocale: 'es_US' },
};

const read = (p) => readFileSync(join(src, p), 'utf8');
const template = read('template.html');
const css = minifyCss(read('styles.css'));
const js = read('app.js').trim();
const logoSprite = read('partials/logo-sprite.html').trim();
const copy = { en: JSON.parse(read('copy/en.json')), es: JSON.parse(read('copy/es.json')) };

const problems = [];

// Both languages must define exactly the same keys.
for (const k of Object.keys(copy.en)) if (!(k in copy.es)) problems.push(`es.json is missing "${k}"`);
for (const k of Object.keys(copy.es)) if (!(k in copy.en)) problems.push(`en.json is missing "${k}"`);

// A key that starts with "wa." is a WhatsApp message. It also gets a ready-made link.
for (const lang of Object.keys(copy)) {
  for (const [k, v] of Object.entries({ ...copy[lang] })) {
    if (k.startsWith('wa.')) {
      copy[lang][`link.${k}`] = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(v)}`;
    }
  }
}

// Typographic apostrophes in visible text (you're, don't). Message text and links are left alone.
for (const lang of Object.keys(copy)) {
  for (const [k, v] of Object.entries(copy[lang])) {
    if (k.startsWith('wa.') || k.startsWith('link.')) continue;
    copy[lang][k] = v.replace(/(\p{L})'(\p{L})/gu, '$1’$2');
  }
}

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const stripTags = (s) => String(s).replace(/<[^>]+>/g, '');

function render(lang) {
  const dict = copy[lang];
  const meta = LANGS[lang];
  const used = new Set();
  const get = (key, where) => {
    if (!(key in dict)) { problems.push(`[${lang}] unknown key "${key}" in ${where}`); return ''; }
    used.add(key);
    return dict[key];
  };

  let html = template;

  // 1. Attributes:  data-ta="href:link.wa.plan149,aria-label:plans.cta.aria"
  html = html.replace(/<([a-zA-Z0-9]+)((?:\s[^<>]*?)?)\sdata-ta="([^"]+)"([^<>]*)>/g, (m, tag, before, spec, after) => {
    const attrs = spec.split(',').map((pair) => {
      const i = pair.indexOf(':');
      const name = pair.slice(0, i).trim();
      const key = pair.slice(i + 1).trim();
      return ` ${name}="${escAttr(get(key, `data-ta on <${tag}>`))}"`;
    }).join('');
    return `<${tag}${before} data-ta="${spec}"${attrs}${after}>`;
  });

  // 2. Text:  <h1 data-t="hero.title"></h1>  (the element is left empty in the template)
  html = html.replace(/data-t="([^"]+)"([^<>]*)><\//g, (m, key, rest) => `data-t="${key}"${rest}>${get(key, 'data-t')}</`);
  // An element carrying data-t must be empty in the template; anything else is a mistake.
  for (const tag of template.match(/data-t="[^"]+"[^<>]*>(?!<\/)/g) || []) problems.push(`template: element with ${tag.slice(0, 60)} is not empty`);

  // 3. Plain placeholders, for <head> and JSON-LD:  {{key}}  {{text:key}}  {{json:key}}
  html = html.replace(/\{\{(text:|json:|attr:)?([a-zA-Z0-9_.\-]+)\}\}/g, (m, mode, key) => {
    const v = get(key, 'placeholder');
    if (mode === 'text:') return stripTags(v);
    if (mode === 'attr:') return escAttr(stripTags(v));
    if (mode === 'json:') return JSON.stringify(stripTags(v)).slice(1, -1);
    return v;
  });

  // 4. The other language, shipped inside the page so the toggle can switch in place.
  const otherDict = {};
  for (const k of used) otherDict[k] = copy[meta.other][k];
  const i18n = JSON.stringify(otherDict).replace(/</g, '\\u003c');

  // 5. Build-time values.
  const vars = {
    '@lang': lang,
    '@other': meta.other,
    '@otherHref': meta.otherHref,
    '@root': meta.root,
    '@site': SITE,
    '@canonical': SITE + meta.path,
    '@ogLocale': meta.ogLocale,
    '@ogLocaleAlt': LANGS[meta.other].ogLocale,
    '@css': css,
    '@js': js,
    '@logoSprite': logoSprite,
    '@stripe97': STRIPE[97],
    '@stripe149': STRIPE[149],
    '@stripe400': STRIPE[400],
    '@tel': TEL,
    '@phone': PHONE,
    '@jsonld': jsonLd(lang, dict),
    '@i18n': i18n,
    '@year': String(new Date().getFullYear()),
  };
  html = html.replace(/\{\{(@[a-zA-Z0-9]+)\}\}/g, (m, name) => {
    if (!(name in vars)) { problems.push(`unknown build value ${name}`); return ''; }
    return vars[name];
  });

  // Report strings that exist but are never shown.
  for (const k of Object.keys(dict)) {
    if (!used.has(k) && !k.startsWith('link.') && !(k.startsWith('wa.') && used.has(`link.${k}`))) {
      problems.push(`[${lang}] "${k}" is defined but not used in the template`);
    }
  }
  return html;
}

function jsonLd(lang, dict) {
  const url = SITE + LANGS[lang].path;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': SITE + '/#org',
    name: 'DS Marketing',
    legalName: 'Joxel Business LLC',
    url,
    logo: SITE + '/assets/icon-512.png',
    image: `${SITE}/assets/og-${lang}.png`,
    telephone: '+1-786-568-9299',
    description: stripTags(dict['meta.desc']),
    areaServed: { '@type': 'City', name: 'Miami', containedInPlace: { '@type': 'State', name: 'Florida' } },
    knowsLanguage: ['en', 'es'],
    contactPoint: { '@type': 'ContactPoint', telephone: '+1-786-568-9299', contactType: 'sales', availableLanguage: ['English', 'Spanish'] },
    makesOffer: PLANS.map((p) => ({
      '@type': 'Offer',
      name: stripTags(dict[`${p.key}.name`]),
      description: stripTags(dict[`${p.key}.for`]),
      url: url + '#plans',
      priceSpecification: { '@type': 'UnitPriceSpecification', price: p.price, priceCurrency: 'USD', unitCode: 'MON', billingIncrement: 1 },
    })),
  };
  return JSON.stringify(data).split('<').join('\\u003c');
}

function minifyCss(s) {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')
    .trim();
}

const pages = { en: render('en'), es: render('es') };

// Guards on the things that must never be wrong.
for (const [lang, html] of Object.entries(pages)) {
  for (const [price, url] of Object.entries(STRIPE)) {
    if (!html.includes(`href="${url}"`)) problems.push(`[${lang}] Stripe link for $${price} is missing or altered`);
  }
  for (const u of html.match(/https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+/g) || []) {
    if (!Object.values(STRIPE).includes(u)) problems.push(`[${lang}] unknown Stripe link ${u}`);
  }
  for (const must of ['$97', '$149', '$400', '$500', '$1,000', TEL, `https://wa.me/${WA_NUMBER}`]) {
    if (!html.includes(must)) problems.push(`[${lang}] "${must}" does not appear on the page`);
  }
  // $99 is DS Answering sold on its own. It must not appear here: it reads as a second website price.
  if (/\$99(?![0-9,])/.test(html)) problems.push(`[${lang}] "$99" appears on the page`);
  if (html.includes('{{')) problems.push(`[${lang}] an unfilled placeholder is left in the page`);
}

if (problems.length) {
  console.error('Build stopped:\n' + [...new Set(problems)].map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'es'), { recursive: true });
if (existsSync(join(here, 'static'))) cpSync(join(here, 'static'), dist, { recursive: true });
writeFileSync(join(dist, 'index.html'), pages.en);
writeFileSync(join(dist, 'es', 'index.html'), pages.es);

const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(1) + ' KB';
console.log(`dist/index.html     ${kb(pages.en)}`);
console.log(`dist/es/index.html  ${kb(pages.es)}`);
