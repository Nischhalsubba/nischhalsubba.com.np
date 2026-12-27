/* PREVIEW ONLY — editorial detail pages.
   Only job: wrap screens in a quiet device frame, alternate chapters,
   plain lightbox. No scroll handling, no observers, no motion. */
(function () {
  var main = document.querySelector('.agent-main') || document.body;

  /* chapters: copy one side, screens the other; alternate every other one.
     Static layout only — nothing sticky, nothing moves on scroll. */
  main.querySelectorAll('.editorial-chapter').forEach(function (ch, i) {
    var copy = document.createElement('div'); copy.className = 'ed-copy';
    var screens = document.createElement('div'); screens.className = 'ed-screens';
    [].slice.call(ch.children).forEach(function (node) {
      if (node.classList && (node.classList.contains('editorial-screen-sequence') || node.tagName === 'FIGURE')) {
        screens.appendChild(node);
      } else {
        copy.appendChild(node);
      }
    });
    ch.classList.add('ed-chapter');
    if (i % 2 === 1) ch.classList.add('ed-alt');
    ch.appendChild(copy);
    if (screens.children.length) ch.appendChild(screens);
  });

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

  var dlg = document.createElement('dialog'); dlg.id = 'ed-lightbox';
  dlg.innerHTML = '<div class="ed-lb-head"><span>Screen</span><button type="button">Close</button></div>' +
    '<div class="ed-lb-body"><img alt=""></div><p class="ed-lb-cap"></p>';
  document.body.appendChild(dlg);
  dlg.querySelector('button').onclick = function () { dlg.close(); };
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  function open(img, cap) {
    var i = dlg.querySelector('img');
    i.src = largest(img); i.alt = img.alt || '';
    dlg.querySelector('.ed-lb-cap').textContent = cap || img.alt || '';
    dlg.showModal();
  }

  function wrap(fig) {
    if (fig.dataset.ed) return;
    var img = fig.querySelector('img'); if (!img) return;
    var r = ratio(img);
    if (r === null) {
      img.addEventListener('load', function () {
        if (img.naturalHeight > img.naturalWidth * 1.4) {
          fig.classList.replace('ed-browser', 'ed-phone');
          var b = fig.querySelector('.ed-bar'); if (b) b.remove();
        } else if (img.naturalHeight > img.naturalWidth * 2.2) {
          fig.classList.add('ed-tall');
        }
      });
      r = 1.6;
    }
    var w = +img.getAttribute('width') || 0;
    var phone = r < 0.72 && w <= 1300, tall = r < 0.45 && w > 1300;
    fig.dataset.ed = '1';
    fig.classList.add('ed-fig', phone ? 'ed-phone' : 'ed-browser');
    if (tall) fig.classList.add('ed-tall');
    var cap = fig.querySelector('figcaption');
    var dev = document.createElement('div'); dev.className = 'ed-device'; dev.title = 'Click to enlarge';
    var screen = document.createElement('div'); screen.className = 'ed-screen';
    if (!phone) {
      var bar = document.createElement('div'); bar.className = 'ed-bar';
      bar.innerHTML = '<i></i><i></i><i></i><span>' + location.hostname + location.pathname + '</span>';
      dev.appendChild(bar);
    }
    var node = imgNode(img);
    node.parentNode.insertBefore(dev, node);
    screen.appendChild(node); dev.appendChild(screen);
    dev.addEventListener('click', function () { open(img, cap ? cap.textContent.trim() : ''); });
  }

  main.querySelectorAll('figure.workspace-evidence-figure,figure.agent-case-cover,.editorial-lead-screen figure,.section-container>figure')
    .forEach(wrap);
  main.querySelectorAll('img[src^="/assets/"]').forEach(function (img) {
    if (img.closest('figure,a,.nrs-work-card-media,.workspace-story-image,.ed-device')) return;
    var fig = document.createElement('figure');
    var node = imgNode(img); node.parentNode.insertBefore(fig, node); fig.appendChild(node); wrap(fig);
  });

  /* mobile-app case: most screens are phones. Wider text column and a
     lead trio (lead phone + two dimmed peeks from later screens) so
     the page width is composed, not one phone floating at the right. */
  var phones = main.querySelectorAll('figure.ed-phone');
  var browsers = main.querySelectorAll('figure.ed-browser');
  if (phones.length >= 6 && phones.length > browsers.length) {
    main.classList.add('ed-mobile-case');
    var lead = main.querySelector('.editorial-lead-screen figure.ed-phone');
    if (lead) {
      var trio = document.createElement('div'); trio.className = 'ed-lead-trio';
      lead.parentNode.insertBefore(trio, lead); trio.appendChild(lead);
      var seen = {}, added = 0;
      var leadImg = lead.querySelector('img');
      if (leadImg) seen[leadImg.src] = 1;
      phones.forEach(function (fig) {
        if (added >= 2 || fig === lead) return;
        var img = fig.querySelector('img');
        /* Skip the demo poster: same screen as the lead, and its
           .pv-demo-poster absolute positioning collapses the clone
           to a thin bar instead of a phone. */
        if (!img || img.classList.contains('pv-demo-poster') || seen[img.src]) return;
        seen[img.src] = 1;
        var clone = fig.cloneNode(true);
        clone.classList.add('ed-lead-peek');
        clone.setAttribute('aria-hidden', 'true');
        var cap = clone.querySelector('figcaption');
        if (cap) cap.remove();
        clone.querySelectorAll('.pm-rv,.rv').forEach(function (el) {
          el.classList.remove('pm-rv', 'rv');
        });
        clone.classList.remove('pm-rv', 'rv');
        var cloneImg = clone.querySelector('img');
        if (cloneImg) cloneImg.loading = 'eager';
        trio.appendChild(clone); added++;
      });
    }
  }
})();

