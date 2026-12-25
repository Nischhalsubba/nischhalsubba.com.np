/* PREVIEW ONLY — click-to-load demo: zero iframe cost until intent.
   No autoplay iframe (perf + autoplay policy); poster is the fallback.
   If a host blocks framing, the open-full-demo link remains. */
(function () {
  var warmed = {};
  function warm(url) { /* intent only: hover/focus/touch, never on page load */
    try {
      var origin = new URL(url, location.href).origin;
      if (warmed[origin] || origin === location.origin) return;
      warmed[origin] = 1;
      ['preconnect', 'dns-prefetch'].forEach(function (rel) {
        var l = document.createElement('link');
        l.rel = rel; l.href = origin;
        if (rel === 'preconnect') l.crossOrigin = 'anonymous';
        document.head.appendChild(l);
      });
    } catch (e) {}
  }
  document.querySelectorAll('[data-pv-demo]').forEach(function (box) {
    var btn = box.querySelector('.pv-demo-play');
    if (!btn) return;
    var url = btn.getAttribute('data-src');
    if (!url) return;
    ['pointerenter', 'focusin', 'touchstart'].forEach(function (ev) {
      box.addEventListener(ev, function () { warm(url); }, { once: true, passive: true });
    });
    btn.addEventListener('click', function () {
      warm(url);
      var stage = box.querySelector('.pv-demo-stage');
      var status = document.createElement('p');
      status.className = 'pv-demo-status';
      status.setAttribute('role', 'status');
      status.textContent = 'Loading… the poster stays until the product is ready.';
      stage.appendChild(status); /* poster + button stay visible while loading */
      btn.disabled = true;
      box.classList.add('is-loading');
      var frame = document.createElement('iframe');
      frame.title = btn.getAttribute('data-title') || 'Interactive product demo';
      frame.loading = 'eager'; /* user asked for it; lazy would delay the click result */
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
      frame.setAttribute('allow', 'fullscreen');
      frame.setAttribute('scrolling', 'yes');
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        status.textContent = 'Still loading — heavy sites can take a while. If it stays blank, use the open link above.';
        box.classList.add('is-slow');
      }, 12000);
      frame.addEventListener('load', function () {
        done = true; clearTimeout(timer);
        box.classList.remove('is-loading', 'is-slow');
        box.classList.add('is-loaded');
        status.remove(); btn.remove();
        var poster = stage.querySelector('.pv-demo-poster');
        if (poster) poster.remove();
      });
      frame.src = url;
      stage.appendChild(frame);
    }, { once: true });
  });
})();

/* Mokshya preview tour: crossfade existing captures (Ken Burns in CSS).
   Honest facade only — no iframe, no fake interactivity; click opens the
   live product externally. Pauses offscreen/hidden/hover/focus and for
   prefers-reduced-motion. */
(function () {
  var box = document.querySelector('[data-pv-mok]');
  if (!box) return;
  var slides = box.querySelectorAll('.pv-mok-slide');
  var caps = box.querySelectorAll('.pv-mok-cap');
  var segs = box.querySelectorAll('.pv-mok-segs i');
  var stage = box.querySelector('.pv-mok-stage');
  var track = box.querySelector('.pv-mok-track');
  if (slides.length < 2 || !stage) return;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var idx = 0, timer = null, visible = false, hovering = false;
  function show(n) {
    idx = (n + slides.length) % slides.length;
    slides.forEach(function (el, i) { el.classList.toggle('is-active', i === idx); });
    caps.forEach(function (el, i) { el.classList.toggle('is-active', i === idx); });
    segs.forEach(function (el, i) {
      el.classList.remove('is-active');
      if (i === idx) { void el.offsetWidth; el.classList.add('is-active'); }
    });
  }
  function sync() {
    var run = !reduced && visible && !hovering && !document.hidden;
    box.classList.toggle('is-paused', !run);
    if (run && !timer) timer = setInterval(function () { show(idx + 1); }, 3600);
    if (!run && timer) { clearInterval(timer); timer = null; }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { threshold: 0.25 }).observe(box);
  } else { visible = true; }
  document.addEventListener('visibilitychange', sync);
  box.addEventListener('pointerenter', function () { hovering = true; sync(); });
  box.addEventListener('pointerleave', function () { hovering = false; if (track) track.style.transform = ''; sync(); });
  box.addEventListener('focusin', function () { hovering = true; sync(); });
  box.addEventListener('focusout', function () { hovering = false; sync(); });
  if (!reduced && window.matchMedia('(hover: hover)').matches) {
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      if (track) track.style.transform = 'translate(' + (-x * 14) + 'px,' + (-y * 10) + 'px)';
    });
  }
  stage.addEventListener('click', function (e) {
    if (e.target.closest('a')) return; /* the labelled button handles itself */
    window.open('https://mokshya.ai/', '_blank', 'noopener,noreferrer');
  });
  sync();
})();

/* Interactive preview visibility (all 10 cases): demo was buried below the
   hero lead screen + Short answer. Move demo to the top of its section
   under a clear heading, and put a prominent CTA in the hero itself. */
(function () {
  var section = document.querySelector('.pv-answer');
  var demo = section && section.querySelector('[data-pv-demo],[data-pv-mok]');
  if (!section || !demo) return;
  section.id = 'interactive-preview';
  var note = section.querySelector('.pv-demo-note');
  var isTour = demo.hasAttribute('data-pv-mok');
  var bar = demo.querySelector('.pv-demo-bar span');
  var head = document.createElement('div');
  head.className = 'pv-demo-head';
  head.innerHTML = '<p class="pv-kicker">Interactive preview</p>' +
    '<h2>' + (isTour ? 'See it move' : 'Try the product') + '</h2>' +
    '<p>' + (isTour
      ? 'Animated preview tour of captured screens — click it to open the live product.'
      : 'The real product UI, right here on this page. Click play and it loads in place' +
        (bar ? ' (' + bar.textContent.trim().toLowerCase() + ')' : '') + '.') + '</p>';
  section.insertBefore(head, section.firstChild);
  head.after(demo);
  if (note) demo.after(note);
  var cta = document.createElement('a');
  cta.className = 'pv-try-cta';
  cta.href = '#interactive-preview';
  cta.innerHTML = '&#9654; Interactive preview <small>' + (isTour ? 'preview tour' : 'try it here') + '</small>';
  /* Right after the hero deck, before facts/actions: visible in the first
     viewport on desktop AND mobile (inside actions it sat at 717-828px
     desktop, 1372px mobile). */
  var wrap = document.createElement('p');
  wrap.className = 'pv-try-wrap';
  wrap.appendChild(cta);
  var deck = document.querySelector('.agent-case-deck');
  if (deck) deck.after(wrap);
  else {
    var h1 = document.querySelector('h1');
    var lede = h1 && h1.nextElementSibling;
    if (lede) lede.after(wrap); else if (h1) h1.after(wrap);
  }
})();
