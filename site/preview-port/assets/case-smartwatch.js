/* Kinvox interactive simulator — Google Material 3 Wear OS (M3 Baseline). No dependencies. */
(function () {
  var root = document.querySelector('.kv-widget');
  if (!root) return;
  var $ = function (sel, ctx) { return (ctx || root).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || root).querySelectorAll(sel)); };
  var screenEl = $('#kvScreen');
  var panels = $$('.kv-panel');
  var steps = $$('.kv-step');
  var announceEl = $('#kvAnnounce');
  var offlineEl = $('#kvOffline');
  var failEl = $('#kvFail');

  var messages = [
    { who: 'Dev A.', first: 'Dev', img: '/assets/case-smartwatch/avatars/dev.jpg', msg: 'Sent the files — take a look' },
    { who: 'Maya K.', first: 'Maya', img: '/assets/case-smartwatch/avatars/maya.jpg', msg: 'Are we still on for 7?' },
    { who: 'Priya N.', first: 'Priya', img: '/assets/case-smartwatch/avatars/priya.jpg', msg: 'Lunch at 12:30?' },
    { who: 'Dev A.', first: 'Dev', img: '/assets/case-smartwatch/avatars/dev.jpg', msg: 'Thanks — got it!' },
    { who: 'Maya K.', first: 'Maya', img: '/assets/case-smartwatch/avatars/maya.jpg', msg: 'Bring an umbrella.' }
  ];
  var VOICE_WORDS = ['“On', 'my', 'way', '—', 'see', 'you', 'at', 'seven.”'];
  var VOICE_FULL = '“On my way — see you at seven.”';
  var RO_LINES = [
    { text: '“Are we still on for 7?”', dur: 7 },
    { text: '“Yes — leaving in five.”', dur: 7 }
  ];

  var S = {
    panel: 'alert', triageIndex: 1, done: {}, draft: null, compTo: 'Maya',
    hasSent: false, flow: 'delivered', sentText: 'On my way', flowToken: 0, undoAvailable: false,
    offline: false, failNext: false,
    previewHidden: true, readAloud: true, xl: false, hc: false, reduce: true,
    voice: 'idle', voiceSecs: 0, voiceWords: 2, voiceTimerId: null,
    readIdx: 1, readSpeed: 1.5, readPlaying: false, readProgress: 0, readTimerId: null,
    undoTimerId: null, flowTimers: []
  };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function announce(t) { if (announceEl) announceEl.textContent = t; }
  function clearFlowTimers() { S.flowTimers.forEach(function (id) { clearTimeout(id); }); S.flowTimers = []; }
  function fmt(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  function currentPanelEl() { return root.querySelector('.kv-panel[data-panel="' + S.panel + '"]'); }
  function activeMessage() { return messages[S.triageIndex]; }

  /* ---------- panel switching ---------- */
  function showPanel(name, opts) {
    opts = opts || {};
    if (S.panel === 'readout' && name !== 'readout' && S.readPlaying) pausePlayback(true);
    S.panel = name;
    panels.forEach(function (p) {
      var on = p.getAttribute('data-panel') === name;
      p.hidden = !on;
      if (on) {
        p.classList.add('kv-enter');
        window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { p.classList.remove('kv-enter'); }); });
      }
    });
    steps.forEach(function (b) { if (b.getAttribute('data-step') === name) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    if (name === 'triage') renderTriage();
    if (name === 'conversation') renderConversation();
    if (name === 'composer') renderComposer();
    if (name === 'voice') renderVoice();
    if (name === 'readout') renderReadout();
    if (name === 'states') renderStates();
    if (name === 'settings') renderSettings();
    var p = currentPanelEl();
    if (p) { var body = $('.kv-body', p); if (body) body.scrollTop = 0; }
    if (opts.announce) announce(opts.announce);
    if (opts.focus !== false) {
      var f = p && p.querySelector('[data-focus]');
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
    }
  }

  /* ---------- triage ---------- */
  function renderTriage() {
    var m = activeMessage();
    $('#kvTriageImg').src = m.img; $('#kvTriageImg').alt = m.who;
    $('#kvTriageWho').textContent = m.who;
    $('#kvTriageMsg').textContent = m.msg;
    $('#kvTriageSub').textContent = (S.triageIndex + 1) + ' of 5 unread';
    $('#kvTriageMeta').textContent = 'Unread · 1 message';
    var card = $('.kv-tcard-btn'); if (card) card.setAttribute('aria-label', 'Open conversation with ' + m.who + '. Message: ' + m.msg);
  }
  function triageMove(dir) {
    S.triageIndex = (S.triageIndex + dir + messages.length) % messages.length;
    renderTriage();
    var m = activeMessage();
    announce('Message from ' + m.who + ', ' + (S.triageIndex + 1) + ' of 5 unread. ' + m.msg);
  }
  function triageDone() {
    var m = activeMessage();
    S.done[S.triageIndex] = true;
    var remaining = messages.length - Object.keys(S.done).length;
    if (remaining <= 0) {
      $('#kvCaughtTitle').textContent = 'All caught up';
      $('#kvCaughtMsg').textContent = 'Nothing left in the deck.';
      $('#kvCaughtMeta').textContent = '5 of 5 handled';
      showPanel('caughtup', { announce: 'All caught up. 5 of 5 handled.' });
      return;
    }
    var next = (S.triageIndex + 1) % messages.length;
    var guard = 0;
    while (S.done[next] && guard < 10) { next = (next + 1) % messages.length; guard++; }
    S.triageIndex = next;
    renderTriage();
    announce(m.who + ' marked done. Now ' + activeMessage().who + ', ' + (S.triageIndex + 1) + ' of 5 unread.');
  }
  function startReply() {
    var m = activeMessage();
    S.compTo = m.first;
    S.draft = null;
    renderComposer();
    showPanel('composer', { announce: 'Reply to ' + m.first + '. Choose a suggested reply, or Voice note.' });
  }
  function renderConversation() {
    var m = activeMessage();
    $('#kvConvName').textContent = m.who;
    $('#kvConvMsg').textContent = m.msg;
    $('#kvReadSub').textContent = m.who + ' · 2 messages';
  }

  /* ---------- composer ---------- */
  function renderComposer() {
    $('#kvCompTitle').textContent = 'Reply to ' + S.compTo;
    $$('.kv-chip').forEach(function (c) {
      var on = S.draft === c.getAttribute('data-chip');
      c.classList.toggle('kv-on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
      var tag = $('.kv-tag', c); if (tag) tag.hidden = !on;
      var tick = $('.kv-tick', c); if (tick) tick.textContent = on ? 'check_circle' : 'radio_button_unchecked';
    });
    var send = $('#kvSendDraft');
    if (send) send.disabled = !S.draft;
  }

  /* ---------- send flow / states ---------- */
  function undoStart() {
    if (S.undoTimerId) clearTimeout(S.undoTimerId);
    S.undoAvailable = true;
    S.undoTimerId = setTimeout(function () {
      S.undoAvailable = false;
      if (S.panel === 'states') renderStates();
      announce('Undo window closed. Message sent.');
    }, 5000);
  }
  function sendMessage(text) {
    S.flowToken++;
    var token = S.flowToken;
    clearFlowTimers();
    if (S.undoTimerId) { clearTimeout(S.undoTimerId); S.undoTimerId = null; }
    S.undoAvailable = false;
    S.hasSent = true;
    S.sentText = text;
    S.flow = 'sending';
    showPanel('states', { announce: 'Sending message to ' + S.compTo + '.' });
    renderStates();
    var t1 = setTimeout(function () {
      if (token !== S.flowToken) return;
      if (offlineEl && offlineEl.checked) {
        S.flow = 'queued'; renderStates(); announce('Waiting for connection. Message queued — it will send when you are back online.');
        return;
      }
      if (failEl && failEl.checked) {
        failEl.checked = false;
        S.flow = 'failed'; renderStates(); announce('Not sent. Draft saved. Retry or edit on phone.');
        return;
      }
      S.flow = 'sent'; renderStates(); announce('Sent.');
      var t2 = setTimeout(function () {
        if (token !== S.flowToken) return;
        S.flow = 'delivered'; S.undoAvailable = true; renderStates();
        announce('Delivered to ' + S.compTo + '. Undo available for 5 seconds.');
        undoStart();
      }, 700);
      S.flowTimers.push(t2);
    }, 700);
    S.flowTimers.push(t1);
  }
  function renderStates() {
    var body = $('#kvStateBody'), dock = $('#kvStateDock'), title = $('#kvStateTitle'), sub = $('#kvStateSub');
    if (!body || !dock) return;
    body.className = 'kv-body kv-hassub';
    dock.hidden = false;
    var first = esc(S.compTo);
    var msg = esc(S.sentText);
    var html = '', dockHtml = '';
    if (S.flow === 'sending') {
      title.textContent = 'Delivery'; sub.textContent = 'Sending…';
      body.classList.add('kv-dock0');
      html = '<div class="kv-waitpill"><span class="mi kv-spin" aria-hidden="true">progress_activity</span><div><div class="kv-t">Sending…</div><div class="kv-s">To ' + first + '</div></div></div>';
      dockHtml = '';
    } else if (S.flow === 'sent') {
      title.textContent = 'Delivery'; sub.textContent = 'Sent · confirming delivery';
      body.classList.add('kv-dock1');
      html = '<div class="kv-waitpill"><span class="mi" aria-hidden="true">check</span><div><div class="kv-t">Sent</div><div class="kv-s">To ' + first + ' · 14:32</div></div></div>';
      dockHtml = '<button type="button" class="kv-edge" data-action="back-triage">Done</button>';
    } else if (S.flow === 'delivered') {
      title.textContent = 'Delivery'; sub.textContent = S.hasSent ? 'Delivered · 14:32' : 'Sample state · delivered';
      body.classList.add(S.undoAvailable ? 'kv-dock2' : 'kv-dock1');
      html = '<div class="kv-waitpill"><span class="mi" aria-hidden="true">check_circle</span><div><div class="kv-t">Delivered</div><div class="kv-s">To ' + first + ' · 14:32</div></div></div>'
        + '<p class="kv-note">“' + msg + '”</p>'
        + (S.hasSent ? '' : '<p class="kv-sample-note">Sample state. Send a reply from Composer or Voice to test live delivery, offline queueing and failure.</p>');
      dockHtml = (S.undoAvailable ? '<button type="button" class="kv-sec" data-action="undo">Undo</button>' : '')
        + '<button type="button" class="kv-edge" data-action="' + (S.hasSent ? 'back-triage' : 'reply') + '">' + (S.hasSent ? 'Done' : 'Reply') + '</button>';
    } else if (S.flow === 'queued') {
      title.textContent = 'Delivery'; sub.textContent = 'Offline · queued';
      body.classList.add('kv-dock2');
      html = '<div class="kv-waitpill"><span class="mi" aria-hidden="true">cloud_off</span><div><div class="kv-t">Waiting for connection</div><div class="kv-s">Queued · sends when online</div></div></div>'
        + '<div class="kv-failcard" style="margin-top:7px"><div class="kv-fb"><b>“' + msg + '”</b> is saved on the watch. Nothing is lost; it sends automatically when the connection returns.</div></div>';
      dockHtml = '<button type="button" class="kv-sec" data-action="edit-phone">Edit on phone</button><button type="button" class="kv-edge" data-action="retry">Retry</button>';
    } else if (S.flow === 'failed') {
      title.textContent = 'Delivery'; sub.textContent = 'Failed · draft saved';
      body.classList.add('kv-dock2');
      html = '<div class="kv-failcard"><div class="kv-failtop"><span class="kv-failic" aria-hidden="true"><span class="mi">priority_high</span></span><div><div class="kv-ft">Not sent</div><div class="kv-fs">To ' + first + ' · 14:32</div></div></div><div class="kv-fb"><b>Draft saved</b> — nothing lost. Kinvox queues the message and sends it when you’re back online.</div></div>'
        + '<p class="kv-note">“' + msg + '”</p>';
      dockHtml = '<button type="button" class="kv-sec" data-action="edit-phone">Edit on phone</button><button type="button" class="kv-edge" data-action="retry">Retry</button>';
    }
    body.innerHTML = html;
    dock.innerHTML = dockHtml;
    if (!dockHtml) dock.hidden = true;
  }

  /* ---------- voice ---------- */
  function voiceWordsHtml(n) {
    n = Math.min(VOICE_WORDS.length, Math.max(1, n));
    var pre = VOICE_WORDS.slice(0, n - 1).join(' ');
    return (pre ? esc(pre) + ' ' : '') + '<mark>' + esc(VOICE_WORDS[n - 1]) + '</mark>';
  }
  function resetVoice() {
    if (S.voiceTimerId) { clearInterval(S.voiceTimerId); S.voiceTimerId = null; }
    S.voice = 'idle'; S.voiceSecs = 0; S.voiceWords = 2;
    $('#kvVoiceIdle').hidden = false; $('#kvVoiceReview').hidden = true;
    $('#kvVoiceTitle').textContent = 'Voice reply';
    $('#kvVoiceSub').textContent = 'Tap Start, then Stop to review';
    $('#kvRecLab').innerHTML = 'Ready to record';
    $('#kvTimer').textContent = '0:00';
    $('#kvLiveText').textContent = 'Tap Start to record.';
    $('#kvVoiceSec').textContent = 'Cancel';
    $('#kvVoicePri').textContent = 'Start';
  }
  function renderVoice() {
    if (S.voice === 'idle') resetVoice();
    else if (S.voice === 'recording') {
      $('#kvVoiceIdle').hidden = false; $('#kvVoiceReview').hidden = true;
      $('#kvVoiceSub').textContent = 'Recording · tap Stop to review';
      $('#kvVoiceSec').textContent = 'Cancel';
      $('#kvVoicePri').textContent = 'Stop';
    } else {
      $('#kvVoiceIdle').hidden = true; $('#kvVoiceReview').hidden = false;
      $('#kvReviewText').textContent = VOICE_FULL;
      $('#kvVoiceSub').textContent = 'Review before sending';
      $('#kvVoiceSec').textContent = 'Re-record';
      $('#kvVoicePri').textContent = 'Send';
    }
  }
  function startRecording() {
    if (S.voiceTimerId) clearInterval(S.voiceTimerId);
    S.voice = 'recording'; S.voiceSecs = 0; S.voiceWords = 2;
    $('#kvRecLab').innerHTML = '<i></i>Recording';
    $('#kvTimer').textContent = '0:00';
    $('#kvLiveText').innerHTML = voiceWordsHtml(S.voiceWords);
    renderVoice();
    announce('Recording. Tap Stop to review. Nothing sends automatically.');
    S.voiceTimerId = setInterval(function () {
      if (S.voice !== 'recording') return;
      S.voiceSecs++;
      $('#kvTimer').textContent = fmt(S.voiceSecs);
      if (S.voiceWords < VOICE_WORDS.length) { S.voiceWords++; $('#kvLiveText').innerHTML = voiceWordsHtml(S.voiceWords); }
      if (S.voiceSecs >= 60) stopRecording(true);
    }, 1000);
  }
  function stopRecording(cap) {
    if (S.voiceTimerId) { clearInterval(S.voiceTimerId); S.voiceTimerId = null; }
    S.voice = 'review';
    renderVoice();
    announce(cap ? '60 second cap reached. Stopped for review — nothing sent automatically.' : 'Recording stopped. Review the transcript, then Send or Re-record.');
  }
  function voicePrimary() {
    if (S.voice === 'idle') startRecording();
    else if (S.voice === 'recording') stopRecording(false);
    else if (S.voice === 'review') { var text = VOICE_FULL.replace(/[“”]/g, ''); sendMessage(text); }
  }
  function voiceSecondary() {
    if (S.voice === 'review') { startRecording(); return; }
    if (S.voice === 'recording' && S.voiceTimerId) { clearInterval(S.voiceTimerId); S.voiceTimerId = null; }
    resetVoice();
    showPanel('composer', { announce: 'Voice reply cancelled. Back to Composer.' });
  }

  /* ---------- readout ---------- */
  function renderReadout() {
    var i = S.readIdx, line = RO_LINES[i];
    $('#kvNowLabel').textContent = 'Now reading · ' + (i + 1) + ' of 2';
    $('#kvNowText').textContent = line.text;
    var pct = Math.round((S.readProgress / line.dur) * 100);
    $('#kvBarFill').style.width = pct + '%';
    var bar = $('#kvBar'); if (bar) bar.setAttribute('aria-valuenow', String(pct));
    $('#kvCur').textContent = fmt(S.readProgress);
    $('#kvDur').textContent = fmt(line.dur);
    $('#kvReadToggle').textContent = S.readPlaying ? 'Pause' : 'Play';
    $$('.kv-segbtn').forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-speed')) === S.readSpeed ? 'true' : 'false'); });
  }
  function speakLine() {
    if (!S.readAloud) return;
    try {
      if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(RO_LINES[S.readIdx].text.replace(/[“”]/g, ''));
      u.rate = S.readSpeed; u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    } catch (e) { /* graceful fallback to visible transcript */ }
  }
  function stopSpeech() { try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {} }
  function stopReadTimer() { if (S.readTimerId) { clearInterval(S.readTimerId); S.readTimerId = null; } }
  function startPlayback() {
    var line = RO_LINES[S.readIdx];
    if (S.readProgress >= line.dur) S.readProgress = 0;
    S.readPlaying = true; renderReadout();
    if (S.readAloud) speakLine();
    stopReadTimer();
    S.readTimerId = setInterval(function () {
      if (!S.readPlaying) return;
      S.readProgress += 0.1 * S.readSpeed;
      if (S.readProgress >= RO_LINES[S.readIdx].dur) {
        S.readProgress = RO_LINES[S.readIdx].dur; S.readPlaying = false; stopReadTimer(); stopSpeech(); renderReadout();
        announce('Finished message ' + (S.readIdx + 1) + ' of 2.');
      } else { renderReadout(); }
    }, 100);
    announce('Playing message ' + (S.readIdx + 1) + ' of 2: ' + line.text.replace(/[“”]/g, '') + '. Speed ' + S.readSpeed + ' times.' + (S.readAloud ? '' : ' Read aloud is off — transcript only.'));
  }
  function pausePlayback(silent) {
    S.readPlaying = false; stopReadTimer(); stopSpeech(); renderReadout();
    if (!silent) announce('Paused at ' + fmt(S.readProgress) + '.');
  }
  function togglePlayback() { if (S.readPlaying) pausePlayback(false); else startPlayback(); }
  function readoutNext() {
    if (S.readPlaying) pausePlayback(true);
    S.readIdx = (S.readIdx + 1) % RO_LINES.length; S.readProgress = 0; renderReadout();
    announce('Message ' + (S.readIdx + 1) + ' of 2: ' + RO_LINES[S.readIdx].text.replace(/[“”]/g, '') + '.');
  }
  function setSpeed(sp) {
    S.readSpeed = sp; renderReadout();
    announce('Speed ' + sp + ' times.');
    if (S.readPlaying && S.readAloud) speakLine();
  }

  /* ---------- settings ---------- */
  var settingKeys = ['preview', 'readaloud', 'xl', 'hc', 'reduce'];
  function applySettings() {
    screenEl.classList.toggle('kv-xl', S.xl);
    screenEl.classList.toggle('kv-hc', S.hc);
    screenEl.classList.toggle('kv-reduce', S.reduce);
    var prev = $('#kvPreviewText'), chip = $('#kvPrevChip');
    if (prev) prev.hidden = S.previewHidden;
    if (chip) chip.textContent = S.previewHidden ? 'Preview hidden' : 'Preview shown';
    $$('.kv-row[data-setting]').forEach(function (row) {
      var key = row.getAttribute('data-setting');
      var on = { preview: S.previewHidden, readaloud: S.readAloud, xl: S.xl, hc: S.hc, reduce: S.reduce }[key];
      row.setAttribute('aria-checked', on ? 'true' : 'false');
      row.classList.toggle('kv-sel', !!on);
      var swt = $('.kv-swt', row); if (swt) swt.textContent = on ? 'On' : 'Off';
    });
  }
  function toggleSetting(key) {
    if (key === 'preview') { S.previewHidden = !S.previewHidden; announce(S.previewHidden ? 'Preview hidden. Reveal required.' : 'Preview shown on the lock screen.'); }
    if (key === 'readaloud') { S.readAloud = !S.readAloud; if (!S.readAloud) stopSpeech(); announce(S.readAloud ? 'Read aloud on, headphones only.' : 'Read aloud off. Readout uses the transcript only.'); }
    if (key === 'xl') { S.xl = !S.xl; announce(S.xl ? 'Large text on. Message text is 15% larger.' : 'Large text off.'); }
    if (key === 'hc') { S.hc = !S.hc; announce(S.hc ? 'High contrast on. Outlines replace fills.' : 'High contrast off.'); }
    if (key === 'reduce') { S.reduce = !S.reduce; announce(S.reduce ? 'Reduce motion on. Fades only.' : 'Reduce motion off.'); }
    applySettings();
  }
  function renderSettings() { applySettings(); }

  /* ---------- actions ---------- */
  function backToTriage() { showPanel('triage', { announce: 'Triage. ' + activeMessage().who + ', ' + (S.triageIndex + 1) + ' of 5 unread.' }); }

  function doAction(action) {
    switch (action) {
      case 'reveal': showPanel('triage', { announce: 'Revealed. Triage, ' + (S.triageIndex + 1) + ' of 5 unread. Message from ' + activeMessage().who + '.' }); break;
      case 'dismiss':
        $('#kvCaughtTitle').textContent = 'Notification dismissed';
        $('#kvCaughtMsg').textContent = 'The message stays unread in Kinvox.';
        $('#kvCaughtMeta').textContent = 'Nothing sent · nothing lost';
        showPanel('caughtup', { announce: 'Notification dismissed. The message stays unread in Kinvox.' }); break;
      case 'open-thread': showPanel('conversation', { announce: 'Conversation with ' + activeMessage().who + '. ' + activeMessage().msg }); break;
      case 'triage-prev': triageMove(-1); break;
      case 'triage-next': triageMove(1); break;
      case 'later': announce(activeMessage().who + ' moved to Later. Still unread.'); triageMove(1); break;
      case 'done': triageDone(); break;
      case 'reply': startReply(); break;
      case 'voice-note': resetVoice(); showPanel('voice', { announce: 'Voice reply. Tap Start to record. Nothing sends automatically.' }); break;
      case 'send-draft': if (S.draft) { var d = S.draft; S.draft = null; sendMessage(d); } break;
      case 'voice-primary': voicePrimary(); break;
      case 'voice-secondary': voiceSecondary(); break;
      case 'open-readout': showPanel('readout'); S.readIdx = 1; S.readProgress = 0; renderReadout(); startPlayback(); break;
      case 'readout-toggle': togglePlayback(); break;
      case 'readout-next': readoutNext(); break;
      case 'undo':
        if (S.undoAvailable) {
          if (S.undoTimerId) { clearTimeout(S.undoTimerId); S.undoTimerId = null; }
          S.undoAvailable = false; S.draft = S.sentText; S.flow = 'delivered'; S.sentText = 'On my way'; S.hasSent = false;
          renderComposer(); showPanel('composer', { announce: 'Message undone. Draft restored — not sent.' });
        }
        break;
      case 'retry':
        if (offlineEl && offlineEl.checked) { announce('Still offline. Message stays queued and safe.'); }
        else { sendMessage(S.sentText); }
        break;
      case 'edit-phone': announce('Draft kept. Continue on your phone — the message stays queued.'); break;
      case 'back-triage': backToTriage(); break;
      case 'settings-done': applySettings(); backToTriage(); break;
      case 'crown-up': crown(-1); break;
      case 'crown-down': crown(1); break;
      case 'reset': resetDemo(); break;
    }
  }
  function crown(dir) {
    if (S.panel === 'triage') { triageMove(dir); return; }
    if (S.panel === 'settings') { var list = $('.kv-set-body'); if (list) list.scrollBy({ top: dir * 44, behavior: S.reduce ? 'auto' : 'smooth' }); announce('Scrolled settings.'); return; }
    var p = currentPanelEl(); var body = p && $('.kv-body', p);
    if (body && body.scrollHeight > body.clientHeight + 4) {
      body.scrollBy({ top: dir * 48, behavior: S.reduce ? 'auto' : 'smooth' });
      announce('Scrolled ' + (dir > 0 ? 'down' : 'up') + '.');
    } else { announce('Nothing to scroll on this screen.'); }
  }

  /* ---------- reset ---------- */
  function resetDemo() {
    S.flowToken++; clearFlowTimers();
    if (S.undoTimerId) { clearTimeout(S.undoTimerId); S.undoTimerId = null; }
    stopReadTimer(); stopSpeech();
    if (S.voiceTimerId) { clearInterval(S.voiceTimerId); S.voiceTimerId = null; }
    S.triageIndex = 1; S.done = {}; S.draft = null; S.compTo = 'Maya';
    S.hasSent = false; S.flow = 'delivered'; S.sentText = 'On my way'; S.undoAvailable = false;
    if (offlineEl) offlineEl.checked = false;
    if (failEl) failEl.checked = false;
    S.previewHidden = true; S.readAloud = true; S.xl = false; S.hc = false; S.reduce = true;
    S.voice = 'idle'; S.voiceSecs = 0; S.voiceWords = 2;
    S.readIdx = 1; S.readSpeed = 1.5; S.readPlaying = false; S.readProgress = 0;
    resetVoice(); applySettings(); renderComposer(); renderStates(); renderTriage(); renderConversation(); renderReadout();
    showPanel('alert', { announce: 'Demo reset. Step 1 of 8: locked alert.' });
  }

  /* ---------- events ---------- */
  root.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-action],[data-step],[data-chip],[data-speed],[data-setting]') : null;
    if (!t || !root.contains(t)) return;
    if (t.hasAttribute('data-action')) { doAction(t.getAttribute('data-action')); return; }
    if (t.hasAttribute('data-step')) {
      var step = t.getAttribute('data-step');
      if (step === 'voice') { resetVoice(); showPanel('voice', { announce: 'Voice reply. Tap Start to record.' }); return; }
      if (step === 'readout') { if (S.readPlaying) pausePlayback(true); renderReadout(); showPanel('readout', { announce: 'Readout. Message ' + (S.readIdx + 1) + ' of 2: ' + RO_LINES[S.readIdx].text.replace(/[“”]/g, '') + '.' }); return; }
      if (step === 'triage') { showPanel('triage', { announce: 'Triage. ' + activeMessage().who + ', ' + (S.triageIndex + 1) + ' of 5 unread.' }); return; }
      if (step === 'conversation') { showPanel('conversation', { announce: 'Conversation with ' + activeMessage().who + '.' }); return; }
      if (step === 'composer') { showPanel('composer', { announce: 'Composer. Reply to ' + S.compTo + '.' }); return; }
      if (step === 'states') { showPanel('states', { announce: 'Delivery states. ' + (S.flow === 'delivered' ? 'Delivered.' : S.flow + '.') }); return; }
      if (step === 'settings') { showPanel('settings', { announce: 'Access and privacy settings. 5 switches.' }); return; }
      if (step === 'alert') { showPanel('alert', { announce: 'Locked alert. Message from Maya K., 2 of 5 unread. Preview hidden.' }); return; }
      return;
    }
    if (t.hasAttribute('data-chip')) {
      S.draft = t.getAttribute('data-chip'); renderComposer();
      announce('Draft set to ' + S.draft + '. Not sent yet.');
      return;
    }
    if (t.hasAttribute('data-speed')) { setSpeed(Number(t.getAttribute('data-speed'))); return; }
    if (t.hasAttribute('data-setting')) { toggleSetting(t.getAttribute('data-setting')); return; }
  });
  if (offlineEl) offlineEl.addEventListener('change', function () { announce(offlineEl.checked ? 'Offline mode on. Sends will queue.' : 'Offline mode off.'); });
  if (failEl) failEl.addEventListener('change', function () { announce(failEl.checked ? 'Failure simulation armed for the next send.' : 'Failure simulation off.'); });
  root.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    e.preventDefault();
    crown(e.key === 'ArrowDown' ? 1 : -1);
  });

  /* initial paint */
  applySettings(); renderTriage(); renderConversation(); renderComposer(); resetVoice(); renderReadout(); renderStates();
  showPanel('alert', { focus: false });
})();
