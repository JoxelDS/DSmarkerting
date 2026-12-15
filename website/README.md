# DS Marketing website

The one-page site for dsmarketing.company. English is at `/`, Spanish is at `/es/`.
It is plain HTML and CSS with one small script. There is nothing to install to build it.

## Change something

| To change | Edit |
| --- | --- |
| Any English text | `src/copy/en.json` |
| Any Spanish text | `src/copy/es.json` (same keys as the English file) |
| Layout or sections | `src/template.html` |
| Look | `src/styles.css` |
| Prices in the schema data, phone number, Stripe links | the constants at the top of `build.mjs` |
| The logo | `src/partials/logo-sprite.html` (used on the page) and `static/assets/logo.svg`, `logo-black.svg`, `icon.svg` |

Then rebuild:

```
node website/build.mjs
```

The finished site is written to `website/dist/`. That folder is the whole site: upload or deploy it as it is.

The build stops with a message if the two languages do not have the same keys, if a Stripe link was altered,
if a price from the offer is missing from the page, or if `$99` appears anywhere.

## The offer (do not change without the owner)

- Website, $97/mo. Website + Answering, $149/mo. Revenue OS, $400/mo.
- $0 setup. Live in 48 hours. 12-month minimum, then month-to-month. The site is the client's after month 12.
- Price locked for life while subscribed.
- Pay once instead: Quick Start $500, Pro $1,000.
- Phone and WhatsApp: (786) 568-9299.

## Brand

Monochrome only: `#0A0A0A` background, `#141414` cards, `#292929` lines, `#FFFFFF` text, `#A6A6A6` muted text.
Inter is the only typeface (a subset is in `static/assets/inter.woff2`; `tools/subset-font.sh` rebuilds it).
One white pill is the main button on each screen. No accent colour.

## Images

`static/favicon.ico`, the app icons and the two share images (`static/assets/og-en.png`, `og-es.png`) are generated
from the logo and the headline by `tools/make-images.mjs`. Run it only after changing the logo or the headline.
It needs Playwright; the normal build does not.

## Deploying

`dist/` is ready for any static host, including GitHub Pages (it contains `CNAME` for `dsmarketing.company`,
`.nojekyll`, `robots.txt`, `sitemap.xml` and a `404.html`). `dist/booking/` redirects the old `/booking` address to the plans.

For GitHub Pages on the apex domain, DNS needs four `A` records for `dsmarketing.company`
(185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153) and a `CNAME` record for `www`
pointing at `<account>.github.io`.

Note: the root of this repository is a different app (`/index.html`, the budgeting app). Publishing this site from
this repository's Pages would replace that app at its current address, so pick the host deliberately.
