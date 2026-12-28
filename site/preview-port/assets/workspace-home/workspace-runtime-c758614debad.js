// Paint the authored page before initializing the interactive scenes.
/** Function contract: workspaceAfterFirstPaint
 * Purpose: Keep interaction initialization behind native content paint, with a bounded compatibility fallback.
 * Inputs: initialization callback. Side effects: observes paint and schedules one callback. Returns: void.
 */
function workspaceAfterFirstPaint(start) {
  let started = false, observer, fallback;
  const run = /** Callback contract: Run initialization once and release the observer and deadline. Inputs: none. Side effects: schedules initialization. Returns: void. */ () => {
    if (started) return;
    started = true; clearTimeout(fallback); if (observer) observer.disconnect();
    setTimeout(start, 0);
  };
  if (performance.getEntriesByType('paint').some(entry => entry.name === 'first-contentful-paint')) { run(); return; }
  fallback = setTimeout(run, 500);
  if (typeof PerformanceObserver === 'function' && PerformanceObserver.supportedEntryTypes?.includes('paint')) {
    observer = new PerformanceObserver(/** Callback contract: Start after the browser reports content paint. Inputs: native paint entries. Side effects: schedules initialization. Returns: void. */ list => {
      if (list.getEntries().some(entry => entry.name === 'first-contentful-paint')) run();
    });
    observer.observe({ type: 'paint', buffered: true });
  } else {
    requestAnimationFrame(() => requestAnimationFrame(run));
  }
}
/** Function contract: workspaceYield
 * Purpose: Split independent startup groups so the browser can paint and handle input between them.
 * Inputs: none. Side effects: schedules a new task. Returns: a promise resolved by that task.
 */
