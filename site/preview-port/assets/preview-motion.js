/* PREVIEW ONLY — 120fps feel. Native scroll, transform/opacity only.
   One rAF loop, runs only while scrolling/settling, then stops. */
(function () {
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('pm-js');

  /* images: async decode everywhere, lazy below the fold */
  var vh = innerHeight;
  var imgs = [].slice.call(document.querySelectorAll('img'));
  var tops = imgs.map(function (img) { return img.getBoundingClientRect().top; });
  imgs.forEach(function (img, i) { /* reads batched before writes */
    if (!img.decoding) img.decoding = 'async';
    if (tops[i] > vh * 1.2 && !img.loading) img.loading = 'lazy';
    if (tops[i] < vh && img.fetchPriority === 'low') img.fetchPriority = 'auto';
  });

  /* anchor clicks: native smooth, nothing else touches scroll */
  if (!reduced) document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.hash.length < 2) return;
    var t = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', a.hash);
  });

  if (reduced || !('IntersectionObserver' in window)) return;

  /* reveals: headings, chapter copy, devices, cards — stagger capped */
  var sel = '.agent-main h2,.ed-copy>*:not(.ed-steps),.ed-device,' +
    '.editorial-toc li,.agent-case-facts>div,h2,.sec-label,.ttl';
  var els = [].slice.call(document.querySelectorAll(sel))
    .filter(function (el) {
      return !el.closest('.ed-stage,.editorial-lead-screen,.ed-lead-trio');
    });
  els.forEach(function (el) { el.classList.add('pm-rv'); });
  var io = new IntersectionObserver(function (entries) {
    var batch = entries.filter(function (e) { return e.isIntersecting; });
    batch.forEach(function (e, i) {
      e.target.style.setProperty('--pm-d', Math.min(i, 5) * 60 + 'ms');
      e.target.classList.add('pm-in');
      io.unobserve(e.target);
      setTimeout(function () { e.target.classList.add('pm-done'); }, 1100);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  els.forEach(function (el) { io.observe(el); });

  /* pause CSS animations in offscreen sections (paint/CPU saving) */
  var secIo = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      e.target.classList.toggle('pm-off', !e.isIntersecting);
    });
  }, { rootMargin: '200px 0px' });
  document.querySelectorAll('section,footer').forEach(function (s) {
    secIo.observe(s);
  });

  /* journey hairline + gentle parallax, single rAF, lerp, self-stopping */
  var bar = document.createElement('div'); bar.id = 'pm-progress';
  bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
  var px = [].slice.call(document.querySelectorAll(
    '.editorial-lead-screen .ed-device,.case-hero-img-container figure,.ed-lead-trio'));
  px.forEach(function (el) { el.classList.add('pm-px'); el.dataset.pmY = '0'; });

  var cur = 0, raf = 0, idle = 0, lastBar = '', maxScroll = 0;
  function frame() {
    if (!maxScroll) maxScroll = document.documentElement.scrollHeight - innerHeight;
    var target = maxScroll > 0 ? scrollY / maxScroll : 0;
    cur += (target - cur) * 0.18;               /* lerp toward real scroll */
    if (Math.abs(target - cur) < 0.0004) cur = target;
    var barTf = 'scaleX(' + cur.toFixed(4) + ')';
    if (barTf !== lastBar) { lastBar = barTf; bar.style.transform = barTf; }
    var moving = Math.abs(target - cur) > 0.0004;
    px.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var want = ((r.top + r.height / 2) - innerHeight / 2) * -0.035;
      want = Math.max(-18, Math.min(18, want));
      var y = parseFloat(el.dataset.pmY) + (want - parseFloat(el.dataset.pmY)) * 0.12;
      el.dataset.pmY = y.toFixed(2);
      el.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)';
      if (Math.abs(want - y) > 0.1) moving = true;
    });
    if (moving) { idle = 0; raf = requestAnimationFrame(frame); }
    else if (++idle < 3) { raf = requestAnimationFrame(frame); }
    else raf = 0;                                /* fully stopped at rest */
  }
  function kick() { if (!raf) { idle = 0; raf = requestAnimationFrame(frame); } }
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', function () { maxScroll = 0; kick(); }, { passive: true });
  kick();
})();

/* Selected Work culling: only focus card ±2 paint; others visibility:hidden.
   Also hide hero particle/atmosphere layers while work section is on screen. */
(function(){
  var work=document.querySelector('#work'); if(!work) return;
  var lastFocus=-2;
  function cull(){
    var frames=[].slice.call(work.querySelectorAll('.wf')); if(!frames.length) return;
    var focus=frames.findIndex(function(f){return f.classList.contains('on')});
    if(focus<0) focus=0;
    if(focus===lastFocus) return;   /* class churn elsewhere: nothing to re-cull */
    lastFocus=focus;
    frames.forEach(function(f,i){f.classList.toggle('pm-culled',Math.abs(i-focus)>2)});
  }
  new MutationObserver(cull).observe(work,{subtree:true,attributes:true,attributeFilter:['class']});
  new IntersectionObserver(function(es){
    document.body.classList.toggle('pm-work-on',es[0].isIntersecting); cull();
  },{rootMargin:'100px'}).observe(work);
  cull();
})();
