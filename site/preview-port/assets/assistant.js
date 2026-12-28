/* Chat assistant (Hridoy "Mita" reference, 2026-12-28).
   Free AI via Cloudflare Workers AI (POST /api/assistant, knowledge-base
   prompt, 10k free neurons/day) with honest scripted fallback when the
   AI binding/quota is unavailable. Contact intent shows an inline form
   posting to the existing /api/contact. Fill config values to brand it:
   ASSISTANT_NAME e.g. "Mita"; WHATSAPP_NUMBER in international format
   digits only e.g. "97798XXXXXXXX" (empty = green CTA goes to /contact). */
(function () {
  'use strict';
  var ASSISTANT_NAME = '';
  var WHATSAPP_NUMBER = '9779842552348';

  /* Contact deep-link prefill (chat intake -> /contact?need=&timeline=&message=) */
  if (/^\/contact\/?$/.test(location.pathname)) {
    try {
      var q = new URLSearchParams(location.search);
      var set = function (id, v) {
        var el = document.getElementById(id);
        if (el && v) el.value = v;
      };
      set('contact-need', q.get('need'));
      set('contact-timeline', q.get('timeline'));
      set('contact-message', q.get('message'));
    } catch (e) { /* ignore */ }
  }

  var PROJECTS = {
    saas: [
      ['Sajilo HQ', 'Modular SaaS product design — 65 components, light + dark', '/project-sajilo-hq'],
      ['Confidential Enterprise ETL Platform', 'Enterprise data pipelines, permissions and recovery states', '/project-confidential-enterprise-etl-platform'],
      ['Masteriyo', 'LMS product design', '/project-masteriyo']
    ],
    fintech: [
      ['piHub', 'Fintech product UX', '/project-pihub'],
      ['Zapp Today', 'Logistics product design', '/project-zapp'],
      ['Confidential Enterprise ETL Platform', 'Data-heavy enterprise workflows', '/project-confidential-enterprise-etl-platform']
    ],
    web3: [
      ['Yarsha', 'Web3 messaging and wallet UX', '/project-yarsha'],
      ['Neverwinter Live Parser', 'Live combat-log tracker, native app + web', '/project-neverwinter-parser']
    ],
    website: [
      ['Hamro Idea', 'Software studio website', '/project-hamro-idea'],
      ['Morajaa', 'B2B consulting website UX', '/project-morajaa'],
      ['Mokshya', 'Plain-language website UX', '/project-mokshya']
    ]
  };
  var ALL_WORK = PROJECTS.saas.concat(PROJECTS.web3.slice(0, 1), PROJECTS.website.slice(0, 1));

  var name = ASSISTANT_NAME || "Nischhal's assistant";
  var sub = ASSISTANT_NAME ? "Nischhal's assistant" : 'Work, pricing, availability';
  var wa = WHATSAPP_NUMBER.replace(/\D/g, '');
  var ctaHref = wa ? 'https://wa.me/' + wa + '?text=' +
    encodeURIComponent('Hi Nischhal, I found you through your website.') : '/contact';
  var ctaLabel = wa ? 'Chat on WhatsApp' : 'Message Nischhal';

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nchat-btn';
  btn.setAttribute('aria-label', 'Chat with ' + name);
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span class="nchat-presence" aria-hidden="true"></span>';

  var panel = document.createElement('section');
  panel.className = 'nchat';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat with ' + name);
  panel.hidden = true;
  panel.innerHTML =
    '<div class="nchat-head"><span class="nchat-orb" aria-hidden="true"></span>' +
    '<div class="nchat-title"><b></b><span></span></div>' +
    '<button type="button" class="nchat-iconbtn" data-act="restart" aria-label="Restart conversation">···</button>' +
    '<button type="button" class="nchat-iconbtn" data-act="close" aria-label="Close chat">✕</button></div>' +
    '<div class="nchat-body" aria-live="polite"></div>' +
    '<form class="nchat-form"><div class="nchat-inputrow">' +
    '<input class="nchat-input" type="text" autocomplete="off" maxlength="500" ' +
    'placeholder="Type your message..." aria-label="Type your message">' +
    '<button type="submit" class="nchat-send" aria-label="Send message">↑</button></div></form>' +
    '<div class="nchat-foot">Nischhal reads every chat · usually replies in a few hours · ' +
    '<a href="/privacy">Privacy</a></div>';
  panel.querySelector('.nchat-title b').textContent = name;
  panel.querySelector('.nchat-title span').textContent = sub;
  var pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'nchat-pill';
  pill.setAttribute('aria-label', 'Open chat: ' + "Hi, I'm Nischhal's assistant");
  pill.innerHTML = '<span class="nchat-orb" aria-hidden="true"></span><span>Hi, I\'m Nischhal\'s assistant</span>' +
    '<span class="nchat-pill-sub">— ask about work, pricing or availability</span>' +
    '<span class="nchat-pill-x" data-act="pill-close" aria-hidden="true">×</span>';
  pill.querySelector('[data-act="pill-close"]').addEventListener('click', function (e) {
    e.stopPropagation(); pill.style.display = 'none';
  });
  document.body.appendChild(btn);
  document.body.appendChild(pill);
  document.body.appendChild(panel);

  var body = panel.querySelector('.nchat-body');
  var input = panel.querySelector('.nchat-input');
  var greeted = false;
  var intake = null;
  var history = [];
  var contactShown = false;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function scrollDown() { body.scrollTop = body.scrollHeight; }
  function bubble(html, me) {
    var row = document.createElement('div');
    row.className = 'nchat-row' + (me ? ' me' : '');
    if (!me) row.innerHTML = '<span class="nchat-orb sm" aria-hidden="true"></span>';
    var b = document.createElement('div');
    b.className = 'nchat-bubble';
    b.innerHTML = html;
    row.appendChild(b);
    body.appendChild(row);
    scrollDown();
    return row;
  }
  function chips(list) {
    var wrap = document.createElement('div');
    wrap.className = 'nchat-chips';
    list.forEach(function (label) {
      var c = document.createElement('button');
      c.type = 'button';
      c.className = 'nchat-chip';
      c.textContent = label;
      c.addEventListener('click', function () { ask(label); });
      wrap.appendChild(c);
    });
    body.appendChild(wrap);
    scrollDown();
  }
  function cta() {
    var a = document.createElement('a');
    a.className = 'nchat-cta';
    a.href = ctaHref;
    if (wa) {
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.13h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.24-8.23 4.54 0 8.24 3.7 8.24 8.24 0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.13-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.13-1.05-.38-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.13.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.28z"/></svg><span></span>';
      a.querySelector('span').textContent = ctaLabel;
    } else {
      a.textContent = ctaLabel;
    }
    if (wa) a.addEventListener('click', function () {
      if (body.querySelector('.nchat-opened')) return;
      var s = document.createElement('div');
      s.className = 'nchat-opened'; s.textContent = 'Opened WhatsApp';
      body.appendChild(s); scrollDown();
    });
    body.appendChild(a);
    scrollDown();
  }
  function cards(list) {
    var wrap = document.createElement('div');
    wrap.className = 'nchat-cards';
    list.forEach(function (p) {
      var a = document.createElement('a');
      a.className = 'nchat-card';
      a.href = p[2];
      a.innerHTML = '<b></b><span></span><em>View case study →</em>';
      a.querySelector('b').textContent = p[0];
      a.querySelector('span').textContent = p[1];
      wrap.appendChild(a);
    });
    body.appendChild(wrap);
    scrollDown();
  }
  function reply(html, after) {
    var row = bubble('<span class="nchat-typing" aria-label="Typing"><i></i><i></i><i></i></span>');
    setTimeout(function () {
      row.querySelector('.nchat-bubble').innerHTML = html;
      scrollDown();
      if (after) after();
    }, reduceMotion ? 60 : 620);
  }
  function mainChips() {
    chips(['I have a project', 'What does it cost?', 'Is Nischhal free?', 'Show similar work']);
    cta();
  }
  function greet() {
    var day = document.createElement('div');
    day.className = 'nchat-day';
    day.textContent = 'TODAY';
    body.appendChild(day);
    bubble('Hi there 👋 ' + (ASSISTANT_NAME
      ? "I'm " + ASSISTANT_NAME + ", Nischhal's assistant. "
      : "I'm Nischhal's assistant. ") + 'Ask me anything about his work, or just say hi!');
    mainChips();
  }

  function projectFlow() {
    intake = { step: 'type' };
    reply('Great — what are you building?', function () {
      chips(['SaaS dashboard', 'Fintech product', 'Web3 product', 'Website', 'Design system', 'Something else']);
    });
  }
  function intakeStep(text) {
    if (intake.step === 'type') {
      intake.type = text;
      intake.step = 'timeline';
      reply('And when does it matter?', function () {
        chips(['Now / next 2 weeks', 'This month', '1–3 months', 'Flexible']);
      });
      return true;
    }
    if (intake.step === 'timeline') {
      intake.timeline = text;
      var needMap = {
        'SaaS dashboard': 'SaaS dashboard', 'Fintech product': 'Freelance UX/UI project',
        'Web3 product': 'Web3 UX', 'Website': 'Website or product marketing UX',
        'Design system': 'Design system', 'Something else': 'Other'
      };
      var intakeType = intake.type;
      var timeline = intake.timeline;
      var msg = 'Hi Nischhal — I have a ' + intake.type.toLowerCase() +
        ' project, timeline: ' + intake.timeline.toLowerCase() + '. Here is the complicated version: ';
      var href = '/contact?need=' + encodeURIComponent(needMap[intake.type] || 'Other') +
        '&timeline=' + encodeURIComponent(intake.timeline) +
        '&message=' + encodeURIComponent(msg);
      intake = null;
      reply('Perfect. Send the details right here and Nischhal replies himself, usually within a few hours:', function () {
        contactForm({ need: needMap[intakeType] || 'Other', timeline: timeline, message: msg, href: href });
        chips(['What does it cost?', 'Show similar work']);
      });
      return true;
    }
    return false;
  }

  function answer(raw) {
    var t = ' ' + raw.toLowerCase() + ' ';
    var has = function () {
      for (var i = 0; i < arguments.length; i++) if (t.indexOf(arguments[i]) > -1) return true;
      return false;
    };
    if (has('similar', 'show work', 'portfolio', 'case stud', 'examples', 'projects')) {
      reply('Here is a taste — 10 case studies in total. What kind of product is yours?', function () {
        cards(ALL_WORK);
        chips(['SaaS', 'Fintech', 'Web3', 'Websites', 'All 10 projects']);
      });
    } else if (t.trim() === 'saas') { reply('SaaS work:', function () { cards(PROJECTS.saas); mainChips(); }); }
    else if (t.trim() === 'fintech') { reply('Fintech and data-heavy work:', function () { cards(PROJECTS.fintech); mainChips(); }); }
    else if (t.trim() === 'web3') { reply('Web3 work:', function () { cards(PROJECTS.web3); mainChips(); }); }
    else if (t.trim() === 'websites') { reply('Website work:', function () { cards(PROJECTS.website); mainChips(); }); }
    else if (has('all 10')) {
      reply('All 10 live here: <a href="/projects">/projects</a> — and the live demos at <a href="/live">/live</a>.', mainChips);
    } else if (has('cost', 'price', 'pricing', 'rate', 'charge', 'budget', 'how much')) {
      reply('Straight numbers: mentoring is <b>$35 / 60 min</b>, brand design from <b>$55/hr</b>, ' +
        'and product design is <b>quoted per scope</b> — send the product and timeline for a fixed quote. ' +
        'Figma kits in the <a href="/shop">shop</a> are $49 / Rs 6,499 and $39 / Rs 5,199 (waitlist open).', mainChips);
    } else if (has('free', 'available', 'availability', 'hire', 'hiring', 'job', 'role', 'open to')) {
      reply('Yes — Nischhal is <b>available for work</b>: freelance Lead Product Designer, based in Nepal, ' +
        'working remotely worldwide. Tell me about the project and I will route it to him.', function () {
          chips(['I have a project', 'What does it cost?']); cta();
        });
    } else if (has('project', 'build', 'need a designer', 'work with')) {
      projectFlow();
    } else if (has('mentor', 'mentoring', 'portfolio review', 'uxcel', 'learn')) {
      reply('Nischhal is a Uxcel mentor (since Jan 2024) and was ranked <b>#1 designer in the Uxcel ' +
        'Global Rankings 2024</b>. 1:1 mentoring and portfolio review is $35 / 60 min — ' +
        '<a href="/shop/mentoring">book here</a>.', mainChips);
    } else if (has('kit', 'shop', 'buy', 'figma file', 'template', 'ui kit', 'design system starter')) {
      reply('Two Figma kits are in the <a href="/shop">shop</a>: SaaS Dashboard UI Kit ' +
        '($49 / Rs 6,499, 323 screens, 65 components) and Design System Starter ' +
        '($39 / Rs 5,199, 124 frames). Checkout is opening soon — join the waitlist on the product page.', mainChips);
    } else if (has('brand', 'logo', 'identity')) {
      reply('Brand design starts at <b>$55/hr</b>, scoped first so there are no surprises. ' +
        'Details: <a href="/shop/brand-design">/shop/brand-design</a>.', function () {
          chips(['I have a project', 'Show similar work']);
        });
    } else if (has('how long', 'timeline', 'when can', 'deadline', 'fast')) {
      reply('Depends on scope — a focused audit or design sprint is days, a full product is weeks. ' +
        'Share the timeline and he will say honestly if it fits.', function () {
          chips(['I have a project']); cta();
        });
    } else if (has('where', 'location', 'based', 'nepal', 'timezone', 'remote')) {
      reply('Based in Lalitpur District, Nepal (Asia/Katmandu), working remotely with clients worldwide.', mainChips);
    } else if (has('whatsapp', 'whats app')) {
      reply('Fastest route — chat with Nischhal on WhatsApp:', cta);
    } else if (has('contact', 'email', 'reach', 'talk', 'call', 'book', 'hire', 'get in touch')) {
      reply('You can message Nischhal right here, or on WhatsApp — he reads every message himself ' +
        'and usually replies in a few hours:', function () { contactForm({}); cta(); });
    } else if (has('resume', 'cv', 'experience', 'years')) {
      reply('7+ years in product design, Lead level, complex SaaS / fintech / Web3. ' +
        'The proof is in the <a href="/projects">10 case studies</a> and his Uxcel #1 global ranking (2024).', mainChips);
    } else if (has('process', 'how do you work', 'services', 'what do you do', 'offer')) {
      reply('Product design for complex SaaS, fintech and Web3 — research, UX, UI, design systems, ' +
        'and design-to-engineering delivery. Full list: <a href="/services">/services</a>.', mainChips);
    } else if (has('hello', ' hi ', 'hey', 'namaste')) {
      reply('Hi! 👋 Want the work, the pricing, or to start a project?', mainChips);
    } else if (has('thank', 'thanks', 'great', 'cool', 'nice')) {
      reply('Anytime. Anything else — work, pricing, or a project of your own?', mainChips);
    } else if (has('who are you', 'are you ai', 'bot', 'real person')) {
      reply('Honest answer: I am an AI assistant (Cloudflare Workers AI) answering from Nischhal\'s ' +
        'site facts, with a scripted fallback. Contact messages sent here go straight to Nischhal.', mainChips);
    } else {
      reply('I might have missed that one. I can help with ' +
        'work, pricing, availability and starting a project — or message Nischhal directly:', mainChips);
    }
  }
  var CHIP_TEXTS = ['I have a project', 'What does it cost?', 'Is Nischhal free?',
    'Show similar work', 'SaaS', 'Fintech', 'Web3', 'Websites', 'All 10 projects',
    'SaaS dashboard', 'Fintech product', 'Web3 product', 'Website', 'Design system',
    'Something else', 'Now / next 2 weeks', 'This month', '1–3 months', 'Flexible'];
  var CONTACT_INTENT = /\b(contact|hire|hiring|get in touch|email him|message him|message nischhal|talk to nischhal|book a call|whatsapp|whats app)\b/i;

  function esc(t) {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function renderAi(text) {
    return esc(text)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|\s)(\/(?:projects|live|shop(?:\/[a-z-]+)?|contact|services|project-[a-z-]+))/g,
        '$1<a href="$2">$2</a>')
      .replace(/\n/g, '<br>');
  }
  function askAi(text) {
    var row = bubble('<span class="nchat-typing" aria-label="Typing"><i></i><i></i><i></i></span>');
    var done = false;
    var fallback = function () {
      if (done) return; done = true;
      row.remove();
      answer(text);
    };
    var timer = setTimeout(fallback, 15000);
    fetch('/api/assistant', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: text, history: history.slice(-8) })
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (data) {
        clearTimeout(timer);
        if (done) return;
        if (!data || !data.ok || !data.reply) { fallback(); return; }
        done = true;
        row.querySelector('.nchat-bubble').innerHTML = renderAi(data.reply);
        history.push({ role: 'user', content: text });
        history.push({ role: 'assistant', content: data.reply });
        scrollDown();
        if (data.suggestContact) { contactForm({}); cta(); }
      })
      .catch(function () { clearTimeout(timer); fallback(); });
  }
  function ask(text) {
    bubble('', true).querySelector('.nchat-bubble').textContent = text;
    if (intake && intakeStep(text)) return;
    if (CHIP_TEXTS.indexOf(text) > -1) { answer(text); return; }
    if (CONTACT_INTENT.test(text)) { answer(text); return; }
    askAi(text);
  }

  /* Inline contact capture -> existing POST /api/contact contract:
     form-data name/email/need/timeline/message(>=20)/cf-turnstile-response,
     source_page marks assistant origin. Failure keeps /contact fallback. */
  function contactForm(prefill) {
    prefill = prefill || {};
    if (contactShown && !prefill.message) { scrollDown(); return; }
    contactShown = true;
    var wrap = document.createElement('div');
    wrap.className = 'nchat-contact';
    wrap.innerHTML =
      '<b>Message Nischhal</b>' +
      '<form novalidate>' +
      '<input type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" class="nchat-honey">' +
      '<input name="name" type="text" autocomplete="name" maxlength="100" required placeholder="Your name" aria-label="Your name">' +
      '<input name="email" type="email" autocomplete="email" maxlength="254" required placeholder="you@example.com" aria-label="Your email">' +
      '<select name="need" required aria-label="Project type">' +
      '<option value="">What are we fixing?</option>' +
      ['Product design role', 'Freelance UX/UI project', 'UX audit or product review',
       'Design system', 'Website or product marketing UX', 'SaaS dashboard', 'Web3 UX', 'Other']
        .map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select>' +
      '<select name="timeline" required aria-label="Timeline">' +
      '<option value="">When does it matter?</option>' +
      ['Now / next 2 weeks', 'This month', '1–3 months', 'Flexible']
        .map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select>' +
      '<textarea name="message" rows="4" minlength="20" maxlength="5000" required ' +
      'placeholder="What are you building, who is it for, and where does it hurt? (20+ characters)" ' +
      'aria-label="Your message"></textarea>' +
      '<div class="nchat-turnstile"></div>' +
      '<button type="submit" class="nchat-contact-send">Send to Nischhal</button>' +
      '<p class="nchat-contact-status" role="status" aria-live="polite"></p>' +
      '<p class="nchat-contact-alt">Prefer the full form? <a href="' +
      (prefill.href || '/contact') + '">Open /contact</a></p>' +
      '</form>';
    body.appendChild(wrap);
    var form = wrap.querySelector('form');
    if (prefill.need) form.need.value = prefill.need;
    if (prefill.timeline) form.timeline.value = prefill.timeline;
    if (prefill.message) form.message.value = prefill.message;
    scrollDown();

    var status = wrap.querySelector('.nchat-contact-status');
    var widgetId = null;
    fetch('/api/contact/config').then(function (r) { return r.json(); }).then(function (cfg) {
      if (!cfg.siteKey) return;
      var load = window.turnstile ? Promise.resolve() : new Promise(function (res, rej) {
        var sc = document.createElement('script');
        sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        sc.async = true; sc.onload = res; sc.onerror = rej;
        document.head.appendChild(sc);
      });
      return load.then(function () {
        widgetId = window.turnstile.render(wrap.querySelector('.nchat-turnstile'), {
          sitekey: cfg.siteKey, theme: 'dark', 'response-field-name': 'cf-turnstile-response'
        });
        scrollDown();
      });
    }).catch(function () { /* status on submit explains fallback */ });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btnSend = wrap.querySelector('.nchat-contact-send');
      if (form.name.value.trim().length < 2) { status.textContent = 'Enter your name.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.value.trim())) { status.textContent = 'Enter a valid email address.'; return; }
      if (!form.need.value || !form.timeline.value) { status.textContent = 'Pick a project type and timeline.'; return; }
      if (form.message.value.trim().length < 20) { status.textContent = 'Add at least 20 characters of context.'; return; }
      btnSend.disabled = true;
      status.textContent = 'Sending…';
      var payload = new FormData(form);
      payload.set('source_page', 'assistant:' + location.pathname);
      fetch('/api/contact', { method: 'POST', body: payload, headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (data) { return { r: r, data: data }; }); })
        .then(function (out) {
          if (out.r.ok && out.data.ok) {
            wrap.remove();
            contactShown = false;
            reply('Sent ✅ Nischhal has your message and usually replies within a few hours. Anything else — work, pricing, or a kit?', mainChips);
          } else {
            btnSend.disabled = false;
            if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId);
            status.innerHTML = esc(out.data.message || 'Could not send from chat.') +
              ' <a href="/contact">Use the contact form</a> instead.';
          }
        })
        .catch(function () {
          btnSend.disabled = false;
          status.innerHTML = 'Could not send from chat. <a href="/contact">Use the contact form</a> instead.';
        });
    });
  }

  function open() {
    panel.hidden = false;
    btn.classList.add('open');
    pill.classList.add('open');
    pill.hidden = true;
    requestAnimationFrame(function () { panel.classList.add('open'); });
    btn.setAttribute('aria-expanded', 'true');
    if (!greeted) { greeted = true; greet(); }
    if (window.innerWidth > 640) input.focus();
  }
  function close() {
    panel.classList.remove('open');
    btn.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    setTimeout(function () { panel.hidden = true; }, reduceMotion ? 0 : 260);
    btn.focus();
  }
  pill.addEventListener('click', function () { if (panel.hidden) open(); });
  btn.addEventListener('click', function () {
    if (panel.hidden) open(); else close();
  });
  panel.querySelector('[data-act="close"]').addEventListener('click', close);
  panel.querySelector('[data-act="restart"]').addEventListener('click', function () {
    body.innerHTML = ''; intake = null; history = []; contactShown = false; greet();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) close();
  });
  panel.querySelector('.nchat-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return;
    input.value = '';
    ask(v);
  });
})();
