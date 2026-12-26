/* Port of the approved website preview (2026-12-25) into production dist.
   Runs last in `npm run build`: overwrites the 55 preview pages and their
   overlay assets with the exact preview templates in site/preview-port/.
   Covers every sitemap route: home, projects, about, contact, 10 cases,
   services, privacy, 6 landing pages, blog index + 32 articles.
   Preview-only bits deliberately NOT ported: vercel.json rewrites,
   X-Robots-Tag noindex, chunked upload parts (reconstructed whole),
   preview llms.txt (production llms.txt is richer and kept).

   Optimization pass (2026-12-26), all dist-only so sources stay readable:
   - Overlay CSS is conservatively minified (full-line comments, blank
     lines, leading indentation). No selector/declaration rewriting, so
     cascade and string contents cannot change.
   - RSS discovery link injected where a template lacks it.
   - Guards: every overlay CSS/JS reference must carry ?v=<token> (the
     _headers immutable cache rules depend on the URL changing with the
     bytes), and every click-to-load demo origin (data-src) must be in
     the src/discovery/_headers CSP frame-src or the iframe is silently blocked.

   Critical-CSS pass (2026-12-26), dist-only:
   - Per route type (home/case/inner/pages) the render-blocking bundle
     parts (187-285KB) + 70KB font CSS are replaced by inline critical
     CSS (preview-port/assets/critical/critical-<type>.css, extracted by
     selector-matching above-fold DOM on representative pages at desktop
     + mobile; regenerate with scripts/extract-critical-css.cjs against a
     served dist) plus stripped @font-face rules, and the full bundle
     concatenated to bundle-<type>-full.css loaded async (media=print
     low-priority fetch + swap on load + noscript fallback; no preload,
     which would compete with LCP/font resources on slow connections). Full CSS still applies, so
     below-fold/JS-state styling cannot regress; critical only has to
     cover first paint. Font CSS unicode-range lists (latin-only files)
     are compacted in dist: 70KB -> ~9KB (removing them entirely
     would make browsers download all 32 font files). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const src = path.join(root, 'preview-port');
const dist = path.join(root, 'dist');
const pages = [];
(function walk(dir, rel) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(path.join(dir, entry.name), path.join(rel, entry.name));
    else if (entry.name.endsWith('.html')) pages.push(path.join(rel, entry.name));
  }
})(path.join(src, 'pages'), '');
const sitemapPages = pages.filter(p => p !== '404.html');
if (sitemapPages.length !== 55) throw new Error(`preview-port: expected 55 sitemap pages, found ${sitemapPages.length}`);
const headers = fs.readFileSync(path.join(root, 'src/discovery/_headers'), 'utf8');
const frameSrc = headers.match(/frame-src ([^;]+);/)?.[1] || '';

const BUNDLES = {
  home: ['bundle-home-part1.css', 'bundle-home-part2.css', 'bundle-home-part3.css'],
  case: ['bundle-case-part1.css', 'bundle-shared-part2.css', 'bundle-case-part3.css', 'bundle-case-part4.css'],
  inner: ['bundle-inner-part1.css', 'bundle-shared-part2.css', 'bundle-inner-part3.css', 'bundle-inner-part4.css'],
  pages: ['bundle-pages-part1.css', 'bundle-shared-part2.css', 'bundle-pages-part3.css'],
};
const FONT_CSS = 'workspace-home/vendor/fonts.googleapis.com/ceaca49b99bd7ce7.css';
function minifyCss(css, name) {
  if (/"[^"\n]*\/\*[^"\n]*"/.test(css)) throw new Error(`preview-port: comment marker inside a CSS string in ${name}; minifier would be unsafe`);
  return css.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.trim()).filter(Boolean).join('\n') + '\n';
}
/* Stripped @font-face block inlined with critical CSS; also written back
   to the dist font CSS so any other referrer gets the small file. */
