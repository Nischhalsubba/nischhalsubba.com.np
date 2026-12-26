/**
 * @fileoverview Validate the approved workspace homepage and its deployment boundaries.
 * Purpose: Check public identity, assets, project destinations, semantic structure and syntax in final output.
 * Responsibilities: Keep the approved homepage, dependency paths and retained routes coherent.
 * Execution context: Node validation, after the final homepage installer.
 * Connected files: src/workspace-home, scripts/install-workspace-home.cjs, package.json.
 * Maintenance: Add behavior regressions here rather than retaining obsolete editorial-hero assertions.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const dist = path.resolve(__dirname, '../dist');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const runtimeHref = html.match(/<script defer data-workspace-runtime src="([^"]+)"/)?.[1];
assert.ok(runtimeHref, 'Interaction runtime must be deferred behind authored content.');
const runtime = fs.readFileSync(path.join(dist, runtimeHref.split('?')[0]), 'utf8');
/* preview-port: runtime source of truth is the approved preview template (Selected Work perf fix). */
const sourceRuntime = fs.readFileSync(path.resolve(__dirname, '../preview-port/assets/workspace-home/workspace-runtime-c758614debad.js'), 'utf8');
assert.equal(runtime, sourceRuntime, 'Dist runtime must match the preview-port runtime byte for byte.');
const authoredCode = html + '\n' + runtime;
assert.match(html, /data-portfolio-design="workspace-v1"/);
assert.match(html, /<main id="main-content">/);
assert.match(html, /class="skip-link"/);
for (const m of html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)) assert.match(m[1], /^\/(preview\/|preview-|bundle-|workspace-home\/vendor\/)/, 'Homepage critical CSS must not wait for another request (preview-port bundles excepted): ' + m[1]);
const homeCss = fs.readFileSync(path.join(dist, 'preview/home-inline.css'), 'utf8') + fs.readdirSync(path.join(dist, 'workspace-home/vendor/fonts.googleapis.com')).map(f => fs.readFileSync(path.join(dist, 'workspace-home/vendor/fonts.googleapis.com', f), 'utf8')).join(''); /* preview-port: homepage CSS extracted */
assert.ok(fs.readdirSync(path.join(dist, 'workspace-home/vendor/fonts.gstatic.com')).some(f => f.endsWith('.woff2')), 'Self-hosted font files must ship in dist.');
const fontSubsets = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/content/font-subsets.json'), 'utf8'));
for (const font of fontSubsets) {
  assert.ok((html + homeCss).includes(font.output), 'Primary font subset must be emitted: ' + font.family);
  assert.ok((html + homeCss).includes(font.original), 'Original glyph coverage must remain available: ' + font.family);
  assert.ok(fs.existsSync(path.join(dist, 'workspace-home/vendor/fonts.gstatic.com', font.output)));
  assert.ok(font.bytes < font.originalBytes, 'Measured font transfer must decrease');
}
assert.match(html, /Nischhal Raj Subba/);
assert.match(html, /rel="canonical" href="https:\/\/nischhalsubba.com.np\/"/);
assert.doesNotMatch(authoredCode, /hridoy|nischhal-design-portfolio\.grittytide4|track\.php|fetch\('contact\.php'/i);
assert.match(authoredCode, /mod\.sendContact\(payload/);
assert.doesNotMatch(authoredCode, /location\.href = `mailto:/);
let inline = 0;
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if (!match[2].trim() || match[1].includes('ld+json')) continue;
  new vm.Script(match[2]); inline++;
}
new vm.Script(fs.readFileSync(path.join(dist, 'workspace-home/personal.js'), 'utf8'));
new vm.Script(runtime);
for (const match of html.matchAll(/<(?:img|script|link)\b[^>]*(?:src|href)="([^"]+)"/g)) {
  const ref = match[1];
  if (!ref.startsWith('/workspace-home/')) continue;
  assert.ok(fs.existsSync(path.join(dist, ref.split('?')[0])), `Missing dependency ${ref}`);
}
const config = JSON.parse(fs.readFileSync(path.join(dist, 'preview/home-data.js'), 'utf8').replace(/^window\.__C=/, '').replace(/;\s*$/, '')); /* preview-port: config extracted */
const recognition = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/content/uxcel-recognition.json'), 'utf8'));
assert.equal(recognition.ranking.kind, 'DATED_WEEKLY_SNAPSHOT');
assert.ok(config.testimonials.some(item => item.url === recognition.ranking.source && item.q.includes('90/100') && item.q.includes('3 November 2026') && item.q.includes('Pro-member')));
assert.ok(config.testimonials.some(item => item.url === recognition.historical.find(record => record.year === 2023).source && item.q.includes('2023') && item.q.includes('Product Designer')));
assert.doesNotMatch(html, /Uxcel Global Rankings 2024 · Ranked #1 Designer/, 'Do not conflate an unverified legacy annual claim with a verified current snapshot.');
for (const record of recognition.historical.filter(item => item.year === 2024)) {
  assert.equal(record.verificationEvidence?.kind, 'ISSUER_CORRESPONDENCE', 'Annual positions require dated issuer evidence, not a weekly ranking.');
  assert.equal(record.verificationEvidence.issuedOn, '2025-01-10');
  assert.ok(fs.existsSync(path.resolve(__dirname, '../..', record.verificationEvidence.publicSummary)), 'Keep the sanitized issuer-verification record.');
}
assert.equal(config.work.length, 10);
assert.equal(config.testimonials.filter(item => item.badge && recognition.assets.some(asset => asset.src === item.img)).length, 3, 'Use the three original issuer badges');
assert.doesNotMatch(html, /gap 24 · scroll snap/, 'Remove internal layout annotations from credentials');
assert.ok(config.pricing.every(service => service.p === 0), 'Do not invent rates.');
for (const item of config.work) {
  assert.ok(fs.existsSync(path.join(dist, item.img)), `Missing project image ${item.img}`);
  const route = new URL(item.url, 'https://nischhalsubba.com.np').pathname;
  assert.ok(fs.existsSync(path.join(dist, route + '.html')), `Missing case study ${route}`);
}
for (const entry of config.testimonials) assert.ok(entry.url, 'Credential needs a destination.');
assert.ok(fs.existsSync(path.join(dist, 'contact.html')), 'Keep first-party contact route.');
assert.ok(fs.existsSync(path.join(dist, 'blog/index.html')), 'Keep writing archive.');
console.log(`[workspace-home] ${inline} inline scripts, 10 case studies, local assets, identity and retained-route boundaries passed.`);
