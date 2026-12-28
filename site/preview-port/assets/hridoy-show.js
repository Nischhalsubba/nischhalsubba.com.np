/* Showcase interactions: live rail, FAQ accordion, shop search/filter/sort, gallery.
   Loaded after hridoy-doc.js. Accordion buttons are nested in h3 so the doc
   sheet's .hacc>button handler never binds; this file owns single-open. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* FAQ accordion: single-open across all topics */
  var accs = $$('.hacc');
  accs.forEach(function (x) { var sg = $('.sign', x); if (sg) sg.textContent = '+'; });
  accs.forEach(function (item) {
    var btn = $('button', item), sign = $('.sign', item);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var willOpen = !item.classList.contains('open');
      accs.forEach(function (x) {
        x.classList.remove('open');
        var b = $('button', x), s = $('.sign', x);
        if (b) b.setAttribute('aria-expanded', 'false');
        if (s) s.textContent = '+';
      });
      if (willOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        if (sign) sign.textContent = '+';
      }
    });
  });
  /* FAQ topic rail scrollspy */
  var topicLinks = $$('[data-faq-topic]');
  if (topicLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    topicLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        topicLinks.forEach(function (a) { a.classList.remove('is-active'); });
        if (byId[e.target.id]) byId[e.target.id].classList.add('is-active');
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    $$('.hfaq-group').forEach(function (g) { io2.observe(g); });
  }

  /* LIVE rail: filter, scrollspy, prev/next, progress */
  var liveItems = $$('[data-live-item]');
  if (liveItems.length) {
    var nowEl = $('[data-live-now]'), totalEl = $('[data-live-total]'),
        thumbEl = $('[data-live-thumb]'), nameEl = $('[data-live-name]'), progEl = $('[data-live-progress]'),
        countEl = $('[data-live-count]'), filterEl = $('[data-live-filter]'),
        indexRows = $$('[data-live-index]'), current = liveItems[0];
    var visible = function () { return liveItems.filter(function (i) { return i.style.display !== 'none'; }); };
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    function setCurrent(item) {
      var vis = visible(), idx = vis.indexOf(item);
      if (idx < 0) return;
      current = item;
      liveItems.forEach(function (i) { i.classList.toggle('is-active', i === item); });
      var activeRow = null;
      indexRows.forEach(function (r) {
        var a = $('a', r);
        var on = !!a && a.getAttribute('href') === '#' + item.id;
        r.classList.toggle('is-active', on);
        if (a) {
          if (on) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        }
        if (on) activeRow = r;
      });
      /* Keep the active row inside the index list's own scroll box (it used
         to stay at 01/02 while NOW VIEWING reached 10/10). Manual scrollTop
         on the list only, so the page itself never jumps. */
      if (activeRow) {
        var list = activeRow.closest('.hlive-list');
        if (list && list.scrollHeight > list.clientHeight) {
          var top = activeRow.offsetTop - list.offsetTop;
          var bottom = top + activeRow.offsetHeight;
          if (top < list.scrollTop) list.scrollTop = top;
          else if (bottom > list.scrollTop + list.clientHeight) {
            list.scrollTop = bottom - list.clientHeight;
          }
        }
      }
      if (nowEl) nowEl.textContent = pad(idx + 1);
      if (totalEl) totalEl.textContent = '/ ' + pad(vis.length);
      if (nameEl) nameEl.textContent = item.getAttribute('data-name') || '';
      if (thumbEl) {
        /* Finalizer wraps thumb in <picture>; stale <source> srcsets would
           keep showing the first project, so point them at the same image. */
        var pic = thumbEl.closest('picture');
        if (pic) $$('source', pic).forEach(function (s) { s.srcset = item.getAttribute('data-img'); });
        thumbEl.removeAttribute('srcset');
        thumbEl.src = item.getAttribute('data-img');
        thumbEl.alt = (item.getAttribute('data-name') || 'Live project') + ' preview';
        var fitThumb = function () {
          thumbEl.classList.toggle('hdoc2-thumb-contain',
            !!(thumbEl.naturalWidth && thumbEl.naturalHeight && thumbEl.naturalWidth / thumbEl.naturalHeight < 0.9));
        };
        if (thumbEl.complete && thumbEl.naturalWidth) fitThumb();
        thumbEl.onload = fitThumb;
      }
      var pv = $('[data-live-prev]'), nx = $('[data-live-next]');
      if (pv) pv.disabled = idx <= 0;
      if (nx) nx.disabled = idx >= vis.length - 1;
      if (progEl) {
        progEl.innerHTML = vis.map(function (_, i) {
          return '<span class="' + (i < idx ? 'done' : i === idx ? 'on' : '') + '"></span>';
        }).join('');
      }
    }
    function applyFilter() {
      var f = filterEl ? filterEl.value : 'All industries';
      liveItems.forEach(function (i) {
        i.style.display = (f === 'All industries' || i.getAttribute('data-hfilter-item') === f) ? '' : 'none';
      });
      /* Index rows sync with the filter (Fintech -> the single piHub row),
         renumbered to the visible position so NOW VIEWING 01/01 and the
         highlighted row agree. hidden + inline display both set: bundle
         rules must not resurrect filtered rows. */
      var rowNo = 0;
      indexRows.forEach(function (r) {
        var show = (f === 'All industries' || r.getAttribute('data-live-index') === f);
        r.hidden = !show;
        r.style.display = show ? '' : 'none';
        if (show) {
          rowNo += 1;
          var num = $('a span', r);
          if (num) num.textContent = pad(rowNo);
        }
      });
      var vis = visible();
      var cb = $('[data-live-clear]');
      if (cb) cb.hidden = f === 'All industries';
      if (countEl) countEl.textContent = 'Showing ' + vis.length + ' of ' + liveItems.length + ' live entries';
      if (vis.length) setCurrent(vis[0]);
    }
    if (filterEl) {
      $$('option', filterEl).forEach(function (o) {
        var n = o.value === 'All industries' ? liveItems.length
          : liveItems.filter(function (i) { return i.getAttribute('data-hfilter-item') === o.value; }).length;
        o.textContent = o.value + ' (' + n + ')';
      });
      filterEl.addEventListener('change', applyFilter);
    }
    var clearBtn = $('[data-live-clear]');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (filterEl) filterEl.value = 'All industries';
      applyFilter();
    });
    function step(dir) {
      var vis = visible(), idx = vis.indexOf(current);
      var next = vis[idx + dir]; /* clamp: ends are disabled, no wrap */
      if (next) next.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    var prev = $('[data-live-prev]'), nextB = $('[data-live-next]');
    if (prev) prev.addEventListener('click', function () { step(-1); });
    if (nextB) nextB.addEventListener('click', function () { step(1); });
    /* Portrait posters: blurred backdrop + contain (no over-zoom crop). */
    liveItems.forEach(function (item) {
      var img = $('.hlive-media img', item), media = $('.hlive-media', item);
      if (!img || !media) return;
      var tag = function () {
        if (!img.naturalWidth || !img.naturalHeight) return;
        if (img.naturalWidth / img.naturalHeight >= 0.9) return;
        media.classList.add('hdoc2-portrait-media');
        media.style.setProperty('--hdoc2-bg', 'url("' + (img.currentSrc || img.src) + '")');
      };
      if (img.complete && img.naturalWidth) tag();
      img.addEventListener('load', tag);
    });
    /* Scroll sync: current = last visible item whose top passed 42% of the
       viewport. Deterministic (the old IO band could settle on a stale item,
       leaving thumb/name/progress mismatched). */
    var ticking = false;
    function syncFromScroll() {
      ticking = false;
      var vis = visible();
      if (!vis.length) return;
      var line = window.innerHeight * 0.42, chosen = vis[0];
      vis.forEach(function (item) {
        if (item.getBoundingClientRect().top <= line) chosen = item;
      });
      if (chosen !== current) setCurrent(chosen);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(syncFromScroll); }
    }, { passive: true });
    indexRows.forEach(function (r) {
      var a = $('a', r);
      if (!a) return;
      a.addEventListener('click', function () {
        var item = document.getElementById(a.getAttribute('href').slice(1));
        if (item) setCurrent(item);
      });
    });
    var hint = $('[data-live-hint]');
    if (hint) {
      var hintTick = function () { hint.classList.toggle('is-on', window.scrollY > 600); };
      window.addEventListener('scroll', hintTick, { passive: true });
      hintTick();
    }
    applyFilter();
    syncFromScroll();
  }

  /* SHOP search / price-band filter / sort */
  var cards = $$('[data-shop-card]');
  if (cards.length) {
    var search = $('[data-shop-search]'), count = $('[data-shop-count]'),
        empty = $('[data-shop-empty]'), grid = $('[data-shop-grid]'),
        band = 'all', sort = 'featured', offers = cards.filter(function (c) { return c.hasAttribute('data-band'); });
    var order = offers.slice();
    function render() {
      var q = search ? search.value.trim().toLowerCase() : '';
      var shown = offers.filter(function (c) {
        return (band === 'all' || c.getAttribute('data-band') === band || c.getAttribute('data-cat') === band) &&
               (!q || c.getAttribute('data-search').toLowerCase().indexOf(q) > -1);
      });
      var priceKey = function (c) { return c.getAttribute('data-band') === 'scope' ? Infinity : (+c.getAttribute('data-price') || Infinity); };
      var nameKey = function (c) { return c.getAttribute('data-title').replace(/^[^A-Za-z]+/, '').toLowerCase(); };
      if (sort === 'price') shown.sort(function (a, b) { return priceKey(a) - priceKey(b) || nameKey(a).localeCompare(nameKey(b)); });
      if (sort === 'name') shown.sort(function (a, b) { return nameKey(a).localeCompare(nameKey(b)); });
      if (sort === 'featured') shown.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
      offers.forEach(function (c) { c.style.display = shown.indexOf(c) > -1 ? '' : 'none'; });
      shown.forEach(function (c) { grid.appendChild(c); });
      var unsure = $('.hshop-unsure');
      if (unsure) { unsure.style.display = shown.length ? '' : 'none'; grid.appendChild(unsure); }
      if (count) count.textContent = 'Showing ' + shown.length + ' of ' + offers.length + ' offers';
      if (empty) empty.hidden = shown.length > 0;
    }
    if (search) search.addEventListener('input', render);
    $$('[data-shop-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        band = b.getAttribute('data-shop-filter');
        $$('[data-shop-filter]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        render();
      });
    });
    $$('[data-shop-sort]').forEach(function (b) {
      b.addEventListener('click', function () {
        sort = b.getAttribute('data-shop-sort');
        $$('[data-shop-sort]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        render();
      });
    });
    var reset = $('[data-shop-reset]');
    if (reset) reset.addEventListener('click', function () {
      if (search) search.value = '';
      band = 'all';
      $$('[data-shop-filter]').forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-shop-filter') === 'all' ? 'true' : 'false'); });
      render();
    });
    render();
  }

  /* Currency toggle USD/NPR (ALL offers: kits Rs 6,499/5,199, mentoring
     Rs 4,599, brand Rs 7,299/hr, product quoted in both) */
  var curBtns = $$('[data-currency]');
  if (curBtns.length) {
    var setCurrency = function (cur) {
      $$('[data-price-usd]').forEach(function (el) {
        el.textContent = cur === 'npr' ? el.getAttribute('data-price-npr') : el.getAttribute('data-price-usd');
      });
      curBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-currency') === cur ? 'true' : 'false'); });
      try { localStorage.setItem('shop-currency', cur); } catch (e) {}
    };
    curBtns.forEach(function (b) { b.addEventListener('click', function () { setCurrency(b.getAttribute('data-currency')); }); });
    var saved = null;
    try { saved = localStorage.getItem('shop-currency'); } catch (e) {}
    if (saved === 'npr' || saved === 'usd') setCurrency(saved);
  }

  /* Detail gallery */
  var main = $('[data-gallery-main]');
  if (main) {
    var caption = $('[data-gallery-caption]');
    var thumbs = $$('[data-gallery-thumb]');
    var gallery = main.closest('.hgallery');
    if (gallery) {
      gallery.tabIndex = 0;
      gallery.setAttribute('aria-label', 'Project gallery. Use left and right arrow keys to change image.');
      gallery.addEventListener('keydown', function (e) {
        var keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
        if (keys.indexOf(e.key) < 0 || !thumbs.length) return;
        e.preventDefault();
        var cur = thumbs.findIndex(function (t) { return t.getAttribute('aria-pressed') === 'true'; });
        var next = e.key === 'Home' ? 0 : e.key === 'End' ? thumbs.length - 1
          : (cur + (e.key === 'ArrowRight' ? 1 : -1) + thumbs.length) % thumbs.length;
        thumbs[next].click();
        thumbs[next].focus();
      });
    }
    thumbs.forEach(function (t) {
      t.addEventListener('click', function () {
        var img = $('img', t);
        if (!img) return;
        main.src = img.src; main.alt = img.alt;
        if (caption) caption.textContent = img.alt;
        $$('[data-gallery-thumb]').forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
      });
    });
  }
})();
