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
     the src/discovery/_headers CSP frame-src or the iframe is silently blocked. */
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
    if (entry.isDirectory()) { fs.mkdirSync(to, { recursive: true }); copy(from, path.join(rel, entry.name)); }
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
console.log(`[preview-port] Installed ${pages.length} preview pages + ${assets} overlay assets into dist. CSS minified ${cssBefore} -> ${cssAfter} bytes.`);
