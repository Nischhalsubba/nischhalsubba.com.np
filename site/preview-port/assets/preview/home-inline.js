
(() => {
  const ov = document.getElementById('hrIntro'), de = document.documentElement;
  // Round 7: home logo is a scroll-top button (WAVE redundant-link fix).
  const logoBtn = document.querySelector('[data-scroll-top]');
  if (logoBtn) logoBtn.addEventListener('click', () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  const quiet = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  // The mobile reading path starts immediately; retain the particle intro on larger screens.
  // Reduced motion, preview and deep links also bypass the decorative overlay.
  if (window.__PREVIEW || quiet || (navigator.connection && navigator.connection.saveData) || matchMedia('(max-width: 700px)').matches || (location.hash && location.hash.length > 1)) { ov.remove(); return; }
  let seen = false; try { seen = sessionStorage.getItem('hrIntro') === '1'; sessionStorage.setItem('hrIntro', '1'); } catch (e) {}
  de.classList.add('hr-intro');
  const cv = ov.querySelector('canvas'), ctx = cv.getContext('2d'), cap = ov.querySelector('.hri-c');
  // pixel ratio capped by area (like the site's other canvases) so big screens stay fast
  let R, W, H; const size = () => { R = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(4.2e6 / (innerWidth * innerHeight)))); W = cv.width = Math.round(innerWidth * R); H = cv.height = Math.round(innerHeight * R); };
  size();
  const BLUE = [46, 155, 255], ORANGE = [255, 122, 58], WHITE = [241, 241, 239];
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  let cache = {};
  // dot positions of a short text, set in Doto on an LED grid sized for this screen
  const digits = txt => {
    if (cache[txt]) return cache[txt];
    const scale = Math.min(1, 480 / W, 200 / H);
    const o = document.createElement('canvas'); o.width = Math.ceil(W * scale); o.height = Math.ceil(H * scale);
    const c = o.getContext('2d', { willReadFrequently: true });
    c.font = '900 100px Doto, "Geist Mono", monospace'; const wid = c.measureText('100%').width / 100;
    const fs = Math.min(H * .30, (W * .86) / wid), step = Math.max(4 * R, Math.round(fs / 17));
    c.font = '900 ' + fs * scale + 'px Doto, "Geist Mono", monospace'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W * scale / 2, H * scale * .47);
    const pixels = c.getImageData(0, 0, o.width, o.height).data, pts = [];
    for (let y = Math.round(step / 2); y < H; y += step) for (let x = Math.round(step / 2); x < W; x += step) {
      if (pixels[(Math.min(o.height - 1, Math.round(y * scale)) * o.width + Math.min(o.width - 1, Math.round(x * scale))) * 4 + 3] > 120) pts.push([x, y]);
    }
    return (cache[txt] = { pts, step });
  };
  // dot positions of the hero's name, measured the same way the hero draws it, so the intro lands exactly on it
  const nameDots = () => {
    const hero = document.querySelector('.hero'), hw = hero && hero.clientWidth || innerWidth, hh = hero && hero.clientHeight || innerHeight;
    const o = document.createElement('canvas'); o.width = W; o.height = H; const c = o.getContext('2d');
    const word = 'Nischhal'.split(''), SP = .075; c.font = '800 100px Geist, system-ui, sans-serif';
    const w100 = word.map(ch => c.measureText(ch).width), unit = w100.reduce((a, b) => a + b, 0) / 100 + SP * (word.length - 1);
    const fs = Math.min((hw * (hw < 700 ? 0.92 : 0.838)) / unit, hh * .46); c.font = '800 ' + fs * R + 'px Geist, system-ui, sans-serif'; c.fillStyle = '#fff';
    let x = (W - unit * fs * R) / 2; const base = hh * R * (hw < 700 ? .30 : .64);
    const SY = hw < 700 ? 1 : 1.33; c.setTransform(1,0,0,SY,0,base*(1-SY)); word.forEach((ch, k) => { c.fillText(ch, x, base); x += (w100[k] / 100 + SP) * fs * R; }); c.setTransform(1,0,0,1,0,0);
    let step = Math.round((hw >= 1200 ? 8 : Math.max(3, Math.round(fs / 56))) * R); const px = c.getImageData(0, 0, W, H).data;
    let pts = []; const grab = s => { pts = []; for (let y = 0; y < H; y += s) for (let xx = 0; xx < W; xx += s) if (px[(y * W + xx) * 4 + 3] > 128) pts.push([xx, y]); };
    grab(step); while (pts.length > 9000) { step += R; grab(step); }
    return { pts, size: hw >= 1200 ? 5 * R : Math.max(1.6 * R, step * .64) };
  };
  const fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 100px Doto'), document.fonts.load('800 100px Geist')]).catch(() => {}) : Promise.resolve();
  fontsReady.then(() => { cache = {}; });
  addEventListener('resize', () => { size(); cache = {}; });

  // keep the page still underneath until the intro is gone (input is blocked; the scrollbar is left alone so the layout never shifts)
  const block = e => { if (ov.isConnected) { e.preventDefault(); e.stopPropagation(); } };
  const keys = e => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) block(e); };
  addEventListener('wheel', block, { capture: true, passive: false }); addEventListener('touchmove', block, { capture: true, passive: false }); addEventListener('keydown', keys, true);

  // progress follows real loading (page parsed, fonts, every image) and is never faster than a short minimum
  // one continuous shot, usually 3-3.5s and never more than 4.8s: count (~1.4s), flight into the name (~1.1s),
  // then the black fades away behind the dots (0.45s) and the dots hand over to the hero's identical name (0.25s).
  // On a slow device the flight shortens or is skipped so the deadline always holds. Repeat visits are shorter.
  window.__hrIntroShown = true;
  const MIN = seen ? 40 : 70, MAX = seen ? 85 : 140, FLY = seen ? 85 : 110, BGF = 40, FADE = 50, GAP = 10, END = seen ? 200 : 260, t0 = performance.now();
  const flyBy = END - BGF - FADE - GAP; let flyDur = FLY, finished = false;
  let real = .08, shown = 0, skip = false, run = 0, last = 0, mode = 'count', lit = new Map(), P = null, tFly = 0, raf = 0;
  document.addEventListener('DOMContentLoaded', () => { real = Math.max(real, .55); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { real = Math.max(real, .72); });
  addEventListener('load', () => { real = 1; });
  if (document.readyState === 'complete') real = 1;
  ov.addEventListener('click', () => { skip = true; });
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  const draw = (now) => {
    ctx.clearRect(0, 0, W, H);
    if (mode === 'count' || mode === 'wait') {
      const { pts, step } = digits(Math.round(shown * 100) + '%'), s = step * .62, on = new Set();
      for (const [x, y] of pts) { const k = x + ',' + y; on.add(k); if (!lit.has(k)) lit.set(k, 0); }
      for (const [k, a] of lit) { const want = on.has(k) ? 1 : 0, na = a + (want - a) * .3; if (na < .02 && !want) { lit.delete(k); continue; } lit.set(k, na);
        const i = k.indexOf(','), x = +k.slice(0, i), y = +k.slice(i + 1); ctx.globalAlpha = na; ctx.fillStyle = x < W / 2 ? 'rgb(46,155,255)' : 'rgb(255,122,58)'; ctx.fillRect(x - s / 2, y - s / 2, s, s); }
    } else if (P) {
      // the dots of "100%" fly apart and settle as the hero's name, fading from blue/orange to the name's white
      const t = flyDur > 0 ? Math.min(1, (now - tFly) / flyDur) : 1;
      for (const q of P) { const k = ease(Math.max(0, Math.min(1, (t - q.d) / (1 - q.d)))), u = 1 - k;
        const x = u * u * q.x + 2 * u * k * q.mx + k * k * q.tx, y = u * u * q.y + 2 * u * k * q.my + k * k * q.ty, s = q.s0 + (q.s1 - q.s0) * k;
        const c = mix(q.c, WHITE, Math.max(0, (k - .55) / .45)); ctx.globalAlpha = q.a + (1 - q.a) * Math.min(1, k * 3); ctx.fillStyle = 'rgb(' + c + ')'; ctx.fillRect(x - s / 2, y - s / 2, s, s); }
      if (t >= 1 && mode === 'fly') { mode = 'done'; out(); }
    }
    ctx.globalAlpha = 1; raf = requestAnimationFrame(draw);
  };
  const fly = () => {
    if (mode !== 'count' && mode !== 'wait') return;
    flyDur = Math.min(skip ? 450 : FLY, t0 + flyBy - performance.now());
    if (flyDur < 120) flyDur = 0;   // too late for a good flight: show the name at once, then fade
    mode = 'fly'; cap.style.opacity = 0;
    const from = [...lit.keys()].map(k => k.split(',').map(Number)), { pts: to, size: s1 } = nameDots(), s0 = digits('100%').step * .62;
    P = to.map(([tx, ty], i) => { const own = i < from.length, f = own ? from[i % from.length] : [Math.random() < .5 ? -20 : W + 20, Math.random() * H];
      return { x: f[0], y: f[1], tx, ty, mx: (f[0] + tx) / 2 + (Math.random() - .5) * W * .35, my: (f[1] + ty) / 2 + (Math.random() - .5) * H * .35,
        c: f[0] < W / 2 ? BLUE : ORANGE, a: own ? 1 : 0, d: Math.random() * .25, s0, s1 }; });
    tFly = performance.now();
  };
  const leave = () => { if (ov._left) return; ov._left = 1; try { dispatchEvent(new CustomEvent('hr:introleave')); } catch (e) {} };
  const finish = () => {
    if (finished) return; finished = true; leave();
    cancelAnimationFrame(raf); ov.remove(); de.classList.remove('hr-intro');
    removeEventListener('wheel', block, true); removeEventListener('touchmove', block, true); removeEventListener('keydown', keys, true);
    try { dispatchEvent(new CustomEvent('hr:introdone')); } catch (e) {}
  };
  ov.addEventListener('animationstart', leave); ov.addEventListener('animationend', finish);
  const out = () => {
    try { scrollTo(0, 0); } catch (e) {}
    // the black goes first while the dots stay put over the hero's identical name, then the dots go
    setTimeout(() => { leave(); ov.classList.add('hri-bg'); setTimeout(() => { ov.classList.add('hri-out'); setTimeout(finish, FADE + 10); }, skip ? 120 : BGF); }, skip ? 0 : GAP);
  };
  const tick = n => {
    if (mode !== 'count') return;
    run += last ? Math.min(120, n - last) : 0; last = n;
    const el = n - t0, time = Math.min(1, Math.max(run, el) / MIN);
    // the counter may run ahead of loading only to 90%; it reaches 100% once the page has fully loaded
    const target = skip || el >= MAX ? 1 : Math.min(ease(time), real >= 1 ? 1 : .9 * Math.max(real, time * .9));
    shown += (target - shown) * (skip || el >= MIN ? .55 : .3); if (target - shown < .006) shown = target;
    if ((shown >= 1 && el >= (skip ? 0 : MIN)) || el > MAX || el + FLY + 120 > flyBy) { shown = 1; mode = 'wait'; Promise.race([fontsReady, new Promise(r => setTimeout(r, 100))]).then(() => setTimeout(fly, skip ? 0 : 30)); return; }
    requestAnimationFrame(tick);
  };
  // start once the fonts are in (or after 0.9s at most, so a slow font never holds the page)
  let started = false; const start = () => { if (started) return; started = true; requestAnimationFrame(draw); requestAnimationFrame(tick); };
  fontsReady.then(start); setTimeout(start, 80);
})();

