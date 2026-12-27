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


  /* ---- blog archive: topic filter + search (JS-only; no-JS shows all) ---- */
  if (document.body.classList.contains('pv-blog')) {
    var grid = main.querySelector('.workspace-story-grid');
    var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll('.workspace-story-card')) : [];
    var feature = main.querySelector('.workspace-blog-feature');
    var featureCard = feature && feature.querySelector('.workspace-story-card');
    if (featureCard) cards.unshift(featureCard);
    var indexLinks = Array.prototype.slice.call(main.querySelectorAll('.workspace-writing-index a'));
    var topics = [
      ['all', 'All notes', null],
      ['saas', 'SaaS & dashboards', /saas|dashboard/],
      ['audit', 'UX audits', /audit/],
      ['handoff', 'Handoff', /handoff/],
      ['web3', 'Web3 & fintech', /web3|wallet|crypto|fintech|transaction/],
      ['systems', 'Design systems', /design-system/],
      ['websites', 'Websites & portfolio', /website|portfolio|service-websites|gaming|beautiful-interface|hire-product/]
    ];
    function haystack(node) {
      return ((node.getAttribute('href') || '') + ' ' + node.textContent).toLowerCase();
    }
    if (grid && cards.length) {
      var tools = el('div', 'pv-blog-tools');
      var searchWrap = el('div', 'pv-blog-search');
      var label = el('label', 'mono', 'Search notes');
      label.setAttribute('for', 'pv-blog-q');
      var input = el('input', 'pv-blog-input');
      input.id = 'pv-blog-q';
      input.type = 'search';
      input.placeholder = 'Try “empty states”, “wallet”, “handoff”…';
      input.setAttribute('autocomplete', 'off');
      searchWrap.appendChild(label);
      searchWrap.appendChild(input);
      var chips = el('div', 'pv-blog-chips');
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', 'Filter by topic');
      var count = el('p', 'pv-blog-count mono');
      count.setAttribute('aria-live', 'polite');
      var empty = el('p', 'pv-blog-empty', 'No notes match that yet. Clear the search or pick another topic.');
      empty.hidden = true;
      var active = 'all';
      var buttons = topics.map(function (topic) {
        var b = el('button', 'pv-blog-chip', topic[1]);
        b.type = 'button';
        b.dataset.topic = topic[0];
        b.setAttribute('aria-pressed', topic[0] === 'all' ? 'true' : 'false');
        b.addEventListener('click', function () { active = topic[0]; apply(); });
        chips.appendChild(b);
        return b;
      });
      function matches(node) {
        var text = haystack(node);
        var topic = topics.filter(function (t) { return t[0] === active; })[0];
        if (topic && topic[2] && !topic[2].test(text)) return false;
        return input.value.toLowerCase().split(/\s+/).filter(Boolean)
          .every(function (word) { return text.indexOf(word) !== -1; });
      }
      function apply() {
        var shown = 0;
        cards.forEach(function (card) {
          var ok = matches(card);
          card.hidden = !ok;
          if (card === featureCard && feature) feature.hidden = !ok;
          if (ok) { shown++; card.classList.add('pv-in'); }
        });
        indexLinks.forEach(function (link) { link.hidden = !matches(link); });
        buttons.forEach(function (b) {
          b.setAttribute('aria-pressed', b.dataset.topic === active ? 'true' : 'false');
        });
        count.textContent = 'Showing ' + shown + ' of ' + cards.length + ' notes';
        empty.hidden = shown !== 0;
        try {
          var url = new URL(window.location.href);
          if (active !== 'all') url.searchParams.set('topic', active); else url.searchParams.delete('topic');
          if (input.value.trim()) url.searchParams.set('q', input.value.trim()); else url.searchParams.delete('q');
          window.history.replaceState(null, '', url);
        } catch (e) { /* file:// preview */ }
      }
      input.addEventListener('input', apply);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { input.value = ''; apply(); }
      });
      tools.appendChild(searchWrap);
      tools.appendChild(chips);
      tools.appendChild(count);
      grid.parentNode.insertBefore(tools, grid);
      grid.parentNode.insertBefore(empty, grid.nextSibling);
      try {
        var params = new URLSearchParams(window.location.search);
        if (topics.some(function (t) { return t[0] === params.get('topic'); })) active = params.get('topic');
        if (params.get('q')) input.value = params.get('q');
      } catch (e) { /* ignore */ }
      apply();
    }
  }

  /* ---- article: read time, collapsible contents, active section ---- */
  if (document.body.classList.contains('pv-article')) {
    var article = main.querySelector('article');
    var byline = main.querySelector('.editorial-byline');
    if (article && byline && !byline.querySelector('.pv-read-time')) {
      var words = article.textContent.trim().split(/\s+/).length;
      byline.appendChild(el('span', 'pv-read-time',
        Math.max(1, Math.round(words / 200)) + ' min read'));
    }
    var toc = main.querySelector('.editorial-toc');
    if (toc) {
      var list = toc.querySelector('ul');
      if (list) {
        if (!list.id) list.id = 'pv-toc-list';
        var toggle = el('button', 'pv-toc-toggle', 'Contents');
        toggle.type = 'button';
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', list.id);
        toc.classList.add('pv-toc-closed');
        toggle.addEventListener('click', function () {
          var closed = toc.classList.toggle('pv-toc-closed');
          toggle.setAttribute('aria-expanded', closed ? 'false' : 'true');
        });
        list.addEventListener('click', function (e) {
          if (e.target.closest('a') && window.innerWidth <= 900) {
            toc.classList.add('pv-toc-closed');
            toggle.setAttribute('aria-expanded', 'false');
          }
        });
        toc.insertBefore(toggle, list);
      }
      if ('IntersectionObserver' in window) {
        var tocLinks = {};
        toc.querySelectorAll('a[href^="#"]').forEach(function (a) {
          tocLinks[a.getAttribute('href').slice(1)] = a;
        });
        var spy = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            Object.keys(tocLinks).forEach(function (id) {
              tocLinks[id].classList.toggle('pv-toc-active', id === entry.target.id);
            });
          });
        }, { rootMargin: '-20% 0px -70% 0px' });
        main.querySelectorAll('section[id]').forEach(function (section) {
          if (tocLinks[section.id]) spy.observe(section);
        });
      }
    }
  }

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
