/* Regenerate preview-port/assets/critical/critical-<type>.css.
   Usage: serve site/dist on 127.0.0.1:4317, then node scripts/extract-critical-css.cjs
   Critical CSS extractor: selector-match purge against above-fold DOM.
   Union across representative pages + desktop/mobile viewports per route type.
   Full bundle still loads async, so critical only needs first paint. */
const { chromium } = require('/home/hatch/workspace/website-preview-port/site/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const ASSETS = '/home/hatch/workspace/website-preview-port/site/preview-port/assets';
const TYPES = {
  home:  { parts: ['bundle-home-part1.css','bundle-home-part2.css','bundle-home-part3.css'], pages: ['/'] },
  case:  { parts: ['bundle-case-part1.css','bundle-shared-part2.css','bundle-case-part3.css','bundle-case-part4.css'],
           pages: ['/project-yarsha.html','/project-sajilo-hq.html','/project-morajaa.html','/project-neverwinter-parser.html'] },
  inner: { parts: ['bundle-inner-part1.css','bundle-shared-part2.css','bundle-inner-part3.css','bundle-inner-part4.css'],
           pages: ['/projects.html','/about.html','/contact.html'] },
  pages: { parts: ['bundle-pages-part1.css','bundle-shared-part2.css','bundle-pages-part3.css'],
           pages: ['/blog/index.html','/blog/saas-dashboard-ux-checklist.html','/services.html','/privacy.html'] },
};

/* --- minimal CSS parser: rules with selector / at-rule nesting --- */
function parseCSS(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let i = 0;
  function parseBlock(endChar) {
    const out = [];
    while (i < css.length) {
      while (i < css.length && /\s/.test(css[i])) i++;
      if (i >= css.length) break;
      if (endChar && css[i] === endChar) { i++; break; }
      // read prelude until { or ;
      let start = i, depth = 0, inStr = null;
      while (i < css.length) {
        const c = css[i];
        if (inStr) { if (c === inStr && css[i-1] !== '\\') inStr = null; }
        else if (c === '"' || c === "'") inStr = c;
        else if (c === '(' || c === '[') depth++;
        else if (c === ')' || c === ']') depth--;
        else if (depth === 0 && (c === '{' || c === ';' || (endChar && c === endChar))) break;
        i++;
      }
      const prelude = css.slice(start, i).trim();
      if (css[i] === ';') { i++; if (prelude) out.push({ type: 'statement', prelude }); continue; }
      if (endChar && css[i] === endChar) { i++; break; }
      if (css[i] !== '{') break;
      i++; // consume {
      if (/^@(media|supports|layer|container|scope)\b/.test(prelude)) {
        const children = parseBlock('}');
        out.push({ type: 'group', prelude, children });
      } else {
        // declaration block: read to matching }
        let d = 1; start = i; inStr = null;
        while (i < css.length && d > 0) {
          const c = css[i];
          if (inStr) { if (c === inStr && css[i-1] !== '\\') inStr = null; }
          else if (c === '"' || c === "'") inStr = c;
          else if (c === '{') d++;
          else if (c === '}') d--;
          i++;
        }
        const body = css.slice(start, i - 1).trim();
        out.push({ type: prelude.startsWith('@') ? 'atrule' : 'rule', prelude, body });
      }
    }
    return out;
  }
  return parseBlock(null);
}

function splitSelectors(prelude) {
  const parts = []; let depth = 0, inStr = null, start = 0;
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i];
    if (inStr) { if (c === inStr && prelude[i-1] !== '\\') inStr = null; }
    else if (c === '"' || c === "'") inStr = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) { parts.push(prelude.slice(start, i).trim()); start = i + 1; }
  }
  parts.push(prelude.slice(start).trim());
  return parts.filter(Boolean);
}