function workspaceYield() {
  return new Promise(/** Callback contract: Resume startup in a separate browser task. Inputs: resolver. Side effects: schedules timer. Returns: void. */ resolve => setTimeout(resolve, 0));
}
workspaceAfterFirstPaint(/** Callback contract: Initialize scenes in ordered groups after paint, yielding between groups. Inputs: none. Side effects: initializes workspace UI. Returns: completion promise. */ async () => {
  performance.mark('workspace-init-start');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const GLYPHS = '#@$%&8901ZQ9*';
  const CHAR_MS = 60, LINE_MS = 420, WIN = 4;
  const decoders = [];

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  }
  /** Function contract: navigationTop
   * Purpose: Resolve chapter links from normal document flow even after their sticky sheets are covered.
   * Inputs: destination element. Side effects: reads current layout on navigation only. Returns: document scroll position.
   */
  function navigationTop(el) {
    if (el === document.body || el.id === 'top') return 0;
    const layer = el.closest('.layer');
    if (!layer) return Math.max(0, el.getBoundingClientRect().top + scrollY);
    const stack = layer.parentElement;
    let top = stack.getBoundingClientRect().top + scrollY;
    for (const sibling of stack.children) {
      if (sibling === layer) break;
      top += sibling.getBoundingClientRect().height;
    }
    return Math.max(0, top + el.getBoundingClientRect().top - layer.getBoundingClientRect().top);
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); const el = id === '#top' ? document.body : $(id);
    if (!el) return; e.preventDefault();
    if (lenis) lenis.scrollTo(navigationTop(el), { offset: 0, duration: 1.6 }); else scrollTo({ top: navigationTop(el), behavior: reduce ? 'auto' : 'smooth' });
  }));

  /* ---------- decode headings ---------- */
  class Decoder {
    constructor(el) {
      this.el = el; this.start = null; this.finished = false;
      this.set(JSON.parse(el.dataset.decode));
      const hoverEl = el.dataset.hover ? (el.closest('a') || el) : el;
      hoverEl.addEventListener('mouseenter', () => { if (this.finished) this.play(); });
    }
    set(lines) {
      this.el.querySelectorAll('.dot').forEach(n => n.remove());
      this.lines = lines.map(([text, cls]) => {
        const s = document.createElement('span'); s.className = 'dot ' + cls; s.setAttribute('aria-hidden', 'true');
        const done = document.createElement('span'), g = document.createElement('span'), c = document.createElement('span');
        g.className = 'g'; c.className = 'caret'; c.hidden = true;
        s.append(done, g, c); this.el.appendChild(s);
        return { text, done, g, c };
      });
      if (reduce) this.render(1e9);
    }
    play() { if (reduce) { this.render(1e9); return; } this.start = performance.now(); this.finished = false; }
    render(el) {
      let all = true;
      this.lines.forEach((l, i) => {
        const e = el - i * LINE_MS;
        if (e < 0) { l.done.textContent = ''; l.g.textContent = ''; l.c.hidden = true; all = false; return; }
        const head = Math.floor(e / CHAR_MS);
        if (head >= l.text.length + WIN) { l.done.textContent = l.text; l.g.textContent = ''; l.c.hidden = true; return; }
        all = false; let glyph = '';
        for (let k = head; k < Math.min(head + WIN, l.text.length); k++) glyph += l.text[k] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        l.done.textContent = l.text.slice(0, Math.min(head, l.text.length)); l.g.textContent = glyph; l.c.hidden = false;
      });
      return all;
    }
    tick(now) { if (this.start === null || this.finished) return; this.finished = this.render(now - this.start); }
  }
  const io = new IntersectionObserver(ents => ents.forEach(en => {
    if (!en.isIntersecting) return;
    const t = en.target;
    if (t._dec && t._dec.start === null) t._dec.play();
    if (t.classList.contains('rv')) t.classList.add('on');
    t.querySelectorAll('[data-count]').forEach(countUp);
    io.unobserve(t);
  }), { threshold: .25 });
  $$('[data-decode]').forEach(el => { const d = new Decoder(el); el._dec = d; decoders.push(d); if (!el.dataset.manual) io.observe(el); });
  $$('.rv').forEach(el => reduce ? el.classList.add('on') : io.observe(el));

  function countUp(el) {
    if (el._done) return; el._done = true;
    const to = +el.dataset.count;
    if (reduce) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = n => { const k = clamp((n - t0) / 1600); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---------- spotlight cards ---------- */
  document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.card, .getbar'); if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  /* ---------- HERO ---------- */
  const hero = $('.hero'), cv = $('#particles'), ctx = cv.getContext('2d');
  const mouse = { x: -9999, y: -9999 }; let quietUntil = 0;
  let parts = [], size = 2, t0 = performance.now(), heroVisible = true;
  // the hero canvas keeps the ratio it was built at; lite mode changing RS() mid-session must not remap the mouse
  let heroD = RS();
  const dpr = () => heroD;
  const img = $('#heroImg'), rim = $('#rim');
  const maskVal = `url(${img.currentSrc || img.src}), linear-gradient(180deg,#000 58%,transparent 97%)`;
  rim.style.webkitMaskImage = maskVal; rim.style.maskImage = maskVal;
  rim.style.webkitMaskSize = 'contain, 100% 100%'; rim.style.maskSize = 'contain, 100% 100%';
  rim.style.webkitMaskComposite = 'source-in'; rim.style.maskComposite = 'intersect';

  function build(keep) {
    const d = (heroD = RS()), W = hero.clientWidth, H = hero.clientHeight;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
    const c = off.getContext('2d');
    const word = 'Nischhal'.split(''), SP = 0.075;
    c.font = '800 100px Geist, system-ui, sans-serif';
    const ws100 = word.map(ch => c.measureText(ch).width), sum100 = ws100.reduce((a, b) => a + b, 0);
    const unit = sum100 / 100 + SP * (word.length - 1);
    const fs = Math.min((W * (W < 700 ? 0.92 : 0.838)) / unit, H * 0.46);
    c.font = '800 ' + (fs * d) + 'px Geist, system-ui, sans-serif';
    c.textAlign = 'left'; c.fillStyle = '#fff';
    const mobile = W < 700;
    let x = (cv.width - unit * fs * d) / 2;
    // phones: keep in step with the .portrait top in the max-width:699px rule
    const base = cv.height * (mobile ? 0.30 : 0.64);
    const SY = mobile ? 1 : 1.33; c.setTransform(1, 0, 0, SY, 0, base * (1 - SY));
    word.forEach((ch, k) => { c.fillText(ch, x, base); x += (ws100[k] / 100 + SP) * fs * d; });
    c.setTransform(1, 0, 0, 1, 0, 0);
    const data = c.getImageData(0, 0, cv.width, cv.height).data;
    // whole-pixel step: with a fractional ratio (1.5x, lite) the sampling must still land on real pixels
    const step = Math.round((W >= 1200 ? 8 : Math.max(3, Math.round(fs / 56))) * d);
    const pts = [];
    for (let y = 0; y < cv.height; y += step) for (let x = 0; x < cv.width; x += step) if (data[(y * cv.width + x) * 4 + 3] > 128) pts.push([x, y]);
    size = W >= 1200 ? 5 * d : Math.max(1.6 * d, step * 0.64);
    parts = pts.map((p, i) => {
      const old = keep && parts[i];
      const sx = Math.random() * cv.width, sy = Math.random() * cv.height * .8;
      return { tx: p[0], ty: p[1], sx, sy, x: old ? old.x : sx, y: old ? old.y : sy, vx: 0, vy: 0, delay: Math.random() * 700, settled: !!keep || reduce, hue: p[0] / cv.width };
    });
    if (reduce) parts.forEach(p => { p.x = p.tx; p.y = p.ty; });
  }
  function draw(t) {
    if (!parts.length) return;
    const d = dpr();
    ctx.clearRect(0, 0, cv.width, cv.height);
    const mx = mouse.x * d, my = mouse.y * d, R = 120 * d, R2 = R * R;
    const hot = [];
    ctx.fillStyle = '#F1F1EF';
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p.settled) {
        let k = (t - 500 - p.delay) / 1500; if (k < 0) k = 0;
        if (k >= 1) { p.settled = true; p.x = p.tx; p.y = p.ty; }
        else { const e = 1 - Math.pow(1 - k, 4), w = (1 - e) * 18 * d; p.x = p.sx + (p.tx - p.sx) * e + Math.sin(i + t / 200) * w; p.y = p.sy + (p.ty - p.sy) * e + Math.cos(i * 1.3 + t / 240) * w; }
      } else {
        const dx = p.x - mx, dy = p.y - my, dd = dx * dx + dy * dy;
        if (dd < R2) { const f = (1 - dd / R2) * 6 * d, inv = 1 / (Math.sqrt(dd) + .01); p.vx += dx * inv * f; p.vy += dy * inv * f; }
        p.vx += (p.tx - p.x) * .055; p.vy += (p.ty - p.y) * .055; p.vx *= .8; p.vy *= .8; p.x += p.vx; p.y += p.vy;
      }
      if (Math.abs(p.x - p.tx) + Math.abs(p.y - p.ty) > 6 * d) hot.push(p); else ctx.fillRect(p.x, p.y, size, size);
    }
    for (const p of hot) { ctx.fillStyle = p.hue < .5 ? '#3DA8FF' : '#FF8A4A'; ctx.fillRect(p.x, p.y, size, size); }
  }
  const timers = [];
  // blueprint: trace the portrait's edges once, then sweep a scan line that renders the real photo
  const photoEl = $('#photo'), bpCv = $('#bpCv'), heroImg = $('#heroImg'); let bpRaf;
  function bpTrace() {
    const w = photoEl.clientWidth, h = photoEl.clientHeight, nw = heroImg.naturalWidth, nh = heroImg.naturalHeight; if (!w || !nw) return;
    const k = Math.min(w / nw, h / nh), iw = nw * k, ih = nh * k, ox = (w - iw) / 2, oy = h - ih, d = RS();
    bpCv.width = w * d; bpCv.height = h * d; const c = bpCv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    const st = 3, oc = document.createElement('canvas'); oc.width = Math.round(iw / st); oc.height = Math.round(ih / st);
    const o = oc.getContext('2d'); o.drawImage(heroImg, 0, 0, oc.width, oc.height); const D = o.getImageData(0, 0, oc.width, oc.height).data, ow = oc.width, oh = oc.height;
    const L = new Float32Array(ow * oh); for (let i = 0; i < ow * oh; i++) L[i] = D[i * 4 + 3] < 60 ? 0 : (D[i * 4] * .3 + D[i * 4 + 1] * .59 + D[i * 4 + 2] * .11) / 255 * .8 + .2;
    for (let y = 1; y < oh - 1; y++) for (let x = 1; x < ow - 1; x++) {
      const q = y * ow + x, gx = L[q + 1 - ow] + 2 * L[q + 1] + L[q + 1 + ow] - L[q - 1 - ow] - 2 * L[q - 1] - L[q - 1 + ow], gy = L[q + ow - 1] + 2 * L[q + ow] + L[q + ow + 1] - L[q - ow - 1] - 2 * L[q - ow] - L[q - ow + 1], m = Math.hypot(gx, gy);
      if (m < .28) continue; c.fillStyle = `rgba(${m > .8 ? '200,230,255' : '13,153,255'},${Math.min(1, m * .9).toFixed(2)})`; c.fillRect(ox + x * st, oy + y * st, st * .8, st * .8);
    }
  }
  function bpScan(go) {
    cancelAnimationFrame(bpRaf);
    if (!go) { photoEl.style.setProperty('--scan', '0%'); return; }
    if (reduce) { photoEl.style.setProperty('--scan', '100%'); return; }
    // no scan line any more: the real photo simply fades in over the blueprint
    photoEl.style.setProperty('--scan', '100%'); photoEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' }); hero.classList.add('bp-done'); return;
    hero.classList.add('bp-scan'); const s0 = performance.now(), dur = 2400;
    const f = now => {
      const p = Math.min(1, (now - s0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      photoEl.style.setProperty('--scan', (e * 100).toFixed(2) + '%');
      if (p < 1) bpRaf = requestAnimationFrame(f); else { hero.classList.remove('bp-scan'); hero.classList.add('bp-done'); }
    };
    bpRaf = requestAnimationFrame(f);
  }
  (heroImg.complete ? Promise.resolve() : new Promise(r => heroImg.addEventListener('load', r, { once: true }))).then(bpTrace);
  function intro() {
    timers.forEach(clearTimeout); timers.length = 0;
    t0 = performance.now();
    hero.classList.remove('in', 'sel-on', 'sel-dim', 'cursor-on', 'bp-on', 'bp-scan', 'bp-done'); bpScan(false);
    parts.forEach(p => { p.sx = Math.random() * cv.width; p.sy = Math.random() * cv.height * .8; p.x = p.sx; p.y = p.sy; p.vx = p.vy = 0; p.settled = reduce; p.delay = Math.random() * 700; });
    const title = { play() {} };
    if (reduce) { hero.classList.add('in', 'sel-on', 'sel-dim', 'cursor-on', 'bp-done'); bpScan(true); title.play(); return; }
    timers.push(setTimeout(() => hero.classList.add('bp-on'), 1500));
    timers.push(setTimeout(() => bpScan(true), 2100));
    timers.push(setTimeout(() => title.play(), 250));
    timers.push(setTimeout(() => hero.classList.add('in'), 450));
        timers.push(setTimeout(() => hero.classList.add('cursor-on'), 2900));
      }
  // with the loading intro on screen, the intro itself builds the name: the hero keeps its dots in place underneath
  // and starts the rest of its opening (frame, blueprint scan, cursor) the moment the intro begins to fade
  function afterIntro() {
    timers.forEach(clearTimeout); timers.length = 0; t0 = performance.now(); quietUntil = t0 + 700;
    parts.forEach(p => { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; p.settled = true; });
    hero.classList.add('in');
    timers.push(setTimeout(() => hero.classList.add('bp-on'), 300));
    timers.push(setTimeout(() => bpScan(true), 200));
    timers.push(setTimeout(() => hero.classList.add('cursor-on'), 1600));
  }
  (document.fonts ? document.fonts.load('800 100px Geist') : Promise.resolve()).catch(() => {}).then(() => {
    build(false);
    if (window.__hrIntroShown) {
      // the intro built the name on this visit: never assemble it a second time, whatever order things loaded in
      parts.forEach(p => { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; p.settled = true; });
      let go = false; const once = () => { if (go) return; go = true; afterIntro(); };
      if (!document.documentElement.classList.contains('hr-intro')) once();
      else { addEventListener('hr:introleave', once, { once: true }); addEventListener('hr:introdone', once, { once: true }); }
    } else intro();
  });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { build(true); placeRail(); bpTrace(); }, 150); });

  const client = $('#client'), portrait = $('#portrait');
  // a resting cursor does nothing as the intro ends; the dots react once the visitor actually moves over the name
  hero.addEventListener('mousemove', e => {
    if (performance.now() < quietUntil) return;
    const r = hero.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    const nx = mouse.x / r.width - .5, ny = mouse.y / r.height - .5;
    heroPar.x = nx; heroPar.y = ny;
    if (hero.classList.contains('cursor-on')) client.style.transform = `translate(${nx * -26}px,${ny * -18}px)`;
  });
  hero.addEventListener('mouseleave', () => { mouse.x = mouse.y = -9999; heroPar.x = heroPar.y = 0; });
  const heroPar = { x: 0, y: 0, cx: 0, cy: 0 };
  new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; }).observe(hero);

  await workspaceYield();

  /* ---------- global atmosphere: blobs flow between sections ---------- */
  const orbs = [$('#o1'), $('#o2'), $('#o3')];
  // per section: [x(vw), y(vh), scale, r,g,b, alpha] for each of 3 orbs
  const KF = {
    top:      [[-22, -30, 1.15, 15, 43, 94, .92], [62, 52, 1.0, 56, 29, 18, .95], [30, 90, .6, 123, 77, 255, .0]],
    about:    [[58, -24, .85, 13, 90, 255, .32], [-30, 60, .7, 255, 110, 40, .16], [20, 30, .6, 123, 77, 255, .12]],
    exp:      [[50, 10, 1.0, 40, 80, 255, .38], [-28, -20, .6, 255, 110, 40, .1], [-10, 60, .7, 123, 77, 255, .2]],
    work:     [[-30, 20, .9, 13, 90, 255, .25], [55, -10, .9, 255, 110, 40, .3], [20, 70, .6, 123, 77, 255, .15]],
    services: [[60, 40, .9, 13, 90, 255, .3], [-35, -10, .8, 255, 110, 40, .22], [10, -30, .6, 123, 77, 255, .14]],
    process:  [[-20, -20, 1.0, 40, 80, 255, .36], [50, 50, .7, 255, 110, 40, .18], [30, 10, .6, 123, 77, 255, .2]],
    testi:    [[55, -10, .8, 13, 90, 255, .2], [-25, 40, .8, 255, 110, 40, .2], [20, 30, .7, 123, 77, 255, .12]],
    contact:  [[-20, 30, 1.0, 13, 90, 255, .6], [35, -25, 1.25, 255, 100, 35, .75], [70, 50, .7, 245, 200, 180, .25]]
  };
  const secIds = Object.keys(KF), secs = secIds.map(id => document.getElementById(id));
  const cur = KF.top.map(o => o.slice());
  // Section layout changes on resize/content reflow, not on every animation frame.
  let atmoCenters = secs.map(s => s.offsetTop + s.offsetHeight * .5), atmoMeasureFrame = 0;
  function measureAtmoSections() {
    if (atmoMeasureFrame) return;
    atmoMeasureFrame = requestAnimationFrame(() => {
      atmoMeasureFrame = 0;
      atmoCenters = secs.map(s => s.offsetTop + s.offsetHeight * .5);
    });
  }
  const atmoLayoutObserver = new ResizeObserver(measureAtmoSections);
  secs.forEach(s => atmoLayoutObserver.observe(s));
  window.addEventListener('resize', measureAtmoSections, { passive: true });
  function atmoTarget() {
    const mid = scrollY + innerHeight * .5;
    const tops = atmoCenters;
    let i = 0; while (i < tops.length - 1 && mid > tops[i + 1]) i++;
    if (mid <= tops[0]) return KF[secIds[0]];
    if (i >= tops.length - 1) return KF[secIds[tops.length - 1]];
    let t = clamp((mid - tops[i]) / (tops[i + 1] - tops[i])); t = t * t * (3 - 2 * t);
    const A = KF[secIds[i]], B = KF[secIds[i + 1]];
    return A.map((o, k) => o.map((v, j) => lerp(v, B[k][j], t)));
  }
  let atmoLastKey = '', atmoSettled = false;
  function atmoTick() {
    const key = scrollY + '|' + heroPar.x + '|' + heroPar.y + '|' + innerWidth + 'x' + innerHeight;
    if (key === atmoLastKey && atmoSettled) return;
    atmoLastKey = key;
    const T = atmoTarget();
    const vw = innerWidth / 100, vh = innerHeight / 100;
    orbs.forEach((el, k) => {
      const c = cur[k], tg = T[k];
      for (let j = 0; j < 7; j++) c[j] = lerp(c[j], tg[j], .06);
      const px = (k === 0 ? heroPar.cx * 90 : k === 1 ? heroPar.cx * -80 : 0), py = (k === 0 ? heroPar.cy * 60 : k === 1 ? heroPar.cy * -50 : 0);
      // drawn at quarter size and scaled up: a soft gradient looks the same, at 1/16 of the pixels
      const W = Math.max(innerWidth, innerHeight) * .7, off = W / 2 * (1 - c[2]);
      const tf = `translate(${(c[0] * vw + px + off).toFixed(0)}px,${(c[1] * vh + py + off).toFixed(0)}px) scale(${(c[2] * 4).toFixed(3)})`;
      if (el._tf !== tf) { el._tf = tf; el.style.transform = tf; }
      const bg = `radial-gradient(circle, rgba(${c[3] | 0},${c[4] | 0},${c[5] | 0},${c[6].toFixed(2)}) 0%, rgba(${c[3] | 0},${c[4] | 0},${c[5] | 0},0) 62%)`;
      if (el._bg !== bg) { el._bg = bg; el.style.background = bg; }
    });
    heroPar.cx = lerp(heroPar.cx, heroPar.x, .05); heroPar.cy = lerp(heroPar.cy, heroPar.y, .05);
    atmoSettled = Math.abs(heroPar.x - heroPar.cx) < .0005 && Math.abs(heroPar.y - heroPar.cy) < .0005 &&
      cur.every((c, k) => c.every((v, j) => Math.abs(v - T[k][j]) < .001));
    if (atmoSettled) { heroPar.cx = heroPar.x; heroPar.cy = heroPar.y; }
  }

  /* ---------- experience: a split-flap departures board ---------- */
  function tlTick() {}
  (() => {
    const box = $('#depRows'), dep = $('#dep'), GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-%/·';
    const COLS = [4, 12, 21, 6];
    const R = CMS('experience', [{"base": ["2018", "Hamro Idea", "Web Design Intern", "PAST"], "alt": ["2019", "Hamro Idea", "HTML / CSS / SCSS", "PAST"]}, {"base": ["2019", "Diagonal", "UX Designer (PT)", "PAST"], "alt": ["2020", "Diagonal", "Responsive UX", "PAST"]}, {"base": ["2019", "Gurzu", "UI/UX Designer", "PAST"], "alt": ["2021", "Gurzu", "Zapp iOS / Android", "PAST"]}, {"base": ["2021", "ThemeGrill", "Senior UI/UX Designer", "PAST"], "alt": ["2021", "ThemeGrill", "LMS & Components", "PAST"]}, {"base": ["2021", "ESR Tech", "Senior UI/UX Designer", "PAST"], "alt": ["2023", "ESR Tech", "Enterprise Dashboards", "PAST"]}, {"base": ["2023", "Tegzy", "Lead UX Designer", "PAST"], "alt": ["2023", "Tegzy", "Design Systems", "PAST"]}, {"base": ["2024", "Mokshya", "Product Designer", "PAST"], "alt": ["2025", "Mokshya", "Wallet & Web3 UX", "PAST"]}, {"base": ["2025", "Idealaya", "Lead Product Designer", "PAST"], "alt": ["2025", "Idealaya", "Enterprise SaaS UX", "PAST"]}, {"base": ["2026", "Freelance", "Lead Product Designer", "NOW"], "alt": ["2026", "Freelance", "Available for work", "NOW"]}]);
    const pad = (t, n) => (t.toUpperCase() + ' '.repeat(n)).slice(0, n);
    box.innerHTML = R.map((r, k) => `<div class="dep-row${k === R.length - 1 ? ' cur' : ''}" role="listitem" tabindex="0" aria-label="${r.base.slice(0, 3).join(', ')}">${COLS.map((w, j) => `<span class="fl${j === 0 ? ' yr' : j === 3 ? ' st' + (k === R.length - 1 ? ' now' : '') : ''}" aria-hidden="true">${'<i></i>'.repeat(w)}</span>`).join('')}</div>`).join('');
    const rows = $$('.dep-row', box);
    // each cell keeps only its newest flip sequence, so hover in/out can never leave a mixed word
    function flipCell(c, target, start, flips) {
      const tok = c._tok = (c._tok || 0) + 1; c._to = target === ' ' ? '' : target;
      for (let n = 0; n <= flips; n++) setTimeout(() => {
        if (c._tok !== tok) return;
        c.textContent = n === flips ? (target === ' ' ? '' : target) : GL[(Math.random() * GL.length) | 0];
        c.classList.remove('f'); void c.offsetWidth; c.classList.add('f');
      }, start + n * 75);
    }
    function show(row, vals, delay, fast) {
      $$('.fl', row).forEach((f, j) => $$('i', f).forEach((c, i) => {
        const t = pad(vals[j], COLS[j])[i]; if (fast && c._to === (t === ' ' ? '' : t)) return;
        flipCell(c, t, delay + (j * 5 + i) * (fast ? 14 : 26), reduce ? 0 : (fast ? 3 : 4) + ((i * 7 + j) % 5));
      }));
    }
    let played = false;
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !played) { played = true; rows.forEach((r, k) => show(r, R[k].base, 300 + k * 450)); } }, { threshold: .35 }).observe(dep);
    rows.forEach((r, k) => {
      let st = false;
      const on = () => { if (!played || st) return; st = true; r.classList.add('hov'); show(r, R[k].alt, 0, true); };
      const off = () => { if (!played || !st) return; st = false; r.classList.remove('hov'); show(r, R[k].base, 0, true); };
      r.addEventListener('pointerenter', on); r.addEventListener('pointerleave', () => { off(); r.blur(); });
      r.addEventListener('focus', () => r.matches(':focus-visible') && on()); r.addEventListener('blur', off);
    });
    // local Kathmandu clock on flaps
    const clk = $('#depClock'); clk.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
    let last = '';
    const tickClock = () => { const t = new Date(Date.now() + 5.75 * 3600e3).toISOString().slice(11, 16); if (t !== last) { $$('i', clk).forEach((c, i) => { if (c.textContent !== t[i]) flipCell(c, t[i], i * 40, last ? 3 : 6); }); last = t; } };
    tickClock(); setInterval(tickClock, 5000);
    // Read layout only near the viewport; preserve the board's arrival timing and transform.
    let departureBoardNear = false;
    new IntersectionObserver(([entry]) => { departureBoardNear = entry.isIntersecting; }, { rootMargin: '600px 0px' }).observe(dep);
    // the board tips up from the floor as it arrives
    let depLastY = NaN, depLastV = '';
    (function loop() {
      requestAnimationFrame(loop);
      if (!departureBoardNear || document.hidden || scrollY === depLastY) return;
      depLastY = scrollY;
      const r = dep.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const q = clamp((innerHeight - r.top) / (innerHeight * .75));
      const e = reduce ? 1 : 1 - Math.pow(1 - q, 3);
      const v = ((1 - e) * 28).toFixed(2) + '|' + ((1 - e) * 60).toFixed(1) + '|' + (.3 + e * .7).toFixed(3);
      if (v === depLastV) return; depLastV = v;
      const [rx, ty, op] = v.split('|');
      dep.style.setProperty('--rx', rx + 'deg'); dep.style.setProperty('--ty', ty + 'px'); dep.style.setProperty('--op', op);
    })();
  })();


  // pointer maths inside parts scaled by --zk (big displays) has to be divided back into local pixels
  const ZK = () => parseFloat(document.documentElement.style.getPropertyValue('--zk')) || 1;

  /* ---------- hero: Terminator vision (only in the Terminator build) — a small lens over the face, never outside it ---------- */
  (() => {
    if (!window.TERMINATOR) return;
    document.documentElement.classList.add('tm');
    const cv = $('#tmCv'), ctx = cv.getContext('2d'), img = $('#heroImg'), port = $('#portrait');
    const EYES = [[.44, .392], [.5725, .392]], HEAD_END = 1;     // eye centres; the effect covers the whole cut-out of the person
    let heartK = 0, headK = 0, W = 0, H = 0, d = 1, box, endo, mask, lens, lc, R = 80, m = { x: -999, y: -999 }, lx = -999, ly = -999, show = 0, inFace = false, glitch = 0, t0 = performance.now();
    function build() {
      if (!img.naturalWidth) return;
      d = RS(); W = port.clientWidth; H = port.clientHeight; cv.width = W * d; cv.height = H * d;
      const nw = img.naturalWidth, nh = img.naturalHeight, k = Math.min(W / nw, H / nh), iw = nw * k, ih = nh * k;
      box = { x: (W - iw) / 2, y: H - ih, w: iw, h: ih };
      R = Math.max(70, Math.min(125, W * .135));
      const cw = Math.round(W * d), ch = Math.round(H * d);
      // photo at stage resolution
      const src = document.createElement('canvas'); src.width = cw; src.height = ch; const sc = src.getContext('2d');
      sc.drawImage(img, box.x * d, box.y * d, box.w * d, box.h * d);
      const D = sc.getImageData(0, 0, cw, ch), p = D.data, L = new Float32Array(cw * ch);
      for (let i = 0; i < cw * ch; i++) L[i] = (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) / 255;
      // head mask: the cut-out's alpha, faded out below the chin
      const headY = (box.y + box.h * HEAD_END) * d, fade = 40 * d;
      const mk = sc.createImageData(cw, ch), M = mk.data;
      const out = sc.createImageData(cw, ch), o = out.data;
      for (let y = 1; y < ch - 1; y++) { const hm = Math.max(0, Math.min(1, (headY - y) / fade));
        for (let x = 1; x < cw - 1; x++) {
          const i = y * cw + x, a = p[i * 4 + 3] * hm; if (a < 8) continue;
          M[i * 4 + 3] = a;
          const gx = L[i + 1 - cw] + 2 * L[i + 1] + L[i + 1 + cw] - L[i - 1 - cw] - 2 * L[i - 1] - L[i - 1 + cw];
          const gy = L[i + cw - 1] + 2 * L[i + cw] + L[i + cw + 1] - L[i - cw - 1] - 2 * L[i - cw] - L[i - cw + 1];
          const e = Math.min(1, Math.hypot(gx, gy) * 1.6); let v = Math.min(1, Math.pow(L[i], 1.7) * .5 + e * 1.05);
          const scan = (y >> 1) % 2 ? .78 : 1;
          o[i * 4] = Math.min(255, v * 1.9 * 255) * scan; o[i * 4 + 1] = Math.max(0, (v - .6) * 2.4 * 255) * .55 * scan; o[i * 4 + 2] = Math.max(0, (v - .88) * 5 * 255) * .5 * scan; o[i * 4 + 3] = a;
        } }
      endo = document.createElement('canvas'); endo.width = cw; endo.height = ch; endo.getContext('2d').putImageData(out, 0, 0);
      mask = document.createElement('canvas'); mask.width = cw; mask.height = ch; mask.getContext('2d').putImageData(mk, 0, 0);
      mask._d = mk.data; mask._w = cw;
      lens = document.createElement('canvas'); lens.width = cw; lens.height = ch; lc = lens.getContext('2d');
    }
    (img.complete ? Promise.resolve() : new Promise(r => img.addEventListener('load', r, { once: true }))).then(build);
    addEventListener('resize', () => setTimeout(build, 200));
    hero.addEventListener('pointermove', e => { const r = port.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top;
      if (mask) { const i = (Math.round(m.y * d) * mask._w + Math.round(m.x * d)) * 4 + 3; inFace = m.x > 0 && m.y > 0 && m.x < W && m.y < H && mask._d[i] > 60; }
      if (lx < -500) { lx = m.x; ly = m.y; } });
    hero.addEventListener('pointerleave', () => { inFace = false; });
    // the heart, drawn the way Figma draws a vector being edited: a pen path with anchors, handles and a selection label
    function drawHeart(t, k, [cx, cy], pulse) {
      const s = box.w * .05 * pulse * (.7 + .3 * k);
      const P = [[0, .35], [-.55, -.2, -1.05, .05, -1, -.45], [-.95, -1, -.15, -1.05, 0, -.55], [.15, -1.05, .95, -1, 1, -.45], [1.05, .05, .55, -.2, 0, .35]];
      lc.save(); lc.translate(cx, cy); lc.globalAlpha = k;
      lc.beginPath(); lc.moveTo(P[0][0] * s, P[0][1] * s * 1.6);
      // a simple two-lobe heart: start at the bottom tip, up the left lobe, over to the right lobe, back down
      lc.moveTo(0, s * .95);
      lc.bezierCurveTo(-s * 1.1, s * .1, -s * 1.15, -s * .95, -s * .5, -s * .95);
      lc.bezierCurveTo(-s * .18, -s * .95, 0, -s * .7, 0, -s * .45);
      lc.bezierCurveTo(0, -s * .7, s * .18, -s * .95, s * .5, -s * .95);
      lc.bezierCurveTo(s * 1.15, -s * .95, s * 1.1, s * .1, 0, s * .95); lc.closePath();
      const g = lc.createLinearGradient(-s, -s, s, s); g.addColorStop(0, 'rgba(255,70,50,.85)'); g.addColorStop(1, 'rgba(255,140,60,.85)');
      lc.fillStyle = g; lc.fill(); lc.strokeStyle = '#0D99FF'; lc.lineWidth = 1.4; lc.stroke();
      // bezier handles + anchors
      const A = [[0, s * .95], [-s * .5, -s * .95], [0, -s * .45], [s * .5, -s * .95]], Hh = [[[-s * .9, -s * .95], [-s * .1, -s * .95]], [[s * .1, -s * .95], [s * .9, -s * .95]]];
      lc.strokeStyle = 'rgba(13,153,255,.9)'; lc.lineWidth = 1;
      Hh.forEach(([a, b]) => { lc.beginPath(); lc.moveTo(a[0], a[1]); lc.lineTo(b[0], b[1]); lc.stroke(); [a, b].forEach(([x, y]) => { lc.beginPath(); lc.arc(x, y, 2.4, 0, Math.PI * 2); lc.fillStyle = '#fff'; lc.fill(); lc.stroke(); }); });
      A.forEach(([x, y]) => { lc.fillStyle = '#fff'; lc.fillRect(x - 3, y - 3, 6, 6); lc.strokeRect(x - 3, y - 3, 6, 6); });
      // selection box + label
      lc.strokeStyle = '#0D99FF'; lc.lineWidth = 1; lc.strokeRect(-s * 1.12, -s * 1.08, s * 2.24, s * 2.1);
      lc.font = '500 9px "Geist Mono", monospace'; const lb = 'Heart · ' + Math.round(70 + 8 * (pulse - 1) * 10) + ' BPM', lw = lc.measureText(lb).width + 10;
      lc.fillStyle = '#0D99FF'; lc.fillRect(-s * 1.12, -s * 1.08 - 15, lw, 14); lc.fillStyle = '#fff'; lc.textAlign = 'left'; lc.textBaseline = 'middle'; lc.fillText(lb, -s * 1.12 + 5, -s * 1.08 - 8);
      lc.restore();
    }
    // the head: sketches and bits of design code drifting around inside it
    const TH = ['<Frame/>', 'radius: 22', '#0D99FF', 'auto-layout', 'gap: 24', 'Manrope 800'];
    function drawThoughts(t, k, [cx, cy]) {
      const rx = box.w * .095, ry = box.w * .05;
      lc.save(); lc.globalAlpha = k;
      lc.fillStyle = 'rgba(20,2,2,.55)'; lc.fillRect(cx - rx * 1.6, cy - ry * 2.4, rx * 3.2, ry * 4.8);   // dim the hair so the thoughts read
      // a sketch being drawn in the middle: a wireframe card with a pen stroke
      const ph = (t * .35) % 1, cw = rx * .7, chh = ry * .9;
      lc.strokeStyle = 'rgba(255,255,255,.85)'; lc.lineWidth = 1.2; lc.lineCap = 'round'; lc.setLineDash([cw * 4 * ph, 999]);
      lc.strokeRect(cx - cw / 2, cy - chh / 2, cw, chh); lc.setLineDash([]);
      lc.strokeStyle = 'rgba(124,198,255,.9)'; lc.beginPath();
      for (let j = 0; j <= 24 * Math.min(1, ph * 1.6); j++) { const u = j / 24, x = cx - cw * .38 + u * cw * .76, y = cy + chh * .15 + Math.sin(u * Math.PI * 2) * chh * .18; j ? lc.lineTo(x, y) : lc.moveTo(x, y); } lc.stroke();
      lc.fillStyle = 'rgba(255,255,255,.85)'; lc.fillRect(cx - cw * .38, cy - chh * .3, cw * .45, 2.4);
      // bits of design code orbit around it, each on its own chip
      lc.font = '500 9.5px "Geist Mono", monospace'; lc.textAlign = 'center'; lc.textBaseline = 'middle';
      TH.forEach((w, i) => { const a = t * .45 + i / TH.length * Math.PI * 2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry * 1.7, tw = lc.measureText(w).width + 10;
        lc.fillStyle = 'rgba(10,12,24,.85)'; lc.fillRect(x - tw / 2, y - 8, tw, 16);
        lc.strokeStyle = i % 2 ? 'rgba(255,140,80,.7)' : 'rgba(13,153,255,.8)'; lc.lineWidth = 1; lc.strokeRect(x - tw / 2, y - 8, tw, 16);
        lc.fillStyle = i % 2 ? '#FFC9A8' : '#BFE3FF'; lc.fillText(w, x, y + .5); });
      lc.restore();
    }
    (function loop(now) {
      requestAnimationFrame(loop);
      if (!endo || !hero.classList.contains('bp-done')) return;
      show += ((inFace ? 1 : 0) - show) * .16;
      if (show < .004) { if (cv._clear !== 1) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); cv._clear = 1; } return; }
      cv._clear = 0;
      const t = (now - t0) / 1000; lx += (m.x - lx) * (reduce ? 1 : .22); ly += (m.y - ly) * (reduce ? 1 : .22);
      // zones: the heart (left chest) and the head (hair) react when the lens reaches them
      const HZ = [box.x + .64 * box.w, box.y + .80 * box.h], MZ = [box.x + .51 * box.w, box.y + .22 * box.h];
      const hw = Math.max(0, Math.min(1, 1.35 - Math.hypot(lx - HZ[0], ly - HZ[1]) / (box.w * .11)));
      const mw = Math.max(0, Math.min(1, 1.35 - Math.hypot(lx - MZ[0], ly - MZ[1]) / (box.w * .13)));
      heartK += (hw - heartK) * .12; headK += (mw - headK) * .12;
      const beat = t * 1.2 % 1, pulse = 1 + .1 * Math.exp(-((beat - .1) ** 2) / .002) + .06 * Math.exp(-((beat - .3) ** 2) / .002);
      const r = R * (.55 + .45 * show) * (1 + .3 * heartK * pulse);
      // everything is drawn into the lens layer first, then cut to the head silhouette
      lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, lens.width, lens.height); lc.setTransform(d, 0, 0, d, 0, 0);
      lc.save(); lc.beginPath(); lc.arc(lx, ly, r, 0, Math.PI * 2); lc.clip();
      lc.fillStyle = '#140303'; lc.fillRect(lx - r, ly - r, r * 2, r * 2);
      lc.drawImage(endo, 0, 0, W, H);
      if (!reduce && (glitch > 0 || Math.random() < .015)) { glitch = glitch > 0 ? glitch - 1 : 4; const gy = ly - r + Math.random() * r * 2, gh = 4 + Math.random() * 12, sh = (Math.random() - .5) * 18;
        lc.drawImage(endo, 0, gy * d, endo.width, gh * d, sh, gy, W, gh); }
      if (headK > .02) drawThoughts(t, headK, MZ);
      if (heartK > .02) drawHeart(t, heartK, HZ, pulse);
      // a scan line sweeping down the lens
      const sy = ly - r + ((t * .9) % 1) * r * 2; const sg = lc.createLinearGradient(0, sy - 14, 0, sy + 2); sg.addColorStop(0, 'rgba(255,60,40,0)'); sg.addColorStop(1, 'rgba(255,120,90,.5)'); lc.fillStyle = sg; lc.fillRect(lx - r, sy - 14, r * 2, 16);
      EYES.forEach(([ex, ey]) => { const x = box.x + ex * box.w, y = box.y + ey * box.h, pr = box.w * .036, pulse = .85 + .15 * Math.sin(t * 6);
        const g = lc.createRadialGradient(x, y, 0, x, y, pr); g.addColorStop(0, `rgba(255,255,230,${pulse})`); g.addColorStop(.2, `rgba(255,40,20,${pulse})`); g.addColorStop(1, 'rgba(255,0,0,0)'); lc.fillStyle = g; lc.beginPath(); lc.arc(x, y, pr, 0, Math.PI * 2); lc.fill();
        if (Math.hypot(x - lx, y - ly) < r - 6) { const s2 = 11 + Math.sin(t * 8) * 1.5; lc.strokeStyle = 'rgba(255,90,70,.95)'; lc.lineWidth = 1.2;
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { lc.beginPath(); lc.moveTo(x + a * s2, y + b * s2 * .45); lc.lineTo(x + a * s2, y + b * s2); lc.lineTo(x + a * s2 * .45, y + b * s2); lc.stroke(); }); } });
      const v = lc.createRadialGradient(lx, ly, r * .55, lx, ly, r); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,0,0,.6)'); lc.fillStyle = v; lc.fillRect(lx - r, ly - r, r * 2, r * 2);
      lc.restore();
      // lens optics: thin ring, rotating dashed arc, small crosshair, tiny label
      lc.strokeStyle = 'rgba(255,70,50,.95)'; lc.lineWidth = 1.2; lc.beginPath(); lc.arc(lx, ly, r, 0, Math.PI * 2); lc.stroke();
      lc.setLineDash([3, 5]); lc.globalAlpha = .7; lc.beginPath(); lc.arc(lx, ly, r - 6, t * 1.2, t * 1.2 + 2.2); lc.stroke(); lc.setLineDash([]); lc.globalAlpha = 1;
      lc.beginPath(); lc.moveTo(lx - 6, ly); lc.lineTo(lx + 6, ly); lc.moveTo(lx, ly - 6); lc.lineTo(lx, ly + 6); lc.stroke();
      lc.font = '500 9px "Geist Mono", monospace'; lc.fillStyle = 'rgba(255,90,70,.95)'; lc.textAlign = 'center'; lc.fillText('T-800 · MATCH 99.8%', lx, ly + r - 12);
      // cut to the head, then show
      lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'destination-in'; lc.drawImage(mask, 0, 0); lc.globalCompositeOperation = 'source-over';
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.globalAlpha = show; ctx.drawImage(lens, 0, 0); ctx.globalAlpha = 1;
    })(t0);
  })();
  /* ---------- hero: live Figma panels ---------- */
  (() => {
    const sel = $('#fgSel'), hov = $('#fgHov'), ms = $('#fgMs'), rows = $$('.fg-row[data-t]'), L = $('#fgL'), Rp = $('#fgR'), ls = $('#fgLs'), auto = $('#fgAuto');
    const T = { nischhal: $('#particles'), portrait: $('#photo'), ring: $('.ring', hero), client: $('#client'), tagline: $('.hb-p') };
    Object.values(T).forEach(e => e && e.classList.add('fg-tgt'));
    const NAME = { nischhal: 'Nischhal', portrait: 'Portrait', ring: 'Orbit ring', client: 'Client cursor', tagline: 'Tagline' };
    const box = k => {
      const hr = hero.getBoundingClientRect();
      if (k === 'nischhal' && parts.length) { const d = dpr(); let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (const p of parts) { if (p.tx < a) a = p.tx; if (p.ty < b) b = p.ty; if (p.tx > c) c = p.tx; if (p.ty > e) e = p.ty; } return [a / d - 6, b / d - 6, (c - a) / d + size / d + 12, (e - b) / d + size / d + 12]; }
      if (k === 'portrait') { const im = $('#heroImg'), r = im.getBoundingClientRect(), z = Math.min(r.width / im.naturalWidth, r.height / im.naturalHeight), w = im.naturalWidth * z, h = im.naturalHeight * z; return [r.left - hr.left + (r.width - w) / 2, r.bottom - hr.top - h, w, h - 2]; }
      const r = T[k].getBoundingClientRect(); return [r.left - hr.left - 4, r.top - hr.top - 4, r.width + 8, r.height + 8];
    };
    let cur = 'nischhal', ci = 0, userAt = 0, scrub = null, autoOn = true;
    const num = (el, v) => { if (el.textContent !== String(v)) { el.textContent = v; el.classList.add('fl'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('fl'), 500); } };
    const place = (el, [x, y, w, h]) => Object.assign(el.style, { left: '0px', top: '0px', transform: `translate(${x}px,${y}px)`, width: w + 'px', height: h + 'px' });
    // red spacing guides from the selection to the frame's left and top edges (shown when you pick a layer yourself)
    function guides(b, show) {
      ms.classList.toggle('on', show); if (!show) return;
      const [x, y, w, h] = b, mx = $('.mx', ms), my = $('.my', ms);
      Object.assign(mx.style, { left: '0px', top: (y + h / 2) + 'px', width: Math.max(0, x) + 'px' }); $('b', mx).textContent = Math.round(x);
      Object.assign(my.style, { left: (x + w / 2) + 'px', top: '0px', height: Math.max(0, y) + 'px' }); $('b', my).textContent = Math.round(y);
    }
    function pick(k, byUser) {
      cur = k; rows.forEach(r => r.classList.toggle('on', r.dataset.t === k));
      const b = box(k); place(sel, b); sel.classList.add('on');
      $('#fgSelN').textContent = NAME[k]; $('#fgSelS').textContent = `${Math.round(b[2])} × ${Math.round(b[3])}`; $('#fgN').textContent = NAME[k];
      num($('#fgX'), Math.round(b[0])); num($('#fgY'), Math.round(b[1])); num($('#fgW'), Math.round(b[2])); num($('#fgH'), Math.round(b[3]));
      if (byUser) { userAt = performance.now(); $('#fgLive').textContent = `${NAME[k]} selected, ${Math.round(b[2])} by ${Math.round(b[3])}`; } guides(b, !!byUser);
    }
    rows.forEach((r, i) => {
      r.addEventListener('mouseenter', () => { ci = i; pick(r.dataset.t, true); });
      r.addEventListener('click', e => { const t = T[r.dataset.t], eye = e.target.closest('.eye'), lock = e.target.closest('.lock');
        if (eye) { const off = r.classList.toggle('hid'); t.classList.toggle('fg-off', off); eye.innerHTML = off ? "<svg class=\"hi\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M22 8C22 8 18 14 12 14C6 14 2 8 2 8\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-width=\"1.5\"/><path d=\"M15 13.5L16.5 16\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M20 11L22 13\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M2 13L4 11\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M9 13.5L7.5 16\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/></svg>" : "<svg class=\"hi\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M21.544 11.045C21.848 11.4713 22 11.6845 22 12C22 12.3155 21.848 12.5287 21.544 12.955C20.1779 14.8706 16.6892 19 12 19C7.31078 19 3.8221 14.8706 2.45604 12.955C2.15201 12.5287 2 12.3155 2 12C2 11.6845 2.15201 11.4713 2.45604 11.045C3.8221 9.12944 7.31078 5 12 5C16.6892 5 20.1779 9.12944 21.544 11.045Z\" stroke=\"currentColor\" stroke-width=\"1.5\"/><path d=\"M15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15C13.6569 15 15 13.6569 15 12Z\" stroke=\"currentColor\" stroke-width=\"1.5\"/></svg>"; }
        else if (lock) { const on = r.classList.toggle('lk'); lock.style.color = on ? '#FF6E28' : ''; }
      });
    });
    $('#fgFr').addEventListener('click', () => { const c = ls.classList.toggle('col'); $('#fgFr').setAttribute('aria-expanded', !c); });
    // keyboard: Enter / Space on a layer row, frame row or colour swatch does what a click does
    $$('.fg-row[role="button"], .fg-sw', hero).forEach(el => el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } }));
    rows.forEach((r, i) => r.addEventListener('focus', () => { ci = i; pick(r.dataset.t, true); }));
    auto.addEventListener('click', () => { autoOn = !autoOn; auto.classList.toggle('on', autoOn); auto.setAttribute('aria-pressed', autoOn); });
    setInterval(() => { if (!autoOn || scrub || performance.now() - userAt < 5000 || !hero.classList.contains('bp-done') || ls.classList.contains('col')) return; guides(null, false); ci = (ci + 1) % rows.length; pick(rows[ci].dataset.t); }, 2400);
    new MutationObserver(() => { if (hero.classList.contains('bp-done')) setTimeout(() => pick(cur), 400); else sel.classList.remove('on'); }).observe(hero, { attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', () => pick(cur));
    // hovering the hero itself outlines the layer under the cursor, like Figma; click selects it
    const ORDER = ['client', 'tagline', 'nischhal', 'portrait', 'ring'];
    const hit = (x, y) => ORDER.map(k => [k, box(k)]).filter(([k, [a, b, w, h]]) => !T[k].classList.contains('fg-off') && x >= a && x <= a + w && y >= b && y <= b + h && (k !== 'ring' || Math.abs(Math.hypot(x - a - w / 2, y - b - h / 2) - w / 2 + 4) < 16)).sort((p, q) => p[1][2] * p[1][3] - q[1][2] * q[1][3]).map(p => p[0])[0];
    let hk = null;
    hero.addEventListener('pointermove', e => {
      if (scrub || e.target.closest('.fgw,.tb')) { hov.classList.remove('on'); rows.forEach(r => r.classList.remove('hv')); return; }
      const r = hero.getBoundingClientRect(), k = hit(e.clientX - r.left, e.clientY - r.top);
      if (k !== hk) { hk = k; rows.forEach(rw => rw.classList.toggle('hv', rw.dataset.t === k)); if (k && k !== cur) { place(hov, box(k)); $('span', hov).textContent = NAME[k]; } }
      hov.classList.toggle('on', !!k && k !== cur && hero.classList.contains('bp-done'));
    });
    hero.addEventListener('click', e => { if (e.target.closest('a,button,.fgw,.tb')) return; if (hk) { ci = rows.findIndex(r => r.dataset.t === hk); pick(hk, true); hov.classList.remove('on'); } });
    // scrub X / Y / W / H: drag a field sideways to nudge the selected layer, it springs home on release
    $$('.fg-in', Rp).forEach(f => {
      const key = $('em', f) && $('em', f).textContent; if (!/^[XYWH]$/.test(key)) return;
      f.addEventListener('pointerdown', e => {
        e.preventDefault(); f.setPointerCapture(e.pointerId); const t = T[cur], b0 = box(cur);
        const bt = getComputedStyle(t).transform; scrub = { f, key, x0: e.clientX, t, b0, base: bt === 'none' ? '' : bt + ' ' }; f.classList.add('scr'); t.classList.remove('nudge'); sel.classList.add('drag'); userAt = performance.now();
      });
      f.addEventListener('pointermove', e => {
        if (!scrub || scrub.f !== f) return; const dv = Math.round((e.clientX - scrub.x0) * .6), [x, y, w, h] = scrub.b0;
        let tf = '', b = [x, y, w, h];
        if (key === 'X') { tf = `translateX(${dv}px)`; b = [x + dv, y, w, h]; } else if (key === 'Y') { tf = `translateY(${dv}px)`; b = [x, y + dv, w, h]; }
        else { const s = Math.max(.6, 1 + dv / (key === 'W' ? w : h)); tf = `scale(${s.toFixed(3)})`; b = [x + w * (1 - s) / 2, y + h * (1 - s) / 2, w * s, h * s]; }
        scrub.t.style.transform = scrub.base + tf; place(sel, b); guides(b, true);
        num($('#fgX'), Math.round(b[0])); num($('#fgY'), Math.round(b[1])); num($('#fgW'), Math.round(b[2])); num($('#fgH'), Math.round(b[3]));
      });
      const end = () => { if (!scrub || scrub.f !== f) return; const t = scrub.t; f.classList.remove('scr'); t.classList.add('nudge'); t.style.transform = ''; sel.classList.remove('drag'); scrub = null; setTimeout(() => pick(cur, true), 60); setTimeout(() => t.classList.remove('nudge'), 800); };
      f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
    });
    // tabs with a sliding ink line
    $$('.fgw .fg-hd').forEach(hd => { const ink = $('.fg-ink', hd), tabs = $$('.fg-tab', hd); const go = t => { tabs.forEach(x => x.classList.toggle('on', x === t)); ink.style.left = t.offsetLeft + 'px'; ink.style.width = t.offsetWidth + 'px'; }; tabs.forEach(t => t.addEventListener('click', () => go(t))); requestAnimationFrame(() => go(tabs[0])); (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => go($('.fg-tab.on', hd))); });
    // copy colours; the picked fill also tints the selection
    $$('.fg-sw').forEach(sw => sw.addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(sw.dataset.hex).catch(() => {}); hero.style.setProperty('--sc', sw.dataset.hex === '#07070A' ? '#0D99FF' : sw.dataset.hex); sw.classList.add('ok'); $('span', sw).textContent = 'Copied'; const t = $('#fgT'); t.textContent = sw.dataset.hex + ' copied'; t.classList.add('on'); setTimeout(() => { sw.classList.remove('ok'); $('span', sw).textContent = '100%'; t.classList.remove('on'); }, 1400); }));
    // panels float like Figma's: drag them by the grip, double-click the grip to dock
    $$('.fgw').forEach(w => { const g = $('.fg-grip', w); let st = null;
      g.addEventListener('pointerdown', e => { e.preventDefault(); g.setPointerCapture(e.pointerId); const cs = getComputedStyle(w); st = { x: e.clientX, y: e.clientY, dx: parseFloat(cs.getPropertyValue('--dx')) || 0, dy: parseFloat(cs.getPropertyValue('--dy')) || 0 }; w.classList.add('drag'); });
      g.addEventListener('pointermove', e => { if (!st) return; w.style.setProperty('--dx', (st.dx + (e.clientX - st.x) / ZK()) + 'px'); w.style.setProperty('--dy', clamp(st.dy + (e.clientY - st.y) / ZK(), -60, hero.clientHeight - 420) + 'px'); });
      const up = () => { st = null; w.classList.remove('drag'); }; g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
      g.addEventListener('dblclick', () => { w.style.transition = 'translate .6s cubic-bezier(.34,1.3,.64,1),opacity .9s'; w.style.setProperty('--dx', '0px'); w.style.setProperty('--dy', '0px'); setTimeout(() => w.style.transition = '', 700); });
    });
    // spotlight + slight tilt toward the cursor
    hero.addEventListener('pointermove', e => {
      [L, Rp].forEach(p => { const b = p.getBoundingClientRect(); p.style.setProperty('--mx', (e.clientX - b.left) / ZK() + 'px'); p.style.setProperty('--my', (e.clientY - b.top) / ZK() + 'px');
        const dx = (e.clientX - (b.left + b.width / 2)) / innerWidth, dy = (e.clientY - (b.top + b.height / 2)) / innerHeight; p.style.setProperty('--ry', (dx * 10).toFixed(2) + 'deg'); p.style.setProperty('--rx', (-dy * 8).toFixed(2) + 'deg'); });
    });
    hero.addEventListener('pointerleave', () => { hov.classList.remove('on'); [L, Rp].forEach(p => { p.style.setProperty('--ry', '0deg'); p.style.setProperty('--rx', '0deg'); p.style.setProperty('--my', '-40%'); }); });
  })();

  /* ---------- diode field: a grid of OLED pixels (tall blue, small green and red) that sit grey until light flows over them.
     Moving the mouse pushes a small incompressible flow that carries light and fades in about half a second; resting the
     mouse drops one ripple of light that spreads like water. Touch: a tap drops a ripple. Reduced motion / lite: static grid. */
  const diode = (host, o = {}) => {
    const cv = document.createElement('canvas'); cv.className = 'dio'; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);
    const g = cv.getContext('2d'), tgt = o.target || host;
    const SUB = [[.02, .17, .23, .54, [31, 31, 34], [45, 70, 255]], [.6, .1, .2, .29, [31, 31, 34], [40, 230, 80]], [.6, .62, .2, .24, [31, 31, 34], [240, 45, 45]]];
    const FL = { iters: 6, vDis: .9, dDis: .9, speed: 1.6, dens: 1, thr: 2, grow: .5, rv: 50, rd: 26, force: .35, amt: 1.8, rSpeed: 420, rEdge: 90, rLife: 1.5, rAmp: 4.96, rScale: 1.08, rRest: .45, ...(o.fl || {}) };
    const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
    const still = () => reduce || window.LITE;
    let W = 0, H = 0, dpr = 1, C = 9, cols = 0, rows = 0, N = 0, vx, vy, d, vx2, vy2, d2, P, DV, base = null, run = false, last = 0, lx = -1, ly = -1, inside = false, restT = 0, armed = false, vis = false;
    const LIT = [], BK = SUB.map(() => Array.from({ length: 32 }, () => []));
    const PAL = SUB.map(([, , , , a, c]) => Array.from({ length: 32 }, (_, lv) => { const m = lv / 31; return `rgb(${a[0] + (c[0] - a[0]) * m | 0},${a[1] + (c[1] - a[1]) * m | 0},${a[2] + (c[2] - a[2]) * m | 0})`; }));
    const drop = { x: 0, y: 0, age: 0, on: false };
    function size() {
      const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; if (w === W && h === H && base) return;
      W = w; H = h; C = o.cell ? o.cell(W) : (W >= 1000 ? 12 : 7);
      dpr = Math.min(2, devicePixelRatio || 1, Math.max(1, Math.sqrt(7e6 / (W * H))));
      cols = Math.ceil(W / C) + 1; rows = Math.ceil(H / C) + 1; N = cols * rows;
      vx = new Float32Array(N); vy = new Float32Array(N); d = new Float32Array(N); vx2 = new Float32Array(N); vy2 = new Float32Array(N); d2 = new Float32Array(N); P = new Float32Array(N); DV = new Float32Array(N);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; const b = base.getContext('2d'); b.scale(dpr, dpr);
      const e = C * .89;
      SUB.forEach(([x, y, w, h], si) => { b.fillStyle = PAL[si][0]; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) b.fillRect(i * C + (C - e) / 2 + x * e, j * C + (C - e) / 2 + y * e, w * e, h * e); });
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0);
    }
    const at = (a, x, y) => { x = Math.max(0, Math.min(cols - 1.001, x)); y = Math.max(0, Math.min(rows - 1.001, y)); const i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * cols + i;
      return (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + cols] * (1 - fx) + a[k + cols + 1] * fx) * fy; };
    function project() {
      for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) { const k = j * cols + i; DV[k] = .5 * (vx[k + 1] - vx[k - 1] + vy[k + cols] - vy[k - cols]); P[k] = 0; }
      for (let it = 0; it < FL.iters; it++) for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) { const k = j * cols + i; P[k] = (P[k - 1] + P[k + 1] + P[k - cols] + P[k + cols] - DV[k]) * .25; }
      for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) { const k = j * cols + i; vx[k] -= .5 * (P[k + 1] - P[k - 1]); vy[k] -= .5 * (P[k + cols] - P[k - cols]); }
    }
    function step(dt) {
      if (drop.on && (drop.age += dt) >= FL.rLife) drop.on = false;
      const front = drop.age * FL.rSpeed, fade = 1 - Math.min(1, drop.age / FL.rLife), f = dt * 60, kv = Math.pow(FL.vDis, f), kd = Math.pow(FL.dDis, f);
      project();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * cols + i, sx = i - vx[k] * f, sy = j - vy[k] * f;
        vx2[k] = at(vx, sx, sy) * kv; vy2[k] = at(vy, sx, sy) * kv; d2[k] = at(d, sx, sy) * kd; }
      [vx, vx2] = [vx2, vx]; [vy, vy2] = [vy2, vy]; [d, d2] = [d2, d];
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * cols + i, sp = Math.hypot(vx[k], vy[k]) * FL.speed; let rip = 0;
        if (drop.on) { const dist = Math.hypot((i + .5) * C - drop.x, (j + .5) * C - drop.y);
          if (dist < front + FL.rEdge) { const core = 1 - .8 * Math.min(1, dist / Math.max(front, 1e-3)), t = Math.min(1, Math.max(0, (dist - front) / FL.rEdge)); rip = core * (1 - t * t * (3 - 2 * t)) * fade; } }
        const inf = Math.min(1.8, sp + d[k] * FL.dens + rip * FL.rAmp);
        if (inf >= .04) LIT.push(i, j, Math.min(1, inf / FL.thr), Math.min(2.1, 1 + Math.min(1, sp) * FL.grow + rip * FL.rScale)); }
      for (let n = 0; n < LIT.length; n += 4) g.clearRect(LIT[n] * C, LIT[n + 1] * C, C, C);   // clear every lit pixel to the host's own background first, then draw, so a swollen diode is never cut
      const e = C * .89;
      SUB.forEach(([x, y, w, h], si) => { const B = BK[si]; for (const q of B) q.length = 0;
        for (let n = 0; n < LIT.length; n += 4) { const lv = Math.round(LIT[n + 2] * 31), sc = LIT[n + 3], ox = LIT[n] * C + (C - e) / 2, oy = LIT[n + 1] * C + (C - e) / 2, ww = w * e * sc, hh = h * e * sc;
          B[lv].push(ox + (x + w / 2) * e - ww / 2, oy + (y + h / 2) * e - hh / 2, ww, hh); }
        for (let lv = 0; lv < 32; lv++) { const r = B[lv]; if (!r.length) continue; g.fillStyle = PAL[si][lv]; for (let q = 0; q < r.length; q += 4) g.fillRect(r[q], r[q + 1], r[q + 2], r[q + 3]); } });
      const any = LIT.length; LIT.length = 0; return any || drop.on;
    }
    function splat(x, y, dx, dy) {
      const sp = Math.hypot(dx, dy); if (!sp) return; const ci = x / C, cj = y / C, RV = FL.rv / C, RD = FL.rd / C, r = Math.ceil(RV * 2.5);
      for (let j = Math.max(0, cj - r | 0); j <= Math.min(rows - 1, cj + r | 0); j++) for (let i = Math.max(0, ci - r | 0); i <= Math.min(cols - 1, ci + r | 0); i++) {
        const q = (i - ci) ** 2 + (j - cj) ** 2, wv = Math.exp(-q / (RV * RV)), wd = Math.exp(-q / (RD * RD)), k = j * cols + i;
        vx[k] += dx / C * wv * FL.force; vy[k] += dy / C * wv * FL.force; d[k] = Math.min(2, d[k] + wd * FL.amt * Math.min(1, sp / 12)); }
    }
    const loop = now => { const dt = Math.min(1 / 30, (now - (last || now)) / 1000 || 1 / 60); last = now;
      if (!vis) { run = false; last = 0; return; }
      if (inside && armed && (restT += dt) >= FL.rRest) { armed = false; ripple(lx, ly); }
      if (step(dt) || inside && armed) requestAnimationFrame(loop); else { run = false; last = 0; } };
    const kick = () => { if (!run && vis && base && !still()) { run = true; requestAnimationFrame(loop); } };
    function ripple(x, y) { if (still() || !base) return; Object.assign(drop, { x, y, age: 0, on: true }); kick(); }
    let cvRect = null; addEventListener('scroll', () => { cvRect = null; }, { passive: true });
    const local = e => { if (!cvRect) cvRect = cv.getBoundingClientRect(); return [e.clientX - cvRect.left, e.clientY - cvRect.top]; };
    tgt.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !base || still()) return; const [x, y] = local(e);
      if (x < 0 || y < 0 || x > W || y > H) { inside = false; lx = -1; return; }
      if (lx >= 0) splat(x, y, x - lx, y - ly); lx = x; ly = y; inside = true; restT = 0; armed = o.rest !== false; kick(); });
    tgt.addEventListener('pointerleave', () => { lx = ly = -1; inside = false; });
    if (o.tap !== false) tgt.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const [x, y] = local(e); ripple(x, y); });
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) { size(); kick(); } }, { rootMargin: '100px' }).observe(host);
    new ResizeObserver(() => { base = null; W = 0; cvRect = null; if (vis) size(); }).observe(host);
    return { ripple, size, get fine() { return fine; } };
  };

  await workspaceYield();

  /* ---------- work: an infinite canvas. Projects sit on one Figma-like page; scrolling flies the camera from one to the
     next along a user-flow line. The selected card shows component handles; hovering it shows a button named after
     the place the link opens (View on Behance, Visit live site...). Behind it all, the diode field. ---------- */
  function wsTick() {}
  const PLATFORMS = [
    [/(^|\.)dribbble\.com$/, 'View on Behance'], [/(^|\.)behance\.net$/, 'View on Behance'], [/(^|\.)instagram\.com$/, 'View on Instagram'],
    [/(^|\.)figma\.com$/, 'Open in Figma'], [/(^|\.)linkedin\.com$/, 'View on LinkedIn'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'Watch on YouTube'],
    [/(^|\.)vimeo\.com$/, 'Watch on Vimeo'], [/(^|\.)github\.com$/, 'View on GitHub'], [/(^|\.)medium\.com$/, 'Read on Medium'],
    [/(^|\.)(x\.com|twitter\.com)$/, 'View on X'], [/(^|\.)pinterest\.[a-z.]+$/, 'View on Pinterest'], [/(^|\.)notion\.(so|site)$/, 'Read on Notion']];
  const ctaFor = (u, own) => { if (own && own !== 'Explore now') return own; if (!u) return "Let's talk"; let hn = ''; try { hn = new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch (e) { return "Let's talk"; }
    for (const [re, t] of PLATFORMS) if (re.test(hn)) return t; return 'Visit live site'; };
  (() => {
    const wrap = $('#wk'), pin = $('#wkPin'), world = $('#wkWorld'), ovl = $('#wkHov'), tipBtn = $('#wkGo'), hud = $('#wkHud');
    const W = CMS('work', [{"n": "Sajilo HQ", "k": "Enterprise SaaS · Live demo", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/sajilo-crm-leads-1240-c05272aead01.svg", "url": "/project-sajilo-hq", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "piHub", "k": "Fintech workflows · Live demo", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/pihub-application-status-1240-df4bcb5b00a9.svg", "url": "/project-pihub", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "Yarsha", "k": "Web3 messaging · Live demo", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/yarsha-contacts-800-4df9b2094c87.svg", "url": "/project-yarsha", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "Masteriyo", "k": "WordPress LMS · Live product", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/masteriyo-course-details-1240-defb2d59fa74.webp", "url": "/project-masteriyo", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "Mokshya.io", "k": "Protocol website · Live product", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/mokshya-hero-1240-2acd75119097.svg", "url": "/project-mokshya", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "Neverwinter Live Parser", "k": "Data product · Live tool", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/neverwinter-party-overview-1240-59f6db5e80cb.svg", "url": "/project-neverwinter-parser", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "Zapp Today", "k": "Delivery apps · Live demo", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/zapp-account-entry-800-432a1e501465.svg", "url": "/project-zapp", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "Hamro Idea", "k": "Brand & website", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/site-captures/hamro-current-demo-69eb816ea462-1440.webp", "url": "/project-hamro-idea", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}, {"n": "Morajaa", "k": "Consulting website", "pl": "Case study", "y": "", "vid": "", "va": false, "vs": "frame", "vt": 0, "img": "/assets/images/evidence/morajaa-home-1240-20f1ed78d0ab.svg", "url": "/project-morajaa", "cta": "Read case study", "accent": "#0D99FF", "c": ["rgba(13,153,255,.3)", "rgba(123,77,255,.25)", "rgba(255,110,40,.2)"], "hidden": false}]).filter(w => w && w.img);
    if (!W.length) { wrap.style.height = '0'; return; }
    const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const metaLine = w => [w.k, w.pl, w.y].filter(Boolean).join(' · ');
    const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
    const FW = 1200, FRAME_ASPECT = 1.6;
    const G = W.map((_, i) => { const row = Math.floor(i / 2), col = i % 2; return [col * 1.42 + (row % 2) * .1, row * 1.3 + col * .18]; });
    const ICON = '<svg class="wci" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l4 4-4 4-4-4zM5.5 8l4 4-4 4-4-4zM18.5 8l4 4-4 4-4-4zM12 14.5l4 4-4 4-4-4z" fill="currentColor"/></svg>';
    const companions = {
      yarsha: { src: '/assets/images/evidence/yarsha-transaction-detail-800-caf1c0d33c04.svg', alt: 'Yarsha transaction detail design; separate from the contacts screen.' },
      zapp: { src: '/assets/images/evidence/zapp-parcel-details-800-98bb408e1d42.svg', alt: 'Zapp parcel details design; separate from account entry.' }
    };
    const projectOf = w => (w.url || '').match(/\/project-([a-z-]+)$/)?.[1] || '';
    world.innerHTML = W.map((w, i) => `<div class="wf${w.va && w.vid ? ' va' : ''}" data-i="${i}" data-project="${esc(projectOf(w))}"><span class="wlbl">${ICON}<span>${esc(w.n)}</span></span><div class="wsh"><div class="wcomposition${companions[projectOf(w)] ? ' is-paired' : ''}"><img src="${esc(w.img)}" alt="${esc(w.n)}" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async">${companions[projectOf(w)] ? `<img src="${companions[projectOf(w)].src}" alt="${esc(companions[projectOf(w)].alt)}" loading="lazy" decoding="async">` : ''}</div>` +
      (w.vid ? `<video muted loop playsinline preload="none" poster="${esc(w.img)}" aria-hidden="true"><source src="${esc(w.vid)}"></video>` : '') +
      `<i class="wveil"></i></div><i class="whd a"></i><i class="whd b"></i><i class="whd c"></i><i class="whd d"></i><span class="wmeta">${esc(metaLine(w))}</span>` +
      `<a class="whit" href="${esc(w.url || '#contact')}"${w.url ? ' target="_blank" rel="noopener"' : ''} data-wk="${esc(w.n)}" aria-label="${esc(ctaFor(w.url, w.cta))}: ${esc(w.n)}${w.url ? ', opens ' + esc(hostOf(w.url)) : ''}" tabindex="-1"></a></div>`).join('');
    const frames = $$('.wf', world), vids = frames.map(f => f.querySelector('video'));
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'flow'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', 1); svg.setAttribute('height', 1); world.prepend(svg);
    const box = i => { const [gx, gy] = G[i]; return { x: gx * FW, y: gy * FW / 1.45, w: FW, h: FW / FRAME_ASPECT }; };
    const view = i => { const r = box(i); return { x: r.x - 20, y: r.y - 60, w: r.w + 40, h: r.h + 120 }; };
    let flows = [];
    const build = () => {
      frames.forEach((f, i) => { const r = box(i); f.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h.toFixed(1)}px`; });
      svg.replaceChildren();
      flows = W.slice(0, -1).map((_, i) => {
        const a = box(i), b = box(i + 1), right = b.x > a.x + a.w * .6;
        const [x1, y1] = right ? [a.x + a.w, a.y + a.h / 2] : [a.x + a.w / 2, a.y + a.h + 70], [x2, y2] = right ? [b.x - 18, b.y + b.h / 2] : [b.x + b.w / 2, b.y - 70];
        const g = document.createElementNS(NS, 'g'), path = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle'), arr = document.createElementNS(NS, 'path');
        path.setAttribute('d', right ? `M${x1} ${y1} C ${x1 + 220} ${y1}, ${x2 - 220} ${y2}, ${x2} ${y2}` : `M${x1} ${y1} C ${x1} ${y1 + 260}, ${x2} ${y2 - 260}, ${x2} ${y2}`);
        dot.setAttribute('class', 'wdot'); dot.setAttribute('cx', x1); dot.setAttribute('cy', y1); dot.setAttribute('r', 9);
        arr.setAttribute('class', 'warr'); arr.setAttribute('d', right ? `M${x2 + 18} ${y2} l-22 -13 v26 z` : `M${x2} ${y2 + 18} l-13 -22 h26 z`);
        g.append(path, dot, arr); svg.append(g); const len = path.getTotalLength(); path.style.strokeDasharray = len; path.style.strokeDashoffset = len; return { g, path, arr, len };
      });
    };
    let workReady = false, workNearby = false, kickWork = () => {};
    new IntersectionObserver(entries => {
      workNearby = entries.some(e => e.isIntersecting);
      if (workNearby && !workReady) { build(); workReady = true; }
      kickWork();
    }, { rootMargin: '600px' }).observe(wrap);
    wrap.style.height = (W.length * 140 + 60) + 'vh';
    $('#wkNt').textContent = '/ ' + String(W.length).padStart(2, '0');
    const canHover = matchMedia('(hover:hover) and (pointer:fine)').matches;
    // a project with only a video plays it by itself while it is the selected card (not with Reduce motion or Data Saver on)
    const autoOK = !matchMedia('(prefers-reduced-motion: reduce)').matches && !(navigator.connection && navigator.connection.saveData);
    if (!canHover) pin.classList.add('touch');
    const field = diode($('#wkPx'), { target: pin });
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    let geo = null, geoDirty = true;
    const fit = (r, top, bot, pad, k = 1) => { const vw = geo ? geo.pinW : pin.clientWidth, vh = geo ? geo.pinH : pin.clientHeight, s = Math.min((vw - pad * 2) / r.w, (vh - top - bot) / r.h) * k; return { s, x: vw / 2 - (r.x + r.w / 2) * s, y: top + (vh - top - bot) / 2 - (r.y + r.h / 2) * s }; };
    let px = -1, py = -1, focus = -1, seen = -1;
    pin.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; kickWork(); });
    pin.addEventListener('pointerleave', () => { px = py = -1; kickWork(); });
    frames.forEach((f, i) => f.querySelector('.whit').addEventListener('click', e => { if (i !== focus) e.preventDefault(); }));
    // the buttons are the site's own (converted by chConvert), held in a wrapper so their place survives the conversion
    const setBtn = (wr, w) => { const el = wr.querySelector('a'); if (!el) return; const lb = el.querySelector('.lb') || el.querySelector('span'), want = ctaFor(w.url, w.cta); if (lb && lb.textContent !== want) lb.textContent = want;
      el.href = w.url || '#contact'; if (w.url) { el.target = '_blank'; el.rel = 'noopener'; } else el.removeAttribute('target'); el.dataset.wk = w.n; el.setAttribute('aria-label', `${want}: ${w.n}`); };
    // Input-driven camera: the frame is a pure function of scroll + pointer, so it
    // runs once per input change and then stops (no idle rAF, no idle layout).
    // Geometry/nav/card rects are cached or computed from the camera, never read
    // back after writes; only changed values are written.
    const zoomEl = $('#wkZoom'), nEl = $('#wkN');
    let rafId = 0, lastKey = '', lastIn = '', lastTf = '', lastZoom = '', lastGo = null,
        lastFlowK = -2, lastDash = NaN, lastArr = -1, lastHover = null, lastOvl = '',
        btnW = 200, btnH = 52, btnDirty = true;
    const measure = () => {
      const r = wrap.getBoundingClientRect(), nav = document.querySelector('.tb');
      geo = { wrapTop: r.top + scrollY, wrapH: wrap.offsetHeight, pinW: pin.clientWidth,
              pinH: pin.clientHeight, navB: nav ? nav.getBoundingClientRect().bottom : 70 };
      geoDirty = false;
      hud.style.top = (Math.max(geo.navB, 0) + 14) + 'px';
    };
    const pauseVids = () => { if (seen !== -2) { vids.forEach((v, i) => { if (!v) return; v._go = 0; if (!v.paused) v.pause(); frames[i].classList.remove('vid-on'); }); seen = -2; lastHover = null; } };
    function frame() {
      rafId = 0;
      if (!workReady || !workNearby || document.hidden) { pauseVids(); return; }
      const key = scrollY + '|' + px + '|' + py + '|' + innerWidth + 'x' + innerHeight + '|' + (geoDirty ? 1 : 0);
      if (key === lastKey) return;                 // unchanged scroll/pointer: skip
      lastKey = key;
      if (geoDirty || !geo) { measure(); lastKey = scrollY + '|' + px + '|' + py + '|' + innerWidth + 'x' + innerHeight + '|0'; }
      const vh = innerHeight, rTop = geo.wrapTop - scrollY, rBottom = rTop + geo.wrapH;
      if (rBottom < -50 || rTop > vh + 50) { pauseVids(); return; }
      const p = clamp(-rTop / Math.max(1, geo.wrapH - vh)), vw = geo.pinW, mob = vw < 760;
      // Apple-style hand-over: the black canvas and its diodes fade up as the section arrives and fade away as it leaves
      const inV = Math.min(clamp((vh - rTop) / (vh * .9)), clamp(rBottom / (vh * .9))).toFixed(3);
      if (inV !== lastIn) { lastIn = inV; pin.style.setProperty('--in', inV); }
      const top = Math.max(geo.navB + 46, mob ? 112 : 120), bot = mob ? 92 : 84, pad = mob ? 16 : 60, FK = canHover && !mob ? .638 : .78;
      const n = W.length, seg = 1 / n, k = Math.min(n - 1, Math.floor(p / seg)), local = clamp((p - k * seg) / seg);
      const from = k === 0 ? fit(view(0), top, bot, pad, FK) : fit(view(k - 1), top, bot, pad, FK), to = fit(view(k), top, bot, pad, FK), m = clamp(local / .45), e = ease(m), hop = k === 0 ? 0 : Math.sin(Math.PI * m) * .16;
      const s0 = lerp(from.s, to.s, e), cam = { s: s0 * (1 - hop), x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e) };
      if (hop > 0) { const cx = vw / 2, cy = geo.pinH / 2; cam.x = cx - (cx - cam.x) * (cam.s / s0); cam.y = cy - (cy - cam.y) * (cam.s / s0); }
      const tf = `translate(${cam.x.toFixed(2)}px,${cam.y.toFixed(2)}px) scale(${cam.s.toFixed(5)})`;
      if (tf !== lastTf) { lastTf = tf; world.style.transform = tf; }
      const zoom = Math.round(cam.s / to.s * 75) + '%';
      if (zoom !== lastZoom) { lastZoom = zoom; zoomEl.textContent = zoom; }
      const go = p > .04;
      if (go !== lastGo) { lastGo = go; hud.classList.toggle('go', go); }
      const f = k === 0 ? 0 : (m > .5 ? k : k - 1);
      if (f !== focus) { focus = f; frames.forEach((fr, i) => { const on = i === f; fr.classList.toggle('on', on); fr.querySelector('.whit').tabIndex = on ? 0 : -1; });
        nEl.textContent = String(f + 1).padStart(2, '0'); setBtn(ovl, W[f]); setBtn(tipBtn, W[f]); btnDirty = true; lastHover = null; }
      if (seen !== f) { vids.forEach((v, i) => { if (v && i === f && (canHover || (W[i].va && autoOK))) v.preload = 'auto'; }); seen = f; }   // warm up the selected card's video so a hover starts it at once
      // flows: only the active connector moves; the rest settle once per segment
      if (k !== lastFlowK) { lastFlowK = k; lastDash = NaN; lastArr = -1;
        flows.forEach((fl, i) => { if (i === k - 1) return; const t = i < k - 1 ? 1 : 0;
          fl.path.style.strokeDashoffset = fl.len * (1 - t); fl.arr.style.opacity = t ? 1 : 0; fl.g.style.opacity = t ? .35 : 0; }); }
      const act = flows[k - 1];
      if (act) { const t = clamp(m / .9), dash = Math.round(act.len * (1 - t));
        if (dash !== lastDash) { lastDash = dash; act.path.style.strokeDashoffset = dash; }
        const arr = t > .96 ? 1 : 0;
        if (arr !== lastArr) { lastArr = arr; act.arr.style.opacity = arr; act.g.style.opacity = 1; } }
      // hover button: card rect computed from the camera (no layout read); the
      // button sits dead centre on the selected card at any zoom
      const b = box(f), pinTop = Math.min(rTop, Math.max(rBottom - vh, Math.min(0, rTop))) === rTop && rTop > 0 ? rTop : (rBottom < vh ? rBottom - vh : 0);
      const sr = { left: cam.x + b.x * cam.s, top: pinTop + cam.y + b.y * cam.s, width: b.w * cam.s, height: b.h * cam.s };
      sr.right = sr.left + sr.width; sr.bottom = sr.top + sr.height;
      const inside = canHover && px >= sr.left && px <= sr.right && py >= sr.top && py <= sr.bottom;
      if (inside !== lastHover) { lastHover = inside;
        frames.forEach(x => x.classList.toggle('is-hover', x === frames[f] && inside));
        vids.forEach((v, i) => { if (!v) return; const want = i === f && (inside || (W[i].va && autoOK));
          if (want && v.paused && !v._go) { v._go = 1; v.currentTime = 0; v.play().then(() => frames[i].classList.add('vid-on')).catch(() => {}); }
          else if (!want && (v._go || !v.paused)) { v._go = 0; v.pause(); frames[i].classList.remove('vid-on'); } });
        ovl.classList.toggle('on', inside); }
      if (btnDirty) { btnDirty = false; const ba = ovl.querySelector('a');
        btnW = ba ? ba.offsetWidth : 200; btnH = ba ? ba.offsetHeight : 52; }
      // button follows the card via transform only (no left/top layout writes);
      // full size on a big card (iMac), smaller in proportion on laptops, never below 72%
      const byCard = Math.max(.72, Math.min(1, sr.width / 1280));
      const fitV = Math.max(.55, Math.min(byCard, (sr.width - 32) / (btnW || 1), (sr.height - 24) / btnH));
      const ovlTf = `translate(${(sr.left - 0 + sr.width / 2).toFixed(1)}px,${(sr.top - pinTop + sr.height / 2).toFixed(1)}px) translate(-50%,-50%) scale(${fitV.toFixed(3)})`;
      if (ovlTf !== lastOvl) { lastOvl = ovlTf; ovl.style.transform = ovlTf; }
      // inputs moved while we worked: one more frame, otherwise fully stopped
      if (scrollY + '|' + px + '|' + py !== key.split('|').slice(0, 3).join('|')) kickWork();
    }
    kickWork = () => { if (!rafId) rafId = requestAnimationFrame(frame); };
    addEventListener('scroll', kickWork, { passive: true });
    addEventListener('resize', () => { geoDirty = true; btnDirty = true; lastKey = ''; kickWork(); }, { passive: true });
    document.addEventListener('visibilitychange', kickWork);
    if (document.fonts) document.fonts.ready.then(() => { geoDirty = true; btnDirty = true; lastKey = ''; kickWork(); });
    addEventListener('load', () => { geoDirty = true; lastKey = ''; kickWork(); });
    let bodyH = 0;
    new ResizeObserver(() => { const h = document.body ? document.body.scrollHeight : 0;
      if (h && Math.abs(h - bodyH) > .5) { bodyH = h; geoDirty = true; lastKey = ''; kickWork(); } }).observe(document.body);
    kickWork();
  })();

  /* ---------- services: plate accordion (Experience plate, drawn from real size) ---------- */
  const hsPanels = []; function hsTick() {}
  function plateD(w, h, ins = 0, notch = true) {
    const r = Math.min(20, w / 6, h / 6), s = notch ? Math.min(42, h * .1) : 0, a = w * .5, b = Math.min(w - r - 1, a + s * 1.6);
    const sx = (w - 2 * ins) / w, sy = (h - 2 * ins) / h, P = (x, y) => `${(x * sx + ins).toFixed(1)},${(y * sy + ins).toFixed(1)}`;
    return `M${P(r, 0)}L${P(w - r, 0)}Q${P(w, 0)} ${P(w, r)}L${P(w, h - s - r)}Q${P(w, h - s)} ${P(w - r, h - s)}L${P(b, h - s)}C${P(b - s * .7, h - s)} ${P(a + s * .7, h)} ${P(a, h)}L${P(r, h)}Q${P(0, h)} ${P(0, h - r)}L${P(0, r)}Q${P(0, 0)} ${P(r, 0)}Z`;
  }
  function plateSize(el) {
    const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
    const notch = !!el.querySelector(':scope > .pl-note'), s = Math.min(42, h * .1), b = Math.min(w - Math.min(20, w / 6, h / 6) - 1, w * .5 + s * 1.6), d = plateD(w, h, 0, notch);
    el._fill.style.setProperty('--c0', `path('${d}')`);
    el.style.setProperty('--s', s + 'px'); el.style.setProperty('--nw', (w - b) + 'px');
    el._o.setAttribute('viewBox', `0 0 ${w} ${h}`); el._o.firstChild.setAttribute('d', d);
  }
  const plRO = new ResizeObserver(es => es.forEach(e => plateSize(e.target)));
  /* ---------- services: a glowing path draws itself down the section ---------- */
  (() => {
    const sn = $('#sn'), svg = $('#snSvg'), title = $('#snTitle');
    const P = { trk: $('.sn-trk', svg), ghost: $('.sn-ghost', svg), glow: $('.sn-glow', svg), fil: $('.sn-fil', svg), flow: $('.sn-flow', svg), m: $('.sn-mfil', svg) };
    const S = CMS('services', [{"n": "01", "t": "Product Strategy & UX", "w": "Scoped together", "d": "Discovery, information architecture and journeys for products with complex rules, permissions and states.", "del": ["Research", "Flows", "Architecture", "State models"]}, {"n": "02", "t": "Web & Enterprise UI", "w": "Scoped together", "d": "Responsive SaaS, operational dashboards and product websites with clear hierarchy and purposeful interaction.", "del": ["SaaS", "Dashboards", "Responsive", "Prototypes"]}, {"n": "03", "t": "Native Mobile Design", "w": "Scoped together", "d": "iOS and Android experiences, including booking, messaging, wallet review and recovery journeys.", "del": ["iOS", "Android", "User journeys", "Recovery"]}, {"n": "04", "t": "Design Systems & QA", "w": "Scoped together", "d": "Reusable components, variables, tokens and explicit handoff rules that stay useful through implementation.", "del": ["Figma", "Tokens", "Components", "Design QA"]}]);
    // number gradients (shared)
    svg.querySelector('defs').insertAdjacentHTML('beforeend', '<linearGradient id="snNumG" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#4FB2FF"/><stop offset=".6" stop-color="#9DB8FF"/><stop offset="1" stop-color="#FF7A3D"/></linearGradient><linearGradient id="snNumF" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2E8BFF" stop-opacity=".85"/><stop offset=".6" stop-color="#5B4DFF" stop-opacity=".35"/><stop offset="1" stop-color="#FF6E28" stop-opacity=".08"/></linearGradient><linearGradient id="snShine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>');
    sn.insertAdjacentHTML('beforeend', S.map((x, k) => `
      <canvas class="sn-ico" aria-hidden="true"></canvas>
      <span class="sn-node"><b></b><i></i></span>
      <div class="sn-st"><span class="ln"><span class="mono tag">${x.n} / 04 <em>·</em> ${x.w}</span></span><span class="ln"><span><h3>${x.t}</h3></span></span><span class="ln"><span><p>${x.d}</p></span></span>
        <div class="chips">${x.del.map((d, j) => `<span class="pillchip" style="--d:${300 + j * 90}">${d}</span>`).join('')}</div></div>`).join(''));
    const nums = $$('.sn-ico', sn), nodes = $$('.sn-node', sn), sts = $$('.sn-st', sn);
    sn.insertAdjacentHTML('beforeend', S.map(x => `<div class="sn-cmp" aria-hidden="true"><span>${"<svg class=\"hi\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M9.19671 6.83999C9.33456 7.11818 9.59244 7.37605 10.1082 7.89181C10.6239 8.40756 10.8818 8.66544 11.16 8.80329C11.6893 9.06557 12.3107 9.06557 12.84 8.80329C13.1182 8.66544 13.3761 8.40756 13.8918 7.89181C14.4076 7.37605 14.6654 7.11818 14.8033 6.83999C15.0656 6.31071 15.0656 5.68929 14.8033 5.16001C14.6654 4.88182 14.4076 4.62395 13.8918 4.10819C13.3761 3.59244 13.1182 3.33456 12.84 3.19671C12.3107 2.93443 11.6893 2.93443 11.16 3.19671C10.8818 3.33456 10.6239 3.59244 10.1082 4.10819C9.59244 4.62395 9.33456 4.88182 9.19671 5.16001C8.93443 5.68929 8.93443 6.31071 9.19671 6.83999Z\" stroke=\"currentColor\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M3.19671 12.84C3.33456 13.1182 3.59244 13.3761 4.10819 13.8918C4.62395 14.4076 4.88182 14.6654 5.16001 14.8033C5.68929 15.0656 6.31071 15.0656 6.83999 14.8033C7.11818 14.6654 7.37605 14.4076 7.89181 13.8918C8.40756 13.3761 8.66544 13.1182 8.80329 12.84C9.06557 12.3107 9.06557 11.6893 8.80329 11.16C8.66544 10.8818 8.40756 10.6239 7.89181 10.1082C7.37605 9.59244 7.11818 9.33456 6.83999 9.19671C6.31071 8.93443 5.68929 8.93443 5.16001 9.19671C4.88182 9.33456 4.62395 9.59244 4.10819 10.1082C3.59244 10.6239 3.33456 10.8818 3.19671 11.16C2.93443 11.6893 2.93443 12.3107 3.19671 12.84Z\" stroke=\"currentColor\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M15.1967 12.84C15.3346 13.1182 15.5924 13.3761 16.1082 13.8918C16.6239 14.4076 16.8818 14.6654 17.16 14.8033C17.6893 15.0656 18.3107 15.0656 18.84 14.8033C19.1182 14.6654 19.3761 14.4076 19.8918 13.8918C20.4076 13.3761 20.6654 13.1182 20.8033 12.84C21.0656 12.3107 21.0656 11.6893 20.8033 11.16C20.6654 10.8818 20.4076 10.6239 19.8918 10.1082C19.3761 9.59244 19.1182 9.33456 18.84 9.19671C18.3107 8.93443 17.6893 8.93443 17.16 9.19671C16.8818 9.33456 16.6239 9.59244 16.1082 10.1082C15.5924 10.6239 15.3346 10.8818 15.1967 11.16C14.9344 11.6893 14.9344 12.3107 15.1967 12.84Z\" stroke=\"currentColor\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M9.19671 18.84C9.33456 19.1182 9.59244 19.3761 10.1082 19.8918C10.6239 20.4076 10.8818 20.6654 11.16 20.8033C11.6893 21.0656 12.3107 21.0656 12.84 20.8033C13.1182 20.6654 13.3761 20.4076 13.8918 19.8918C14.4076 19.3761 14.6654 19.1182 14.8033 18.84C15.0656 18.3107 15.0656 17.6893 14.8033 17.16C14.6654 16.8818 14.4076 16.6239 13.8918 16.1082C13.3761 15.5924 13.1182 15.3346 12.84 15.1967C12.3107 14.9344 11.6893 14.9344 11.16 15.1967C10.8818 15.3346 10.6239 15.5924 10.1082 16.1082C9.59244 16.6239 9.33456 16.8818 9.19671 17.16C8.93443 17.6893 8.93443 18.3107 9.19671 18.84Z\" stroke=\"currentColor\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/></svg>"}Service / ${x.t}</span></div>`).join(''));
    const cmps = $$('.sn-cmp', sn);
    $('#snTrail').innerHTML = Array.from({ length: 30 }, (_, i) => `<circle r="${(3.4 - i * .1).toFixed(2)}" opacity="${(.9 - i / 34).toFixed(2)}"/>`).join('');
    const trail = $$('#snTrail circle'), comet = $('#snComet');
    let len = 1, at = [], LUT = [];
    // phones & tablets: a straight glowing rail on the left, each service on its own chamfer card
    sn.insertAdjacentHTML('beforeend', S.map(() => '<div class="sn-card" aria-hidden="true"></div>').join(''));
    const cards = $$('.sn-card', sn);
    function buildNarrow() {
      const W = sn.offsetWidth, phoneW = W < 640, railX = phoneW ? 22 : 44, cl = railX + (phoneW ? 20 : 30), cw = W - cl - (phoneW ? 14 : 36);
      const IH = phoneW ? 150 : 200, top = title.offsetHeight + 30;
      let y = top + 10; const pts = [];
      S.forEach((_, k) => {
        const st = sts[k], ic = nums[k];
        st.style.left = (cl + 22) + 'px'; st.style.right = ''; st.style.width = (cw - 44) + 'px';
        ic.style.left = (cl + 22) + 'px'; ic.style.width = Math.round(IH * 1.2) + 'px'; ic.style.height = IH + 'px'; ic.style.top = (y + 14) + 'px';
        st.style.top = (y + 14 + IH + 6) + 'px';
        const ch = 14 + IH + 6 + st.offsetHeight + 26;
        Object.assign(cards[k].style, { left: cl + 'px', top: y + 'px', width: cw + 'px', height: ch + 'px' });
        pts.push([railX, y + 40]); y += ch + (phoneW ? 22 : 30);
      });
      const H = y + innerHeight * .35; sn.style.height = H + 'px';
      return { W, H, top, pts, railX };
    }
    function build() {
      const narrow = sn.offsetWidth <= 1023 || (innerHeight > innerWidth && sn.offsetWidth <= 1200);
      sn.classList.toggle('narrow', narrow);
      if (narrow) {
        const { H, top, pts, railX } = buildNarrow();
        const d = `M${railX} ${top - 30}L${railX} ${H - 40}`;
        Object.values(P).forEach(el => el.setAttribute('d', d));
        $('#snG').setAttribute('y1', top); $('#snG').setAttribute('y2', H);
        len = P.fil.getTotalLength();
        LUT = Array.from({ length: 241 }, (_, i) => P.fil.getPointAtLength(len * i / 240).y);
        [P.fil, P.glow, P.m].forEach(el => el.style.strokeDasharray = `${len} ${len}`);
        at = pts.map(([, y]) => clamp((y - (top - 30)) / (H - 40 - (top - 30))));
        pts.forEach(([x, y], k) => { nodes[k].style.left = x + 'px'; nodes[k].style.top = y + 'px'; });
        return;
      }
      sn.style.height = ''; sts.forEach(st => st.style.width = ''); nums.forEach(n => { n.style.width = ''; n.style.height = ''; });
      const W = sn.offsetWidth, H = sn.offsetHeight, wide = W > 1023;
      const top = title.offsetHeight + 40, tail = innerHeight * .2, gap = (H - top - 220 - tail) / 4;   // a short run-out after the last card, then the next section
      const bx = k => wide ? (k % 2 ? W * .24 : W * .76) : (k % 2 ? 34 : W - 34);
      const pts = S.map((_, k) => [bx(k), top + gap * (k + .5)]);
      let d = `M${W * .5} ${top - 30}`, prev = [W * .5, top - 30];
      pts.forEach(([x, y]) => { const my = (prev[1] + y) / 2; d += `C${prev[0]} ${my} ${x} ${my} ${x} ${y}`; prev = [x, y]; });
      d += `C${prev[0]} ${prev[1] + gap * .55} ${W * .5} ${H - 160} ${W * .5} ${H - 60}`;
      Object.values(P).forEach(el => el.setAttribute('d', d));
      $('#snG').setAttribute('y1', top); $('#snG').setAttribute('y2', H);
      len = P.fil.getTotalLength();
      // path heights sampled once per layout, not every frame
      LUT = Array.from({ length: 241 }, (_, i) => P.fil.getPointAtLength(len * i / 240).y);
      [P.fil, P.glow, P.m].forEach(el => el.style.strokeDasharray = `${len} ${len}`);
      const samples = Array.from({ length: 241 }, (_, i) => P.fil.getPointAtLength(len * i / 240));
      at = pts.map(([x, y]) => { let best = 0, bd = Infinity; samples.forEach((q, i) => { const dd = (q.x - x) ** 2 + (q.y - y) ** 2; if (dd < bd) { bd = dd; best = i / 240; } }); return best; });
      pts.forEach(([x, y], k) => {
        nodes[k].style.left = x + 'px'; nodes[k].style.top = y + 'px';
        const st = sts[k], right = k % 2 === 1;
        if (wide) { st.style.left = right ? (W * .24 + 100) + 'px' : ''; st.style.right = right ? '' : (W * .24 + 100) + 'px'; st.style.top = (y - 80) + 'px'; }
        else { st.style.left = '64px'; st.style.right = ''; st.style.top = (y + 40) + 'px'; }
        const nh = nums[k].offsetHeight, nw = nums[k].offsetWidth;
        nums[k].style.left = (wide ? (right ? W * .76 - nw / 2 + 60 : W * .24 - nw / 2 - 60) : W - nw - 10) + 'px';
        nums[k].style.top = (y - nh / 2 + (wide ? 0 : -60)) + 'px';
      });
    }
    let servicesReady = false;
    const rebuildServices = () => { if (servicesReady) build(); };
    new IntersectionObserver((entries, observer) => {
      if (entries.some(e => e.isIntersecting)) { servicesReady = true; build(); observer.disconnect(); }
    }, { rootMargin: '600px' }).observe(sn);
    addEventListener('resize', rebuildServices); document.fonts && document.fonts.ready.then(rebuildServices);
    /* each service draws its own symbol in dots: they drift loose until the line reaches it, then snap into shape */
    const SW = 300, SH = 250, NP = 1300;
    // service symbols are Hugeicons (free, stroke rounded), traced at 9x into the sampling canvas
    const ICS = [[["M9.5 14.5L2.5 21.5", "s"], ["M10.5 14.5C10.5 15.0523 10.0523 15.5 9.5 15.5C8.94772 15.5 8.5 15.0523 8.5 14.5C8.5 13.9477 8.94772 13.5 9.5 13.5C10.0523 13.5 10.5 13.9477 10.5 14.5Z", "s"], ["M18.5 12L16.7377 16.0281C15.8875 17.9715 15.4623 18.9432 14.6623 19.5664C13.8622 20.1896 12.816 20.364 10.7236 20.7127L3 22C2.44772 22 2 21.5523 2 21L3.28727 13.2764C3.636 11.184 3.81036 10.1378 4.43358 9.33773C5.0568 8.53765 6.02849 8.11254 7.97187 7.26231L12 5.5", "s"], ["M18.3787 11.8787L12.1213 5.62132C11.7235 5.2235 11.5 4.68393 11.5 4.12132C11.5 2.94975 12.4497 2 13.6213 2C14.1839 2 14.7235 2.2235 15.1213 2.62132L21.3787 8.87868C21.7765 9.2765 22 9.81607 22 10.3787C22 11.5503 21.0503 12.5 19.8787 12.5C19.3161 12.5 18.7765 12.2765 18.3787 11.8787Z", "s"]], [["M3 12C3 7.75736 3 5.63604 4.31802 4.31802C5.63604 3 7.75736 3 12 3C16.2426 3 18.364 3 19.682 4.31802C21 5.63604 21 7.75736 21 12C21 16.2426 21 18.364 19.682 19.682C18.364 21 16.2426 21 12 21C7.75736 21 5.63604 21 4.31802 19.682C3 18.364 3 16.2426 3 12Z", "s"], ["M3.5 8H20.5", "s"], ["M13 12L17 12", "s"], ["M13 16H15", "s"], ["M9 8V21", "s"]], [["M13.5 2H10.5C8.14298 2 6.96447 2 6.23223 2.73223C5.5 3.46447 5.5 4.64298 5.5 7V17C5.5 19.357 5.5 20.5355 6.23223 21.2678C6.96447 22 8.14298 22 10.5 22H13.5C15.857 22 17.0355 22 17.7678 21.2678C18.5 20.5355 18.5 19.357 18.5 17V7C18.5 4.64298 18.5 3.46447 17.7678 2.73223C17.0355 2 15.857 2 13.5 2Z", "s"], ["M12.125 19H12M12.25 19C12.25 19.1381 12.1381 19.25 12 19.25C11.8619 19.25 11.75 19.1381 11.75 19C11.75 18.8619 11.8619 18.75 12 18.75C12.1381 18.75 12.25 18.8619 12.25 19Z", "s"]], [["M3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28248 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28248 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088Z", "s"], ["M2.5 9L21.5 9", "s"], ["M8 21.5L8 9", "s"]]];
    const DRAW = ICS.map(ps => c => { c.save(); c.translate((SW - 24 * 9.2) / 2, (SH - 24 * 9.2) / 2); c.scale(9.2, 9.2); c.lineWidth = 1.7; ps.forEach(([d, m]) => { const p = new Path2D(d); m === 'f' ? c.fill(p) : c.stroke(p); }); c.restore(); });
    const icons = nums.map((cv, k) => {
      const oc = document.createElement('canvas'); oc.width = SW; oc.height = SH; const o = oc.getContext('2d'); o.fillStyle = o.strokeStyle = '#fff'; o.lineCap = o.lineJoin = 'round'; DRAW[k](o);
      const d = o.getImageData(0, 0, SW, SH).data, pts = [];
      for (let y = 0; y < SH; y += 4) for (let x = 0; x < SW; x += 4) if (d[(y * SW + x) * 4 + 3] > 120) pts.push([x / SW, y / SH]);
      for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
      const ps = Array.from({ length: NP }, (_, i) => { const t = pts[i % pts.length]; return { tx: t[0], ty: t[1], x: Math.random(), y: Math.random(), vx: 0, vy: 0, k: Math.random() }; });
      const m = { x: -1, y: -1 };
      cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); m.x = (e.clientX - r.left) / r.width; m.y = (e.clientY - r.top) / r.height; });
      cv.addEventListener('pointerleave', () => { m.x = m.y = -1; });
      return { cv, ctx: cv.getContext('2d'), ps, m, mix: 0 };
    });
    let icLast = performance.now();
    function drawIcons(now) {
      cmps.forEach((c, k) => { const n = nums[k]; c.style.left = n.offsetLeft + 'px'; c.style.top = n.offsetTop + 'px'; c.style.width = n.offsetWidth + 'px'; c.style.height = n.offsetHeight + 'px'; c.classList.toggle('on', n.classList.contains('on')); });
      const T = now / 1000, dpr = RS(), dt = Math.min(.25, (now - icLast) / 1000); icLast = now;
      icons.forEach((ic, k) => {
        const cv = ic.cv, r = cv.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
        const w = r.width, h = r.height; if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        const c = ic.ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
        ic.mix = lerp(ic.mix, nums[k].classList.contains('on') ? 1 : 0, reduce ? 1 : Math.min(1, dt * 6));
        const sc = Math.min(w / SW, h / SH) * .92, ox = sn.classList.contains('narrow') ? -SW * sc * .06 : (w - SW * sc) / 2, oy = (h - SH * sc) / 2;
        for (const q of ic.ps) {
          // loose: a slow orbiting cloud; formed: the symbol, breathing a little
          const fx = .5 + Math.cos(T * .3 + q.k * 20) * (.25 + q.k * .2), fy = .5 + Math.sin(T * .37 + q.k * 17) * (.25 + q.k * .15);
          let hx = lerp(fx * w, ox + q.tx * SW * sc, ic.mix) + Math.sin(T * 1.3 + q.k * 30) * 1.2, hy = lerp(fy * h, oy + q.ty * SH * sc, ic.mix) + Math.cos(T * 1.1 + q.k * 26) * 1.2;
          const px = q.x * w, py = q.y * h;
          const kk = .06 + ic.mix * .1; let ax = (hx - px) * kk, ay = (hy - py) * kk;
          if (ic.m.x >= 0) { const dx = px - ic.m.x * w, dy = py - ic.m.y * h, dd = dx * dx + dy * dy; if (dd < 3600) { const d = Math.sqrt(dd) || 1, f = (60 - d) / 60 * 3; ax += dx / d * f; ay += dy / d * f; } }
          q.vx = (q.vx + ax) * .8; q.vy = (q.vy + ay) * .8;
          q.x += q.vx / w; q.y += q.vy / h;
          const z = 1.4 + ic.mix * .8, bx = q.x * w, by = q.y * h, t = clamp(by / h);
          c.fillStyle = q.k > .92 ? `rgba(255,255,255,${.35 + ic.mix * .6})` : `rgba(${Math.round(lerp(13, 123, t))},${Math.round(lerp(153, 77, t))},255,${(.18 + ic.mix * .72).toFixed(2)})`;
          c.fillRect(bx - z / 2, by - z / 2, z, z);
        }
      });
    }
    let run = 0, lastY = scrollY;
    (function loop() {
      requestAnimationFrame(loop);
      if (!servicesReady || !len) return;
      const r = sn.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return;
      // title: hides while scrolling down through the section, comes back on scroll up
      const tr = title.getBoundingClientRect(), tq = clamp(-r.top / (tr.height * .9));
      title.style.opacity = (1 - tq).toFixed(3); title.style.transform = `translateY(${(-tq * 60).toFixed(1)}px)`; title.style.filter = tq > .01 ? `blur(${(tq * 8).toFixed(1)}px)` : '';
      // the comet rides at ~62% of the viewport height
      const line = innerHeight * .62 - r.top; let pT = 0;
      for (let i = 0; i <= 240; i++) { if (LUT[i] <= line) pT = i / 240; }
      run = lerp(run, pT, reduce ? 1 : .1);
      const off = len * (1 - run);
      [P.fil, P.glow, P.m].forEach(el => el.style.strokeDashoffset = off);
      const hp = P.fil.getPointAtLength(len * run);
      const bp = P.fil.getPointAtLength(Math.max(0, len * run - 8)), ang = Math.atan2(hp.y - bp.y, hp.x - bp.x) * 180 / Math.PI;
      // the pen of light fades out just before the next section starts to come in
      const secB = $('#services').getBoundingClientRect().bottom, penA = clamp((secB - innerHeight * 1.05) / (innerHeight * .35));
      comet.setAttribute('transform', `translate(${hp.x.toFixed(1)},${hp.y.toFixed(1)}) rotate(${ang.toFixed(1)})`); comet.style.opacity = run > .003 ? 1 : 0;
      svg.style.opacity = penA.toFixed(3);
      const t = performance.now();
      trail.forEach((c, i) => { const q = P.fil.getPointAtLength(Math.max(0, len * run - 30 - i * 5)), j = i * .3 + .6; c.setAttribute('cx', (q.x + Math.sin(i * 2.3 + t / 90) * j).toFixed(1)); c.setAttribute('cy', (q.y + Math.cos(i * 1.9 + t / 110) * j).toFixed(1)); c.setAttribute('fill', i < 8 ? '#E9F4FF' : i < 18 ? '#7CC6FF' : '#7B4DFF'); });
      drawIcons(performance.now());
      at.forEach((v, k) => { const ir = nums[k].getBoundingClientRect(), on = run >= v - .045 || ir.top + ir.height * .5 < innerHeight * .78; nums[k].classList.toggle('on', on); nodes[k].classList.toggle('on', on); sts[k].classList.toggle('on', on); cards[k].classList.toggle('on', on); });
    })();
  })();
  /* dot numbers assemble once */
  const dnIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; dnIO.unobserve(e.target);
    const el = e.target, v = el.dataset.v, t0 = performance.now(); if (reduce) return;
    (function f(now) { const q = clamp((now - t0) / 1100); el.textContent = Array.from(v).map((ch, i) => /\d/.test(ch) && q < (i + 1) / (v.length + 1) + .35 ? Math.floor(Math.random() * 10) : ch).join(''); if (q < 1) requestAnimationFrame(f); else el.textContent = v; })(t0);
  }), { threshold: .6 });
  $$('.acc-dn').forEach(el => dnIO.observe(el));


  /* ================= FX ================= */
  const hoverDevice = matchMedia('(hover: hover)').matches;

  /* ---- spring (react-spring style: tension, friction, mass 1) ---- */
  const springs = new Set();
  function spring(el, cfg, delay, apply) {
    const s = { v: 0, vel: 0, target: 1, t: cfg[0], f: cfg[1], start: performance.now() + delay, apply };
    springs.add(s); return s;
  }
  function springTick(now, dt) {
    for (const s of springs) {
      if (now < s.start) continue;
      let ms = Math.min(64, dt);
      while (ms-- > 0) { const a = -s.t * (s.v - s.target) - s.f * s.vel; s.vel += a * 0.001; s.v += s.vel * 0.001; }
      s.apply(s.v);
      if (Math.abs(s.vel) < 0.01 && Math.abs(s.target - s.v) < 0.001) { s.apply(s.target); springs.delete(s); }
    }
  }
  /* word-by-word reveal, keeps <b> and the plain text for screen readers */
  function splitWords(el) {
    const words = [];
    const walk = (node, parent) => {
      for (const n of Array.from(node.childNodes)) {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'wd'; w.textContent = p; w.style.opacity = 0;
            frag.appendChild(w); words.push(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      }
    };
    walk(el);
    return words;
  }
  function revealWords(el, stagger, cfg, delay) {
    if (reduce || el._split) return; el._split = true;
    const words = splitWords(el);
    const go = () => words.forEach((w, i) => spring(w, cfg, delay + i * stagger, v => { w.style.opacity = Math.min(1, Math.max(0, v)); w.style.transform = `translateY(${(1 - v) * 0.35}em)`; }));
    const ob = new IntersectionObserver(([en]) => { if (en.isIntersecting) { go(); ob.disconnect(); } }, { threshold: .3 });
    ob.observe(el);
  }
  $$('.ws-item p').forEach(p => revealWords(p, 22, [150, 24], 120));
  $$('.hs-panel p').forEach(p => revealWords(p, 22, [150, 24], 120));


  await workspaceYield();

  /* ---- every button is the chamfered plate: dark slab, cyan-blue brackets, gradient flood ---- */
  const ARROW = '<svg class="ar" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18.5 12L4.99997 12" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M13 18C13 18 19 13.5811 19 12C19 10.4188 13 6 13 6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg>';
  function chSize(el) {
    const svg = el._fr; if (!svg) return;
    const w = el.offsetWidth, h = el.offsetHeight, c = 8; if (!w || !h) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const body = `M${w} ${h - c}L${w - c} ${h}H0V0H${w}Z`;
    svg.querySelectorAll('.body,.flood,.ringp').forEach(p => p.setAttribute('d', body));
    svg.querySelector('.brk').setAttribute('d', `M${w - 16} ${h - .5}H${w - c + .5}L${w - .5} ${h - c}V${h - c - 7}M${w - 8} .5H${w - .5}V7M8 .5H.5V7M7.5 ${h - .5}H.5V${h - 7.5}`);
  }
  const chRO = new ResizeObserver(es => es.forEach(e => chSize(e.target)));
  $$('.icon-btn').forEach(el => {
    el.className = 'chbtn icon';
    el.innerHTML = '<svg class="fr" aria-hidden="true" preserveAspectRatio="none"><path class="body"/><path class="flood"/><path class="ringp"/><path class="brk"/></svg><span class="ic2" aria-hidden="true"><svg class="hi" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.0092 2V5.13219C20.0092 5.42605 19.6418 5.55908 19.4537 5.33333C17.6226 3.2875 14.9617 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></span>';
    el._fr = el.querySelector('svg.fr'); chSize(el); chRO.observe(el);
  });
  const chConvert = els => els.forEach(el => {
    if (el.classList.contains('icon')) return;
    const label = (el.querySelector('span') || el).textContent.trim();
    const icon = (el.querySelector('i') || {}).textContent;
    const sm = el.classList.contains('sm');
    el.className = 'chbtn' + (sm ? ' sm' : '') + ['isl-ct', 'cp-act', 'sh-go'].filter(c => el.classList.contains(c)).map(c => ' ' + c).join('');
    el.innerHTML = '<svg class="fr" aria-hidden="true" preserveAspectRatio="none"><path class="body"/><path class="flood"/><path class="ringp"/><path class="brk"/></svg>' +
      `<span class="lb">${label}</span>` + (icon && icon.trim() !== '↗' ? `<span class="ic2" aria-hidden="true">${icon.trim()}</span>` : ARROW);
    el._fr = el.querySelector('svg.fr'); chSize(el); chRO.observe(el);
  });
  chConvert($$('.btn, .chbtn'));

  /* ---- chequered dissolve seams ---- */
  const seams = [];
  function makeSeam(sec) {
    const cv = document.createElement('canvas'); cv.className = 'seam'; cv.setAttribute('aria-hidden', 'true');
    sec.prepend(cv);
    seams.push({ sec, cv, ctx: cv.getContext('2d'), p: -1, shown: -1, w: 0, h: 0 });
  }
  const SEAM_CELL = 24, SOLID_UNTIL = 0.16, LIFT = 2, ACCENT_SHARE = 0.07;
  const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  function seamSize(sm) {
    const ratio = RS(), w = sm.cv.clientWidth, h = sm.cv.clientHeight;
    sm.cv.width = Math.round(w * ratio); sm.cv.height = Math.round(h * ratio); sm.w = w; sm.h = h; sm.ratio = ratio; sm.shown = -1;
  }
  seams.forEach(seamSize); addEventListener('resize', () => seams.forEach(seamSize));
  let seamLastY = NaN;
  function seamTick() {
    const moved = scrollY !== seamLastY; seamLastY = scrollY;
    for (const sm of seams) {
      if (moved || sm._target === undefined) {
        const top = sm.sec.getBoundingClientRect().top;
        sm._off = top > innerHeight * 1.2 || top < -innerHeight;
        sm._target = clamp(1 - top / innerHeight);
      }
      if (sm._off) continue;
      const target = sm._target;
      sm.p = sm.p < 0 ? target : lerp(sm.p, target, reduce ? 1 : .16);
      if (Math.abs(target - sm.p) < .0005) sm.p = target;
      if (Math.abs(sm.p - sm.shown) < 0.002) continue;
      sm.shown = sm.p;
      const { ctx, ratio, w, h } = sm;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, w, h);
      const cols = Math.ceil(w / SEAM_CELL), rows = Math.ceil(h / SEAM_CELL), lift = sm.p * LIFT;
      for (let y = 0; y < rows; y++) {
        const depth = y / Math.max(1, rows - 1) + lift;
        if (depth > 1) break;
        const solid = depth <= SOLID_UNTIL;
        const fade = clamp(1 - (depth - SOLID_UNTIL) / (1 - SOLID_UNTIL));
        if (!solid && fade <= 0) break;
        for (let x = 0; x < cols; x++) {
          if (!solid) { if ((x + y) % 2 !== 0) continue; if (hash(x, y) > fade) continue; }
          const n = hash(x + 101, y + 57);
          ctx.fillStyle = !solid && n < ACCENT_SHARE ? (n < ACCENT_SHARE / 2 ? '#FF6E28' : '#0D99FF') : 'rgba(40,100,255,0.2)';
          ctx.fillRect(x * SEAM_CELL, y * SEAM_CELL, SEAM_CELL, SEAM_CELL);
        }
      }
    }
  }

  let aboutArmed = false;
  /* ---- letters + rises (same spring engine) ---- */
  function splitLetters(el) {
    const txt = el.textContent; el.setAttribute('aria-label', txt); el.textContent = '';
    return Array.from(txt).map(ch => { const s = document.createElement('span'); s.className = 'lt'; s.textContent = ch; s.style.opacity = 0; s.setAttribute('aria-hidden', 'true'); el.appendChild(s); return s; });
  }
  function playLetters(spans, stagger, cfg, delay, onDone) {
    spans.forEach((sp, i) => spring(sp, cfg, delay + i * stagger, v => { sp.style.opacity = clamp(v); sp.style.transform = `translateY(${((1 - v) * 0.3).toFixed(3)}em)`; }));
    if (onDone) setTimeout(onDone, delay + spans.length * stagger + 400);
  }
  function rise(el, delay, cfg = [90, 26], dist = 12) {
    if (reduce) return () => {};
    el.style.opacity = 0; el.style.transform = `translateY(${dist}px)`;
    return () => spring(el, cfg, delay, v => { el.style.opacity = clamp(v); el.style.transform = `translateY(${((1 - v) * dist).toFixed(2)}px)`; });
  }
  const onView = (el, fn, margin = '0% 0% -20% 0%') => { const ob = new IntersectionObserver(([en]) => { if (en.isIntersecting) { fn(); ob.disconnect(); } }, { rootMargin: margin }); ob.observe(el); };

  function makePen(cv, opt) {
    const ctx = cv.getContext('2d');
    const C = [[0,0],[100,0],[300,280],[300,0],[400,0],[400,450],[300,450],[100,170],[100,450],[0,450]];
    const OUTER = [0, 4, 5, 9], R = 22, BW = 400, BH = 450;
    const nrm = (a, v) => { const dx = a[0] - v[0], dy = a[1] - v[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
    let d = '';
    C.forEach((v, i) => { const a = C[(i - 1 + C.length) % C.length], b = C[(i + 1) % C.length], ua = nrm(a, v), ub = nrm(b, v); d += (i ? 'L' : 'M') + (v[0] + ua[0] * R) + ' ' + (v[1] + ua[1] * R) + 'Q' + v[0] + ' ' + v[1] + ' ' + (v[0] + ub[0] * R) + ' ' + (v[1] + ub[1] * R); });
    d += 'Z';
    // Build-time native SVG samples preserve the exact path and timing without sampling on every visit.
    const shape = new Path2D(d), PTS = [[0,22],[0.10970793664455414,19.00272560119629],[0.47222933173179626,16.025827407836914],[1.1458605527877808,13.104208946228027],[2.1951563358306885,10.296512603759766],[3.675265073776245,7.691331386566162],[5.602677345275879,5.398311138153076],[7.930516719818115,3.513028621673584],[10.559829711914062,2.0760059356689453],[13.381880760192871,1.0656471252441406],[16.310937881469727,0.4247710108757019],[19.291015625,0.08898225426673889],[22.289031982421875,0],[25.289031982421875,0],[28.289031982421875,0],[31.289031982421875,0],[34.289031982421875,0],[37.289031982421875,0],[40.289031982421875,0],[43.289031982421875,0],[46.289031982421875,0],[49.289031982421875,0],[52.289031982421875,0],[55.289031982421875,0],[58.289031982421875,0],[61.289031982421875,0],[64.28903198242188,0],[67.28903198242188,0],[70.28903198242188,0],[73.28903198242188,0],[76.28903198242188,0],[79.28890228271484,0.015621630474925041],[82.28410339355469,0.17707937955856323],[85.26334381103516,0.5248278379440308],[88.21251678466797,1.0714322328567505],[91.11515808105469,1.826790690422058],[93.95307922363281,2.797276735305786],[96.70734405517578,3.9844412803649902],[99.35973358154297,5.384482383728027],[101.89421081542969,6.988183975219727],[104.29795837402344,8.781961441040039],[106.56246185302734,10.748701095581055],[108.68338775634766,12.869585037231445],[110.66017150878906,15.125519752502441],[112.49566650390625,17.497928619384766],[114.24127197265625,19.937789916992188],[115.9849853515625,22.378997802734375],[117.72869873046875,24.8201904296875],[119.472412109375,27.261398315429688],[121.21614074707031,29.702590942382812],[122.95985412597656,32.143798828125],[124.70356750488281,34.584991455078125],[126.44728088378906,37.02619934082031],[128.1909942626953,39.46739196777344],[129.93470764160156,41.908599853515625],[131.6784210205078,44.34979248046875],[133.42213439941406,46.79100036621094],[135.1658477783203,49.23219299316406],[136.90956115722656,51.67340087890625],[138.6532745361328,54.114593505859375],[140.39698791503906,56.55580139160156],[142.14071655273438,58.99699401855469],[143.88442993164062,61.438201904296875],[145.62814331054688,63.87939453125],[147.37185668945312,66.32060241699219],[149.11557006835938,68.76179504394531],[150.85928344726562,71.2030029296875],[152.60299682617188,73.64419555664062],[154.34671020507812,76.08540344238281],[156.09042358398438,78.52659606933594],[157.83413696289062,80.96780395507812],[159.57785034179688,83.40899658203125],[161.32156372070312,85.85020446777344],[163.06527709960938,88.29139709472656],[164.80899047851562,90.73260498046875],[166.55270385742188,93.17379760742188],[168.2964324951172,95.61500549316406],[170.04014587402344,98.05619812011719],[171.7838592529297,100.49740600585938],[173.52757263183594,102.9385986328125],[175.2712860107422,105.37980651855469],[177.01499938964844,107.82099914550781],[178.75872802734375,110.26220703125],[180.50244140625,112.70339965820312],[182.24615478515625,115.14460754394531],[183.9898681640625,117.58580017089844],[185.73358154296875,120.02700805664062],[187.477294921875,122.46820068359375],[189.22100830078125,124.90940856933594],[190.9647216796875,127.35060119628906],[192.70843505859375,129.79180908203125],[194.4521484375,132.23300170898438],[196.19586181640625,134.67420959472656],[197.9395751953125,137.11541748046875],[199.68328857421875,139.55661010742188],[201.427001953125,141.997802734375],[203.17071533203125,144.4390106201172],[204.9144287109375,146.88021850585938],[206.65814208984375,149.3214111328125],[208.40185546875,151.76260375976562],[210.1455841064453,154.2038116455078],[211.88929748535156,156.64501953125],[213.6330108642578,159.08621215820312],[215.37672424316406,161.52740478515625],[217.1204376220703,163.96861267089844],[218.86415100097656,166.40982055664062],[220.60787963867188,168.85101318359375],[222.35159301757812,171.29220581054688],[224.09530639648438,173.73341369628906],[225.83901977539062,176.17462158203125],[227.58273315429688,178.61581420898438],[229.32644653320312,181.0570068359375],[231.07015991210938,183.4982147216797],[232.81387329101562,185.93942260742188],[234.55758666992188,188.380615234375],[236.30130004882812,190.82180786132812],[238.04501342773438,193.2630157470703],[239.78872680664062,195.7042236328125],[241.53244018554688,198.14541625976562],[243.27615356445312,200.58660888671875],[245.01986694335938,203.02781677246094],[246.76358032226562,205.46902465820312],[248.50729370117188,207.91021728515625],[250.2510223388672,210.35142517089844],[251.99473571777344,212.79261779785156],[253.7384490966797,215.23382568359375],[255.48216247558594,217.67501831054688],[257.22589111328125,220.11622619628906],[258.9696044921875,222.5574188232422],[260.71331787109375,224.99862670898438],[262.45703125,227.4398193359375],[264.20074462890625,229.8810272216797],[265.9444580078125,232.3222198486328],[267.68817138671875,234.763427734375],[269.431884765625,237.20462036132812],[271.17559814453125,239.6458282470703],[272.9193115234375,242.08702087402344],[274.66302490234375,244.52822875976562],[276.40673828125,246.96942138671875],[278.15045166015625,249.41062927246094],[279.8941650390625,251.85182189941406],[281.63787841796875,254.29302978515625],[283.381591796875,256.7342224121094],[285.12530517578125,259.1754150390625],[286.8690185546875,261.61663818359375],[288.6473083496094,264.032470703125],[290.55743408203125,266.344970703125],[292.68707275390625,268.4545593261719],[295.2400207519531,269.9917907714844],[297.9452209472656,269.2257995605469],[299.19573974609375,266.5247497558594],[299.72705078125,263.5748596191406],[299.950439453125,260.5838928222656],[300,257.58453369140625],[300,254.58453369140625],[300,251.58453369140625],[300,248.58453369140625],[300,245.58453369140625],[300,242.58453369140625],[300,239.58453369140625],[300,236.58453369140625],[300,233.58453369140625],[300,230.58453369140625],[300,227.58453369140625],[300,224.58453369140625],[300,221.58453369140625],[300,218.58453369140625],[300,215.58453369140625],[300,212.58453369140625],[300,209.58453369140625],[300,206.58453369140625],[300,203.58453369140625],[300,200.58453369140625],[300,197.58453369140625],[300,194.58453369140625],[300,191.58453369140625],[300,188.58453369140625],[300,185.58453369140625],[300,182.58453369140625],[300,179.58453369140625],[300,176.58453369140625],[300,173.58453369140625],[300,170.58453369140625],[300,167.58453369140625],[300,164.58453369140625],[300,161.58453369140625],[300,158.58453369140625],[300,155.58453369140625],[300,152.58453369140625],[300,149.58453369140625],[300,146.58453369140625],[300,143.58453369140625],[300,140.58453369140625],[300,137.58453369140625],[300,134.58453369140625],[300,131.58453369140625],[300,128.58453369140625],[300,125.58453369140625],[300,122.58453369140625],[300,119.58453369140625],[300,116.58453369140625],[300,113.58453369140625],[300,110.58453369140625],[300,107.58453369140625],[300,104.58453369140625],[300,101.58453369140625],[300,98.58453369140625],[300,95.58453369140625],[300,92.58453369140625],[300,89.58453369140625],[300,86.58453369140625],[300,83.58453369140625],[300,80.58453369140625],[300,77.58453369140625],[300,74.58453369140625],[300,71.58453369140625],[300,68.58453369140625],[300,65.58453369140625],[300,62.58453369140625],[300,59.58453369140625],[300,56.58453369140625],[300,53.58453369140625],[300,50.58453369140625],[300,47.58453369140625],[300,44.58453369140625],[300,41.58453369140625],[300,38.58453369140625],[300,35.58453369140625],[300,32.58453369140625],[300,29.58453369140625],[300,26.58453369140625],[300,23.58453369140625],[300.02362060546875,20.584806442260742],[300.2459716796875,17.59394073486328],[300.7474670410156,14.63752555847168],[301.59033203125,11.760586738586426],[302.8375244140625,9.035636901855469],[304.53021240234375,6.563872814178467],[306.6564025878906,4.453960418701172],[309.14044189453125,2.779247999191284],[311.87322998046875,1.5492033958435059],[314.7546081542969,0.7213064432144165],[317.71307373046875,0.23213857412338257],[320.7047119140625,0.01972767524421215],[323.7044677734375,0],[326.7044677734375,0],[329.7044677734375,0],[332.7044677734375,0],[335.7044677734375,0],[338.7044677734375,0],[341.7044677734375,0],[344.7044677734375,0],[347.7044677734375,0],[350.7044677734375,0],[353.7044677734375,0],[356.7044677734375,0],[359.7044677734375,0],[362.7044677734375,0],[365.7044677734375,0],[368.7044677734375,0],[371.7044677734375,0],[374.7044677734375,0],[377.7044677734375,0],[380.7024841308594,0.08858346194028854],[383.6825866699219,0.42381444573402405],[386.6118469238281,1.0639408826828003],[389.4342041015625,2.073441505432129],[392.06402587890625,3.509455680847168],[394.3926086425781,5.393759250640869],[396.32098388671875,7.6860127449035645],[397.8021240234375,10.290578842163086],[398.8522033691406,13.097963333129883],[399.5265808105469,16.019399642944336],[399.8897705078125,18.996212005615234],[399.9999694824219,21.99346923828125],[400.0000305175781,24.993408203125],[400.0000305175781,27.993408203125],[400.0000305175781,30.993408203125],[400.0000305175781,33.993408203125],[400.0000305175781,36.993408203125],[400.0000305175781,39.993408203125],[400.0000305175781,42.993408203125],[400.0000305175781,45.993408203125],[400.0000305175781,48.993408203125],[400.0000305175781,51.993408203125],[400.0000305175781,54.993408203125],[400.0000305175781,57.993408203125],[400.0000305175781,60.993408203125],[400.0000305175781,63.993408203125],[400.0000305175781,66.993408203125],[400.0000305175781,69.993408203125],[400.0000305175781,72.993408203125],[400.0000305175781,75.993408203125],[400,78.993408203125],[400,81.993408203125],[400,84.993408203125],[400,87.993408203125],[400,90.993408203125],[400,93.993408203125],[400,96.993408203125],[400,99.993408203125],[400,102.993408203125],[400,105.993408203125],[400,108.993408203125],[400,111.993408203125],[400,114.993408203125],[400,117.993408203125],[400,120.993408203125],[400,123.993408203125],[400,126.993408203125],[400,129.993408203125],[400,132.993408203125],[400,135.993408203125],[400,138.993408203125],[400,141.993408203125],[400,144.993408203125],[400,147.993408203125],[400,150.993408203125],[400,153.993408203125],[400,156.993408203125],[400,159.993408203125],[400,162.993408203125],[400,165.993408203125],[400,168.993408203125],[400,171.993408203125],[400,174.993408203125],[400,177.993408203125],[400,180.993408203125],[400,183.993408203125],[400,186.993408203125],[400,189.993408203125],[400,192.993408203125],[400,195.993408203125],[400,198.993408203125],[400,201.993408203125],[400,204.993408203125],[400,207.993408203125],[400,210.993408203125],[400,213.993408203125],[400,216.993408203125],[400,219.993408203125],[400,222.993408203125],[400,225.993408203125],[400,228.993408203125],[400,231.993408203125],[400,234.993408203125],[400,237.993408203125],[400,240.993408203125],[400,243.993408203125],[400,246.993408203125],[400,249.993408203125],[400,252.993408203125],[400,255.993408203125],[400,258.993408203125],[400,261.993408203125],[400,264.993408203125],[400,267.993408203125],[400,270.993408203125],[400,273.993408203125],[400,276.993408203125],[400,279.993408203125],[400,282.993408203125],[400,285.993408203125],[400,288.993408203125],[400,291.993408203125],[400,294.993408203125],[400,297.993408203125],[400,300.993408203125],[400,303.993408203125],[400,306.993408203125],[400,309.993408203125],[400,312.993408203125],[400,315.993408203125],[400,318.993408203125],[400,321.993408203125],[400,324.993408203125],[400,327.993408203125],[400,330.993408203125],[400,333.993408203125],[400,336.993408203125],[400,339.993408203125],[400,342.993408203125],[400,345.993408203125],[400,348.993408203125],[400,351.993408203125],[400,354.993408203125],[400,357.993408203125],[400,360.993408203125],[400,363.993408203125],[400,366.993408203125],[400,369.993408203125],[400,372.993408203125],[400,375.993408203125],[400,378.993408203125],[400,381.993408203125],[400,384.993408203125],[400,387.993408203125],[400,390.993408203125],[400,393.993408203125],[400,396.993408203125],[400,399.993408203125],[400,402.993408203125],[400,405.993408203125],[400,408.993408203125],[400,411.993408203125],[400,414.993408203125],[400,417.993408203125],[400,420.993408203125],[400,423.993408203125],[400,426.993408203125],[399.95263671875,429.9927062988281],[399.6806335449219,432.9793395996094],[399.1187744140625,435.9246826171875],[398.2026672363281,438.7789306640625],[396.87152099609375,441.4636535644531],[395.0924072265625,443.8738098144531],[392.8896789550781,445.9037170410156],[390.3490295410156,447.4914245605469],[387.5805969238281,448.6396484375],[384.67974853515625,449.3972473144531],[381.7121887207031,449.82830810546875],[378.7176513671875,449.9939270019531],[375.7176513671875,450],[372.7176513671875,450],[369.7176513671875,450],[366.7176513671875,450],[363.7176513671875,450],[360.7176513671875,450],[357.7176513671875,450],[354.7176513671875,450],[351.7176513671875,450],[348.7176513671875,450],[345.7176513671875,450],[342.7176513671875,450],[339.7176513671875,450],[336.7176513671875,450],[333.7176513671875,450],[330.7176513671875,450],[327.7176513671875,450],[324.7176513671875,450],[321.71771240234375,449.99908447265625],[318.7198486328125,449.8970031738281],[315.7337951660156,449.61328125],[312.77276611328125,449.134765625],[309.8526306152344,448.4502258300781],[306.990966796875,447.5523681640625],[304.2064514160156,446.4378967285156],[301.51788330078125,445.10858154296875],[298.9424133300781,443.5718078613281],[296.4936218261719,441.8399963378906],[294.1815490722656,439.9294738769531],[292.012451171875,437.8579406738281],[289.9873962402344,435.6452331542969],[288.10498046875,433.3099365234375],[286.3438720703125,430.8814697265625],[284.60015869140625,428.44024658203125],[282.8564453125,425.9990539550781],[281.11273193359375,423.557861328125],[279.3690185546875,421.11663818359375],[277.62530517578125,418.6754455566406],[275.881591796875,416.2342529296875],[274.13787841796875,413.79302978515625],[272.3941650390625,411.3518371582031],[270.65045166015625,408.91064453125],[268.90673828125,406.46942138671875],[267.16302490234375,404.02825927734375],[265.4193115234375,401.5870361328125],[263.67559814453125,399.1458435058594],[261.931884765625,396.70465087890625],[260.1881408691406,394.263427734375],[258.4444274902344,391.8222351074219],[256.7007141113281,389.38104248046875],[254.95700073242188,386.9398193359375],[253.21328735351562,384.4986572265625],[251.46957397460938,382.05743408203125],[249.72586059570312,379.6162414550781],[247.98214721679688,377.175048828125],[246.23843383789062,374.73382568359375],[244.49472045898438,372.2926330566406],[242.75100708007812,369.8514404296875],[241.00729370117188,367.41021728515625],[239.26358032226562,364.96905517578125],[237.51986694335938,362.52783203125],[235.77615356445312,360.0866394042969],[234.03244018554688,357.64544677734375],[232.28872680664062,355.2042236328125],[230.54501342773438,352.7630310058594],[228.80130004882812,350.32183837890625],[227.05758666992188,347.880615234375],[225.31387329101562,345.4394226074219],[223.57015991210938,342.99822998046875],[221.82644653320312,340.5570068359375],[220.08273315429688,338.1158447265625],[218.33901977539062,335.67462158203125],[216.5952911376953,333.2334289550781],[214.85157775878906,330.792236328125],[213.1078643798828,328.35101318359375],[211.36415100097656,325.9098205566406],[209.6204376220703,323.4686279296875],[207.87672424316406,321.02740478515625],[206.1330108642578,318.58624267578125],[204.3892822265625,316.14501953125],[202.64556884765625,313.7038269042969],[200.90185546875,311.26263427734375],[199.15814208984375,308.8214111328125],[197.4144287109375,306.3802185058594],[195.67071533203125,303.93902587890625],[193.927001953125,301.497802734375],[192.18328857421875,299.0566101074219],[190.4395751953125,296.61541748046875],[188.69586181640625,294.1742248535156],[186.9521484375,291.7330322265625],[185.20843505859375,289.29180908203125],[183.4647216796875,286.8506164550781],[181.72100830078125,284.409423828125],[179.977294921875,281.96820068359375],[178.23358154296875,279.5270080566406],[176.4898681640625,277.0858154296875],[174.74615478515625,274.6446228027344],[173.00244140625,272.20343017578125],[171.25872802734375,269.76220703125],[169.51499938964844,267.3210144042969],[167.7712860107422,264.87982177734375],[166.02757263183594,262.4385986328125],[164.2838592529297,259.9974060058594],[162.54014587402344,257.55621337890625],[160.7964324951172,255.11500549316406],[159.05271911621094,252.67379760742188],[157.3090057373047,250.23260498046875],[155.56529235839844,247.79141235351562],[153.8215789794922,245.35020446777344],[152.07785034179688,242.90899658203125],[150.33413696289062,240.46780395507812],[148.59042358398438,238.026611328125],[146.84671020507812,235.5854034423828],[145.10299682617188,233.14419555664062],[143.35928344726562,230.7030029296875],[141.61557006835938,228.26181030273438],[139.87185668945312,225.8206024169922],[138.12814331054688,223.37939453125],[136.38442993164062,220.93820190429688],[134.64071655273438,218.4969940185547],[132.89700317382812,216.05580139160156],[131.15328979492188,213.61459350585938],[129.40957641601562,211.17340087890625],[127.66585540771484,208.73219299316406],[125.9221420288086,206.29100036621094],[124.17842864990234,203.84979248046875],[122.4347152709961,201.40859985351562],[120.69100189208984,198.96739196777344],[118.9472885131836,196.5261993408203],[117.20356750488281,194.08499145507812],[115.45985412597656,191.643798828125],[113.71614074707031,189.2025909423828],[111.96112823486328,186.76951599121094],[110.10242462158203,184.4153289794922],[108.0608139038086,182.21913146972656],[105.68472290039062,180.40185546875],[102.8246078491211,180.13446044921875],[101.10472106933594,182.51473999023438],[100.40596771240234,185.4273681640625],[100.10084533691406,188.4107208251953],[100.00251770019531,191.4088134765625],[100.00000762939453,194.4088134765625],[100.00000762939453,197.4088134765625],[100.00000762939453,200.4088134765625],[100.00000762939453,203.4088134765625],[100.00000762939453,206.4088134765625],[100.00000762939453,209.4088134765625],[100.00000762939453,212.4088134765625],[100.00000762939453,215.4088134765625],[100.00000762939453,218.4088134765625],[100.00000762939453,221.4088134765625],[100.00000762939453,224.4088134765625],[100.00000762939453,227.4088134765625],[100.00000762939453,230.4088134765625],[100.00000762939453,233.4088134765625],[100.00000762939453,236.4088134765625],[100.00000762939453,239.4088134765625],[100.00000762939453,242.4088134765625],[100.00000762939453,245.4088134765625],[100.00000762939453,248.4088134765625],[100.00000762939453,251.4088134765625],[100.00000762939453,254.4088134765625],[100.00000762939453,257.4088134765625],[100.00000762939453,260.4088134765625],[100.00000762939453,263.4088134765625],[100.00000762939453,266.4088134765625],[100.00000762939453,269.4088134765625],[100.00000762939453,272.4088134765625],[100.00000762939453,275.4088134765625],[100.00000762939453,278.4088134765625],[100.00000762939453,281.4088134765625],[100.00000762939453,284.4088134765625],[100.00000762939453,287.4088134765625],[100.00000762939453,290.4088134765625],[100.00000762939453,293.4088134765625],[100.00000762939453,296.4088134765625],[100.00000762939453,299.4088134765625],[100.00000762939453,302.4088134765625],[100.00000762939453,305.4088134765625],[100.00000762939453,308.4088134765625],[100.00000762939453,311.4088134765625],[100.00000762939453,314.4088134765625],[100.00000762939453,317.4088134765625],[100.00000762939453,320.4088134765625],[100.00000762939453,323.4088134765625],[100.00000762939453,326.4088134765625],[100.00000762939453,329.4088134765625],[100.00000762939453,332.4088134765625],[100.00000762939453,335.4088134765625],[100.00000762939453,338.4088134765625],[100,341.4088134765625],[100,344.4088134765625],[100,347.4088134765625],[100,350.4088134765625],[100,353.4088134765625],[100,356.4088134765625],[100,359.4088134765625],[100,362.4088134765625],[100,365.4088134765625],[100,368.4088134765625],[100,371.4088134765625],[100,374.4088134765625],[100,377.4088134765625],[100,380.4088134765625],[100,383.4088134765625],[100,386.4088134765625],[100,389.4088134765625],[100,392.4088134765625],[100,395.4088134765625],[100,398.4088134765625],[100,401.4088134765625],[100,404.4088134765625],[100,407.4088134765625],[100,410.4088134765625],[100,413.4088134765625],[100,416.4088134765625],[100,419.4088134765625],[100,422.4088134765625],[100,425.4088134765625],[99.99787139892578,428.4088439941406],[99.85689544677734,431.4046630859375],[99.45562744140625,434.37652587890625],[98.73462677001953,437.2867126464844],[97.6294174194336,440.07275390625],[96.08805084228516,442.64202880859375],[94.1018295288086,444.8841247558594],[91.72642517089844,446.7093200683594],[89.06473541259766,448.08563232421875],[86.22377014160156,449.0418701171875],[83.28502655029297,449.6375427246094],[80.30097961425781,449.9363098144531],[77.30224609375,450],[74.30224609375,450],[71.30224609375,450],[68.30224609375,450],[65.30224609375,450],[62.30224609375,450],[59.30224609375,450],[56.30224609375,450],[53.30224609375,450],[50.30224609375,450],[47.30224609375,450],[44.30224609375,450],[41.30224609375,450],[38.30224609375,450],[35.30224609375,450],[32.30224609375,450],[29.30224609375,450],[26.30224609375,450],[23.30224609375,450],[20.30265998840332,449.96588134765625],[17.313810348510742,449.71966552734375],[14.362529754638672,449.1888122558594],[11.496294021606445,448.3105163574219],[8.790535926818848,447.0224609375],[6.348434925079346,445.2874450683594],[4.277138710021973,443.1235046386719],[2.6450023651123047,440.6112976074219],[1.455098032951355,437.860595703125],[0.6618658900260925,434.9694519042969],[0.2012588381767273,432.00628662109375],[0.01196448877453804,429.01312255859375],[1.7659976947470568e-05,426.01318359375],[1.752884236339014e-05,423.01318359375],[1.7397709598299116e-05,420.01318359375],[1.7266575014218688e-05,417.01318359375],[1.713544043013826e-05,414.01318359375],[1.7004305846057832e-05,411.01318359375],[1.6873171261977404e-05,408.01318359375],[1.674203849688638e-05,405.01318359375],[1.6610903912805952e-05,402.01318359375],[1.6479769328725524e-05,399.01318359375],[1.6348634744645096e-05,396.01318359375],[1.6217501979554072e-05,393.01318359375],[1.6086367395473644e-05,390.01318359375],[1.5955232811393216e-05,387.01318359375],[1.582409822731279e-05,384.01318359375],[1.5692965462221764e-05,381.01318359375],[1.5561830878141336e-05,378.01318359375],[1.5430696294060908e-05,375.01318359375],[1.529956170998048e-05,372.01318359375],[1.5168428035394754e-05,369.01318359375],[1.5037293451314326e-05,366.01318359375],[1.49061597767286e-05,363.01318359375],[1.4775025192648172e-05,360.01318359375],[1.4643891518062446e-05,357.01318359375],[1.4512756933982018e-05,354.01318359375],[1.4381623259396292e-05,351.01318359375],[1.4250488675315864e-05,348.01318359375],[1.4119355000730138e-05,345.01318359375],[1.398822041664971e-05,342.01318359375],[1.3857086742063984e-05,339.01318359375],[1.3725952157983556e-05,336.01318359375],[1.359481848339783e-05,333.01318359375],[1.3463683899317402e-05,330.01318359375],[1.3332549315236975e-05,327.01318359375],[1.3201415640651248e-05,324.01318359375],[1.307028105657082e-05,321.01318359375],[1.2939147381985094e-05,318.01318359375],[1.2808012797904667e-05,315.01318359375],[1.267687912331894e-05,312.01318359375],[1.2545744539238513e-05,309.01318359375],[1.2414610864652786e-05,306.01318359375],[1.2283476280572359e-05,303.01318359375],[1.2152342605986632e-05,300.01318359375],[1.2021208021906205e-05,297.01318359375],[1.1890073437825777e-05,294.01318359375],[1.175893976324005e-05,291.01318359375],[1.1627805179159623e-05,288.01318359375],[1.1496671504573897e-05,285.01318359375],[1.1365536920493469e-05,282.01318359375],[1.1234403245907743e-05,279.01318359375],[1.1103268661827315e-05,276.01318359375],[1.0972134987241589e-05,273.01318359375],[1.084100040316116e-05,270.01318359375],[1.0709866728575435e-05,267.01318359375],[1.0578732144495007e-05,264.01318359375],[1.044759846990928e-05,261.01318359375],[1.0316463885828853e-05,258.01318359375],[1.0185329301748425e-05,255.01318359375],[1.0054195627162699e-05,252.01318359375],[9.92306104308227e-06,249.01318359375],[9.791927368496545e-06,246.01318359375],[9.660792784416117e-06,243.01318359375],[9.52965910983039e-06,240.01318359375],[9.398524525749963e-06,237.01318359375],[9.267390851164237e-06,234.01318359375],[9.136256267083809e-06,231.01318359375],[9.005122592498083e-06,228.01318359375],[8.873988008417655e-06,225.01318359375],[8.742854333831929e-06,222.01318359375],[8.6117197497515e-06,219.01318359375],[8.480585165671073e-06,216.01318359375],[8.349451491085347e-06,213.01318359375],[8.218316907004919e-06,210.01318359375],[8.087183232419193e-06,207.01318359375],[7.956048648338765e-06,204.01318359375],[7.824914973753039e-06,201.01318359375],[7.693780389672611e-06,198.01318359375],[7.562646260339534e-06,195.01318359375],[7.431512131006457e-06,192.01318359375],[7.30037800167338e-06,189.01318359375],[7.169243872340303e-06,186.01318359375],[7.038109743007226e-06,183.01318359375],[6.906975613674149e-06,180.01318359375],[6.775841484341072e-06,177.01318359375],[6.644707355007995e-06,174.01318359375],[6.513573225674918e-06,171.01318359375],[6.382439096341841e-06,168.01318359375],[6.251304967008764e-06,165.01318359375],[6.120170837675687e-06,162.01318359375],[5.989036253595259e-06,159.01318359375],[5.857902124262182e-06,156.01318359375],[5.726767994929105e-06,153.01318359375],[5.595633865596028e-06,150.01318359375],[5.464499736262951e-06,147.01318359375],[5.333365606929874e-06,144.01318359375],[5.202231477596797e-06,141.01318359375],[5.07109734826372e-06,138.01318359375],[4.939963218930643e-06,135.01318359375],[4.808829089597566e-06,132.01318359375],[4.677694960264489e-06,129.01318359375],[4.546560830931412e-06,126.01318359375],[4.415426701598335e-06,123.01318359375],[4.284292117517907e-06,120.01318359375],[4.15315798818483e-06,117.01318359375],[4.022023858851753e-06,114.01318359375],[3.890889729518676e-06,111.01318359375],[3.759755600185599e-06,108.01318359375],[3.628621470852522e-06,105.01318359375],[3.497487341519445e-06,102.01318359375],[3.366353212186368e-06,99.01318359375],[3.235219082853291e-06,96.01318359375],[3.104084953520214e-06,93.01318359375],[2.9729505968134617e-06,90.01318359375],[2.8418164674803847e-06,87.01318359375],[2.7106823381473077e-06,84.01318359375],[2.5795482088142307e-06,81.01318359375],[2.4484140794811537e-06,78.01318359375],[2.3172799501480768e-06,75.01318359375],[2.1861455934413243e-06,72.01318359375],[2.0550114641082473e-06,69.01318359375],[1.9238773347751703e-06,66.01318359375],[1.7927432054420933e-06,63.01318359375],[1.6616090761090163e-06,60.01318359375],[1.5304748330891016e-06,57.01318359375],[1.3993407037560246e-06,54.01318359375],[1.2682065744229476e-06,51.01318359375],[1.1370723314030329e-06,48.01318359375],[1.0059382020699559e-06,45.01318359375],[8.7480401589346e-07,42.01318359375],[7.43669886560383e-07,39.01318359375],[6.125357003838872e-07,36.01318359375],[4.814015710508102e-07,33.01318359375],[3.502673848743143e-07,30.01318359375],[2.1913321290867316e-07,27.01318359375],[8.799904804845937e-08,24.01318359375],[0,22]];
    const CUM = [0]; for (let i = 1; i < PTS.length; i++) CUM.push(CUM[i - 1] + Math.hypot(PTS[i][0] - PTS[i - 1][0], PTS[i][1] - PTS[i - 1][1]));
    const TOTAL = CUM[CUM.length - 1];
    const ANCH = C.map((v, k) => { let best = 0, bd = 1e9; PTS.forEach((p, i) => { const dd = Math.hypot(p[0] - v[0], p[1] - v[1]); if (dd < bd) { bd = dd; best = i; } }); return { x: v[0], y: v[1], d: CUM[best], outer: OUTER.includes(k), k }; });
    const TIME_AT = (() => {
      const n = PTS.length, turn = new Array(n).fill(0);
      for (let i = 1; i < n - 1; i++) { const ux = PTS[i][0] - PTS[i - 1][0], uy = PTS[i][1] - PTS[i - 1][1], vx = PTS[i + 1][0] - PTS[i][0], vy = PTS[i + 1][1] - PTS[i][1]; const L = (Math.hypot(ux, uy) || 1) * (Math.hypot(vx, vy) || 1); turn[i] = Math.acos(clamp((ux * vx + uy * vy) / L, -1, 1)); }
      const sm = turn.map((_, i) => { let s2 = 0, c = 0; for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) { s2 += turn[j]; c++; } return s2 / c; });
      const acc = [0]; for (let i = 1; i < n; i++) acc.push(acc[i - 1] + (CUM[i] - CUM[i - 1]) * (1 + 9 * sm[i]));
      const T = acc[n - 1] || 1; return acc.map(v => v / T);
    })();
    const distAt = t => { if (t <= 0) return 0; if (t >= 1) return TOTAL; let lo = 0, hi = TIME_AT.length - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (TIME_AT[m] <= t) lo = m; else hi = m; } const r = (t - TIME_AT[lo]) / ((TIME_AT[hi] - TIME_AT[lo]) || 1); return CUM[lo] + (CUM[hi] - CUM[lo]) * r; };
    const trailTo = dist => { const out = []; for (let i = 0; i < PTS.length; i++) { if (CUM[i] <= dist) { out.push(PTS[i]); continue; } const a = PTS[i - 1], b = PTS[i], r = (dist - CUM[i - 1]) / (CUM[i] - CUM[i - 1]); out.push([a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]); break; } return out; };
    const ACC = [13, 153, 255], BRI = [157, 200, 255], WHI = [255, 255, 255], ORA = [255, 110, 40];
    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`, mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    const strokeP = (pts, from = 0) => { ctx.beginPath(); ctx.moveTo(pts[from][0], pts[from][1]); for (let i = from + 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); };
    const st = { lap: 0, heat: 1, fill: 0 };
    let ratio = 1, W = 0, H = 0;
    const size = () => { ratio = RS(); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * ratio); cv.height = Math.round(H * ratio); };
    size(); new ResizeObserver(size).observe(cv);
    function render() {
      const box = opt.box(W, H), sc = Math.min(box.w / BW, box.h / BH), ox = box.x + (box.w - BW * sc) / 2, oy = box.y + (box.h - BH * sc) / 2;
      st.map = (x, y) => [ox + x * sc, oy + y * sc];
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(ratio * sc, 0, 0, ratio * sc, ratio * ox, ratio * oy);
      const dist = distAt(st.lap), pts = trailTo(dist), k1 = 1 / sc;
      if (st.fill > 0) { ctx.fillStyle = rgba(ACC, .08 * st.fill); ctx.fill(shape); }
      if (dist > 0 && pts.length > 1) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(ACC, .06); ctx.lineWidth = 16 * k1; strokeP(pts);
        ctx.strokeStyle = rgba(ACC, .12); ctx.lineWidth = 7 * k1; strokeP(pts); ctx.restore();
        ctx.strokeStyle = rgba(ACC, .85); ctx.lineWidth = 2 * k1; strokeP(pts);
        const head = 70, from = Math.max(0, pts.length - head), tip = pts[pts.length - 1];
        if (st.heat > .01) {
          const g = ctx.createLinearGradient(pts[from][0], pts[from][1], tip[0], tip[1]);
          g.addColorStop(0, rgba(ACC, 0)); g.addColorStop(.45, rgba(ACC, .9)); g.addColorStop(1, rgba(mixc(ACC, BRI, st.heat), 1));
          ctx.strokeStyle = g; ctx.lineWidth = 3 * k1; strokeP(pts, from);
          // a sleek craft rides the tip, nose first, with a thin blue light plume behind it
          const back = pts[Math.max(0, pts.length - 5)], ang = Math.atan2(tip[1] - back[1], tip[0] - back[0]), s = k1 * 1.15, fl = .85 + Math.random() * .25;
          ctx.save(); ctx.translate(tip[0], tip[1]); ctx.rotate(ang); ctx.globalAlpha = st.heat;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const hz = ctx.createRadialGradient(-28 * s, 0, 0, -28 * s, 0, 40 * s); hz.addColorStop(0, 'rgba(79,178,255,.35)'); hz.addColorStop(1, 'rgba(79,178,255,0)');
          ctx.fillStyle = hz; ctx.beginPath(); ctx.ellipse(-28 * s, 0, 40 * s, 8 * s, 0, 0, 6.283); ctx.fill();
          const fg = ctx.createLinearGradient(-9 * s, 0, -74 * s * fl, 0); fg.addColorStop(0, '#fff'); fg.addColorStop(.25, 'rgba(157,216,255,1)'); fg.addColorStop(.6, 'rgba(13,153,255,.55)'); fg.addColorStop(1, 'rgba(123,77,255,0)');
          ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-9 * s, -1.6 * s * fl); ctx.lineTo(-74 * s * fl, 0); ctx.lineTo(-9 * s, 1.6 * s * fl); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-9 * s, -.7 * s); ctx.lineTo(-40 * s * fl, 0); ctx.lineTo(-9 * s, .7 * s); ctx.closePath(); ctx.fill();
          ctx.restore();
          ctx.shadowColor = 'rgba(13,153,255,.9)'; ctx.shadowBlur = 12 * s / k1 * ratio;
          const hg = ctx.createLinearGradient(-10 * s, 0, 21 * s, 0); hg.addColorStop(0, '#9DB8FF'); hg.addColorStop(.6, '#E9F1FF'); hg.addColorStop(1, '#fff');
          ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(21 * s, 0); ctx.lineTo(-7 * s, -10.5 * s); ctx.lineTo(-3.5 * s, -3.2 * s); ctx.lineTo(-10 * s, -3.2 * s); ctx.lineTo(-10 * s, 3.2 * s); ctx.lineTo(-3.5 * s, 3.2 * s); ctx.lineTo(-7 * s, 10.5 * s); ctx.closePath(); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0D99FF'; ctx.beginPath(); ctx.moveTo(12 * s, 0); ctx.lineTo(3 * s, -2 * s); ctx.lineTo(3 * s, 2 * s); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-10 * s, 0, 2.4 * s, 0, 6.283); ctx.fill();
          ctx.restore();
        }
      }
      ctx.font = `500 ${11 * k1}px "Geist Mono", ui-monospace, monospace`;
      for (const a of ANCH) {
        if (dist < a.d) continue;
        const age = Math.min(1, (dist - a.d) / 90);
        if (age < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const rr = (12 + (1 - age) * 14) * k1, g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, rr); g.addColorStop(0, rgba(BRI, .5 + .45 * (1 - age))); g.addColorStop(.45, rgba(ACC, .32)); g.addColorStop(1, rgba(ACC, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, rr, 0, 6.283); ctx.fill(); ctx.restore(); }
        if (a.outer) {
          const dx = a.x < 200 ? 1 : -1, dy = a.y < 225 ? 1 : -1, hl = 46 * k1;
          ctx.strokeStyle = rgba(BRI, .55); ctx.lineWidth = k1;
          ctx.beginPath(); ctx.moveTo(a.x - dx * hl, a.y); ctx.lineTo(a.x + dx * hl, a.y); ctx.moveTo(a.x, a.y - dy * hl); ctx.lineTo(a.x, a.y + dy * hl); ctx.stroke();
          ctx.fillStyle = '#fff'; [[a.x - dx * hl, a.y], [a.x + dx * hl, a.y], [a.x, a.y - dy * hl], [a.x, a.y + dy * hl]].forEach(([hx, hy]) => { ctx.beginPath(); ctx.arc(hx, hy, 3 * k1, 0, 6.283); ctx.fill(); });
          const tag = opt.tag ? opt.tag(a) : `X ${a.x + 880}  Y ${a.y + 250}`;
          if (tag) {
            ctx.font = `${opt.tagBig ? 600 : 500} ${(opt.tagBig ? 13 : 11) * k1}px "Geist Mono", ui-monospace, monospace`;
            const tw = ctx.measureText(tag).width + 16 * k1, th = (opt.tagBig ? 24 : 18) * k1, tx = dx > 0 ? a.x - tw - 18 * k1 : a.x + 18 * k1, ty = a.y + (dy < 0 ? 14 * k1 : -th - 14 * k1);
            const ap = Math.min(1, age * 2);
            ctx.fillStyle = opt.tagBig ? `rgba(244,244,242,${.95 * ap})` : rgba(ACC, .9 * ap); ctx.fillRect(tx, ty, tw * ap, th);
            ctx.fillStyle = opt.tagBig ? `rgba(7,7,10,${ap})` : rgba(WHI, ap); if (ap > .6) ctx.fillText(tag, tx + 8 * k1, ty + th * .68);
          }
        }
        const sz = (a.outer ? 9 : 6) * k1;
        ctx.fillStyle = '#07070A'; ctx.fillRect(a.x - sz / 2, a.y - sz / 2, sz, sz);
        ctx.strokeStyle = a.outer ? '#FFFFFF' : rgba(BRI, .8); ctx.lineWidth = k1; ctx.strokeRect(a.x - sz / 2, a.y - sz / 2, sz, sz);
      }
    }
    return { st, render, TOTAL };
  }

  /* ---- About: your scroll is the pen. Three short chapters roll in as each third of the N is drawn ---- */
  (() => {
    const wrap = $('#abx'), ch = $('#abCh'), glow = $('#abGlow');
    const CH = CMS('about', [{"t": "01 · Who", "h": ["Product designer.", "Systems thinker."], "p": "I’m <b>Nischhal Raj Subba</b>, <b>Freelance Lead Product Designer</b> — 7+ years across SaaS, fintech &amp; Web3.", "f": ["7+ years", "Product ↔ code"]}, {"t": "02 · How", "h": ["Make complexity", "feel clear."], "p": "<b>Clear flows</b>, <b>explicit states</b>, <b>reusable systems</b> — discovery to implementation QA.", "f": ["Figma · Enterprise design systems", "Research → handoff"]}, {"t": "03 · Where", "h": ["Nepal.", "Working remotely."], "p": "Based in <b>Nepal</b>, available for <b>freelance lead product design</b>, remote worldwide.", "f": ["UTC+05:45", "Remote-friendly"]}]);
    const words = html => html.match(/<b>.*?<\/b>\S*|\S+/g).map((w, i) => `<span class="w" style="transition-delay:${200 + i * 22}ms">${w}</span>`).join(' ');
    ch.innerHTML = CH.map(c => `<div class="abx-c"><span class="mono tag">${c.t}</span><h3>${c.h.map(l => `<span class="ln"><span>${l}</span></span>`).join('')}</h3><p class="body">${words(c.p)}</p><div class="facts">${c.f.map((x, j) => `<span class="pillchip" style="transition-delay:${450 + j * 90}ms">${x}</span>`).join('')}</div></div>`).join('');
    const cs = $$('.abx-c', ch);
    let hbox = { x: 0, y: 0, w: 0, h: 0 };
    const pen = makePen($('#abCv'), { box: (W, H) => { const wide = W > 1023; let h, y; if (wide) { h = Math.min(H * .62, W * .44 * 450 / 400); y = (H - h) / 2; }   /* tall screens (iPad Pro portrait): never wider than the right half */ else { const tl = document.querySelector('.abx-l'), textTop = tl ? tl.offsetTop : H * .5, top = 104, avail = textTop - top - 44; h = Math.max(110, Math.min(H * .34, avail)); y = top + Math.max(0, (avail - h) / 2); $('#abCv').style.opacity = avail < 110 ? '.18' : ''; }   /* short phones: no room above the words, so the drawing stays a faint backdrop instead of covering the heading */ const w = h * 400 / 450; hbox = { x: wide ? Math.min(W * .72 - w / 2, W - w - 150) : (W - w) / 2, y, w, h };   /* leave room for the coordinate tags on the right */ return hbox; } });
    let lap = 0, cur = -1, aboutVisible = false;
    // The sampled startup profile traced repeated offscreen layout reads to this scene.
    new IntersectionObserver(([entry]) => { aboutVisible = entry.isIntersecting && entry.intersectionRect.height > 0 && entry.intersectionRect.width > 0; }, { threshold: [0, 0.000001] }).observe(wrap);
    let abLastY = NaN, abSettled = false, abH = 0, abInit = false;
    new ResizeObserver(() => { abH = 0; abLastY = NaN; }).observe(wrap);
    (function loop() {
      requestAnimationFrame(loop);
      if (!aboutVisible || document.hidden) return;
      if (scrollY === abLastY && abSettled) return;
      abLastY = scrollY;
      const r = wrap.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) { abSettled = true; return; }
      if (!abH) abH = wrap.offsetHeight;
      const p = clamp(-r.top / (abH - innerHeight)), drawP = clamp(p / .85);
      lap = abInit ? lerp(lap, drawP, reduce ? 1 : .12) : drawP; abInit = true;
      if (Math.abs(drawP - lap) < .0005) lap = drawP;
      abSettled = lap === drawP;
      pen.st.lap = lap; pen.st.heat = 1 - clamp((p - .85) / .1); pen.st.fill = clamp((p - .85) / .1);
      pen.render();
      // soft light pooling under the letter, brighter as it is drawn
      glow.style.left = (hbox.x - hbox.w * .2) + 'px'; glow.style.top = (hbox.y + hbox.h * .78) + 'px';
      glow.style.width = (hbox.w * 1.4) + 'px'; glow.style.height = (hbox.h * .42) + 'px';
      glow.style.opacity = (.25 + lap * .55 + pen.st.fill * .2).toFixed(3);
      const k = Math.min(2, Math.floor(drawP * 3));
      if (k !== cur) { cur = k; cs.forEach((c, j) => { c.classList.toggle('on', j === k); c.classList.toggle('off', j < k); }); $('#abN').textContent = `0${k + 1}`; }
      $('#abBar').style.width = (drawP * 100) + '%';
      wrap.classList.toggle('done', p > .9);
    })();
  })();


  /* ---- footer: the name again, in the hero's dot language; it assembles when you reach the bottom ---- */
  (() => {
    const cv = $('#ftName'), ctx = cv.getContext('2d'), m = { x: -1e4, y: -1e4 };
    let P = [], sz = 2, d = 1, seen = false, t0 = 0;
    function build() {
      d = RS(); const W = cv.clientWidth, H = cv.clientHeight; cv.width = W * d; cv.height = H * d;
      const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height; const c = off.getContext('2d');
      const word = 'Nischhal'.split(''), SP = .075; c.font = '800 100px Geist, system-ui, sans-serif';
      const ws = word.map(ch => c.measureText(ch).width), unit = ws.reduce((a, b) => a + b, 0) / 100 + SP * (word.length - 1);
      const fs = Math.min((W * .96) / unit, H * 1.1); c.font = `800 ${fs * d}px Geist, system-ui, sans-serif`; c.fillStyle = '#fff';
      let x = (cv.width - unit * fs * d) / 2; const base = cv.height * .86;
      word.forEach((ch, k) => { c.fillText(ch, x, base); x += (ws[k] / 100 + SP) * fs * d; });
      const data = c.getImageData(0, 0, cv.width, cv.height).data, step = Math.round(Math.max(3, Math.round(fs / 56)) * d);
      sz = Math.max(1.6 * d, step * .64); P = [];
      for (let y = 0; y < cv.height; y += step) for (let x2 = 0; x2 < cv.width; x2 += step) if (data[(y * cv.width + x2) * 4 + 3] > 128) P.push({ tx: x2, ty: y, x: Math.random() * cv.width, y: cv.height + Math.random() * cv.height * .5, vx: 0, vy: 0, dl: Math.random() * 700, hue: x2 / cv.width });
    }
    const footerFonts = (document.fonts ? document.fonts.load('800 100px Geist') : Promise.resolve()).catch(() => {});
    new IntersectionObserver((entries, observer) => { if (entries.some(e => e.isIntersecting)) { observer.disconnect(); footerFonts.then(build).then(fit); } }, { rootMargin: '600px' }).observe(cv);
    addEventListener('resize', () => { if (P.length) setTimeout(() => { build(); fit(); }, 200); });
    // a Figma selection hugs the wordmark when you hover it
    function fit() { if (!P.length) return; let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (const p of P) { a = Math.min(a, p.tx); b = Math.min(b, p.ty); c = Math.max(c, p.tx); e = Math.max(e, p.ty); }
      const fs = $('#ftSel'), x = a / d - 8, y = b / d - 8 + cv.offsetTop, w = (c - a + sz) / d + 16, h = (e - b + sz) / d + 16;
      Object.assign(fs.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); $('#ftSz').textContent = `${Math.round(w)} × ${Math.round(h)}`; }
    cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); m.x = (e.clientX - r.left) * d; m.y = (e.clientY - r.top) * d; });
    cv.addEventListener('pointerleave', () => { m.x = m.y = -1e4; });
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; t0 = performance.now(); } }, { threshold: .2 }).observe(cv);
    (function loop(now) {
      requestAnimationFrame(loop);
      if (!seen || document.hidden || !P.length) return;
      const r = cv.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const R2 = (120 * d) ** 2, hot = [];
      ctx.fillStyle = '#F4F4F2';
      for (const p of P) {
        const go = now - t0 - p.dl;
        if (go < 0 && !reduce) { hot.push(p); continue; }
        const dx = p.x - m.x, dy = p.y - m.y, dd = dx * dx + dy * dy;
        if (dd < R2) { const f = (1 - dd / R2) * 6 * d, inv = 1 / (Math.sqrt(dd) + .01); p.vx += dx * inv * f; p.vy += dy * inv * f; }
        p.vx += (p.tx - p.x) * (reduce ? 1 : .05); p.vy += (p.ty - p.y) * (reduce ? 1 : .05); p.vx *= .8; p.vy *= .8; p.x += p.vx; p.y += p.vy;
        if (Math.abs(p.x - p.tx) + Math.abs(p.y - p.ty) > 6 * d) hot.push(p); else ctx.fillRect(p.x, p.y, sz, sz);
      }
      for (const p of hot) { ctx.fillStyle = p.hue < .5 ? '#3DA8FF' : '#FF8A4A'; ctx.fillRect(p.x, p.y, sz, sz); }
    })(performance.now());
  })();

  /* ---- section labels read as Figma frame names; [data-fx] blocks show a frame outline + size on hover ---- */
  const FRAME = "<svg class=\"hi fx\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M2 6H22M2 18H22\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M6 22L6 2M18 22V2\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/></svg>";
  $$('.sec-label').forEach(l => l.insertAdjacentHTML('afterbegin', FRAME));
  $$('[data-fx]').forEach(el => { el.insertAdjacentHTML('beforeend', `<span class="fx-tag" aria-hidden="true">${FRAME}${el.dataset.fx}<em></em></span>`); const em = $('.fx-tag em', el); el.addEventListener('pointerenter', () => { const t = el.firstElementChild && el.classList.contains('dep-wrap') ? $('.dep', el) : el; em.textContent = `${t.offsetWidth} × ${t.offsetHeight}`; }); });

  /* ---- footer cards: spotlight, the sun on a 1–2 working days track, scroll percent ---- */
  (() => {
    const ftx = $('#ftx'), cards = $$('.ft-c', ftx), day = $('#ftDay'), aw = $('#ftAw'), pc = $('#ftPc');
    ftx.addEventListener('pointermove', e => cards.forEach(c => { const b = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - b.left) / ZK() + 'px'); c.style.setProperty('--my', (e.clientY - b.top) / ZK() + 'px'); }));
    ftx.addEventListener('pointerleave', () => cards.forEach(c => c.style.setProperty('--my', '-50%')));
    const sun = () => { const t = new Date(Date.now() + 5.75 * 3600e3), h = t.getUTCHours() + t.getUTCMinutes() / 60; day.style.setProperty('--t', (h / 24 * 100).toFixed(2) + '%'); aw.textContent = h >= 8 && h < 23.5 ? 'Awake' : 'Probably asleep'; };
    sun(); setInterval(sun, 60000);
    addEventListener('scroll', () => { const m = document.documentElement.scrollHeight - innerHeight; pc.textContent = Math.round(clamp(scrollY / m) * 100); }, { passive: true });
  })();

  await workspaceYield();

  /* ---- sticky stack: the covered block recedes to 0.9 and darkens to 55% ---- */
  const layers = $$('.layer:not(.last)').map(l => ({ l, inner: l.querySelector('.layer-in'), shade: l.querySelector('.layer-shade'), next: l.nextElementSibling, top: 0 }));
  const phone = matchMedia('(max-width: 639px)');
  function stackSize() {
    // pinned content taller than the screen sticks by its bottom edge, so it can still be read all the way down
    $$('.hold-in').forEach(el => { el.style.top = Math.min(0, innerHeight - el.offsetHeight) + 'px'; });
    layers.forEach(o => { o.top = Math.min(0, innerHeight - o.l.offsetHeight); o.l.style.top = o.top + 'px'; }); }
  stackSize(); addEventListener('resize', stackSize);
  new ResizeObserver(stackSize).observe($('.stack'));
  let sceneLayoutVersion = 0, stackLastY = NaN, stackLastWidth = 0, stackLastHeight = 0, stackLastVersion = -1;
  const sceneLayoutObserver = new ResizeObserver(() => { sceneLayoutVersion++; });
  $$('.layer').forEach(layer => sceneLayoutObserver.observe(layer));
  if (document.fonts) document.fonts.ready.then(() => { sceneLayoutVersion++; });
  // stack + tx ticks read the same layer tops in one frame: read each once per scroll position
  let topsCache = { key: '', map: new Map() };
  const layerTop = el => { const key = scrollY + '|' + sceneLayoutVersion + '|' + innerWidth + 'x' + innerHeight;
    if (key !== topsCache.key) topsCache = { key, map: new Map() };
    if (!topsCache.map.has(el)) topsCache.map.set(el, el.getBoundingClientRect().top);
    return topsCache.map.get(el); };
  function stackTick() {
    if (scrollY === stackLastY && innerWidth === stackLastWidth && innerHeight === stackLastHeight && sceneLayoutVersion === stackLastVersion) return;
    stackLastY = scrollY; stackLastWidth = innerWidth; stackLastHeight = innerHeight; stackLastVersion = sceneLayoutVersion;
    // no scale on the covered sheet: transforms above sticky pins make them jump on Mac browsers; the shade does the depth
    const vh = innerHeight || 1, shrink = 0;
    const tops = layers.map(o => layerTop(o.next));
    for (const [index, o] of layers.entries()) {
      const p = clamp(1 - tops[index] / vh);
      // only touch styles that actually changed (no needless style recalcs on huge sheets)
      // the covered sheet's words fade out as the new one rises, so two sections' titles are never read at once
      const op = Math.min(.94, p * 1.35).toFixed(3), vis = p >= 1 ? 'hidden' : 'visible';
      if (o._op !== op) { o._op = op; o.shade.style.opacity = op; }
      // a fully covered sheet stops painting, shade included
      if (o._vis !== vis) { o._vis = vis; o.inner.style.visibility = vis; o.shade.style.visibility = vis; }
    }
  }

  function caseRailTick() {}

  /* ---- section switching: the incoming sheet arrives either as shutter blades (stepped, each with a lit edge)
          or through a dot-matrix edge whose cells flip and flash as it climbs ---- */
  const txLayers = $$('.layer').slice(1).map((l, i) => {
    const type = 'fade', o = { l, type, seeds: [], edges: null };
    // the veil sits inside the section, above its own background glow and under its content (content is z-index 1+)
    o.veil = document.createElement('div'); o.veil.className = 'tx-veil'; o.veil.setAttribute('aria-hidden', 'true'); (l.querySelector('section') || l.querySelector('footer') || l).prepend(o.veil);
    o.edges = document.createElement('div'); o.edges.className = 'tx-edges'; o.edges.innerHTML = (type === 'blades' ? '<i></i>'.repeat(9) : '') + '<b class="tx-glow"></b><span class="tx-lbl"></span>'; l.appendChild(o.edges);
    const lab = l.querySelector('.sec-label'); o.edges.querySelector('.tx-lbl').textContent = lab ? lab.textContent.trim() : '';
    o.prev = l.previousElementSibling && l.previousElementSibling.querySelector('.layer-in');
    return o;
  });
  const txCv = document.createElement('canvas'); txCv.className = 'tx-dots'; txCv.setAttribute('aria-hidden', 'true'); document.body.appendChild(txCv);
  const txCtx = txCv.getContext('2d'); let txW = 0, txH = 0, txR = 1, txDirty = true;
  let txLastY = NaN, txLastWidth = 0, txLastHeight = 0, txLastVersion = -1;
  const txStaticFade = txLayers.every(o => o.type === 'fade');
  const txSize = () => { txLastVersion = -1; txR = RS(); txW = innerWidth; txH = innerHeight; txCv.width = txW * txR; txCv.height = txH * txR; };
  txSize(); addEventListener('resize', txSize);
  const hsh = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const TX_ICONS = window.TX_ICONS !== false, TXI = [[["M9.80282 4.62973L15.8364 6.99069C19.3164 8.35243 21.0564 9.03329 20.9987 10.1133C20.941 11.1934 19.1251 11.6886 15.4933 12.6791C14.412 12.974 13.8713 13.1215 13.4964 13.4963C13.1215 13.8712 12.9741 14.4119 12.6791 15.4933C11.6887 19.125 11.1934 20.9409 10.1134 20.9986C9.03335 21.0563 8.35249 19.3163 6.99075 15.8363L4.62979 9.80276C3.20411 6.15934 2.49127 4.33764 3.41448 3.41442C4.3377 2.49121 6.15941 3.20405 9.80282 4.62973Z", "s"]], [["M2 6H22M2 18H22", "s"], ["M6 22L6 2M18 22V2", "s"]], [["M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z", "s"]], [["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0", "s"]], [["M9.5 14.5L2.5 21.5", "s"], ["M10.5 14.5C10.5 15.0523 10.0523 15.5 9.5 15.5C8.94772 15.5 8.5 15.0523 8.5 14.5C8.5 13.9477 8.94772 13.5 9.5 13.5C10.0523 13.5 10.5 13.9477 10.5 14.5Z", "s"], ["M18.5 12L16.7377 16.0281C15.8875 17.9715 15.4623 18.9432 14.6623 19.5664C13.8622 20.1896 12.816 20.364 10.7236 20.7127L3 22C2.44772 22 2 21.5523 2 21L3.28727 13.2764C3.636 11.184 3.81036 10.1378 4.43358 9.33773C5.0568 8.53765 6.02849 8.11254 7.97187 7.26231L12 5.5", "s"], ["M18.3787 11.8787L12.1213 5.62132C11.7235 5.2235 11.5 4.68393 11.5 4.12132C11.5 2.94975 12.4497 2 13.6213 2C14.1839 2 14.7235 2.2235 15.1213 2.62132L21.3787 8.87868C21.7765 9.2765 22 9.81607 22 10.3787C22 11.5503 21.0503 12.5 19.8787 12.5C19.3161 12.5 18.7765 12.2765 18.3787 11.8787Z", "s"]], [["M14 19L11.1069 10.7479C9.76348 6.91597 9.09177 5 8 5C6.90823 5 6.23652 6.91597 4.89309 10.7479L2 19M4.5 12H11.5", "s"], ["M21.9692 13.9392V18.4392M21.9692 13.9392C22.0164 13.1161 22.0182 12.4891 21.9194 11.9773C21.6864 10.7709 20.4258 10.0439 19.206 9.89599C18.0385 9.75447 17.1015 10.055 16.1535 11.4363M21.9692 13.9392L19.1256 13.9392C18.6887 13.9392 18.2481 13.9603 17.8272 14.0773C15.2545 14.7925 15.4431 18.4003 18.0233 18.845C18.3099 18.8944 18.6025 18.9156 18.8927 18.9026C19.5703 18.8724 20.1955 18.545 20.7321 18.1301C21.3605 17.644 21.9692 16.9655 21.9692 15.9392V13.9392Z", "s"]], [["M6.0 7.5a1.5 1.5 0 1 0 3.0 0a1.5 1.5 0 1 0 -3.0 0", "s"], ["M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z", "s"], ["M5 21C9.37246 15.775 14.2741 8.88406 21.4975 13.5424", "s"]], [["M8 13.0012H16M8 8.00122H12", "s"], ["M12 18.0012H15C18.2998 18.0012 19.9497 18.0012 20.9749 16.9761C22 15.951 22 14.3011 22 11.0012V9.50122C22 6.20139 22 4.55147 20.9749 3.52635C19.9497 2.50122 18.2998 2.50122 15 2.50122H9C5.70017 2.50122 4.05025 2.50122 3.02513 3.52635C2 4.55147 2 6.20139 2 9.50122V14.0012C2 14.4656 2 14.6978 2.02201 14.8931C2.20484 16.5158 3.48545 17.7964 5.10812 17.9792C5.30344 18.0012 5.53563 18.0012 6 18.0012V20.0819C6 20.9044 6 21.3157 6.26407 21.457C6.52814 21.5983 6.87033 21.3702 7.5547 20.914L12 18.0012Z", "s"]], [["M9.19671 6.83999C9.33456 7.11818 9.59244 7.37605 10.1082 7.89181C10.6239 8.40756 10.8818 8.66544 11.16 8.80329C11.6893 9.06557 12.3107 9.06557 12.84 8.80329C13.1182 8.66544 13.3761 8.40756 13.8918 7.89181C14.4076 7.37605 14.6654 7.11818 14.8033 6.83999C15.0656 6.31071 15.0656 5.68929 14.8033 5.16001C14.6654 4.88182 14.4076 4.62395 13.8918 4.10819C13.3761 3.59244 13.1182 3.33456 12.84 3.19671C12.3107 2.93443 11.6893 2.93443 11.16 3.19671C10.8818 3.33456 10.6239 3.59244 10.1082 4.10819C9.59244 4.62395 9.33456 4.88182 9.19671 5.16001C8.93443 5.68929 8.93443 6.31071 9.19671 6.83999Z", "s"], ["M3.19671 12.84C3.33456 13.1182 3.59244 13.3761 4.10819 13.8918C4.62395 14.4076 4.88182 14.6654 5.16001 14.8033C5.68929 15.0656 6.31071 15.0656 6.83999 14.8033C7.11818 14.6654 7.37605 14.4076 7.89181 13.8918C8.40756 13.3761 8.66544 13.1182 8.80329 12.84C9.06557 12.3107 9.06557 11.6893 8.80329 11.16C8.66544 10.8818 8.40756 10.6239 7.89181 10.1082C7.37605 9.59244 7.11818 9.33456 6.83999 9.19671C6.31071 8.93443 5.68929 8.93443 5.16001 9.19671C4.88182 9.33456 4.62395 9.59244 4.10819 10.1082C3.59244 10.6239 3.33456 10.8818 3.19671 11.16C2.93443 11.6893 2.93443 12.3107 3.19671 12.84Z", "s"], ["M15.1967 12.84C15.3346 13.1182 15.5924 13.3761 16.1082 13.8918C16.6239 14.4076 16.8818 14.6654 17.16 14.8033C17.6893 15.0656 18.3107 15.0656 18.84 14.8033C19.1182 14.6654 19.3761 14.4076 19.8918 13.8918C20.4076 13.3761 20.6654 13.1182 20.8033 12.84C21.0656 12.3107 21.0656 11.6893 20.8033 11.16C20.6654 10.8818 20.4076 10.6239 19.8918 10.1082C19.3761 9.59244 19.1182 9.33456 18.84 9.19671C18.3107 8.93443 17.6893 8.93443 17.16 9.19671C16.8818 9.33456 16.6239 9.59244 16.1082 10.1082C15.5924 10.6239 15.3346 10.8818 15.1967 11.16C14.9344 11.6893 14.9344 12.3107 15.1967 12.84Z", "s"], ["M9.19671 18.84C9.33456 19.1182 9.59244 19.3761 10.1082 19.8918C10.6239 20.4076 10.8818 20.6654 11.16 20.8033C11.6893 21.0656 12.3107 21.0656 12.84 20.8033C13.1182 20.6654 13.3761 20.4076 13.8918 19.8918C14.4076 19.3761 14.6654 19.1182 14.8033 18.84C15.0656 18.3107 15.0656 17.6893 14.8033 17.16C14.6654 16.8818 14.4076 16.6239 13.8918 16.1082C13.3761 15.5924 13.1182 15.3346 12.84 15.1967C12.3107 14.9344 11.6893 14.9344 11.16 15.1967C10.8818 15.3346 10.6239 15.5924 10.1082 16.1082C9.59244 16.6239 9.33456 16.8818 9.19671 17.16C8.93443 17.6893 8.93443 18.3107 9.19671 18.84Z", "s"]], [["M8.64298 3.14559L6.93816 3.93362C4.31272 5.14719 3 5.75397 3 6.75C3 7.74603 4.31272 8.35281 6.93817 9.56638L8.64298 10.3544C10.2952 11.1181 11.1214 11.5 12 11.5C12.8786 11.5 13.7048 11.1181 15.357 10.3544L17.0618 9.56638C19.6873 8.35281 21 7.74603 21 6.75C21 5.75397 19.6873 5.14719 17.0618 3.93362L15.357 3.14559C13.7048 2.38186 12.8786 2 12 2C11.1214 2 10.2952 2.38186 8.64298 3.14559Z", "s"], ["M20.788 11.0972C20.9293 11.2959 21 11.5031 21 11.7309C21 12.7127 19.6873 13.3109 17.0618 14.5072L15.357 15.284C13.7048 16.0368 12.8786 16.4133 12 16.4133C11.1214 16.4133 10.2952 16.0368 8.64298 15.284L6.93817 14.5072C4.31272 13.3109 3 12.7127 3 11.7309C3 11.5031 3.07067 11.2959 3.212 11.0972", "s"], ["M20.3767 16.2661C20.7922 16.5971 21 16.927 21 17.3176C21 18.2995 19.6873 18.8976 17.0618 20.0939L15.357 20.8707C13.7048 21.6236 12.8786 22 12 22C11.1214 22 10.2952 21.6236 8.64298 20.8707L6.93817 20.0939C4.31272 18.8976 3 18.2995 3 17.3176C3 16.927 3.20778 16.5971 3.62334 16.2661", "s"]], [["M17.5 9.5V8.75C17.5 7.7835 18.2835 7 19.25 7C20.2165 7 21 7.7835 21 8.75V12.8C21 16.7765 17.7765 20 13.8 20H10.0588C6.16034 20 3 16.8397 3 12.9412V12C3 10.8954 3.89543 10 5 10C6.10457 10 7 10.8954 7 12V12.9412", "s"], ["M17.5 9.5V6.75C17.5 5.7835 16.7165 5 15.75 5C14.7835 5 14 5.7835 14 6.75V8.5", "s"], ["M14 8.5V5.75C14 4.7835 13.2165 4 12.25 4C11.2835 4 10.5 4.7835 10.5 5.75V8", "s"], ["M10.5 8V6.75C10.5 5.7835 9.7165 5 8.75 5C7.7835 5 7 5.7835 7 6.75V12", "s"]], [["M13.435 7L7.15915 13.2759M7.15915 13.2759L4.82728 15.6077C3.92569 16.5093 3.47489 16.9601 3.23745 17.5334C3 18.1066 3 18.7441 3 20.0192V21H3.98082C5.25586 21 5.89338 21 6.46663 20.7626C7.03988 20.5251 7.49068 20.0743 8.39227 19.1727L14.2891 13.2759M7.15915 13.2759H14.2891M14.2891 13.2759L17 10.565", "s"], ["M19.2087 8.38869L20.82 10M19.2087 8.38869L20.0705 7.52682C20.363 7.23431 20.5093 7.08805 20.611 6.94529C21.1297 6.21676 21.1297 5.23953 20.611 4.511C20.5093 4.36824 20.363 4.22198 20.0705 3.92947C19.778 3.63697 19.6318 3.4907 19.489 3.38905C18.7605 2.87032 17.7832 2.87032 17.0547 3.38905C16.912 3.4907 16.7657 3.63695 16.4732 3.92947L15.6113 4.79133M19.2087 8.38869L15.6113 4.79133M14 3.18002L15.6113 4.79133", "s"]], [["M4 2V4M22 20H20M16.5 20H10C7.17157 20 5.75736 20 4.87868 19.1213C4 18.2426 4 16.8284 4 14V7.5", "s"], ["M20 22L20 12C20 8.22877 20 6.34315 18.8284 5.17158C17.6569 4 15.7712 4 12 4L2 4", "s"]], [["M5.59347 9.22474C7.83881 5.62322 8.96148 3.82246 10.4326 3.28C11.445 2.90667 12.555 2.90667 13.5674 3.28C15.0385 3.82246 16.1612 5.62322 18.4065 9.22474C20.9338 13.2785 22.1975 15.3054 21.9749 16.9779C21.8222 18.125 21.2521 19.173 20.3762 19.9163C19.0993 21 16.7328 21 12 21C7.26716 21 4.90074 21 3.62378 19.9163C2.74792 19.173 2.17775 18.125 2.02509 16.9779C1.80252 15.3054 3.06617 13.2785 5.59347 9.22474Z", "s"]]], txSpr = {};
  // each icon is drawn once per colour into a small canvas, then stamped (and squashed for the flip) every frame
  function txSprite(i, col) {
    const key = i + '-' + col; if (txSpr[key]) return txSpr[key];
    const S = 40, c = document.createElement('canvas'); c.width = c.height = S; const o = c.getContext('2d');
    o.strokeStyle = o.fillStyle = ['#0D99FF', '#EBF2FF', '#FF6E28'][col]; o.lineCap = o.lineJoin = 'round'; o.scale(S / 24, S / 24); o.lineWidth = 1.9;
    if (col === 0) { o.shadowColor = 'rgba(13,153,255,.8)'; o.shadowBlur = 3; }
    TXI[i].forEach(([d, m]) => { const p = new Path2D(d); m === 'f' ? o.fill(p) : o.stroke(p); });
    return (txSpr[key] = c);
  }
  function txTick(now) {
    const vh = innerHeight, W = innerWidth, off = reduce;
    if (txStaticFade && scrollY === txLastY && W === txLastWidth && vh === txLastHeight && sceneLayoutVersion === txLastVersion) return;
    txLastY = scrollY; txLastWidth = W; txLastHeight = vh; txLastVersion = sceneLayoutVersion;
    txCtx.setTransform(txR, 0, 0, txR, 0, 0);
    const tops = txLayers.map(o => layerTop(o.l));
    const anyTx = tops.some(top => top > .5 && top < vh);
    if (txDirty || anyTx) txCtx.clearRect(0, 0, txW, txH);
    txDirty = anyTx;
    for (const [index, o] of txLayers.entries()) {
      const top = tops[index];
      if (off || top <= -vh * .2 || top >= vh) { if (o.on) { o.l.style.clipPath = ''; o.l.style.webkitMaskImage = o.l.style.maskImage = ''; o.edges.style.display = 'none'; o.veil.style.opacity = 0; if (o.prev) o.prev.style.filter = ''; o.on = false; } continue; }
      o.on = true;
      const q = 1 - top / vh, rest = 1 - q;
      if (o.type === 'fade') {
        const rest = (top + vh * .2) / (vh * 1.2);   // 20% longer hand-over: the blend runs from first sight until the sheet is a fifth of a screen past the top
        // Apple-style hand-over: the incoming sheet's top edge is a soft gradient, so the colour of the section below it
        // runs into the new one; the band is widest as the sheet appears and closes as it settles
        const band = Math.max(1, vh * .22 * Math.pow(rest, .8)), m = `linear-gradient(to bottom,transparent 0px,rgba(0,0,0,.5) ${(band * .5).toFixed(0)}px,#000 ${band.toFixed(0)}px)`;
        o.l.style.webkitMaskImage = o.l.style.maskImage = m; o.edges.style.display = 'none';
        const v = clamp(rest * 1.15), vo = (v * v * (3 - 2 * v)).toFixed(3); if (o._vo !== vo) { o._vo = vo; o.veil.style.opacity = vo; }
        continue;
      }
      o.edges.style.display = '';
      const glowEl = o.edges.querySelector('.tx-glow'), lbl = o.edges.querySelector('.tx-lbl'), lop = Math.min(1, rest * 3, q * 6).toFixed(2);
      if (o.type === 'blades') {
        const N = 9, bw = W / N, ys = [];
        for (let j = 0; j < N; j++) { const d = Math.abs(j - (N - 1) / 2) / ((N - 1) / 2); ys.push(vh * .55 * rest * (.12 + .88 * d) * (1 + .15 * Math.sin(j * 2.1))); }
        let pts = `0px ${ys[0]}px`;
        ys.forEach((y, j) => { pts += `,${(j * bw).toFixed(1)}px ${y.toFixed(1)}px,${((j + 1) * bw).toFixed(1)}px ${y.toFixed(1)}px`; });
        pts += `,${W}px 200000px,0px 200000px`;
        o.l.style.clipPath = `polygon(${pts})`;
        const lead = Math.min(...ys); glowEl.style.top = (lead - 40) + 'px'; glowEl.style.opacity = lop; lbl.style.top = (lead - 46) + 'px'; lbl.style.left = '50%'; lbl.style.opacity = lop;
        $$('i', o.edges).forEach((e, j) => { e.style.left = (j * bw) + 'px'; e.style.width = bw + 'px'; e.style.top = ys[j] + 'px'; e.style.opacity = (Math.min(1, rest * 4)).toFixed(2); });
      } else {
        // the ragged edge reaches further and recedes on an eased curve, so the hand-off lasts longer
        const C = 12, cols = Math.ceil(W / C), band = vh * (TX_ICONS ? .62 : .4) * Math.pow(rest, TX_ICONS ? .75 : 1), edge = [];
        for (let c = 0; c < cols; c++) { const n = .55 * hsh(c, 7) + .3 * hsh(c >> 2, 11) + .15 * Math.sin(c * .18); edge.push(Math.ceil(band * (.08 + .92 * clamp(n)) / C) * C); }
        let pts = `0px ${edge[0]}px`;
        edge.forEach((y, c) => { pts += `,${c * C}px ${y}px,${(c + 1) * C}px ${y}px`; });
        pts += `,${W}px 200000px,0px 200000px`;
        o.l.style.clipPath = `polygon(${pts})`;
        const lead = Math.min(...edge); glowEl.style.top = (lead - 40) + 'px'; glowEl.style.opacity = lop; lbl.style.top = (Math.max(...edge) - 10) + 'px'; lbl.style.left = '50%'; lbl.style.opacity = lop;
        // flipping cells hovering just above the ragged edge
        const fade = Math.min(1, rest * 3);
        if (TX_ICONS) {
          // Figma's tools (Hugeicons) flip in a loose band above the edge, in three sizes:
          // mostly small, some medium, a few large ones riding higher and fainter for depth
          const G = 26, SZ = [12, 17, 24];
          for (let c = 0; c * 2 < cols; c += 1) for (let k = 1; k <= 6; k++) {
            const h = hsh(c, k * 17 + 5); if (h > .62 - k * .075) continue;
            const t = hsh(c * 3 + 1, k * 7), tier = k >= 3 && t > .86 ? 2 : t > .58 ? 1 : 0, sz = SZ[tier];
            const ec = edge[Math.min(cols - 1, c * 2)], jx = (hsh(c, k * 5) - .5) * 10, y = top + ec - k * G + (hsh(c, k) - .5) * 10; if (y < -G * 2 || y > vh) continue;
            const ph = (now / 1500 + h * 6) % 1, sc = Math.abs(Math.cos(ph * Math.PI)), col = h < .05 ? 2 : h < .16 ? 1 : 0;
            const spr = txSprite((c * 7 + k * 3) % TXI.length, col);
            txCtx.globalAlpha = (tier === 2 ? .55 : tier === 1 ? .85 : 1) * (1 - (k - 1) * .11) * fade;
            txCtx.drawImage(spr, c * G + G / 2 + jx - sz * sc / 2, y + G / 2 - sz / 2, Math.max(.01, sz * sc), sz);
          }
          txCtx.globalAlpha = 1;
          continue;
        }
        for (let c = 0; c < cols; c++) for (let k = 1; k <= 7; k++) {
          const h = hsh(c, k * 13 + 3); if (h > .5 - k * .055) continue;
          const y = top + edge[c] - k * C; if (y < -C || y > vh) continue;
          const ph = (now / 900 + h * 6) % 1, sc = Math.abs(Math.cos(ph * Math.PI)), sz = (C - 3) * (1 - k * .07);
          txCtx.fillStyle = h < .05 ? `rgba(255,110,40,${(.85 * fade).toFixed(2)})` : h < .16 ? `rgba(235,242,255,${(.85 * fade).toFixed(2)})` : `rgba(13,153,255,${((.95 - k * .1) * fade).toFixed(2)})`;
          txCtx.fillRect(c * C + C / 2 - sz * sc / 2, y + C / 2 - sz / 2, sz * sc, sz);
        }
      }
    }
  }

  /* ---- services: corner brackets, live pulse, flood buttons ---- */
  const BR = '<svg viewBox="0 0 10.5 10.5" fill="none"><path d="M0 0.5H10V10.5" stroke="currentColor"/></svg>';
  hsPanels.forEach(p => {
    ['tl', 'tr', 'bl', 'br'].forEach(c => { const b = document.createElement('span'); b.className = 'hb ' + c; b.setAttribute('aria-hidden', 'true'); b.innerHTML = BR; p.appendChild(b); });
    const chip = p.querySelector('.pillchip'); if (chip) chip.insertAdjacentHTML('afterbegin', '<span class="pd" aria-hidden="true"></span>');
  });
  $$('.hs-panel .btn, .ws-item .btn').forEach(b => b.classList.add('flood'));

  /* ---------- process: orbit dial (scroll turns it; each step clicks under the needle) ---------- */
  function railTick() {} function placeRail() {}
  (() => {
    const wrap = $('#od'), svg = $('#odSvg'), C = $('#odC'), head = $('#odHead'), STEP = 50;
    const ST = CMS('process', [{"n": "01", "t": "Discover & clarify", "wk": "DISCOVERY", "d": "Start with the user’s decision, product goals and constraints. Research what is known and where the important gaps remain.", "del": ["Research", "UX audit", "Problem framing"]}, {"n": "02", "t": "Structure & model", "wk": "STRUCTURE", "d": "Map information, user journeys, permissions and states. Agree on how the product behaves before polishing screens.", "del": ["Architecture", "User flows", "State models"]}, {"n": "03", "t": "Design & prototype", "wk": "DESIGN", "d": "Build high-fidelity interfaces and reusable Figma systems, then prototype the transitions and recovery paths.", "del": ["UI design", "Design system", "Prototypes"]}, {"n": "04", "t": "Handoff & QA", "wk": "DELIVERY", "d": "Document responsive rules, component behavior and interaction intent. Work with engineers to review the built experience.", "del": ["Specifications", "Handoff", "UI QA"]}]);
    const esc = t => t.replace(/&/g, '&amp;');
    const ease3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const arc = (r, deg) => { const a = deg * Math.PI / 180; return `M${(-Math.sin(a) * r).toFixed(1)},${(-Math.cos(a) * r).toFixed(1)} A${r},${r} 0 0,1 ${(Math.sin(a) * r).toFixed(1)},${(-Math.cos(a) * r).toFixed(1)}`; };
    let g = `<defs><path id="odRing" d="M0,-575 A575,575 0 1,1 -0.1,-575"/><path id="odLblArc" d="${arc(462, 42)}"/><linearGradient id="odG" x1="0" x2="1"><stop offset="0" stop-color="#0D99FF"/><stop offset="1" stop-color="#FF6E28"/></linearGradient></defs>`;
    const all = ST.flatMap(s => s.del).join('  ✦  ');
    g += `<g id="odOuter"><text font-family="Geist Mono" font-size="13" letter-spacing="2" fill="#6B6B76"><textPath href="#odRing" textLength="3580" lengthAdjust="spacing">${esc((all + '  ✦  ').repeat(2).toUpperCase())}</textPath></text></g><g id="odRot">`;
    for (let a = 0; a < 360; a += 2) { const big = a % 10 === 0, r1 = 540, r2 = big ? 512 : 526, rad = (a - 90) * Math.PI / 180; g += `<line x1="${(Math.cos(rad) * r1).toFixed(1)}" y1="${(Math.sin(rad) * r1).toFixed(1)}" x2="${(Math.cos(rad) * r2).toFixed(1)}" y2="${(Math.sin(rad) * r2).toFixed(1)}" stroke="rgba(255,255,255,${big ? .35 : .14})" stroke-width="${big ? 1.6 : 1}"/>`; }
    // step names follow the curve of the dial
    ST.forEach((s, k) => { g += `<g transform="rotate(${k * STEP})"><text class="od-lbl" font-family="Manrope" font-weight="800" font-size="38" letter-spacing="-1" fill="#3A3A44"><textPath href="#odLblArc" startOffset="50%" text-anchor="middle">${esc(s.t)}</textPath></text><circle cx="0" cy="-540" r="6" class="odd" fill="#08080B" stroke="rgba(255,255,255,.5)"/></g>`; });
    g += '</g><circle r="400" fill="none" stroke="rgba(255,255,255,.08)" stroke-dasharray="2 10" id="odInner"/><path id="odArc" fill="none" stroke="url(#odG)" stroke-width="3" stroke-linecap="round"/>';
    svg.innerHTML = g;
    const rot = $('#odRot', svg), outer = $('#odOuter', svg), inner = $('#odInner', svg), labels = $$('.od-lbl', svg), dots = $$('.odd', svg), arcP = $('#odArc', svg);
    const place = () => { const v = ((600 - 400) * $('#odDial').offsetWidth / 1200) + 'px'; C.style.setProperty('--below', v); head.style.setProperty('--below', v); };
    place(); addEventListener('resize', place);
    function scr(el, v) {
      if (reduce) { el.textContent = v; return; }
      const t0 = performance.now();
      (function f(now) { const q = clamp((now - t0) / 600); el.textContent = Array.from(v).map((ch, i) => /\d/.test(ch) && q < (i + 1) / (v.length + 1) + .3 ? (Math.random() * 10) | 0 : ch).join(''); if (q < 1) requestAnimationFrame(f); else el.textContent = v; })(t0);
    }
    let a = 0, cur = -1, processVisible = false;
    new IntersectionObserver(([entry]) => { processVisible = entry.isIntersecting && entry.intersectionRect.height > 0 && entry.intersectionRect.width > 0; }, { threshold: [0, 0.000001] }).observe(wrap);
    function setStep(k) {
      cur = k; const s = ST[k];
      C.innerHTML = `<span class="acc-n" id="odN">${s.n}</span><p>${s.d}</p><div class="chips">${s.del.map((d, j) => `<span class="pillchip" style="animation-delay:${250 + j * 80}ms">${d}</span>`).join('')}</div>`;
      scr($('#odN'), s.n); $('#odWk').textContent = s.wk;
      labels.forEach((l, j) => l.setAttribute('fill', j === k ? '#F4F4F2' : j < k ? '#6B6B76' : '#3A3A44'));
      dots.forEach((d, j) => { d.setAttribute('fill', j <= k ? '#0D99FF' : '#08080B'); d.setAttribute('stroke', j <= k ? '#fff' : 'rgba(255,255,255,.5)'); });
    }
    (function loop(now) {
      requestAnimationFrame(loop);
      if (!processVisible || document.hidden) return;
      const r = wrap.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const p = clamp(-r.top / (wrap.offsetHeight - innerHeight)), s = p * 3;
      // the title steps aside once the dial starts turning
      head.classList.toggle('gone', p > .04); wrap.classList.toggle('started', p > .04); $('.od-hint').style.opacity = p > .04 ? 0 : 1;
      const A = Math.floor(s), loc = s - A, snapped = A + ease3(clamp((loc - .45) / .55));
      a = lerp(a, -Math.min(3, snapped) * STEP, reduce ? 1 : .09);
      rot.setAttribute('transform', `rotate(${a.toFixed(3)})`);
      outer.setAttribute('transform', `rotate(${(-a * .6 + now / 400).toFixed(3)})`);
      inner.setAttribute('transform', `rotate(${(now / 120).toFixed(2)})`);
      const k = clamp(Math.round(-a / STEP), 0, 3); if (k !== cur) setStep(k);
      const span = Math.max(.01, -a), r0 = 548, a0 = (-90 - span) * Math.PI / 180, a1 = -Math.PI / 2;
      arcP.setAttribute('d', `M${Math.cos(a0) * r0},${Math.sin(a0) * r0} A${r0},${r0} 0 0,1 ${Math.cos(a1) * r0},${Math.sin(a1) * r0}`);
    })(performance.now());
  })();

  /* ---------- credentials: a horizontal auto-layout row; swipe, drag, or use the arrows ---------- */
  (() => {
    const tq = $('#tq'), trk = $('#tqTrk'), pv = $('#tqPv'), nx = $('#tqNx'); if (!tq) return;
    const Q = CMS('testimonials', [{"n": "Product Designer", "r": "Uxcel · December 2024", "q": "Product design certification covering practical design skills.", "img": "/workspace-home/assets/credential.svg", "url": "https://app.uxcel.com/certificates/XSXW99G6EE2R"}, {"n": "UX Researcher", "r": "Uxcel · December 2024", "q": "Research methods that help clarify product decisions.", "img": "/workspace-home/assets/credential.svg", "url": "https://app.uxcel.com/certificates/LSF8UPX6EGN5"}, {"n": "UI Designer", "r": "Uxcel · January 2025", "q": "Interface design, visual hierarchy and reusable patterns.", "img": "/workspace-home/assets/credential.svg", "url": "https://app.uxcel.com/certificates/I4YTY0556KCY"}, {"n": "UX Designer", "r": "Uxcel · December 2024", "q": "User experience foundations and interaction design.", "img": "/workspace-home/assets/credential.svg", "url": "https://app.uxcel.com/certificates/DKNOJSV20WQ7"}, {"n": "UX Writer", "r": "Uxcel · January 2025", "q": "Clear language for decisions, feedback and recovery.", "img": "/workspace-home/assets/credential.svg", "url": "https://app.uxcel.com/certificates/S9YU2TUDMMT1"}, {"n": "Google UX Design", "r": "Google / Coursera", "q": "Google UX Design Professional Certificate, as listed in my résumé.", "img": "/workspace-home/assets/credential.svg", "url": "/workspace-home/assets/resume.pdf"}]);
    const img = id => /^(https?:)?\/\/|^\/|^uploads\//.test(id) ? id : `https://images.unsplash.com/photo-${id}?w=96&h=96&q=80&fit=crop&crop=faces`;
    trk.innerHTML = Q.map((q, k) => `<div class="tq-c${q.badge ? ' tq-award' : ''}" role="listitem" style="transition-delay:${k * 90}ms">${q.badge ? `<span class="tq-badge"><img src="${img(q.img)}" alt="${q.badgeAlt}" width="440" height="440" loading="lazy" decoding="async"></span>` : '<span class="mono tq-proof-label">Learning & practice</span>'}<div class="tq-who"><span><b><a href="${q.url}" target="_blank" rel="noopener">${q.n} ↗</a></b><span>${q.r}</span></span></div><p class="tq-summary">${q.q}</p></div>`).join('');
    [pv, nx].forEach(b => { b._fr = b.querySelector('svg.fr'); chSize(b); chRO.observe(b); });
    new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { tq.classList.add('in'); o.disconnect(); } }), { threshold: .25 }).observe(tq);
    // once the entrance has played, hover and scroll should feel instant
    trk.addEventListener('transitionend', e => { if (e.propertyName === 'transform') e.target.style.transitionDelay = '0ms'; });
    const step = () => { const c = trk.querySelector('.tq-c'); return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(trk).columnGap || 24) : 400; };
    const ends = () => { const max = trk.scrollWidth - trk.clientWidth - 2; pv.disabled = trk.scrollLeft <= 2; nx.disabled = trk.scrollLeft >= max; };
    pv.addEventListener('click', () => trk.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
    nx.addEventListener('click', () => trk.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
    trk.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); ends();
    // mouse drag (touch and trackpads already scroll natively)
    let sx = 0, sl = 0, dragging = false, moved = false;
    trk.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; dragging = true; moved = false; sx = e.clientX; sl = trk.scrollLeft; });
    addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - sx; if (!moved && Math.abs(dx) < 4) return; if (!moved) { moved = true; trk.classList.add('drag'); } trk.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { if (!dragging) return; dragging = false; if (moved) { const x = trk.scrollLeft; trk.classList.remove('drag'); trk.scrollLeft = x; } });
    trk.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    trk.addEventListener('dragstart', e => e.preventDefault());
    const credSection = tq.closest('section');
    const loadCred = () => import('/workspace-home/credentials-scroll.js').then(({ initCredentialScroll }) => {
      initCredentialScroll(credSection, credSection.querySelector('.tv'), trk, credSection.querySelector('.hold-sp'));
    }).catch(() => { /* Native swipe, keyboard and arrow controls remain available. */ });
    if ('IntersectionObserver' in window && credSection) {
      const credIO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { credIO.disconnect(); loadCred(); } }, { rootMargin: '900px 0px' });
      credIO.observe(credSection);
    } else loadCred();
  })();

  /* ---------- copy email (used by the contact palette) ---------- */
  const toast = $('#toast'); let toT;
  const say = m => { toast.textContent = m; toast.classList.add('on'); clearTimeout(toT); toT = setTimeout(() => toast.classList.remove('on'), 2200); };
  const copyEmail = () => { const ok = () => say('Email copied. Talk soon!'), fail = () => say(CMSV('contact.email', 'hinischalsubba@gmail.com')); try { navigator.clipboard.writeText(CMSV('contact.email', 'hinischalsubba@gmail.com')).then(ok, fail); } catch (e) { fail(); } };

  await workspaceYield();

  /* ---------- contact: a Figma file bar; a cursor clicks Share and the invite dialog opens ---------- */
  (() => {
    const sec = $('#contact'), cp = $('#cp'), stage = $('#shStage'), dlg = $('#sh'), share = $('#shShare'), cur = $('#shCur');
    const em = $('#shEm'), rb = $('#shRb'), menu = $('#shMenu'), opts = $$('.sh-opt', menu), msg = $('#shMsg'), cnt = $('#shCnt'), go = $('#shGo'), hr = $('#shHr'), st = $('#shSt');
    const EMAIL = CMSV('contact.email', 'hinischalsubba@gmail.com');
    let role = 'can edit', opened = false, waveT = -1e9, wx = 0, wy = 0;
    const mv = (x, y) => { cur.style.transform = `translate(${x}px,${y}px)`; };
    function open(animate) {
      if (opened) return; opened = true;
      const sb = stage.getBoundingClientRect(), b = share.getBoundingClientRect(), tx = (b.left - sb.left + b.width * .45) / ZK(), ty = (b.top - sb.top + b.height * .4) / ZK();
      const pop = () => { share.classList.add('press'); setTimeout(() => share.classList.remove('press'), 180); stage.classList.add('open'); waveT = performance.now(); const sr = sec.getBoundingClientRect(); wx = b.left + b.width / 2 - sr.left; wy = b.top + b.height / 2 - sr.top; };
      if (!animate || reduce) { pop(); return; }
      mv(-40, 90); cur.classList.add('on');
      setTimeout(() => mv(tx, ty), 60);
      setTimeout(pop, 1250);
      // the cursor drifts to the message box, then leaves the stage to the visitor
      setTimeout(() => { const m = em.getBoundingClientRect(); mv((m.left - sb.left) / ZK() + 40, (m.top - sb.top) / ZK() + 14); }, 1700);
      setTimeout(() => cur.classList.remove('on'), 3000);
    }
    new IntersectionObserver(([e]) => { if (e.isIntersecting) open(true); }, { threshold: .4 }).observe(stage);
    stage.addEventListener('pointerenter', () => cur.classList.remove('on'));
    // role menu (Figma's permission dropdown, reworded as the kind of help)
    const menuSet = v => { menu.classList.toggle('on', v); rb.setAttribute('aria-expanded', v); if (v) (menu.querySelector('.on') || opts[0]).focus(); };
    rb.addEventListener('click', e => { e.stopPropagation(); menuSet(!menu.classList.contains('on')); });
    opts.forEach(o => o.addEventListener('click', () => { opts.forEach(x => { x.classList.toggle('on', x === o); x.setAttribute('aria-selected', String(x === o)); }); role = o.dataset.l; $('#shRl').textContent = role; if (!hr.classList.contains('sent')) st.textContent = role; menuSet(false); rb.focus(); }));
    menu.addEventListener('keydown', e => { const i = opts.indexOf(document.activeElement); if (e.key === 'ArrowDown') { opts[(i + 1) % opts.length].focus(); e.preventDefault(); } else if (e.key === 'ArrowUp') { opts[(i - 1 + opts.length) % opts.length].focus(); e.preventDefault(); } else if (e.key === 'Escape') { menuSet(false); rb.focus(); } });
    document.addEventListener('click', e => { if (!e.target.closest('.sh-role')) menuSet(false); });
    // general access, like Figma's link settings
    let access = 'Direct collaboration';
    const gb = $('#shGb'), gm = $('#shGm'), gopts = $$('.sh-opt', gm), GI = {"invited": "<svg class=\"hi\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M12 14.5V17.5M13 14.5C13 15.0523 12.5523 15.5 12 15.5C11.4477 15.5 11 15.0523 11 14.5C11 13.9477 11.4477 13.5 12 13.5C12.5523 13.5 13 13.9477 13 14.5Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M16.5 9V6.5C16.5 4.01472 14.4853 2 12 2C9.51471 2 7.49999 4.01472 7.49999 6.5V9\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M4.2678 18.8447C4.49268 20.515 5.87612 21.8235 7.55965 21.9009C8.97627 21.966 10.4153 22 12 22C13.5847 22 15.0237 21.966 16.4403 21.9009C18.1239 21.8235 19.5073 20.515 19.7322 18.8447C19.8789 17.7547 20 16.6376 20 15.5C20 14.3624 19.8789 13.2453 19.7322 12.1553C19.5073 10.485 18.1239 9.17649 16.4403 9.09909C15.0237 9.03397 13.5847 9 12 9C10.4153 9 8.97627 9.03397 7.55965 9.09909C5.87612 9.17649 4.49268 10.485 4.2678 12.1553C4.12104 13.2453 3.99999 14.3624 3.99999 15.5C3.99999 16.6376 4.12104 17.7547 4.2678 18.8447Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/></svg>", "link": "<svg class=\"hi\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M9.14339 10.691L9.35031 10.4841C11.329 8.50532 14.5372 8.50532 16.5159 10.4841C18.4947 12.4628 18.4947 15.671 16.5159 17.6497L13.6497 20.5159C11.671 22.4947 8.46279 22.4947 6.48405 20.5159C4.50532 18.5372 4.50532 15.329 6.48405 13.3503L6.9484 12.886\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-width=\"1.5\"/><path d=\"M17.0516 11.114L17.5159 10.6497C19.4947 8.67095 19.4947 5.46279 17.5159 3.48405C15.5372 1.50532 12.329 1.50532 10.3503 3.48405L7.48405 6.35031C5.50532 8.32904 5.50532 11.5372 7.48405 13.5159C9.46279 15.4947 12.671 15.4947 14.6497 13.5159L14.8566 13.309\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-width=\"1.5\"/></svg>", "password": "<svg class=\"hi\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M9.5 15.25V15.75M10 15.5C10 15.7761 9.77614 16 9.5 16C9.22386 16 9 15.7761 9 15.5C9 15.2239 9.22386 15 9.5 15C9.77614 15 10 15.2239 10 15.5Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M14.5 15.25V15.75M15 15.5C15 15.7761 14.7761 16 14.5 16C14.2239 16 14 15.7761 14 15.5C14 15.2239 14.2239 15 14.5 15C14.7761 15 15 15.2239 15 15.5Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M16.5 9V6.5C16.5 4.01472 14.4853 2 12 2C9.51472 2 7.5 4.01472 7.5 6.5V9\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M4.26781 18.8447C4.49269 20.515 5.87613 21.8235 7.55966 21.9009C8.97627 21.966 10.4153 22 12 22C13.5847 22 15.0237 21.966 16.4403 21.9009C18.1239 21.8235 19.5073 20.515 19.7322 18.8447C19.879 17.7547 20 16.6376 20 15.5C20 14.3624 19.879 13.2453 19.7322 12.1553C19.5073 10.485 18.1239 9.17649 16.4403 9.09909C15.0237 9.03397 13.5847 9 12 9C10.4153 9 8.97627 9.03397 7.55966 9.09909C5.87613 9.17649 4.49269 10.485 4.26781 12.1553C4.12104 13.2453 4 14.3624 4 15.5C4 16.6376 4.12104 17.7547 4.26781 18.8447Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/></svg>"};
    const gSet = v => { gm.classList.toggle('on', v); gb.setAttribute('aria-expanded', v); if (v) (gm.querySelector('.on') || gopts[0]).focus(); };
    gb.addEventListener('click', e => { e.stopPropagation(); menuSet(false); gSet(!gm.classList.contains('on')); });
    gopts.forEach(o => o.addEventListener('click', () => { gopts.forEach(x => { x.classList.toggle('on', x === o); x.setAttribute('aria-selected', String(x === o)); }); access = o.dataset.l; $('#shGl').textContent = access; $('#shGd').textContent = $('em', o).textContent; $('#shGi').innerHTML = GI[o.dataset.g]; gSet(false); gb.focus(); }));
    gm.addEventListener('keydown', e => { const i = gopts.indexOf(document.activeElement); if (e.key === 'ArrowDown') { gopts[(i + 1) % gopts.length].focus(); e.preventDefault(); } else if (e.key === 'ArrowUp') { gopts[(i - 1 + gopts.length) % gopts.length].focus(); e.preventDefault(); } else if (e.key === 'Escape') { gSet(false); gb.focus(); } });
    document.addEventListener('click', e => { if (!e.target.closest('.sh-gr')) gSet(false); });
    rb.addEventListener('click', () => gSet(false));
    // "Share this file with …" flips through who it is for, bottom to top
    const fl = $$('#shFl span'); let fi = 0;
    if (!reduce) setInterval(() => { const a = fl[fi]; fi = (fi + 1) % fl.length; const b = fl[fi]; a.classList.remove('on'); a.classList.add('out'); b.classList.remove('out'); b.classList.add('on'); setTimeout(() => a.classList.remove('out'), 600); }, 2200);
    // the visitor's own email fills their row in "Who has access"
    em.addEventListener('input', () => { const v = em.value.trim(); $('#shYe').textContent = v || 'your email'; $('#shYa').textContent = (v[0] || 'Y').toUpperCase(); em.parentElement.classList.remove('err'); });
    em.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); msg.focus(); } });
    msg.addEventListener('input', () => { cnt.textContent = `${msg.value.length} / 600`; msg.parentElement.classList.remove('err'); });
    // a project built in Project scope arrives here: file name, an "attached" card and a first line for the message
    let project = null, autoMsg = '';
    const att = $('#shAtt'), fn = $('#shFn');
    const setProject = p => {
      project = p;
      if (!p) { att.hidden = true; fn.textContent = 'Your next product'; fn.classList.remove('new'); if (msg.value === autoMsg) { msg.value = ''; cnt.textContent = '0 / 600'; } autoMsg = ''; return; }
      fn.textContent = p.name; fn.classList.add('new');
      $('#shAttL').innerHTML = p.items.map(x => `<span>${x.sh} · ${x.price}</span>`).join('');
      $('#shAttS').innerHTML = `Estimate <b>${p.total}</b> · ${p.weeks}`;
      att.hidden = false; att.classList.remove('in'); void att.offsetWidth; att.classList.add('in');
      if (!msg.value.trim() || msg.value === autoMsg) { autoMsg = `Hi Nischhal, I’d like to work with you on ${p.items.map(x => x.n).join(' + ')}.\n\nAbout my project: `; msg.value = autoMsg; cnt.textContent = `${msg.value.length} / 600`; }
    };
    $('#shAttX').addEventListener('click', () => { setProject(null); document.dispatchEvent(new CustomEvent('hr:unshare')); });
    document.addEventListener('hr:project', e => { open(false); cur.classList.remove('on'); setProject(e.detail); });
    // Share submits through the same delivery and verification contract as the contact page.
    let deliveryModule, verification;
    const prepareDelivery = () => {
      if (!deliveryModule) deliveryModule = import('/src/scripts/features/forms/contact-form.js');
      if (!verification) verification = deliveryModule.then(m => m.initializeTurnstile(dlg));
      return verification;
    };
    em.addEventListener('focus', prepareDelivery, { once: true });
    go.addEventListener('click', async () => {
      if (go.disabled) return;
      const body = msg.value.trim(), mail = em.value.trim();
      const shake = el => { el.classList.remove('err'); void el.offsetWidth; el.classList.add('err'); };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { shake(em.parentElement); em.focus(); say('Add your email so I can reply'); return; }
      if (body.length < 20 || body === autoMsg.trim()) { shake(msg.parentElement); msg.focus(); say('Add at least 20 characters about your project'); return; }
      const label = go.querySelector('span:not(.ic2):not(.chbtn-label)') || go.querySelector('.chbtn-label');
      const original = label?.textContent;
      go.disabled = true; dlg.setAttribute('aria-busy', 'true'); st.textContent = 'Sending…';
      try {
        const state = await prepareDelivery();
        const token = dlg.querySelector('[name="cf-turnstile-response"]')?.value;
        if (state.ready && !token) throw new Error('Complete the anti-spam check, then send again.');
        const payload = new FormData();
        payload.set('form_kind', 'brief'); payload.set('email', mail);
        payload.set('need', project ? project.items.map(x => x.n).join(' + ') : 'Product design inquiry');
        payload.set('timeline', project ? project.weeks : 'Not specified');
        const extra = project ? `\n\nServices: ${project.items.map(x => x.n).join(', ')}\nEstimate: ${project.total} · ${project.weeks}` : '';
        payload.set('message', `${body}${extra}\n\nRequested access: ${role}\nCollaboration: ${access}`);
        payload.set('_honey', $('#shHp').value);
        if (token) payload.set('cf-turnstile-response', token);
        const mod = await deliveryModule;
        const { response, result, transport } = await mod.sendContact(payload, { firstParty: Boolean(state.ready && token), signal: AbortSignal.timeout(20000) });
        if (!response.ok) throw new Error(result.message || 'Your message could not be sent. Please try again.');
        hr.classList.add('sent'); st.textContent = 'Message sent'; say('Sent! I’ll reply within 1–2 working days');
        if (result.accepted === true || (transport === 'fallback' && (result.success === true || result.success === 'true'))) mod.recordContactSuccess(transport);
        msg.value = ''; cnt.textContent = '0 / 600';
        if (state.widgetId !== null && window.turnstile) window.turnstile.reset(state.widgetId);
      } catch (error) {
        hr.classList.remove('sent'); st.textContent = 'Not sent · please retry';
        say(error.name === 'TimeoutError' ? 'Sending timed out. Your message is still here.' : error.message);
      } finally {
        go.disabled = false; dlg.removeAttribute('aria-busy');
        if (label && original) label.textContent = original;
      }
    });
    $('#shCopy').addEventListener('click', copyEmail);
    // ⌘K / Ctrl+K: jump here and start typing
    addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (lenis) lenis.scrollTo(navigationTop(sec), { duration: 1.2 }); else scrollTo({ top: navigationTop(sec), behavior: reduce ? 'auto' : 'smooth' }); setTimeout(() => { open(false); em.focus({ preventScroll: true }); }, 1300); }
    });
    // spotlight inside the dialog
    let mx = -1e4, my = -1e4;
    dlg.addEventListener('pointermove', e => { const b = dlg.getBoundingClientRect(); dlg.style.setProperty('--mx', (e.clientX - b.left) / ZK() + 'px'); dlg.style.setProperty('--my', (e.clientY - b.top) / ZK() + 'px'); });
    dlg.addEventListener('pointerleave', () => dlg.style.setProperty('--my', '-40%'));
    sec.addEventListener('pointermove', e => { const r = sec.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    sec.addEventListener('pointerleave', () => { mx = my = -1e4; });
    // the dot field: dim everywhere, lit under the cursor, with a ring wave when the dialog opens or an invite goes out
    const cv = $('#cpDots'), ctx = cv.getContext('2d'); let W = 0, H = 0, d = 1;
    let base = null, contactVisible = false;
    new IntersectionObserver(([entry]) => { contactVisible = entry.isIntersecting && entry.intersectionRect.height > 0 && entry.intersectionRect.width > 0; }, { threshold: [0, 0.000001] }).observe(sec);
    const size = () => { d = RS(); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; base = null; };
    // the resting grid is drawn once into an offscreen canvas; each frame stamps it and redraws only the live cells
    const drawBase = (cx, cy) => { base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; const b = base.getContext('2d'); b.setTransform(d, 0, 0, d, 0, 0); const G = 22;
      for (let y = G / 2; y < H; y += G) for (let x = G / 2; x < W; x += G) { const dist = Math.hypot(x - cx, y - cy), a = .04 + .05 * clamp(1 - dist / 800); b.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`; b.fillRect(x - .7, y - .7, 1.4, 1.4); } base.cx = cx; base.cy = cy; };
    size(); addEventListener('resize', size); new ResizeObserver(size).observe(sec);
    (function loop(now) {
      requestAnimationFrame(loop);
      if (!contactVisible || document.hidden) return;
      const r = sec.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      const cx = wx || W / 2, cy = wy || H * .45, G = 22, R = (now - waveT) * .9;
      if (!base || Math.abs(base.cx - cx) > 40 || Math.abs(base.cy - cy) > 40) drawBase(cx, cy);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); ctx.setTransform(d, 0, 0, d, 0, 0);
      const waveOn = !reduce && R < Math.hypot(W, H) + 200;
      for (let y = G / 2; y < H; y += G) { const nearM = Math.abs(y - my) < 270; if (!nearM && !waveOn) continue;
        for (let x = G / 2; x < W; x += G) { if (!(nearM && Math.abs(x - mx) < 270) && !(waveOn && Math.abs(Math.hypot(x - cx, y - cy) - R) < 130)) continue;
        const dist = Math.hypot(x - cx, y - cy), w = reduce ? 0 : Math.exp(-((dist - R) ** 2) / 1800), md = Math.hypot(x - mx, y - my), sp = clamp(1 - md / 260) ** 2, base0 = .04 + .05 * clamp(1 - dist / 800), base1 = base0 + sp * .35;
        if (w < .01 && sp < .01) continue;
        const a = base1 + w * .8, sz = 1.4 + w * 2.6 + sp * 1.2;
        ctx.fillStyle = w > .2 ? `rgba(${Math.round(13 + w * 140)},${Math.round(153 + w * 60)},255,${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      } }
    })(0);
  })();

  /* ---------- project scope: drag services from Assets into "Your project"; the Inspector shows what each one includes ---------- */
  (() => {
    const ed = $('#prEd'); if (!ed) return;
    const prField = diode($('#prPx'), { target: $('#prPx').parentElement });
    const IC = {pen: '<svg class="hi" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M16.4215 7C16.6828 5.81796 17.5116 3.8044 16.5398 2.73202C15.8765 2 14.6288 2 12.1335 2L11.8665 2C9.37118 2 8.12353 2 7.46018 2.73202C6.4884 3.80441 7.31722 5.81796 7.57854 7" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M18.0068 14.6526L13.7868 20.3584C12.9774 21.4528 12.5726 22 12 22C11.4274 22 11.0227 21.4528 10.2132 20.3584L5.99325 14.6526C5.31656 13.7377 4.97821 13.2802 5.00109 12.7927C5.02396 12.3052 5.47593 11.7946 6.37986 10.7732C7.25108 9.78884 7.57854 8.76948 7.57854 7.00045L16.4215 7C16.4215 8.76902 16.7493 9.78857 17.6203 10.7731C18.5242 11.7947 18.9761 12.3054 18.9989 12.7929C19.0217 13.2803 18.6834 13.7377 18.0068 14.6526Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M13.5 14C13.0587 14.318 12.5464 14.5 12 14.5M12 14.5C11.4536 14.5 10.9413 14.318 10.5 14M12 14.5L12 22" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"/></svg>',web: '<svg class="hi" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 21H16M14 21C13.1716 21 12.5 20.3284 12.5 19.5V17L12 17M14 21H10M10 21H8M10 21C10.8284 21 11.5 20.3284 11.5 19.5V17L12 17M12 17V21" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M16 3H8C5.17157 3 3.75736 3 2.87868 3.87868C2 4.75736 2 6.17157 2 9V11C2 13.8284 2 15.2426 2.87868 16.1213C3.75736 17 5.17157 17 8 17H16C18.8284 17 20.2426 17 21.1213 16.1213C22 15.2426 22 13.8284 22 11V9C22 6.17157 22 4.75736 21.1213 3.87868C20.2426 3 18.8284 3 16 3Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg>',mob: '<svg class="hi" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M13.5 2H10.5C8.14298 2 6.96447 2 6.23223 2.73223C5.5 3.46447 5.5 4.64298 5.5 7V17C5.5 19.357 5.5 20.5355 6.23223 21.2678C6.96447 22 8.14298 22 10.5 22H13.5C15.857 22 17.0355 22 17.7678 21.2678C18.5 20.5355 18.5 19.357 18.5 17V7C18.5 4.64298 18.5 3.46447 17.7678 2.73223C17.0355 2 15.857 2 13.5 2Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M12.125 19H12M12.25 19C12.25 19.1381 12.1381 19.25 12 19.25C11.8619 19.25 11.75 19.1381 11.75 19C11.75 18.8619 11.8619 18.75 12 18.75C12.1381 18.75 12.25 18.8619 12.25 19Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg>',tpl: '<svg class="hi" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28248 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28248 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M2.5 9L21.5 9" stroke="currentColor" stroke-width="1.5"/><path d="M8 21.5L8 9" stroke="currentColor" stroke-width="1.5"/></svg>'}, GRIP = '<svg class="hi pr-grip" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M16 6C16 6.55228 15.5523 7 15 7C14.4477 7 14 6.55228 14 6C14 5.44772 14.4477 5 15 5C15.5523 5 16 5.44772 16 6Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M10 6C10 6.55228 9.55228 7 9 7C8.44772 7 8 6.55228 8 6C8 5.44772 8.44772 5 9 5C9.55228 5 10 5.44772 10 6Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M16 18C16 18.5523 15.5523 19 15 19C14.4477 19 14 18.5523 14 18C14 17.4477 14.4477 17 15 17C15.5523 17 16 17.4477 16 18Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M16 12C16 12.5523 15.5523 13 15 13C14.4477 13 14 12.5523 14 12C14 11.4477 14.4477 11 15 11C15.5523 11 16 11.4477 16 12Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M10 18C10 18.5523 9.55228 19 9 19C8.44772 19 8 18.5523 8 18C8 17.4477 8.44772 17 9 17C9.55228 17 10 17.4477 10 18Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M10 12C10 12.5523 9.55228 13 9 13C8.44772 13 8 12.5523 8 12C8 11.4477 8.44772 11 9 11C9.55228 11 10 11.4477 10 12Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg>', XI = '<svg class="hi" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18.9991 19L5 5.00098" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path d="M19 5L5.00092 18.999" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg>', CUR = '<svg class="hi" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9.80282 4.62973L15.8364 6.99069C19.3164 8.35243 21.0564 9.03329 20.9987 10.1133C20.941 11.1934 19.1251 11.6886 15.4933 12.6791C14.412 12.974 13.8713 13.1215 13.4964 13.4963C13.1215 13.8712 12.9741 14.4119 12.6791 15.4933C11.6887 19.125 11.1934 20.9409 10.1134 20.9986C9.03335 21.0563 8.35249 19.3163 6.99075 15.8363L4.62979 9.80276C3.20411 6.15934 2.49127 4.33764 3.41448 3.41442C4.3377 2.49121 6.15941 3.20405 9.80282 4.62973Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5"/></svg>';
    // starting prices and scope (edit here)
    const S = CMS('pricing', [{"n": "Product Strategy & UX", "sh": "Product UX", "p": 0, "w": [0, 0], "ic": "pen", "k": "#0D99FF", "out": "Flows + prototype", "best": "Discovery, information architecture and journeys for products with complex rules, permissions and states.", "inc": ["Research", "Flows", "Architecture", "State models", "Scope agreed after discovery", "Implementation-ready handoff"], "tags": ["Research", "Flows", "Architecture", "State models"]}, {"n": "Web & Enterprise UI", "sh": "Web & SaaS", "p": 0, "w": [0, 0], "ic": "web", "k": "#7B4DFF", "out": "Responsive UI + handoff", "best": "Responsive SaaS, operational dashboards and product websites with clear hierarchy and purposeful interaction.", "inc": ["SaaS", "Dashboards", "Responsive", "Prototypes", "Scope agreed after discovery", "Implementation-ready handoff"], "tags": ["SaaS", "Dashboards", "Responsive", "Prototypes"]}, {"n": "Native Mobile Design", "sh": "Mobile Apps", "p": 0, "w": [0, 0], "ic": "mob", "k": "#0ACF83", "out": "App UI + prototype", "best": "iOS and Android experiences, including booking, messaging, wallet review and recovery journeys.", "inc": ["iOS", "Android", "User journeys", "Recovery", "Scope agreed after discovery", "Implementation-ready handoff"], "tags": ["iOS", "Android", "User journeys", "Recovery"]}, {"n": "Design Systems & QA", "sh": "Design Systems", "p": 0, "w": [0, 0], "ic": "tpl", "k": "#FF6E28", "out": "Components + tokens", "best": "Reusable components, variables, tokens and explicit handoff rules that stay useful through implementation.", "inc": ["Figma", "Tokens", "Components", "Design QA", "Scope agreed after discovery", "Implementation-ready handoff"], "tags": ["Figma", "Tokens", "Components", "Design QA"]}]);
    const money = v => 'Custom quote';
    const wk = s => `Scope-dependent`;
    const lib = $('#prLib'), drop = $('#prDrop'), ins = $('#prIns'), slot = $('.pr-slot', drop), tot = $('#prTot'), goB = $('#prGo');
    const added = []; let sel = null, touched = false;
    const roll = to => { tot.textContent = added.length ? 'Custom quote' : 'Select a service'; tot.dataset.v = to; return;  if (reduce) { tot.textContent = money(to); tot.dataset.v = to; return; } const from = +(tot.dataset.v || 0), t0 = performance.now(); tot.dataset.v = to; (function f(n) { const k = Math.min(1, (n - t0) / 650), e = 1 - Math.pow(1 - k, 3); tot.textContent = money(from + (to - from) * e); if (k < 1) requestAnimationFrame(f); })(t0); };
    lib.innerHTML = S.map((s, i) => `<div class="pr-c" data-i="${i}" style="--k:${s.k}" role="button" tabindex="0" aria-describedby="prHint"><span class="pr-th">${IC[s.ic]}</span><span class="pr-tx"><b>${s.sh}</b><small>${money(s.p)} · Scope-dependent</small><small>${s.inc.length} deliverables</small></span><span class="pr-plus" aria-hidden="true">+</span></div>`).join('');
    const cards = $$('.pr-c', lib);
    const inspect = (i, anim) => { sel = i;
      if (i == null) { ins.innerHTML = `<h3 class="pr-h"><b>Inspector</b><span>Nothing selected</span></h3><div class="pr-none"><span class="pr-ni">${CUR}</span><b>Select a service</b><p>Click any service in Assets to see what’s included, the timeline and what you receive.</p><ol class="pr-steps"><li><em>01</em>Drag services into your project</li><li><em>02</em>Check what each one includes</li><li><em>03</em>Share it with Nischhal for a scoping discussion</li></ol></div>`; cards.forEach(c => c.classList.remove('pr-on')); return; }
      const s = S[i], on = added.includes(i);
      ins.innerHTML = `<h3 class="pr-h"><b>Inspector</b><span>${on ? '◇ In your project' : '❖ Component'}</span></h3><div class="pr-card${anim ? ' fi' : ''}"><div class="ttl2"><span class="pr-th" style="--k:${s.k}">${IC[s.ic]}</span><b>${s.n}</b></div>
        <div class="pr-k"><span>Scope</span><b class="pr-big">${money(s.p)}</b></div>
        <div class="pr-meta"><div><span>Timeline</span><b>${wk(s)}</b></div><div><span>You receive</span><b>${s.out}</b></div></div>
        <span class="pr-sub inc">What’s included</span><ul class="pr-ul">${s.inc.map(x => `<li>${x}</li>`).join('')}</ul>
        <span class="pr-sub">Best for</span><p class="pr-bf">${s.best}</p>
        <button type="button" class="pr-add${on ? ' on' : ''}" id="prTog">${on ? 'Remove from project' : '+ Add to project'}</button></div>`;
      $('#prTog').onclick = () => { touched = true; on ? remove(i) : add(i); };
      cards.forEach(c => c.classList.toggle('pr-on', +c.dataset.i === i));
      $$('.pr-i', drop).forEach(c => c.classList.toggle('pr-on', +c.dataset.i === i)); };
    const weeks = () => 'Agreed together';
    const update = () => {
      $('#prEmpty').style.display = added.length ? 'none' : '';
      roll(added.reduce((t, i) => t + S[i].p, 0));
      $('#prWk').textContent = added.length ? weeks() : '—';
      $('#prCnt').textContent = added.length ? `· ${added.length} service${added.length > 1 ? 's' : ''}` : '';
      $('#prFile').textContent = added.length ? `Your project (${added.length})` : 'Your project';
      goB.disabled = !added.length;
      cards.forEach(c => c.classList.toggle('used', added.includes(+c.dataset.i)));
      inspect(sel);
    };
    const add = i => { if (added.includes(i)) { inspect(i, true); return null; } added.push(i); const s = S[i];
      { const b = $('#prPx').getBoundingClientRect(), d0 = drop.getBoundingClientRect(); prField.ripple(d0.left - b.left + d0.width / 2, d0.top - b.top + d0.height / 2); }
      slot.insertAdjacentHTML('beforebegin', `<div class="pr-i pop" data-i="${i}" style="--k:${s.k}"><div class="pr-row">${IC[s.ic]}<span class="pr-ib"><b class="pr-ln">${s.n}</b><b class="pr-sn">${s.sh}</b><small>◇ ${wk(s)}<span class="pr-dl"> · ${s.inc.length} deliverables</span></small></span><span class="pr-pp">${money(s.p)}</span><button type="button" class="pr-x" aria-label="Remove ${s.n}">${XI}</button></div><div class="pr-gets">${s.tags.map(t => `<span>${t}</span>`).join('')}</div></div>`);
      const el = $(`.pr-i[data-i="${i}"]`, drop);
      el.addEventListener('click', e => { touched = true; if (e.target.closest('.pr-x')) remove(i); else inspect(i, true); });
      sel = i; update(); inspect(i, true); return el; };
    const remove = i => { const k = added.indexOf(i); if (k < 0) return; added.splice(k, 1); $(`.pr-i[data-i="${i}"]`, drop).remove(); update(); };

    // drag and drop: the whole gesture runs on window listeners, so the page never scrolls or selects text mid-drag
    const inside = (x, y) => { const r = drop.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; };
    const ghostOf = (i, who) => { const g = document.createElement('div'); g.className = 'pr-ghost'; g.innerHTML = `${IC[S[i].ic]}<span>${S[i].sh}<small>◇ ${money(S[i].p)}</small></span>` + (who ? '<span class="pr-who"><svg width="16" height="20" viewBox="0 0 18 22"><path d="M1 1l15 9-7 1.5L5.5 20z" fill="#0D99FF" stroke="#000"/></svg><span>Nischhal</span></span>' : ''); document.body.appendChild(g); return g; };
    const land = (g, el) => { const r = el.getBoundingClientRect(); g.classList.add('land'); g.style.transform = `translate(${r.left}px,${r.top}px)`; g.style.opacity = '0'; setTimeout(() => g.remove(), 420); };
    cards.forEach(c => {
      const i = +c.dataset.i;
      c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); touched = true; add(i); } });
      c.addEventListener('dragstart', e => e.preventDefault());
      c.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); touched = true;
        const sx = e.clientX, sy = e.clientY, id = e.pointerId; let g = null, moving = false, x = sx, y = sy, raf = 0;
        c.classList.add('lift');
        const paint = () => { raf = 0; if (g) g.style.transform = `translate(${x + 10}px,${y + 10}px) rotate(-3deg)`; drop.classList.toggle('over', inside(x, y)); };
        const block = ev => ev.preventDefault();
        const move = ev => { if (ev.pointerId !== id) return; ev.preventDefault(); x = ev.clientX; y = ev.clientY;
          if (!moving) { if (Math.hypot(x - sx, y - sy) < 6) return; moving = true; document.documentElement.classList.add('pr-dragging'); drop.classList.add('armed'); g = ghostOf(i); }
          if (!raf) raf = requestAnimationFrame(paint); };
        const end = ev => { if (ev.pointerId !== id) return;
          removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); removeEventListener('touchmove', block);
          if (raf) cancelAnimationFrame(raf);
          c.classList.remove('lift'); document.documentElement.classList.remove('pr-dragging'); drop.classList.remove('armed', 'over');
          if (!moving) { add(i); return; }   // tap adds on touch screens, a click opens the Inspector
          const el = ev.type === 'pointerup' && inside(ev.clientX, ev.clientY) ? add(i) : null;
          if (reduce) g.remove(); else land(g, el || c);
        };
        addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
        addEventListener('touchmove', block, { passive: false });
      });
    });
    if (matchMedia('(hover: none)').matches) $('#prHint').textContent = 'Press + or drag a service here.';
    update();

    // entrance: the file opens, then Nischhal's cursor shows the drag once (out to the project and back); nothing is added for the visitor
    let shown = false;
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || shown) return; shown = true; ed.classList.remove('pre');
      if (reduce) return;
      setTimeout(() => {
        if (touched || added.length) return;
        const from = cards[0].getBoundingClientRect(), to = drop.getBoundingClientRect(); if (from.bottom < 0 || from.top > innerHeight) return;
        const g = ghostOf(0, true), t0 = performance.now(), D = 2600;
        cards[0].classList.add('lift'); drop.classList.add('armed');
        const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        (function f(n) {
          // the demo card follows the section as you scroll, and stops at once if the section leaves the screen
          const from = cards[0].getBoundingClientRect(), to = drop.getBoundingClientRect(), er = ed.getBoundingClientRect(), tx = to.left + Math.min(to.width * .3, 160), ty = to.top + 40;
          const nextTop = ($('#contact') || ed).getBoundingClientRect().top;   // pricing is pinned, so also stop once the next section starts sliding over it
          if (touched || er.bottom < 0 || er.top > innerHeight || nextTop < innerHeight * .98) { g.remove(); cards[0].classList.remove('lift'); drop.classList.remove('armed', 'over'); return; }
          const k = Math.min(1, (n - t0) / D), q = k < .42 ? ease(k / .42) : k < .58 ? 1 : 1 - ease((k - .58) / .42), arc = Math.sin(Math.min(1, k < .5 ? k / .42 : (k - .58) / .42) * Math.PI);
          g.style.transform = `translate(${from.left + 20 + (tx - from.left - 20) * q}px,${from.top + 10 + (ty - from.top - 10) * q - arc * 40}px) rotate(${-3 * arc}deg)`;
          g.style.opacity = k > .85 ? (1 - (k - .85) / .15).toFixed(2) : '';
          drop.classList.toggle('over', k > .36 && k < .62);
          if (k < 1) requestAnimationFrame(f); else { g.remove(); cards[0].classList.remove('lift'); drop.classList.remove('armed', 'over'); } })(t0);
      }, 1100);
    }, { threshold: .25 }).observe(ed.parentElement);   // the editor itself starts clipped to a line, so watch its wrapper

    // desktop: the section fits one screen; the editor takes whatever height the heading leaves
    const fit = () => {
      if (innerWidth < 1024) { ed.style.height = ''; return; }
      const top = ed.getBoundingClientRect().top - ed.parentElement.getBoundingClientRect().top, bot = 28 * ZK();
      ed.style.height = Math.max(500, Math.min(900, (innerHeight - top - bot) / ZK())) + 'px';
    };
    fit(); addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit);

    // Discuss this scope: the project flies into the contact sheet and fills the Share dialog
    goB.addEventListener('click', () => {
      if (!added.length) return;
      const items = added.map(i => ({ n: S[i].n, sh: S[i].sh, price: money(S[i].p) }));
      const detail = { items, name: items.length === 1 ? items[0].sh : `${items[0].sh} + ${items.length - 1} more`, total: money(added.reduce((t, i) => t + S[i].p, 0)), weeks: weeks() };
      const sec = $('#contact'), target = $('#shFn'), b = goB.getBoundingClientRect();
      if (lenis) lenis.scrollTo(navigationTop(sec), { duration: 1.4 }); else scrollTo({ top: navigationTop(sec), behavior: reduce ? 'auto' : 'smooth' });
      if (reduce) { document.dispatchEvent(new CustomEvent('hr:project', { detail })); return; }
      const fly = document.createElement('div'); fly.className = 'pr-fly'; fly.textContent = `◇ ${detail.name}`; document.body.appendChild(fly);
      const t0 = performance.now(), D = 1450;
      (function f(n) { const k = Math.min(1, (n - t0) / D), q = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, r = target.getBoundingClientRect();
        fly.style.transform = `translate(${b.left + (r.left - b.left) * q}px,${b.top + (r.top - 6 - b.top) * q - Math.sin(k * Math.PI) * 140}px) scale(${1 - .2 * q})`;
        if (k < 1) requestAnimationFrame(f); else { fly.remove(); document.dispatchEvent(new CustomEvent('hr:project', { detail })); setTimeout(() => $('#shEm').focus({ preventScroll: true }), 300); } })(t0);
    });
  })();

  /* ---------- clock ---------- */
  const clock = $('#clock');
  const tickClock = () => { clock.textContent = new Date(Date.now() + 5.75 * 3600e3).toISOString().slice(11, 19); };
  tickClock(); setInterval(tickClock, 1000);

  /* ---------- nav + ring ---------- */
  const pill = $('#pill'), ring = $('#ring');
  const NAV_ORDER = ['top', 'about', 'work', 'exp', 'services', 'process', 'testi', 'pricing', 'contact']; let navAct;
  let navDirty = true, navLastY = NaN, navLastWidth = 0, navLastHeight = 0;
  const navLayoutObserver = new ResizeObserver(() => { navDirty = true; });
  NAV_ORDER.forEach(id => { const section = document.getElementById(id); if (section) navLayoutObserver.observe(section); });
  if (document.fonts) document.fonts.ready.then(() => { navDirty = true; });
  const ISL = [["top", "Home", "01"], ["about", "About", "02"], ["work", "Work", "03"], ["exp", "Experience", "04"], ["services", "Services", "05"], ["process", "Process", "06"], ["testi", "Credentials", "07"], ["pricing", "Project scope", "08"], ["contact", "Contact", "09"]];
  $('#islNow').innerHTML = ISL.map(([, n, k]) => `<span><em>${k}</em>${n}</span>`).join('');
  pill._fr = $('svg.fr', pill); chSize(pill); chRO.observe(pill);
  addEventListener('resize', () => { navAct = null; });
  // Alt + letter retains tool navigation without capturing speech-input characters.
  const KEYS = { v: 'top', a: 'about', e: 'exp', w: 'work', s: 'services', p: 'process', t: 'testi', r: 'pricing', c: 'contact' };
  addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || !ev.altKey || /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    const id = KEYS[ev.key.toLowerCase()]; if (!id) return; const el = document.getElementById(id); if (!el) return; ev.preventDefault();
    if (lenis) lenis.scrollTo(navigationTop(el)); else scrollTo({ top: navigationTop(el), behavior: reduce ? 'auto' : 'smooth' });
  });
  // phone menu: the square Menu box opens the section list
  (() => {
    const mb = $('#tbMb'), nav = $('#pill'); if (!mb) return;
    const set = v => { nav.classList.toggle('mopen', v); mb.setAttribute('aria-expanded', v); };
    mb.addEventListener('click', e => { e.stopPropagation(); set(!nav.classList.contains('mopen')); });
    $$('#tbMp a').forEach(a => a.addEventListener('click', () => set(false)));
    document.addEventListener('click', e => { if (!e.target.closest('.tb')) set(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  })();
  let navTops = null, navMax = 0, navLastP = '';
  function navTick() {
    const y = scrollY;
    if (!navDirty && y === navLastY && innerWidth === navLastWidth && innerHeight === navLastHeight && navAct != null) return;
    if (innerWidth !== navLastWidth || innerHeight !== navLastHeight) navDirty = true;
    navLastY = y; navLastWidth = innerWidth; navLastHeight = innerHeight;
    if (navDirty || !navTops) { navDirty = false;
      navMax = document.documentElement.scrollHeight - innerHeight;
      navTops = NAV_ORDER.map(id => { const el = document.getElementById(id); return el ? navigationTop(el) : Infinity; }); }
    const p = clamp(y / navMax), pV = p.toFixed(4);
    if (pV !== navLastP) { navLastP = pV; ring.style.strokeDashoffset = 282.7 * (1 - p); pill.style.setProperty('--p', pV); }
    // sheets stack, so the current section is the last one whose top has reached the middle of the screen
    let cur = 'top';
    NAV_ORDER.forEach((id, i) => { if (navTops[i] - y <= innerHeight * .6) cur = id; });
    if (cur !== navAct) {
      navAct = cur; const ci = ISL.findIndex(x => x[0] === cur);
      $$('#islNow span').forEach((sp, k) => { sp.style.transform = `translateY(${(k - ci) * 100}%)`; sp.style.opacity = k === ci ? 1 : 0; });
      const tools = $$('.tb-t'), t = tools.find(a => a.dataset.sec === cur);
      tools.forEach(a => a.classList.toggle('act', a === t));
      $$('#tbMp a[data-sec]').forEach(a => a.classList.toggle('act', a.dataset.sec === cur));
      const act = $('#tbAct'); act.style.opacity = t ? 1 : 0; if (t) act.style.setProperty('--ax', t.offsetLeft + 'px');
    }
  }

  /* ---------- main loop ---------- */
  let lastNow = performance.now();
  // watch real frame times; a device that stays slow after the intro switches to the lite tier once
  const ft = []; let ftT = 0; const t0Load = performance.now();
  // switching is silent: no resize, no canvas rebuilds, nothing on screen changes look
  const goLite = () => { if (LITE) return; window.LITE = true; document.documentElement.classList.add('lite'); $$('.wk-f').forEach(f => f.style.removeProperty('--bl')); txSize(); };
  const loop = now => {
    const dtMs = Math.min(100, now - lastNow); lastNow = now;
    // judged over 2-second windows (after the intro), so even a very slow device decides within a few seconds
    if (!LITE && now - t0Load > 1500 && now - t0Load < 7000 && !document.hidden) { ft.push(Math.min(dtMs, 250)); ftT += dtMs; if (ftT > 1200) { const m = [...ft].sort((a, b) => a - b)[ft.length >> 1]; if (m > 24) goLite(); ft.length = 0; ftT = 0; } }
    if (lenis) lenis.raf(now);
    springTick(now, dtMs); seamTick(); stackTick(); txTick(now); caseRailTick();
    if (heroVisible && hero.parentElement.style.visibility !== 'hidden') draw(reduce ? 1e9 : now - t0);
    decoders.forEach(d => d.tick(now));
    atmoTick(); tlTick(); wsTick(); hsTick(); railTick(); navTick();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  performance.mark('workspace-init-end');
});
