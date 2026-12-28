/* Hridoy document override layer 2 (2026-12-28). Loaded after hridoy-doc.js.
   Transforms only, from existing DOM text/links: no invented data. */
(function () {
  function txt(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function hide(el) { if (el) el.classList.add('hdoc2-hide'); }

  function tagSubtitleAndLede(kind) {
    var h1 = q('main h1');
    if (h1) {
      qa('span,small,em', h1).forEach(function (el) {
        var t = txt(el);
        if (/subtitle|deck|subhead/i.test(el.className || '') || t.length >= 48) el.classList.add('hdoc2-subtitle');
      });
    }
    var lede = q('main .agent-case-deck') || q('main .agent-page-intro') || q('main .agent-lead');
    if (!lede && h1) {
      var scope = h1.closest('header,section') || h1.parentElement;
      if (scope) {
        var ps = qa('p', scope).filter(function (p) {
          return !p.closest('.agent-actions,.hero-actions,.editorial-byline') && txt(p).length >= 40;
        });
        lede = ps[0] || null;
      }
    }
    if (lede) lede.classList.add('hdoc2-lede');
    return lede;
  }

  function hideSectionHeads(kind) {
    if (kind !== 'work' && kind !== 'blog-index') return;
    qa('main h2').forEach(function (h2) {
      if (h2.closest('.nrs-work-card,.workspace-story-card,.pv-answer,.pv-faq,.pv-related,.nrs-work-close,.workspace-connect')) return;
      var head = h2.closest('.nrs-work-group-head,.nrs-work-subgroup-head,.agent-section-head,.section-header');
      if (head && !head.querySelector('.nrs-work-card,.workspace-story-card')) { hide(head); return; }
      var parent = h2.parentElement;
      if (parent && !parent.querySelector('.nrs-work-card,.workspace-story-card') &&
          parent.children.length <= 4 && txt(parent).length < 420) { hide(parent); return; }
      hide(h2);
      var prev = h2.previousElementSibling;
      if (prev && /kicker|eyebrow|agent-meta|mono/i.test(prev.className || '')) hide(prev);
      var next = h2.nextElementSibling;
      if (next && next.tagName === 'P' && !next.querySelector('.nrs-work-card,.workspace-story-card')) hide(next);
    });
    qa('main .workspace-blog-feature > *').forEach(function (el) {
      if (!el.classList.contains('workspace-story-card')) hide(el);
    });
  }

  function fixCards() {
    qa('details.nrs-work-archive').forEach(function (d) { d.open = true; });
    qa('.nrs-work-card-link').forEach(function (a) { var card=a.closest('.nrs-work-card'); a.textContent = card && card.getAttribute('data-thumbnail')==='notes' ? 'View the archive on GitHub' : 'View case study'; });
    qa('.workspace-story-copy .mono, .workspace-story-copy time, .workspace-story-copy .agent-meta').forEach(function (el) { el.remove(); });
    qa('.workspace-story-copy > span, .workspace-story-copy > p').forEach(function (el) {
      if (/(\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\b(19|20)\d\d\b|min read|read time|new\s*\/)/i.test(txt(el))) el.remove();
    });
  }

  function liveLink() {
    var links = qa('main .agent-actions a[href], main .hero-actions a[href], main .pv-demo-bar a[href]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href') || '';
      if (/^https?:\/\//i.test(href) && /live|demo|product|parser/i.test(txt(links[i]) + ' ' + href)) return links[i];
    }
    var play = q('main .pv-demo-play[data-src]');
    if (play) {
      var a = document.createElement('a');
      a.href = play.getAttribute('data-src');
      a.textContent = 'Live demo';
      return a;
    }
    return null;
  }

  function metaPairs() {
    var pairs = [];
    qa('main .agent-case-facts > div, main .snapshot-grid > div').forEach(function (d) {
      var dt = q('dt', d), dd = q('dd', d);
      if (dt && dd && txt(dd)) pairs.push({ label: txt(dt), value: txt(dd) });
    });
    return pairs;
  }
  function pair(pairs, re) {
    for (var i = 0; i < pairs.length; i++) if (re.test(pairs[i].label)) return pairs[i];
    return null;
  }
  function yearOf(s) {
    var m = (s || '').match(/(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(20\d\d)\s*[–—-]\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*)?(20\d\d)/i) ||
            (s || '').match(/\b(20\d\d)\s*[–—-]\s*(20\d\d|\d\d)\b/) ||
            (s || '').match(/\b(?:c\.\s*)?(20\d\d)\b/);
    if (!m) return '';
    if (m[2]) return m[1] + '–' + (m[2].length === 2 ? m[1].slice(0, 2) + m[2] : m[2]);
    return m[1];
  }

  function buildCaseMeta(lede) {
    var pairs = metaPairs();
    var live = liveLink();
    if (!pairs.length && !live) return null;
    var roleP = pair(pairs, /role/i);
    var roleRaw = roleP ? roleP.value : '';
    var role = roleRaw.split('·')[0].trim() || roleRaw;
    var yearP = pair(pairs, /year|date|when/i);
    var year = yearP ? yearP.value : (yearOf(roleRaw) || yearOf(pairs.map(function (p) { return p.value; }).join(' ')));
    var typeP = pair(pairs, /type|domain|category|sector/i);
    var kicker = txt(q('main .agent-case-hero .agent-kicker, main .nrs-case-hero .agent-kicker'));
    var chips = qa('main .case-meta-chips .badge-pill, main .case-meta-chips span').map(txt).filter(Boolean);
    var type = typeP ? typeP.value : (kicker || chips.slice(0, 2).join(' · '));
    var cards = [];
    if (role) cards.push({ label: 'Role', value: role });
    if (type) cards.push({ label: 'Type', value: type });
    if (year) cards.push({ label: 'Year', value: year });
    if (live) {
      var lt = txt(live).replace(/\s*[↗→]\s*$/, '');
      if (!/live|demo/i.test(lt)) lt = 'Open live site';
      cards.push({ label: 'Live', value: lt, href: live.getAttribute('href') });
    }
    /* Fill remaining slots from existing facts, keeping their own labels. */
    var used = /role|type|domain|category|sector|year|date|when/i;
    pairs.forEach(function (p) {
      if (cards.length < 4 && !used.test(p.label)) cards.push({ label: p.label, value: p.value });
    });
    if (cards.length < 2) return live;
    var grid = document.createElement('div');
    grid.className = 'hdoc2-meta';
    cards.slice(0, 4).forEach(function (c) {
      var card = document.createElement('div');
      card.className = 'hdoc2-meta-card';
      var lab = document.createElement('span');
      lab.className = 'hdoc2-meta-label';
      lab.textContent = c.label;
      var val = document.createElement('span');
      val.className = 'hdoc2-meta-value';
      if (c.href) {
        var a = document.createElement('a');
        a.href = c.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = c.value + ' ↗';
        val.appendChild(a);
      } else {
        val.textContent = c.value;
      }
      card.appendChild(lab);
      card.appendChild(val);
      grid.appendChild(card);
    });
    var anchor = lede || q('main h1');
    if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(grid, anchor.nextSibling);
    else if (q('main')) q('main').insertBefore(grid, q('main').firstChild);
    document.body.classList.add('hdoc2-meta-built');
    /* Redundant role line directly under the lede (ETL hero). */
    if (role && grid.nextElementSibling && grid.nextElementSibling.tagName === 'P' &&
        txt(grid.nextElementSibling).indexOf(role) === 0 && txt(grid.nextElementSibling).length < 140) {
      hide(grid.nextElementSibling);
    }
    return live;
  }

  function footerLivePill(live) {
    if (!live) return;
    var pills = q('.hdoc-foot .hdoc-pills');
    if (!pills) return;
    var href = live.getAttribute('href');
    if (qa('a', pills).some(function (a) { return a.getAttribute('href') === href; })) return;
    var a = document.createElement('a');
    a.className = 'hdoc-pill outline';
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = /demo/i.test(txt(live) + ' ' + href) ? 'Open live demo ↗' : 'Open live site ↗';
    var first = pills.querySelector('a');
    if (first && first.nextSibling) pills.insertBefore(a, first.nextSibling);
    else pills.appendChild(a);
  }

  function captionsAndEmbed() {
    qa('main figure').forEach(function (fig) {
      if (fig.querySelector('figcaption')) return;
      var img = fig.querySelector('img[alt]');
      var alt = img ? (img.getAttribute('alt') || '').trim() : '';
      if (alt.length >= 12) {
        var cap = document.createElement('figcaption');
        cap.textContent = alt;
        fig.appendChild(cap);
      }
    });
    qa('main .pv-demo').forEach(function (box) {
      if (box.getAttribute('data-hdoc2-embed')) return;
      box.setAttribute('data-hdoc2-embed', '1');
      var note = box.parentElement ? box.parentElement.querySelector('.pv-demo-note') : null;
      /* Demo lives inside the hidden SEO answer block: lift it out so the
         plain figure actually renders, keeping the answer text hidden. */
      var host = box.closest('.pv-answer,.pv-faq,.pv-related');
      if (host && host.parentElement) host.parentElement.insertBefore(box, host.nextSibling);
      var btn = box.querySelector('.pv-demo-play');
      var cap = document.createElement('div');
      cap.className = 'hdoc2-caption';
      if (note && txt(note)) cap.appendChild(document.createTextNode(txt(note) + ' '));
      if (btn && btn.tagName === 'BUTTON') {
        btn.textContent = 'Load interactive demo ↗';
        cap.appendChild(btn);
      }
      if (cap.childNodes.length) box.appendChild(cap);
    });
  }

  function privacyFix() {
    var hero = q('main .agent-page-hero');
    var h1 = q('main h1');
    if (h1 && !q('.hdoc2-legal')) {
      var legal = document.createElement('span');
      legal.className = 'hdoc2-legal';
      legal.textContent = 'LEGAL';
      h1.parentElement.insertBefore(legal, h1);
    }
    if (!hero || hero.querySelector('.hdoc2-updated')) return;
    var found = '';
    var m = txt(q('main')).match(/last\s+(reviewed|updated)[:\s]+([A-Za-z]+\s+20\d\d|[0-9]{1,2}\s+[A-Za-z]+\s+20\d\d|[A-Za-z]+\s+[0-9]{1,2},?\s+20\d\d|20\d\d-[0-9]{2}-[0-9]{2})/i);
    if (m) found = 'Last ' + m[1].toLowerCase() + ': ' + m[2];
    if (found) {
      var p = document.createElement('p');
      p.className = 'hdoc2-updated';
      p.textContent = found;
      var lede = hero.querySelector('.hdoc2-lede,.agent-page-intro');
      if (lede && lede.parentElement) lede.parentElement.insertBefore(p, lede.nextSibling);
      else hero.appendChild(p);
    }
  }

  function backPill() {
    var back = q('.hdoc-back');
    if (!back) return;
    back.setAttribute('aria-label', 'Back to nischhalsubba.com.np home');
    back.textContent = '‹ nischhalsubba';
  }

  function shortenMeta() {
    qa('.hdoc2-meta-value').forEach(function (v) {
      var t = txt(v);
      if (t.length <= 34) return;
      var parts = t.split('·').map(function (s) { return s.trim(); });
      var short = parts[0];
      for (var i = 1; i < parts.length && (short + ' · ' + parts[i]).length <= 34; i++) short += ' · ' + parts[i];
      if (i < parts.length && short === parts[0]) {
        var firstWord = parts[i].split(/\s+/)[0];
        if ((short + ' · ' + firstWord).length <= 34) short += ' · ' + firstWord;
      }
      if (short.length > 34) short = short.split(/\s+at\s+/)[0].trim();
      if (short.length > 34) short = short.slice(0, 33).replace(/\s+\S*$/, '') + '…';
      v.setAttribute('title', t);
      var a = v.querySelector('a');
      if (a) a.textContent = short; else v.textContent = short;
    });
  }

  function hideDuplicateHero() {
    var demo = q('main .pv-demo');
    if (!demo) return;
    var poster = demo.querySelector('.pv-demo-stage img');
    if (!poster) return;
    var base = (poster.getAttribute('src') || '').split('/').pop().replace(/-(480|800|1240|1920)(?=[-.])/g, '');
    if (!base) return;
    qa('main figure').forEach(function (fig) {
      if (demo.contains(fig) || fig.closest('.ed-lead-trio,.editorial-screen-sequence,.fs-strip')) return;
      if (fig.compareDocumentPosition(demo) & Node.DOCUMENT_POSITION_FOLLOWING) {
        var img = fig.querySelector('img');
        if (!img) return;
        var b = (img.getAttribute('src') || '').split('/').pop().replace(/-(480|800|1240|1920)(?=[-.])/g, '');
        if (b === base) {
          fig.classList.add('hdoc2-hide');
          var host = fig.closest('.case-hero-img-container');
          if (host && host.querySelectorAll('figure').length === 1) host.classList.add('hdoc2-hide');
        }
      }
    });
  }

  function tagImages() {
    /* Portrait covers: blurred backdrop (same image) + contain, so phone
       screenshots are neither centre-cropped nor floating in black gaps. */
    qa('main .nrs-work-card-media img, main .workspace-story-image img').forEach(function (img) {
      function tag() {
        if (!img.naturalWidth || !img.naturalHeight) return;
        var ar = img.naturalWidth / img.naturalHeight;
        if (ar >= 0.9) return;
        var media = img.closest('.nrs-work-card-media,.workspace-story-image');
        if (!media) return;
        media.classList.add('hdoc2-portrait-media');
        media.style.setProperty('--hdoc2-bg', 'url("' + (img.currentSrc || img.src) + '")');
        img.classList.add('hdoc2-contain');
      }
      if (img.complete && img.naturalWidth) tag();
      img.addEventListener('load', tag);
    });
    /* Related/story card with no image at all: drop the empty media box. */
    qa('main .workspace-story-image').forEach(function (media) {
      if (!media.querySelector('img')) media.classList.add('hdoc2-empty-media');
    });
    qa('main figure').forEach(function (fig) {
      var img = fig.querySelector('img');
      if (!img) return;
      function tag() {
        if (img.naturalWidth && img.naturalHeight && img.naturalHeight > img.naturalWidth * 1.25) fig.classList.add('hdoc2-phone');
      }
      if (img.complete) tag(); else img.addEventListener('load', tag);
    });
    qa('.nrs-work-card').forEach(function (card) {
      if (card.querySelector('.nrs-work-card-media,img')) return;
      var title = txt(card.querySelector('h3,h2'));
      if (!title) return;
      var ph = document.createElement('div');
      ph.className = 'hdoc2-card-placeholder';
      ph.setAttribute('aria-hidden', 'true');
      var lab = document.createElement('span');
      lab.className = 'hdoc2-ph-label';
      lab.textContent = 'Front-end learning archive';
      var ttl = document.createElement('span');
      ttl.className = 'hdoc2-ph-title';
      ttl.textContent = '$ sass --watch';
      var sub = document.createElement('span');
      sub.className = 'hdoc2-ph-sub';
      sub.textContent = 'Sass responsibilities and Gulp build-task boundaries, kept as a learning archive.';
      var wrap = document.createElement('span');
      wrap.appendChild(ttl);
      wrap.appendChild(sub);
      ph.appendChild(lab);
      ph.appendChild(wrap);
      card.insertBefore(ph, card.firstChild);
    });
  }

  function run() {
    if (!document.body || !document.body.classList.contains('hdoc')) return;
    if (document.body.getAttribute('data-hdoc2-done')) return;
    document.body.setAttribute('data-hdoc2-done', '1');
    var kind = document.body.getAttribute('data-hdoc') || '';
    backPill();
    var lede = tagSubtitleAndLede(kind);
    hideSectionHeads(kind);
    fixCards();
    if (kind === 'case') { footerLivePill(buildCaseMeta(lede)); hideDuplicateHero(); }
    captionsAndEmbed();
    tagImages();
    if (kind === 'privacy') privacyFix();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

/* Coordinator: breadcrumb must not include H1 subtitle text. */
(function(){function run(){if(document.body.getAttribute('data-hdoc')!=='case')return;var bar=document.querySelector('.workspace-filebar');var h1=document.querySelector('main h1');if(!bar||!h1)return;var clone=h1.cloneNode(true);clone.querySelectorAll('.fs-etl-subtitle,.hdoc2-subtitle').forEach(function(e){e.remove()});clone.querySelectorAll('br').forEach(function(e){e.replaceWith(' ')});var name=clone.textContent.replace(/\s+/g,' ').trim().toUpperCase();if(name)bar.innerHTML='<span>HOME / WORK / '+name+'</span>';}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(run,0)});else setTimeout(run,0);})();