/* PREVIEW ONLY — load 120fps motion layer (all pages, no HTML change) */
(function(){var l=document.createElement('link');l.rel='stylesheet';
l.href='/preview-motion.css?v=20261227k';if(!document.querySelector('link[href^="/preview-motion.css"],link[href^="/bundle-"]'))document.head.appendChild(l);
var load=function(){var s=document.createElement('script');s.src='/preview-motion.js?v=20261227k';
s.defer=true;(document.body||document.documentElement).appendChild(s);};
if(window.requestIdleCallback)requestIdleCallback(load,{timeout:1500});else setTimeout(load,900);})();

/* Area C 2026-12-28: anchor jumps land on the section with headings visible.
   Sections live in sticky layers, so scrollIntoView/native hash use the
   stuck visual rect and can land a whole section early (pricing landed on
   credentials); the flow offsetTop chain is the scroll position where the
   target layer actually reaches the top. Reveal state is forced for the
   target so pm-rv/decode headings are not dim on arrival. Homepage only. */
(function () {
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function flowTop(el) { var y = 0, n = el; while (n) { y += n.offsetTop || 0; n = n.offsetParent; } return y; }
  function reveal(el) {
    var nodes = [el].concat([].slice.call(el.querySelectorAll('.pm-rv,[data-decode]')));
    nodes.forEach(function (n) {
      if (n.classList && n.classList.contains('pm-rv')) n.classList.add('pm-in', 'pm-done');
      if (n._dec && n._dec.start === null && n._dec.play) n._dec.play();
    });
  }
  function go(el, smooth, depth, token) {
    depth = depth || 0;
    token = token || { cancelled: false };
    if (!depth) {
      var cancel = function () { token.cancelled = true; };
      ['wheel', 'touchmove', 'keydown'].forEach(function (ev) {
        addEventListener(ev, cancel, { passive: true, once: true });
      });
    }
    var dest = flowTop(el);
    scrollTo({ top: dest, behavior: smooth && !reduced ? 'smooth' : 'auto' });
    reveal(el);
    /* Layout can grow during the jump (credentials spacer expands when its
       section nears, pushing pricing/contact down; scroll anchoring then
       shifts scrollY by thousands), so the first destination can be stale
       on arrival. Correct after settling — including long smooth scrolls —
       unless the reader has taken over with wheel/touch/keys. */
    [900, 1900, 3300, 5200].forEach(function (ms) {
      setTimeout(function () {
        reveal(el);
        if (token.cancelled || depth >= 3) return;
        var top = el.getBoundingClientRect().top;
        if (Math.abs(top) <= 4) return;
        var near = Math.abs(scrollY - dest) < 120;
        var inView = top > -1000 && top < innerHeight;
        if (!near && !inView) return;
        var next = inView ? scrollY + top : flowTop(el);
        if (Math.abs(next - scrollY) <= 4) return;
        scrollTo({ top: next, behavior: 'auto' });
        reveal(el);
        go(el, false, depth + 1, token);
      }, ms);
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.hash.length < 2) return;
    var t = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    history.replaceState(null, '', a.hash);
    go(t, true);
  }, true);
  function fromHash() {
    if (!location.hash || location.hash.length < 2) return;
    var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) go(t, false);
  }
  addEventListener('hashchange', fromHash);
  if (location.hash) {
    if (document.readyState === 'complete') setTimeout(fromHash, 350);
    else addEventListener('load', function () { setTimeout(fromHash, 350); });
  }
})();