let fontFaceCss = '';
const distFontCss = path.join(dist, FONT_CSS);
if (fs.existsSync(distFontCss)) {
  const seenFaces = new Set();
  const stripped = fs.readFileSync(distFontCss, 'utf8')
    .replace(/unicode-range:[^;]+;/g, 'unicode-range:U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-2019,U+201C-201D,U+2022,U+2026,U+2190-2199;')
    .replace(/@font-face\s*\{[^}]+\}/g, block => {
      const key = ['font-family', 'font-style', 'font-weight'].map(prop => block.match(new RegExp(prop + ':\\s*([^;]+);'))?.[1]).join('|');
      if (seenFaces.has(key)) return '';
      seenFaces.add(key);
      return block;
    });
  fs.writeFileSync(distFontCss, stripped);
  fontFaceCss = stripped.replace(/url\(\.\.\/\.\.\//g, 'url(/workspace-home/').replace(/\s+/g, ' ').replace(/ ?([{}:;,]) ?/g, '$1').trim();
}
const criticalCss = {};
for (const type of Object.keys(BUNDLES)) {
  const file = path.join(src, 'assets', 'critical', `critical-${type}.css`);
  if (!fs.existsSync(file)) throw new Error(`preview-port: missing ${file} (run scripts/extract-critical-css.cjs)`);
  criticalCss[type] = fs.readFileSync(file, 'utf8').trim();
}
function applyCriticalCss(html, page) {
  const linkRe = /<link rel="stylesheet" href="\/(?:workspace-home\/vendor\/fonts\.googleapis\.com\/ceaca49b99bd7ce7\.css|bundle-[a-z0-9-]+\.css)\?v=([0-9a-z]+)">\n?/g;
  const links = [...html.matchAll(linkRe)];
  if (!links.length) throw new Error(`preview-port: ${page} has no bundle stylesheet links to defer`);
  const token = links[0][1];
  const parts = links.map(m => m[0].match(/bundle-[a-z0-9-]+\.css/)?.[0]).filter(Boolean);
  const type = Object.keys(BUNDLES).find(t => JSON.stringify(BUNDLES[t]) === JSON.stringify(parts));
  if (!type) throw new Error(`preview-port: ${page} bundle parts ${parts} match no known route type`);
  const full = `/bundle-${type}-full.css?v=${token}`;
  const block = `<link rel="preload" as="font" type="font/woff2" crossorigin href="/workspace-home/vendor/fonts.gstatic.com/latin-00a65a8efb4038e1-a2095d631e16.woff2">\n<link rel="preload" as="font" type="font/woff2" crossorigin href="/workspace-home/vendor/fonts.gstatic.com/latin-011cb50bc76b8e25-abc7707bf7f6.woff2">\n<style data-critical="${type}">${fontFaceCss}${criticalCss[type]}</style>\n`
    + `<link rel="preload" as="style" fetchpriority="low" href="${full}">\n`
    + `<link rel="stylesheet" href="${full}" media="print" data-defer-css>\n`
    + `<script>document.querySelectorAll('link[data-defer-css]').forEach(function(l){function a(){l.media='all'}l.addEventListener('load',a);if(l.sheet)a();setTimeout(a,3000)});</script>\n`
    + `<noscript><link rel="stylesheet" href="${full}"></noscript>\n`;
  let first = true;
  return html.replace(linkRe, () => { if (first) { first = false; return block; } return ''; });
}
/* AVIF image diet (2026-12-26), dist-only. Referenced raster images
   (mostly WebP base64-wrapped in SVG, +33% overhead) get an AVIF
   encode (libaom CRF40, SSIM ~0.994 vs source) committed as
   preview-port/avif/<url path>.avif.b64 because the push channel is
   UTF-8 only; decoded into dist here. WebP fallback: extracted from
   the SVG wrapper at build (pure base64 decode), the original .webp,
   or a committed .webp.b64 for PNG-origin images. Pages are rewritten
   to <picture> AVIF -> WebP -> original <img> (unchanged fallback,
   same srcset width descriptors and sizes, so responsive selection
   is identical). display:contents keeps layout/CSS targeting the
   <img> exactly as before. Regenerate encodes with ffmpeg libaom
   -crf 40 -cpu-used 6 -pix_fmt yuv420p; alpha images are skipped. */
const avifRoot = path.join(src, 'avif');
const avifUrls = new Set();
let avifBytes = 0;
(function materializeAvif(dir, rel) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const from = path.join(dir, entry.name);
    if (entry.isDirectory()) materializeAvif(from, path.join(rel, entry.name));
    else if (entry.name.endsWith('.b64')) {
      const target = path.join(dist, rel, entry.name.slice(0, -4));
      const bytes = Buffer.from(fs.readFileSync(from, 'utf8').trim(), 'base64');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, bytes);
      if (entry.name.endsWith('.avif.b64')) { avifUrls.add('/' + path.join(rel, entry.name.slice(0, -9))); avifBytes += bytes.length; }
    }
  }
})(avifRoot, '');
let webpExtracted = 0;
for (const base of avifUrls) {
  const svgFile = path.join(dist, base + '.svg');
  const webpFile = path.join(dist, base + '.webp');
  if (fs.existsSync(svgFile) && !fs.existsSync(webpFile)) {
    const match = fs.readFileSync(svgFile, 'utf8').match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/);
    if (match) { fs.writeFileSync(webpFile, Buffer.from(match[1], 'base64')); webpExtracted++; }
  }
}
let pictureCount = 0;
function applyAvif(html) {
  html = html.replace(/<link rel="preload" as="image"([^>]*) href="(\/[^"]+)\.(?:webp|svg|png)"/g,
    (whole, rest, base) => avifUrls.has(base) ? `<link rel="preload" as="image" type="image/avif"${rest} href="${base}.avif"` : whole);
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const srcset = tag.match(/\bsrcset="([^"]+)"/)?.[1];
    const srcAttr = tag.match(/\bsrc="([^"]+)"/)?.[1];
    const candidates = srcset ? srcset.split(',').map(part => part.trim().split(/\s+/)) : (srcAttr ? [[srcAttr]] : []);
    if (!candidates.length) return tag;
    const bases = candidates.map(([url]) => url.split('?')[0].replace(/\.(svg|webp|png|jpg)$/, ''));
    if (!bases.every(base => avifUrls.has(base))) return tag;
    const sizes = tag.match(/\bsizes="([^"]+)"/)?.[1];
    const sizesAttr = sizes ? ` sizes="${sizes}"` : '';
    const avifSet = candidates.map(([, descriptor], i) => `${bases[i]}.avif${descriptor ? ' ' + descriptor : ''}`).join(', ');
    const webpSet = candidates.map(([, descriptor], i) => `${bases[i]}.webp${descriptor ? ' ' + descriptor : ''}`).join(', ');
    pictureCount++;
    return `<picture style="display:contents"><source type="image/avif" srcset="${avifSet}"${sizesAttr}><source type="image/webp" srcset="${webpSet}"${sizesAttr}>${tag}</picture>`;
  });
}
const rssLink = '<link rel="alternate" type="application/rss+xml" title="Nischhal Raj Subba - Product Design Writing" href="https://nischhalsubba.com.np/feed.xml" />';
for (const page of pages) {
  let html = fs.readFileSync(path.join(src, 'pages', page), 'utf8');
  if (page !== '404.html' && /noindex/i.test(html)) throw new Error(`preview-port: ${page} contains noindex`);
  if (/MAS DataHub|Orkest/i.test(html)) throw new Error(`preview-port: ${page} contains a retired/confidential name`);
  for (const ref of html.matchAll(/(?:src|href)="(\/(?:bundle|preview)[^"]+\.(?:css|js))"/g)) {
    throw new Error(`preview-port: ${page} references ${ref[1]} without a ?v= version token (immutable cache would serve stale bytes)`);
  }
  for (const demo of html.matchAll(/data-src="(https:\/\/[^"/]+)/g)) {
    if (!frameSrc.includes(demo[1])) throw new Error(`preview-port: ${page} demo origin ${demo[1]} missing from src/discovery/_headers CSP frame-src (iframe would be blocked)`);
  }
  html = applyCriticalCss(html, page);
  html = applyAvif(html);
  if (!html.includes('application/rss+xml')) html = html.replace('</head>', `${rssLink}</head>`);
  fs.mkdirSync(path.dirname(path.join(dist, page)), { recursive: true });
  fs.writeFileSync(path.join(dist, page), html);
}
let assets = 0;
let cssBefore = 0;
let cssAfter = 0;
(function copy(dir, rel) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const from = path.join(dir, entry.name);
    const to = path.join(dist, rel, entry.name);
    if (entry.isDirectory()) { if (rel === '' && entry.name === 'critical') continue; fs.mkdirSync(to, { recursive: true }); copy(from, path.join(rel, entry.name)); }
    else if (entry.name.endsWith('.css')) {
      const css = fs.readFileSync(from, 'utf8');
      if (/"[^"\n]*\/\*[^"\n]*"/.test(css)) throw new Error(`preview-port: comment marker inside a CSS string in ${entry.name}; minifier would be unsafe`);
      const minified = css.replace(/\/\*[\s\S]*?\*\//g, '').split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .join('\n') + '\n';
      cssBefore += css.length;
      cssAfter += minified.length;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, minified);
      assets++;
    } else { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); assets++; }
  }
})(path.join(src, 'assets'), '');
/* Homepage work-card data is consumed by JS creating bare <img> tags,
   so no <picture> fallback exists there: point those URLs at the
   extracted/generated WebP sibling (universal support, still much
   smaller than the base64-in-SVG originals). */
