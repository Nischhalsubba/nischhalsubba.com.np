/* PREVIEW ONLY — Projects / About / Contact identity layer.
   Labels/counts are derived from existing page text only; no new copy
   beyond nav words (Work/About/Contact) already used site-wide.
   Native scroll untouched; reveal is transform/opacity via IO. */
(function () {
  var main = document.querySelector('.agent-main') || document.body;
  var page = document.body.classList.contains('pv-work') ? 'work'
    : document.body.classList.contains('pv-about') ? 'about'
    : document.body.classList.contains('pv-contact') ? 'contact' : '';
  if (!page) return;
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* live/demo badges: split existing meta text, keep wording verbatim */
  var liveDemos = 0;
  main.querySelectorAll('.agent-meta,.eyebrow').forEach(function (m) {
    var match = m.textContent.trim().match(/^(.*?)\s*·\s*(Live (?:demo|product|tool))$/i);
    if (!match) return;
    if (/demo/i.test(match[2])) liveDemos++;
    m.textContent = match[1];
    var badge = el('span', 'pv-badge' + (/demo/i.test(match[2]) ? '' : ' is-live'), match[2]);
    m.appendChild(badge);
  });

  /* hero meta strip — every value read from the page itself */
  var heroFrame = main.querySelector('.agent-page-hero .agent-frame');
  function heroMeta(items) {
    if (!heroFrame || !items.length) return;
    var strip = el('div', 'pv-hero-meta');
    strip.setAttribute('aria-hidden', 'true');
    items.forEach(function (item) {
      var s = el('span');
      if (item.dot) s.appendChild(el('i', 'pv-dot'));
      if (item.strong) s.appendChild(el('b', '', item.strong + ' '));
      s.appendChild(document.createTextNode(item.text));
      strip.appendChild(s);
    });
    heroFrame.appendChild(strip);
  }

  if (page === 'work') {
    var cards = main.querySelectorAll('.nrs-work-card');
    cards.forEach(function (card, i) {
      var copy = card.querySelector('.nrs-work-card-copy');
      var meta = copy && copy.querySelector('.agent-meta');
      if (copy && meta) {
        var row = el('div', 'pv-card-meta');
        row.appendChild(el('span', 'pv-index', pad(i + 1)));
        copy.insertBefore(row, meta);
        row.appendChild(meta);
      }
    });
    heroMeta([
      { strong: String(cards.length), text: 'entries' },
      { strong: String(liveDemos), text: 'live demos', dot: true }
    ]);
  }

  if (page === 'about') {
    /* serif tail on the existing headline, text unchanged */
    var tail = 'close to the build.';
    var tries = 0;
    /* decode rewrites the headline once as it settles; re-apply after */
    [4000, 8000].forEach(function (ms) {
      setTimeout(function () {
        if (!main.querySelector('.pv-serif')) { tries = 0; serifTail(); }
      }, ms);
    });
    function serifTail() {
      var visual = main.querySelector(
        '.agent-page-hero h1 .workspace-heading-visual .dot > span:first-child');
      var target = visual && visual.children.length === 0 &&
        visual.textContent.indexOf(tail) > -1 ? visual
        : null;
      if (!target) {
        var h1 = main.querySelector('.agent-page-hero h1');
        if (h1 && h1.children.length === 0 && h1.textContent.indexOf(tail) > -1)
          target = h1;
      }
      if (target) {
        var at = target.textContent.indexOf(tail);
        var head = target.textContent.slice(0, at);
        target.textContent = head;
        target.appendChild(el('span', 'pv-serif', tail));
      } else if (++tries < 90) setTimeout(serifTail, 150);
    }
    serifTail();
    main.querySelectorAll('.nrs-experience-list > article').forEach(function (a) {
      if (/Present/.test(a.textContent)) a.classList.add('pv-current');
    });
    var stat = main.querySelector('.agent-stat strong');
    var items = [];
    if (stat) items.push({ strong: stat.textContent.trim(), text: 'years in product and UX/UI design' });
    if (/Available for new projects/.test(main.textContent))
      items.push({ text: 'Available for new projects', dot: true });
    if (/Nepal · remote-friendly/.test(main.textContent))
      items.push({ text: 'Nepal · remote-friendly' });
    heroMeta(items);
  }

  if (page === 'contact') {
    var reply = '', based = '';
    main.querySelectorAll('.nrs-contact-context > div').forEach(function (d) {
      var label = (d.querySelector('strong') || {}).textContent || '';
      var value = (d.querySelector('span') || {}).textContent || '';
      if (/Typical reply/i.test(label)) { d.classList.add('pv-avail'); reply = value.trim(); }
      if (/Based in/i.test(label)) based = value.trim();
    });
    /* pair each label with its control so the grid is two fields per row */
    var grid = main.querySelector('.nrs-form-grid');
    if (grid) {
      var kids = [].slice.call(grid.children);
      for (var i = 0; i + 1 < kids.length; i += 2) {
        var field = el('div', 'pv-field');
        grid.insertBefore(field, kids[i]);
        field.appendChild(kids[i]);
        field.appendChild(kids[i + 1]);
      }
    }
    var cItems = [];
    if (reply) cItems.push({ text: 'Typical reply ' + reply.toLowerCase(), dot: true });
    if (based) cItems.push({ text: based });
    heroMeta(cItems);
  }

  /* journey strip: Work → About → Contact, current marked */
  var journey = el('nav', 'pv-journey');
  journey.setAttribute('aria-label', 'Work, About, Contact');
  var list = el('ol');
  [['work', 'Work', '/projects'], ['about', 'About', '/about'],
   ['contact', 'Contact', '/contact']].forEach(function (item, i) {
    var li = el('li', item[0] === page ? 'is-current' : '');
    var a = el('a');
    a.href = item[2];
    if (item[0] === page) a.setAttribute('aria-current', 'page');
    a.appendChild(el('span', 'pv-j-num', pad(i + 1)));
    a.appendChild(el('span', 'pv-j-name', item[1]));
    a.appendChild(el('span', 'pv-j-arrow', item[0] === page ? '●' : '↗'));
    a.lastChild.setAttribute('aria-hidden', 'true');
    li.appendChild(a);
    list.appendChild(li);
  });
  journey.appendChild(list);
  main.appendChild(journey);

  /* reveal via IO; motion layer separately handles h2s */
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced && 'IntersectionObserver' in window) {
    var targets = main.querySelectorAll(
      '.nrs-work-card,.nrs-flagship-proof article,.nrs-experience-list > article,' +
      '.agent-capability,.agent-stat,.nrs-contact-context > div,' +
      '.nrs-contact-prep-v4 li,.pv-journey li,.pv-hero-meta');
    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; });
      batch.forEach(function (e, i) {
        e.target.style.setProperty('--pv-d', Math.min(i, 5) * 60 + 'ms');
        e.target.classList.add('pv-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    targets.forEach(function (t) { t.classList.add('pv-rv'); io.observe(t); });
  }

  /* flat device frames + lightbox for existing figures (About credentials) */
  function ratio(img) {
    var w = +img.getAttribute('width'), h = +img.getAttribute('height');
    return w && h ? w / h : null;
  }
  /* AVIF diet: <picture> AVIF/WebP sources must survive JS reparenting
     and clone/lightbox paths, or the browser reselects the SVG fallback. */
  var avifOK = document.createElement('canvas').toDataURL('image/avif').indexOf('data:image/avif') === 0;
  function bestSrcset(img) {
    var pic = img.closest('picture');
    if (pic) {
      var s = pic.querySelector('source[type="image/avif"]');
      if (s && (avifOK || img.currentSrc.indexOf('.avif') !== -1)) return s.getAttribute('srcset');
      s = pic.querySelector('source[type="image/webp"]');
      if (s) return s.getAttribute('srcset');
    }
    return img.getAttribute('srcset');
  }
  function imgNode(img) { return img.closest('picture') || img; }
  function largest(img) {
    var s = bestSrcset(img);
    if (!s) return img.src;
    var p = s.split(',').map(function (x) { return x.trim().split(/\s+/)[0]; });
    return p[p.length - 1];
  }
  var dlg = el('dialog');
  dlg.id = 'pv-lightbox';
  dlg.innerHTML = '<div class="pv-lb-head"><span>SCREEN · CLICK OUTSIDE / ESC TO CLOSE</span>' +
    '<button type="button">Close ✕</button></div><div class="pv-lb-body"><img alt=""></div>' +
    '<p class="pv-lb-cap"></p>';
  document.body.appendChild(dlg);
  dlg.querySelector('button').onclick = function () { dlg.close(); };
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  function open(img, cap) {
    var i = dlg.querySelector('img');
    i.src = largest(img); i.alt = img.alt || '';
    dlg.querySelector('.pv-lb-cap').textContent = cap || img.alt || '';
    dlg.showModal();
  }
  function wrap(fig) {
    if (fig.dataset.pv) return;
    var img = fig.querySelector('img');
    if (!img) return;
    var r = ratio(img);
    if (r === null) {
      img.addEventListener('load', function () {
        if (img.naturalHeight > img.naturalWidth * 1.4) {
          fig.classList.replace('pv-browser', 'pv-phone');
          var b = fig.querySelector('.pv-bar'); if (b) b.remove();
        } else if (img.naturalHeight > img.naturalWidth * 2.2) fig.classList.add('pv-tall');
      });
      r = 1.6;
    }
    var w = +img.getAttribute('width') || 0;
    var phone = r < 0.72 && w <= 1300, tall = r < 0.45 && w > 1300;
    fig.dataset.pv = '1';
    fig.classList.add('pv-fig', phone ? 'pv-phone' : 'pv-browser');
    if (tall) fig.classList.add('pv-tall');
    var cap = fig.querySelector('figcaption');
    var dev = el('div', 'pv-device');
    dev.title = 'Click to enlarge';
    var screen = el('div', 'pv-screen');
    if (!phone) {
      var bar = el('div', 'pv-bar');
      bar.innerHTML = '<i></i><i></i><i></i><span></span>';
      bar.querySelector('span').textContent = location.hostname + location.pathname;
      dev.appendChild(bar);
    }
    var node = imgNode(img);
    node.parentNode.insertBefore(dev, node);
    screen.appendChild(node);
    dev.appendChild(screen);
    dev.addEventListener('click', function () {
      open(img, cap ? cap.textContent.trim() : '');
    });
  }
  main.querySelectorAll('figure.workspace-evidence-figure,figure.agent-case-cover').forEach(wrap);
  main.querySelectorAll('img[src^="/assets/"]').forEach(function (img) {
    if (img.closest('figure,a,.nrs-work-card-media,.workspace-story-image,.pv-device')) return;
    var fig = el('figure');
    var node = imgNode(img);
    node.parentNode.insertBefore(fig, node);
    fig.appendChild(node);
    wrap(fig);
  });
})();

/* PREVIEW ONLY — load 120fps motion layer (all pages, no HTML change) */
(function(){function loadMotion(){var l=document.createElement('link');l.rel='stylesheet';
l.href='/preview-motion.css?v=20261227g';if(!document.querySelector('link[href^="/preview-motion.css"],link[href^="/bundle-"]'))document.head.appendChild(l);
var s=document.createElement('script');s.src='/preview-motion.js?v=20261227g';
s.defer=true;(document.body||document.documentElement).appendChild(s);}
if('requestIdleCallback' in window)requestIdleCallback(loadMotion,{timeout:1200});else setTimeout(loadMotion,350);})();