/* strip pseudo-classes/elements for DOM matching, keep structural ones */
function matchable(sel) {
  let s = sel.replace(/::[a-z-]+(\([^)]*\))?/gi, '');
  s = s.replace(/:(hover|focus|active|visited|focus-visible|focus-within|target|checked|disabled|enabled|required|optional|read-only|read-write|placeholder-shown|autofill|valid|invalid|in-range|out-of-range|default|indeterminate|link|any-link|local-link|scope|defined|host|host-context|dir|lang|fullscreen|modal|paused|playing|muted|locked|seeking|buffering|stalled|open|popover-open|user-valid|user-invalid)(\([^)]*\))?/gi, '');
  return s.trim() || '*';
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/home/hatch/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome' });
  for (const [type, cfg] of Object.entries(TYPES)) {
    const full = cfg.parts.map(p => fs.readFileSync(path.join(ASSETS, p), 'utf8')).join('\n');
    const rules = parseCSS(full);
    // collect all selectors
    const allSelectors = new Set();
    (function collect(rs) { for (const r of rs) { if (r.type === 'rule') splitSelectors(r.prelude).forEach(s => allSelectors.add(s)); if (r.children) collect(r.children); } })(rules);
    const selList = [...allSelectors];
    const used = new Set();
    for (const vp of [{width:1440,height:900},{width:390,height:844}]) {
      const ctx = await browser.newContext({ viewport: vp, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      for (const url of cfg.pages) {
        await page.goto('http://127.0.0.1:4317' + url, { waitUntil: 'load' });
        await page.waitForTimeout(1000);
        const matched = await page.evaluate((selectors) => {
          const vh = window.innerHeight;
          const els = [];
          document.querySelectorAll('body *').forEach(el => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (cs.position === 'fixed' || cs.position === 'sticky' || (r.top < vh * 3 && r.bottom > -200)) els.push(el);
          });
          els.push(document.documentElement, document.body);
          const out = [];
          for (const sel of selectors) {
            // matchable transform duplicated in-page
            let s = sel.replace(/::[a-z-]+(\([^)]*\))?/gi, '');
            s = s.replace(/:(hover|focus|active|visited|focus-visible|focus-within|target|checked|disabled|enabled|required|optional|read-only|read-write|placeholder-shown|autofill|valid|invalid|in-range|out-of-range|default|indeterminate|link|any-link|local-link|scope|defined|host|host-context|dir|lang|fullscreen|modal|paused|playing|muted|locked|seeking|buffering|stalled|open|popover-open|user-valid|user-invalid)(\([^)]*\))?/gi, '').trim() || '*';
            try { if (els.some(el => el.matches(s))) out.push(sel); } catch (e) { out.push(sel); /* keep unparseable */ }
          }
          return out;
        }, selList);
        matched.forEach(s => used.add(s));
      }
      await ctx.close();
    }
    // keyframes referenced by kept rules
    const keptBodies = [];
    (function collectBodies(rs) { for (const r of rs) { if (r.type === 'rule' && splitSelectors(r.prelude).some(s => used.has(s))) keptBodies.push(r.body); if (r.children) collectBodies(r.children); } })(rules);
    const animNames = new Set();
    for (const b of keptBodies) for (const m of b.matchAll(/animation(?:-name)?\s*:\s*([^;]+)/g)) m[1].split(/[\s,]+/).forEach(w => animNames.add(w));
    function render(rs) {
      let out = '';
      for (const r of rs) {
        if (r.type === 'statement') continue;
        if (r.type === 'group') { const inner = render(r.children); if (inner) out += `${r.prelude}{${inner}}`; continue; }
        if (r.type === 'atrule') {
          if (/^@font-face/.test(r.prelude)) continue; // handled via font css
          if (/^@keyframes/.test(r.prelude)) { const name = r.prelude.split(/\s+/)[1]; if (animNames.has(name)) out += `${r.prelude}{${r.body}}`; continue; }
          if (/^@(property|counter-style|font-feature-values|page)/.test(r.prelude)) { out += `${r.prelude}{${r.body}}`; continue; }
          continue;
        }
        const sels = splitSelectors(r.prelude).filter(s => used.has(s) || s === ':root' || s === '*' || s === 'html' || s === 'body');
        if (sels.length) out += `${sels.join(',')}{${r.body}}`;
      }
      return out;
    }
    let critical = render(rules);
    // minify whitespace conservatively
    critical = critical.replace(/\s+/g, ' ').replace(/ ?([{}:;,>]) ?/g, '$1').replace(/;}/g, '}').trim();
    const dir = path.join(ASSETS, 'critical');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `critical-${type}.css`), critical + '\n');
    console.log(type, 'full', full.length, 'critical', critical.length, 'selectors used', used.size, '/', selList.length);
  }
  await browser.close();
})();