for (const rel of ['preview/home-data.js', 'preview/project-dialog.html']) {
  const file = path.join(dist, rel);
  if (!fs.existsSync(file)) continue;
  const rewritten = fs.readFileSync(file, 'utf8').replace(/(\/assets\/[^"'\s]+)\.(svg|png)/g,
    (whole, base) => avifUrls.has(base) ? `${base}.webp` : whole);
  fs.writeFileSync(file, rewritten);
}
for (const [type, parts] of Object.entries(BUNDLES)) {
  const full = parts.map(part => minifyCss(fs.readFileSync(path.join(src, 'assets', part), 'utf8'), part)).join('');
  fs.writeFileSync(path.join(dist, `bundle-${type}-full.css`), full);
  assets++;
}
/* Refresh workspace-inner content hashes for the ported pages. */
const routesFile = path.join(dist, 'workspace-inner', 'routes.json');
if (fs.existsSync(routesFile)) {
  const routes = JSON.parse(fs.readFileSync(routesFile, 'utf8'));
  for (const route of routes) {
    if (!pages.includes(route.file)) continue;
    const html = fs.readFileSync(path.join(dist, route.file), 'utf8');
    const main = html.match(/<main\b[\s\S]*?<\/main>/);
    if (main) route.contentHash = crypto.createHash('sha256').update(main[0]).digest('hex');
  }
  fs.writeFileSync(routesFile, JSON.stringify(routes, null, 2) + '\n');
}
console.log(`[preview-port] Installed ${pages.length} preview pages + ${assets} overlay assets into dist. CSS minified ${cssBefore} -> ${cssAfter} bytes. AVIF ${avifUrls.size} images (${avifBytes} bytes), WebP extracted ${webpExtracted}, picture elements ${pictureCount}.`);