/* PREVIEW ONLY — scrollytelling for screenshot-heavy sections only.
   Sticky large device + scrolling text steps + crossfade, driven by
   IntersectionObserver. Native scroll: no hijack, no Lenis, no
   auto-scroll, no progress rail. Chapters need 3+ screens; plain
   evidence sections (ETL) need 2+. Everything else stays editorial. */
(function () {
  var main = document.querySelector('.agent-main') || document.body;

  function figuresIn(el) {
    return [].slice.call(el.querySelectorAll('figure.ed-fig'));
  }

  function makeScrolly(section, copy, screens) {
    var figs = figuresIn(screens);
    if (figs.length < 2) return;
    var phones = figs.filter(function (f) { return f.classList.contains('ed-phone'); }).length;

    var stage = document.createElement('div');
    stage.className = 'ed-stage ' + (phones > figs.length / 2 ? 'ed-stage-phone' : 'ed-stage-browser');
    var inner = document.createElement('div'); inner.className = 'ed-stage-inner';
    stage.appendChild(inner);

    var steps = document.createElement('div'); steps.className = 'ed-steps';
    figs.forEach(function (fig, i) {
      var cap = fig.querySelector('figcaption');
      var img = fig.querySelector('img');
      var text = (cap && cap.textContent.trim()) || (img && img.alt) || '';
      var step = document.createElement('div'); step.className = 'ed-step';
      step.dataset.index = i;
      var idx = document.createElement('p'); idx.className = 'ed-step-index';
      idx.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + ('0' + figs.length).slice(-2);
      var p = document.createElement('p'); p.className = 'ed-step-text'; p.textContent = text;
      step.appendChild(idx); step.appendChild(p); steps.appendChild(step);
      inner.appendChild(fig);
    });

    screens.innerHTML = '';
    screens.appendChild(stage);
    var tradeoff = copy.querySelector('.editorial-tradeoff');
    copy.appendChild(steps);
    if (tradeoff) copy.appendChild(tradeoff);
    section.classList.add('ed-scrolly',
      phones > figs.length / 2 ? 'ed-scrolly-phone' : 'ed-scrolly-browser');

    var stepEls = [].slice.call(steps.children);
    function activate(i) {
      var peek = i + 1 < figs.length ? i + 1 : i - 1;
      figs.forEach(function (f, j) {
        f.classList.toggle('is-active', j === i);
        f.classList.toggle('is-peek', j === peek);
      });
      stepEls.forEach(function (s, j) { s.classList.toggle('is-active', j === i); });
      [i, i + 1].forEach(function (j) {
        var img = figs[j] && figs[j].querySelector('img');
        if (img && img.loading === 'lazy') img.loading = 'eager';
      });
    }
    activate(0);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) activate(+e.target.dataset.index);
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    stepEls.forEach(function (s) { io.observe(s); });
  }

  /* chapters with 3+ screens */
  main.querySelectorAll('.ed-chapter').forEach(function (ch) {
    var copy = ch.querySelector(':scope > .ed-copy');
    var screens = ch.querySelector(':scope > .ed-screens');
    if (copy && screens && figuresIn(screens).length >= 3) makeScrolly(ch, copy, screens);
  });

  /* plain evidence sections with 2+ screens (ETL case) */
  main.querySelectorAll('.section-container:not(.ed-chapter)').forEach(function (sec) {
    var figs = figuresIn(sec);
    if (figs.length < 2) return;
    var copy = document.createElement('div'); copy.className = 'ed-copy';
    var screens = document.createElement('div'); screens.className = 'ed-screens';
    [].slice.call(sec.children).forEach(function (node) {
      if (node.tagName === 'FIGURE') screens.appendChild(node);
      else copy.appendChild(node);
    });
    sec.classList.add('ed-chapter');
    sec.appendChild(copy); sec.appendChild(screens);
    makeScrolly(sec, copy, screens);
  });
})();

