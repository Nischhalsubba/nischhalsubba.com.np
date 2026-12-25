/* PREVIEW ONLY — Services/Blog/Article/Landing/Privacy identity layer.
   Numbers/counts derived from existing page content only. Native scroll. */
(function () {
  if (!document.body.classList.contains('pv-page')) return;
  var main = document.querySelector('.agent-main') || document.body;
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* hero meta strip from page's own counts */
  var hero = main.querySelector('.agent-page-hero');
  var items = [];
  var services = main.querySelectorAll('.agent-service').length;
  var cards = main.querySelectorAll('.workspace-story-card').length;
  var sections = main.querySelectorAll('.editorial-section').length;
  if (services) items.push({ strong: String(services), text: 'services' });
  if (cards && document.body.classList.contains('pv-blog')) items.push({ strong: String(cards), text: 'articles' });
  if (sections) items.push({ strong: String(sections), text: 'sections' });
  items.push({ text: 'Available for new projects', dot: true });
  if (hero && items.length) {
    var strip = el('div', 'pv-hero-meta');
    strip.setAttribute('aria-hidden', 'true');
    items.forEach(function (item) {
      var s = el('span');
      if (item.dot) s.appendChild(el('i', 'pv-dot'));
      if (item.strong) s.appendChild(el('b', '', item.strong + ' '));
      s.appendChild(document.createTextNode(item.text));
      strip.appendChild(s);
    });
    hero.appendChild(strip);
  }

  /* blog index numbers */
  if (document.body.classList.contains('pv-blog')) {
    main.querySelectorAll('.workspace-story-grid .workspace-story-card').forEach(function (card, i) {
      var copy = card.querySelector('.workspace-story-copy');
      var meta = copy && copy.querySelector('.mono');
      if (meta && !copy.querySelector('.pv-index')) meta.insertBefore(el('span', 'pv-index', pad(i + 1)), meta.firstChild);
    });
  }

  /* article TOC numbers */
  main.querySelectorAll('.editorial-toc a').forEach(function (a, i) {
    if (!a.querySelector('.pv-toc-num')) a.insertBefore(el('span', 'pv-toc-num', pad(i + 1)), a.firstChild);
  });

  /* reveal, transform/opacity only, JS-armed */
  var targets = main.querySelectorAll(
    '.agent-service,.agent-capability,.workspace-story-card,.nrs-work-card,.editorial-section,.nrs-privacy-v4 article');
  if (!('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('pv-in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  targets.forEach(function (t, i) {
    t.classList.add('pv-rv');
    t.style.setProperty('--pv-d', (i % 3) * 70 + 'ms');
    io.observe(t);
  });
})();
