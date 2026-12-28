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

/* ===== Deep-compare C document fixes 2026-12-28 =====
   Existing data only: blog excerpts = each article's meta description;
   article hero = the cover image already used on the blog index card. */
(function () {
  var BLOG = {"designing-handoffs-between-people":{"d":"Designing ownership, waiting and recovery across roles with original Sajilo HQ, piHub and Zapp screens.","c":"/assets/images/evidence/pihub-product-application-1920-271dfb6e3b8b.svg","a":"piHub product application screen"},"ux-audit-evidence-before-redesign":{"d":"A useful audit connects an observed problem to a task and a decision. Screenshots, analytics and opinions are different evidence, not interchangeable.","c":"/assets/images/evidence/zapp-delivery-complete-1206-c8eba09244ea.svg","a":"Zapp Today delivery complete screen"},"ux-audit-checklist-before-redesign":{"d":"Use this checklist to inspect one important journey from entry to recovery before a redesign. A page-by-page visual review can miss what makes the task succeed.","c":"/assets/images/evidence/zapp-parcel-details-1206-1f2b0274cdf0.svg","a":"Zapp Today parcel details screen"},"prioritize-ux-audit-findings-before-redesign":{"d":"A long issue list becomes useful when the team can explain why one problem deserves attention first: user consequence, evidence confidence, delivery effort.","c":"/assets/images/evidence/sajilo-lead-filter-error-1920-2dd293ab89be.svg","a":"Sajilo HQ lead filter error screen"},"when-startup-needs-ux-audit-before-redesign":{"d":"A redesign is a commitment to change. An audit helps a team first understand which change is warranted and what behavior should be preserved.","c":"/assets/images/evidence/zapp-driver-next-stop-1206-aafcc0544870.svg","a":"Zapp Today driver next stop screen"},"beautiful-interface-poor-ux":{"d":"A polished screen can still leave the person unsure what to do or whether their work is safe. Review the decision the interface supports before the composition.","c":"/assets/images/evidence/yarsha-contact-empty-1125-3cf8250d685d.svg","a":"Yarsha contact empty screen"},"saas-dashboard-ux-checklist":{"d":"A dashboard should help someone notice what matters and act on it. Review one role’s work, not every chart and table pattern in one screen.","c":"/assets/images/evidence/pihub-application-status-1920-bf3531abac89.svg","a":"piHub application status screen"},"website-ux-checklist-software-companies":{"d":"A software website should help a serious visitor understand the offer, inspect relevant proof and choose a sensible next step. Review that journey first.","c":"/assets/images/site-captures/hamro-current-demo-69eb816ea462-1440.png","a":"Hamro Idea current demo screen"},"blog-design-systems-front-end":{"d":"A design system is useful when its concepts survive implementation: clear responsibilities between tokens, components, content and product behavior.","c":"/assets/images/evidence/masteriyo-question-editor-1920-3c5cd9b7153d.svg","a":"Masteriyo question editor screen"},"design-systems-small-product-teams":{"d":"A small team needs a reliable way to repeat and change decisions. It does not need to reproduce the operating model of a much larger organization.","c":"/assets/images/evidence/sajilo-crm-opportunities-1920-5854dacc578f.svg","a":"Sajilo HQ crm opportunities screen"},"blog-service-websites":{"d":"A service page should help someone recognize their situation, understand the scope and decide if a conversation is worthwhile. Capabilities are only the start.","c":"/assets/images/evidence/morajaa-service-process-1920-492f9b6e7a4d.svg","a":"Morajaa service process screen"},"blog-portfolio-product":{"d":"A portfolio should help someone evaluate judgment, not only recognize a visual style — evidence, navigation and performance as part of the same product.","c":"/assets/images/site-captures/portfolio-published-baseline-d80cfa992628-original.png","a":"Portfolio published baseline screen"},"blog-gaming-interface-clarity":{"d":"Playing complex games and working on a combat-data tool keeps raising the same question: can I tell what matters now, and inspect why?","c":"/assets/images/site-captures/neverwinter-public-setup-c017c10b437b-original.png","a":"Neverwinter Live Parser public setup screen"},"hire-product-designer-nepal-saas-web3":{"d":"Evaluate the work against your product's decisions, collaboration needs and evidence gaps. Location matters, but it is not a substitute for contribution.","c":"/workspace-home/assets/portrait.webp","a":"Portrait of Nischhal Raj Subba"},"blog-web3-products":{"d":"Start with what the person is trying to do. Explain the wallet or network when it changes the decision, not as an entrance requirement.","c":"/assets/images/site-captures/wallet-adapter-gallery-b8bb01de33c1-original.png","a":"Wallet adapter gallery screen"},"web3-wallet-connection-ux":{"d":"Wallet connection should answer why the wallet is needed, what is being requested and how to continue if the person declines or cannot connect.","c":"/assets/images/site-captures/wallet-adapter-chooser-d06ea3ac0018-original.png","a":"Wallet adapter chooser screen"},"transaction-review-ux-crypto-apps":{"d":"A transaction review should help someone understand the change they are about to authorize — and be honest about what the product can and cannot establish.","c":"/assets/images/evidence/yarsha-transaction-detail-1125-694efec91f1a.svg","a":"Yarsha transaction detail screen"},"web3-wallet-ux-checklist":{"d":"Review the whole journey: explanation, connection, intent, authorization, waiting, recovery and the result. A successful connection is only one checkpoint.","c":"/assets/images/evidence/yarsha-recipient-selection-1125-e7329bc4222f.svg","a":"Yarsha recipient selection screen"},"figma-dev-mode-developer-handoff":{"d":"Inspect layout, component properties and version changes in Figma Dev Mode, then turn unresolved behavior into acceptance criteria.","c":"/assets/images/evidence/sajilo-lead-filter-confirmation-1920-4ebe126da43b.svg","a":"Sajilo HQ lead filter confirmation screen"},"how-to-choose-ux-audit-provider":{"d":"Compare audit proposals by asking each provider to explain one finding, its evidence and the decision it supports.","c":"/assets/images/evidence/zapp-quote-review-1206-6dcba3eca842.svg","a":"Zapp Today quote review screen"},"ux-writing-audit-checklist":{"d":"Follow a single task through labels, validation, saving and recovery to find copy that changes what people understand.","c":"/assets/images/evidence/masteriyo-lesson-editor-1920-13e119579246.svg","a":"Masteriyo lesson editor screen"},"web3-messaging-app-ux":{"d":"A guide to preserving conversation context when a user chooses a token, reviews a recipient and confirms a payment.","c":"/assets/images/evidence/yarsha-conversation-1125-24910d49b725.svg","a":"Yarsha conversation screen"},"fintech-credit-approval-ux":{"d":"Design creditor, investor and administrator workflows with clear ownership, decision states and permission boundaries.","c":"/assets/images/evidence/pihub-admin-credit-review-1920-651caade1caa.svg","a":"piHub admin credit review screen"},"figma-handoff-notes-for-developers":{"d":"A useful handoff note answers the questions the image cannot: what changes, what persists and what happens when the action does not work.","c":"/assets/images/evidence/sajilo-crm-lead-new-form-1920-f4231c8014fb.svg","a":"Sajilo HQ crm lead new form screen"},"blog-good-handoff":{"d":"Handoff is a shared understanding of the product decision. Exporting a polished screen is one part of it, not the point at which responsibility disappears.","c":"/assets/images/evidence/sajilo-crm-lead-detail-1920-030be0e180af.svg","a":"Sajilo HQ crm lead detail screen"},"design-handoff-checklist-startup-product-teams":{"d":"A small team needs enough agreement to build safely without turning every change into a specification project. Use this checklist for one release slice.","c":"/assets/images/evidence/masteriyo-quiz-setup-1920-471801133167.svg","a":"Masteriyo quiz setup screen"},"responsive-saas-dashboard-handoff-notes":{"d":"A responsive dashboard needs rules for priority, overflow and continuation. A desktop frame and a mobile frame leave the hardest decisions between them.","c":"/assets/images/evidence/sajilo-crm-leads-1920-ce0c260cd6d4.svg","a":"Sajilo HQ crm leads screen"},"saas-dashboard-filter-ux":{"d":"A filter changes the answer a table gives. People need to see the question being asked, why a record is absent, and how to change that question safely.","c":"/assets/images/evidence/sajilo-detail-leads-table-1920-013b67d5763d.svg","a":"Sajilo HQ detail leads table screen"},"role-based-saas-dashboard-ux":{"d":"Role-based UX is not a reason to duplicate every screen. Share a record’s meaning and states; change information and actions by job.","c":"/assets/images/evidence/pihub-investor-products-1920-43d2410842c3.svg","a":"piHub investor products screen"},"saas-dashboard-empty-state-ux-guide":{"d":"The hub guide: classify an empty state by its cause — first use, no results, cleared, error — before writing the headline or choosing the next action.","c":"/assets/images/evidence/masteriyo-first-content-1920-8e0ae2a22448.svg","a":"Masteriyo first content screen"},"saas-dashboard-empty-states-product-clarity":{"d":"Copy and clarity for empty states: name what happened, what the product knows, and the one next step — without a reusable illustration doing the talking.","c":"/assets/images/evidence/pihub-access-denied-1920-62a9ba10378a.svg","a":"piHub access denied screen"},"saas-dashboard-empty-states-that-help-users-recover":{"d":"Recovery-focused empty states: test the transition out, retained input and the result after retry, clear-filter or restore — not only the panel.","c":"/assets/images/evidence/masteriyo-course-outline-1920-ef4dd768ee9c.svg","a":"Masteriyo course outline screen"}};
  function txt(el){return el?el.textContent.replace(/\s+/g,' ').trim():'';}
  function slugOf(path){return (path||'').replace(/\/+$/,'').split('/').pop().replace(/\.html$/,'');}
  function splitSubtitle(){
    var h1=document.querySelector('main h1'); if(!h1) return;
    var sub=h1.querySelector('.fs-etl-subtitle,.hdoc2-subtitle'); if(!sub) return;
    var p=document.createElement('p');
    p.className='hdoc2-subtitle-p'; p.textContent=txt(sub);
    sub.remove();
    h1.querySelectorAll('br').forEach(function(br){br.replaceWith(' ');});
    h1.textContent=txt(h1);
    h1.parentElement.insertBefore(p,h1.nextSibling);
  }

  function shortenMeta(){
    document.querySelectorAll('.hdoc2-meta-value').forEach(function(v){
      var t=txt(v); if(t.length<=34) return;
      var parts=t.split('\u00b7').map(function(s){return s.trim();});
      var short=parts[0];
      for(var i=1;i<parts.length&&(short+' \u00b7 '+parts[i]).length<=34;i++) short+=' \u00b7 '+parts[i];
      if(short.length>34) short=short.split(/\s+at\s+/)[0].trim();
      if(short.length>34) short=short.slice(0,33).replace(/\s+\S*$/,'')+'\u2026';
      v.setAttribute('title',t);
      var a=v.querySelector('a'); if(a) a.textContent=short; else v.textContent=short;
    });
  }
  function blogExcerpts(){
    document.querySelectorAll('.workspace-story-card').forEach(function(card){
      var entry=BLOG[slugOf(card.getAttribute('href')||'')];
      if(!entry||!entry.d||card.querySelector('.hdoc2-excerpt')) return;
      var copy=card.querySelector('.workspace-story-copy'); if(!copy) return;
      var title=copy.querySelector('h2,h3'); if(!title) return;
      var p=document.createElement('p');
      p.className='hdoc2-excerpt'; p.textContent=entry.d;
      copy.insertBefore(p,title.nextSibling);
    });
  }
  function articleHero(){
    if(document.querySelector('.hdoc2-article-hero')) return;
    var entry=BLOG[slugOf(window.location.pathname)];
    if(!entry||!entry.c) return;
    var toc=document.querySelector('main .editorial-toc');
    var byline=document.querySelector('main .editorial-byline');
    var anchor=toc||byline; if(!anchor||!anchor.parentElement) return;
    var fig=document.createElement('figure');
    fig.className='hdoc2-article-hero';
    var img=document.createElement('img');
    img.src=entry.c; img.alt=entry.a||''; img.loading='eager';
    img.setAttribute('fetchpriority','high');
    fig.appendChild(img);
    anchor.parentElement.insertBefore(fig,toc||byline.nextSibling);
  }
  function emptyImgs(){
    /* Broken/empty-src imgs outside functional dialogs: remove from layout
       and a11y tree. Dialog preview img keeps its node (src set on open);
       chat/assistant DOM is out of document scope and untouched. */
    document.querySelectorAll('main img').forEach(function(img){
      var src=img.getAttribute('src');
      if(src&&src.trim()) return;
      if(img.closest('dialog,#mediaPreview')) return;
      img.setAttribute('aria-hidden','true');
      img.style.display='none';
    });
  }
  function run(){
    if(!document.body||!document.body.classList.contains('hdoc')) return;
    var kind=document.body.getAttribute('data-hdoc')||'';
    splitSubtitle();
    if(kind==='case') shortenMeta();
    if(kind==='blog-index') blogExcerpts();
    if(kind==='blog-post') articleHero();
    emptyImgs();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',run);
  else run();
})();