/* PREVIEW ONLY — load 120fps motion layer (all pages, no HTML change) */
(function(){function loadMotion(){var l=document.createElement('link');l.rel='stylesheet';
l.href='/preview-motion.css?v=20261227i';if(!document.querySelector('link[href^="/preview-motion.css"],link[href^="/bundle-"]'))document.head.appendChild(l);
var s=document.createElement('script');s.src='/preview-motion.js?v=20261227i';
s.defer=true;(document.body||document.documentElement).appendChild(s);}
if('requestIdleCallback' in window)requestIdleCallback(loadMotion,{timeout:1200});else setTimeout(loadMotion,350);})();

/* PREVIEW ONLY — flagship case treatment, all 10 cases. Runs only where
   body.flagship-case is present (case-web / case-mobile / case-etl;
   Sajilo also keeps flagship-sajilo and its hand-written strip/legend).
   Product-first hero, journey strip + annotation legend/pins generated
   from the case's own chapters (ETL: evidence sections), journey phase
   labels, caption cleanup, outcome demo row, quiet chapter index rail.
   Native scroll: no hijack, no auto-scroll, no progress bar. */
(function () {
  if (!document.body.classList.contains('flagship-case')) return;
  var isSajilo = document.body.classList.contains('flagship-sajilo');
  var isMobile = document.body.classList.contains('case-mobile');
  var isETL = document.body.classList.contains('case-etl');
  var main = document.querySelector('.agent-main') || document.body;

  function text(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }
  function pad(n) { return ('0' + n).slice(-2); }
  function firstSentence(s, cap) {
    var m = s.match(/^.*?[.!?](?=\s|$)/);
    var out = (m ? m[0] : s).trim();
    if (out.length > cap) {
      out = out.slice(0, cap).replace(/\s+\S*$/, '').replace(/[\s\u2014\u2013-]+$/, '') + '…';
    }
    return out;
  }

  /* product-first hero: lead screen moves inside the hero grid
     (Sajilo already ships it there; the other cases keep it as the
     hero's sibling in HTML, so it is moved here, once) */
  var hero = main.querySelector('.agent-case-hero, .nrs-case-hero');
  var lead = main.querySelector('.editorial-lead-screen, .case-hero-img-container');
  if (hero && lead && lead.parentNode !== hero) hero.appendChild(lead);
  if (isETL && hero) {
    var role = hero.querySelector('.body-large + p');
    if (role) role.classList.add('fs-etl-role');
  }

  /* primary action from the hero (demo / live product), if the case has
     one. Browser bars then name that product, not this case-study URL.
     No action link (Hamro, Morajaa): bars keep the existing label. */
  var action = null;
  if (hero) {
    hero.querySelectorAll('.agent-actions a[href], .hero-actions a[href]')
      .forEach(function (a) {
        if (!action && /^https?:\/\//.test(a.href)) action = a;
      });
  }
  if (!action) action = main.querySelector('.pv-demo-play[data-src]');
  var actionHost = '';
  if (action) {
    try { actionHost = new URL(action.href || action.dataset.src).hostname.replace(/^www\./, ''); }
    catch (e) { actionHost = ''; }
  }
  if (actionHost) {
    main.querySelectorAll('.ed-bar span').forEach(function (s) {
      s.textContent = actionHost;
    });
  }

  /* the journey: editorial chapters, or ETL evidence sections
     (the figure sections after #proof) */
  var items = [];
  main.querySelectorAll('.editorial-chapter').forEach(function (el) {
    items.push(el);
  });
  if (!items.length && isETL) {
    var proof = main.querySelector('#proof');
    var after = false;
    main.querySelectorAll('.section-container').forEach(function (sec) {
      if (sec === proof) { after = true; return; }
      if (after && sec.querySelector('figure.ed-fig') && sec.querySelector('h2')) {
        items.push(sec);
      }
    });
  }
  var journey = items.map(function (el, i) {
    if (!el.id) el.id = 'fs-chapter-' + (i + 1);
    var copyP = el.querySelector('.ed-copy > p:not(.ed-step-text)') ||
      el.querySelector(':scope > p');
    var img = el.querySelector('figure img');
    return {
      el: el,
      id: el.id,
      title: text(el.querySelector('h2')),
      note: firstSentence(text(copyP), 160),
      img: img
    };
  });

  /* process artifact strip: one screen per decision, anchors to chapters.
     Sajilo's hand-written strip is kept; the rest are generated here. */
  var strip = main.querySelector('.fs-strip');
  if (!strip && journey.length) {
    strip = document.createElement('section');
    strip.className = 'fs-strip';
    strip.setAttribute('aria-label', isETL ? 'The evidence' : 'The journey');
    var label = document.createElement('p');
    label.className = 'fs-strip-label mono';
    label.textContent = isETL
      ? 'THE EVIDENCE · ' + journey.length + ' SCREENS'
      : 'THE JOURNEY · ' + journey.length + ' DECISIONS';
    strip.appendChild(label);
    var row = document.createElement('ol');
    row.className = 'fs-strip-row';
    row.dataset.count = journey.length;
    journey.forEach(function (item, i) {
      var li = document.createElement('li');
      if (i < 3) li.dataset.pin = i + 1;
      var a = document.createElement('a');
      a.href = '#' + item.id;
      var thumb = document.createElement('span');
      thumb.className = 'fs-strip-thumb';
      if (item.img) {
        var t = document.createElement('img');
        t.src = item.img.getAttribute('src') || item.img.src;
        var pic = item.img.closest('picture');
        var srcset = null;
        if (pic) {
          var avifSrc = pic.querySelector('source[type="image/avif"]');
          var webpSrc = pic.querySelector('source[type="image/webp"]');
          var avifOK2 = document.createElement('canvas').toDataURL('image/avif').indexOf('data:image/avif') === 0 || [].some.call(document.images, function (i) { return i.currentSrc.indexOf('.avif') !== -1; });
          srcset = ((avifOK2 || item.img.currentSrc.indexOf('.avif') !== -1) && avifSrc) ? avifSrc.getAttribute('srcset') : (webpSrc ? webpSrc.getAttribute('srcset') : null);
        }
        if (!srcset) srcset = item.img.getAttribute('srcset');
        if (srcset) t.srcset = srcset;
        t.sizes = '(max-width: 680px) 50vw, 360px';
        t.loading = 'lazy'; t.decoding = 'async'; t.alt = ''; t.width = item.img.naturalWidth || 800; t.height = item.img.naturalHeight || 500;
        thumb.appendChild(t);
      }
      var meta = document.createElement('span');
      meta.className = 'fs-strip-meta mono';
      meta.textContent = pad(i + 1) + (isETL ? ' · EVIDENCE' : ' · DECISION');
      var title = document.createElement('span');
      title.className = 'fs-strip-title';
      title.textContent = item.title;
      var note = document.createElement('span');
      note.className = 'fs-strip-note';
      note.textContent = item.note;
      a.appendChild(thumb); a.appendChild(meta);
      a.appendChild(title); a.appendChild(note);
      li.appendChild(a);
      row.appendChild(li);
    });
    strip.appendChild(row);
    var toc = main.querySelector('.editorial-toc');
    if (toc) toc.parentNode.insertBefore(strip, toc);
    else if (hero && hero.nextSibling) {
      hero.parentNode.insertBefore(strip, hero.nextSibling);
    } else if (hero) hero.parentNode.appendChild(strip);
  } else if (strip) {
    /* Sajilo: tag the first three hand-written items for legend sync */
    strip.querySelectorAll('.fs-strip-row li').forEach(function (li, i) {
      if (i < 3) li.dataset.pin = i + 1;
    });
  }

  /* annotations on the hero screen: numbered markers synced with a plain
     legend (and the strip). Legend text is the first three decisions;
     Sajilo's hand-written legend and pin positions are kept. */
  var legendEl = main.querySelector('.fs-legend');
  if (!legendEl && lead && journey.length) {
    legendEl = document.createElement('ol');
    legendEl.className = 'fs-legend';
    legendEl.setAttribute('aria-label', 'Screen annotations');
    journey.slice(0, 3).forEach(function (item, i) {
      var li = document.createElement('li');
      li.dataset.pin = i + 1;
      var num = document.createElement('span');
      num.textContent = pad(i + 1);
      li.appendChild(num);
      var body = isETL ? firstSentence(item.note, 140) : item.title;
      li.appendChild(document.createTextNode(
        body + (/[.!?…]$/.test(body) ? '' : '.')));
      legendEl.appendChild(li);
    });
    lead.appendChild(legendEl);
  }
  var legend = legendEl ? legendEl.querySelectorAll('li') : [];
  function setOn(n, on) {
    main.querySelectorAll('.fs-pin').forEach(function (p) {
      p.classList.toggle('is-on', on && +p.dataset.pin === n);
    });
    legend.forEach(function (li) {
      li.classList.toggle('is-on', on && +li.dataset.pin === n);
    });
    if (strip) {
      strip.querySelectorAll('li[data-pin]').forEach(function (li) {
        li.classList.toggle('is-on', on && +li.dataset.pin === n);
      });
    }
  }
  var screen = lead
    ? lead.querySelector('.ed-lead-trio > figure .ed-screen, figure .ed-screen')
    : null;
  var pinPos = isSajilo
    ? [{ x: 14.5, y: 36 }, { x: 97, y: 17 }, { x: 28.4, y: 93 }]
    : isMobile
      ? [{ x: 80, y: 14 }, { x: 20, y: 46 }, { x: 80, y: 78 }]
      : [{ x: 8, y: 24 }, { x: 88, y: 42 }, { x: 80, y: 64 }];
  if (screen && legend.length) {
    legend.forEach(function (li, i) {
      var n = +li.dataset.pin;
      var pos = pinPos[i] || pinPos[pinPos.length - 1];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'fs-pin'; b.dataset.pin = n;
      b.style.left = pos.x + '%'; b.style.top = pos.y + '%';
      b.style.setProperty('--fs-i', i);
      b.textContent = pad(n);
      b.setAttribute('aria-label', pad(n) + ' — Annotation ' + n + ': ' + text(li).slice(2));
      b.addEventListener('click', function (e) {
        e.stopPropagation(); setOn(n, true);
      });
      b.addEventListener('mouseenter', function () { setOn(n, true); });
      b.addEventListener('mouseleave', function () { setOn(n, false); });
      b.addEventListener('focus', function () { setOn(n, true); });
      b.addEventListener('blur', function () { setOn(n, false); });
      screen.appendChild(b);

      li.tabIndex = 0;
      li.addEventListener('mouseenter', function () { setOn(n, true); });
      li.addEventListener('mouseleave', function () { setOn(n, false); });
      li.addEventListener('click', function () { setOn(n, true); });
      li.addEventListener('focus', function () { setOn(n, true); });
      li.addEventListener('blur', function () { setOn(n, false); });
      li.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault(); setOn(n, true);
        }
      });
    });
  }

  /* journey chapters read problem -> decision (h2) -> screens -> trade-off.
     Labels only; copy untouched. ETL evidence sections get a phase line. */
  main.querySelectorAll('.editorial-chapter .ed-copy').forEach(function (copy, i) {
    var label = copy.querySelector('.sec-label');
    if (label) label.textContent = pad(i + 1) + ' · Decision';
    var firstP = copy.querySelector('h2 + p');
    if (firstP && !copy.querySelector('.fs-phase')) {
      var phase = document.createElement('p');
      phase.className = 'fs-phase';
      phase.innerHTML = '<b>Problem</b>';
      firstP.parentNode.insertBefore(phase, firstP);
    }
    var tradeoff = copy.querySelector('.editorial-tradeoff');
    if (tradeoff && !tradeoff.querySelector('.fs-phase')) {
      var t = document.createElement('span');
      t.className = 'fs-phase'; t.style.display = 'block';
      t.textContent = 'Trade-off';
      tradeoff.insertBefore(t, tradeoff.firstChild);
    }
  });
  if (isETL) {
    journey.forEach(function (item, i) {
      var host = item.el.querySelector('.ed-copy') || item.el;
      var h2 = host.querySelector('h2');
      if (h2 && !host.querySelector('.fs-phase')) {
        var phase = document.createElement('p');
        phase.className = 'fs-phase';
        phase.innerHTML = '<b>' + pad(i + 1) + '</b> · Evidence';
        h2.parentNode.insertBefore(phase, h2);
      }
    });
  }

  /* caption cleanup: drop the repeated provenance suffix from step
     annotations and the hero caption (it stays in chapter captions,
     the lightbox, the facts and the scope note) */
  function cleanCaption(s) {
    return s
      .replace(/\s*(Full|Complete) (original )?Figma frame[^.]*\.\s*$/, '')
      .replace(/\s*Captured from [^.]*\.\s*$/, '')
      .replace(/\s*Click to enlarge\.?\s*$/, '')
      .trim();
  }
  main.querySelectorAll('.ed-step-text').forEach(function (p) {
    p.textContent = cleanCaption(p.textContent);
  });
  if (lead) {
    var leadCap = lead.querySelector('figure figcaption');
    if (leadCap) leadCap.textContent = cleanCaption(leadCap.textContent);
  }

  /* process strip: one gentle staggered reveal, then done */
  if (strip) {
    strip.querySelectorAll('.fs-strip-row li').forEach(function (li, i) {
      li.style.setProperty('--fs-i', i);
    });
    if ('IntersectionObserver' in window &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { strip.classList.add('fs-in'); io.disconnect(); }
        });
      }, { rootMargin: '0px 0px -12% 0px' });
      io.observe(strip);
    } else {
      strip.classList.add('fs-in');
    }
  }

  /* outcome: test-next and learned side by side, not a narrow left column */
  var val = main.querySelector('#validation');
  if (val && !val.querySelector('.fs-out-cols')) {
    var heads = val.querySelectorAll('h3');
    if (heads.length >= 2) {
      var cols = document.createElement('div'); cols.className = 'fs-out-cols';
      heads.forEach(function (h) {
        var col = document.createElement('div');
        var next = h.nextElementSibling;
        col.appendChild(h);
        if (next) col.appendChild(next);
        cols.appendChild(col);
      });
      val.appendChild(cols);
    }
  }

  /* outcome closes with the case's own demo/product link (from the hero
     actions) and the way back to all work. No action link: All work only. */
  var outcome = val;
  if (!outcome && isETL) {
    main.querySelectorAll('.section-container').forEach(function (sec) {
      if (!outcome && text(sec.querySelector('h2')) === 'Closing') outcome = sec;
    });
    if (!outcome) outcome = main.querySelector('#case-validation');
  }
  if (outcome && !outcome.querySelector('.fs-demo-row')) {
    var rowEl = document.createElement('p');
    rowEl.className = 'fs-demo-row';
    if (action) {
      var a = document.createElement('a');
      a.href = action.href;
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = text(action) + ' ↗';
      rowEl.appendChild(a);
      if (actionHost) {
        var host = document.createElement('span');
        host.textContent = isSajilo ? 'Interactive build · sample data' : actionHost;
        rowEl.appendChild(host);
      }
    }
    var all = document.createElement('a');
    all.href = '/projects';
    all.textContent = 'All work →';
    rowEl.appendChild(all);
    outcome.appendChild(rowEl);
  }

  /* chapter index rail: quiet numbers in the left margin on wide screens
     (CSS-gated), plain anchors, active chapter marked by one observer.
     Native scroll throughout — nothing is hijacked or auto-scrolled. */
  if (journey.length > 1 && !main.querySelector('.fs-rail')) {
    var rail = document.createElement('nav');
    rail.className = 'fs-rail';
    rail.setAttribute('aria-label', isETL ? 'Evidence index' : 'Chapter index');
    var ol = document.createElement('ol');
    journey.forEach(function (item, i) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + item.id;
      a.setAttribute('aria-label', pad(i + 1) + ' — ' + item.title);
      var num = document.createElement('span');
      num.textContent = pad(i + 1);
      var lab = document.createElement('span');
      lab.className = 'fs-rail-label';
      lab.textContent = item.title;
      a.appendChild(num); a.appendChild(lab);
      li.appendChild(a);
      ol.appendChild(li);
    });
    rail.appendChild(ol);
    document.body.appendChild(rail);
    if ('IntersectionObserver' in window) {
      var railItems = ol.querySelectorAll('li');
      var railIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          journey.forEach(function (item, i) {
            railItems[i].classList.toggle('is-active', item.el === e.target);
          });
        });
      }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });
      journey.forEach(function (item) { railIO.observe(item.el); });
    }
  }
})();

/* PREVIEW ONLY — ETL flagship parity with Sajilo (2026-12-25).
   User: ETL still boring title + lots of paragraphs. Same content, same
   order, no invented claims: short dotted H1 + outcome subtitle, text
   sections become phase-labelled two-column chapters, one-screen
   evidence sections become copy/screens chapters alternating like the
   other cases. Journey strip, pins/legend and scrolly already exist. */
(function () {
  if (!document.body.classList.contains('case-etl')) return;
  var main = document.querySelector('.agent-main') || document.body;
  function txt(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }

  /* short title like SAJILO HQ; the refusal line becomes the subtitle */
  var h1 = main.querySelector('.hero-title');
  if (h1 && !h1.querySelector('.fs-etl-subtitle')) {
    h1.innerHTML = 'Confidential<br>ETL Platform' +
      '<span class="fs-etl-subtitle">Nothing invalid written silently — ' +
      'enterprise data integration, names withheld under NDA.</span>';
  }
  /* breadcrumb keeps the short name too, not the full sentence */
  document.querySelectorAll('.workspace-breadcrumb li, .workspace-filebar a, .workspace-filebar span')
    .forEach(function (el) {
      if (/nothing invalid written silently/i.test(txt(el)) && el.children.length === 0) {
        el.textContent = 'Confidential ETL Platform';
      }
    });

  /* text sections -> two-column chapters with phase labels */
  var phases = {
    'case-problem': 'Problem',
    'case-role': 'Role · what I led',
    'case-decisions': 'Decision · the rules',
    'proof': 'Evidence · screen by screen'
  };
  main.querySelectorAll('.section-container').forEach(function (sec) {
    if (sec.querySelector('figure.ed-fig')) return;
    if (!sec.querySelector('h2')) return;
    if (sec.id === 'case-contribution' || sec.id === 'case-validation') return;
    if (/Closing|For teams/.test(txt(sec.querySelector('h2')))) return;
    sec.classList.add('fs-etl-text');
    var label = phases[sec.id];
    if (!label) {
      var h = txt(sec.querySelector('h2'));
      label = h === 'Users' ? 'Users · three accountabilities'
        : h === 'Partial failure is the normal case' ? 'Problem · failure is normal'
        : '';
    }
    var host = sec.querySelector('.section-header') || sec;
    if (label && !host.querySelector('.fs-phase,.case-label')) {
      var p = document.createElement('p');
      p.className = 'fs-phase';
      p.innerHTML = '<b>' + label.split(' · ')[0] + '</b>' +
        (label.indexOf(' · ') > -1 ? ' · ' + label.split(' · ')[1] : '');
      host.insertBefore(p, host.firstChild);
    }
    /* five verbs: designed line instead of a bold paragraph */
    sec.querySelectorAll('p').forEach(function (par) {
      if (/^Migrate · Integrate · Validate · Monitor · Govern\.$/.test(txt(par))) {
        par.classList.add('fs-etl-verbs');
      }
    });
  });

  /* one-screen evidence sections -> copy/screens chapters, alternating.
     Multi-screen sections already became scrolly chapters above. */
  var proof = main.querySelector('#proof');
  var after = false, idx = 0;
  main.querySelectorAll('.section-container').forEach(function (sec) {
    if (sec === proof) { after = true; return; }
    if (!after) return;
    var figs = sec.querySelectorAll('figure.ed-fig');
    if (!figs.length || !sec.querySelector('h2')) return;
    idx++;
    if (sec.classList.contains('ed-chapter')) {
      if (idx % 2 === 0) sec.classList.add('ed-alt');
      return;
    }
    var copy = document.createElement('div'); copy.className = 'ed-copy';
    var screens = document.createElement('div'); screens.className = 'ed-screens';
    [].slice.call(sec.children).forEach(function (node) {
      if (node.tagName === 'FIGURE') screens.appendChild(node);
      else copy.appendChild(node);
    });
    sec.classList.add('ed-chapter', 'fs-etl-chapter');
    if (idx % 2 === 0) sec.classList.add('ed-alt');
    sec.appendChild(copy);
    sec.appendChild(screens);
  });
})();
