/* Heatwave Type Lab — live specimen, role table, contrast readout, copy actions. */
(function () {
  'use strict';
  var HW = window.HEATWAVE; var wrap = document.getElementById('typelab'); if (!HW || !wrap) return;
  var ROLES = HW.roles; var $ = function (id) { return document.getElementById(id); };
  var state = { vw: 1024, zoom: false, theme: 'day', role: 'poster', text: 'MADONNA', width: 50, spacing: false, fallback: false, fg: 'text.primary', bg: 'bg.canvas' };
  var GRADES = { 150: 'Headliner', 125: 'Featured', 100: 'Marquee only', 75: 'Support', 50: 'Undercard' };
  var FAM = { 'Anybody': 'var(--hw-font-display)', 'Atkinson Hyperlegible Next': 'var(--hw-font-text)', 'Atkinson Hyperlegible Mono': 'var(--hw-font-mono)' };
  function role(slug) { for (var i = 0; i < ROLES.length; i++) if (ROLES[i].slug === slug) return ROLES[i]; return ROLES[0]; }
  function sizeAt(r, w) {
    if (r.minPx === r.maxPx) return r.minPx;
    var c = Math.max(320, Math.min(1440, w));
    var slope = (r.maxPx - r.minPx) / 1120; // px per CSS px
    return r.minPx + slope * (c - 320);
  }
  function lum(h) { h = h.replace('#', ''); var c = [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }).map(function (v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function ratio(a, b) { var la = lum(a), lb = lum(b), hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); }
  function announce(msg) { var live = $('tlLive'); if (live) live.textContent = msg; }

  var table = $('tlTable').querySelector('tbody');
  ROLES.forEach(function (r) {
    var tr = document.createElement('tr'); tr.setAttribute('data-slug', r.slug);
    tr.innerHTML = '<td class="mono">' + (r.n < 10 ? '0' + r.n : r.n) + '</td><td><strong>' + r.name + '</strong></td>' +
      '<td>' + r.family + ' · ' + r.weight + (r.width ? ' · ' + r.width : '') + '</td>' +
      '<td class="mono js-px"></td><td class="mono js-rem"></td><td class="mono js-lh"></td><td class="mono">' + r.tracking + 'em</td>' +
      '<td class="mono small">' + r.clamp + '</td>';
    table.appendChild(tr);
  });

  function applyRole(el, r, w, zoom, mult) {
    var px = sizeAt(r, w) * zoom * (mult || 1);
    el.style.fontFamily = FAM[r.family]; el.style.fontWeight = r.weight; el.style.fontSize = px.toFixed(2) + 'px';
    el.style.lineHeight = r.leading; el.style.letterSpacing = r.tracking + 'em'; el.style.textTransform = r.transform;
    if (r.width) el.style.fontStretch = r.width + '%';
    return px;
  }

  function render() {
    wrap.setAttribute('data-hw-theme', state.theme);
    var zoom = state.zoom ? 2 : 1;
    var W = Math.max(160, state.vw / zoom); // CSS layout viewport after simulated zoom
    var inner = $('tlInner'), stage = $('tlStage');
    var stageW = stage.clientWidth || 640;
    var scale = Math.min(1, stageW / state.vw);

    inner.style.width = W + 'px';
    inner.style.transform = 'scale(' + scale + ')';
    inner.classList.toggle('spacing', state.spacing);
    inner.classList.toggle('fallback', state.fallback);

    // specimen type — visual zoom = size at layout width × zoom (like browser zoom)
    var sel = role(state.role);
    applyRole($('tlAct'), sel, W, zoom, 1);
    $('tlAct').style.fontStretch = state.width + '%';
    $('tlAct').style.fontWeight = sel.weight;
    $('tlAct').textContent = state.text || 'MADONNA';
    applyRole($('tlLead'), role('lead'), W, zoom, 1);
    applyRole($('tlBody'), role('body'), W, zoom, 1);
    applyRole($('tlRail'), role('mono-s'), W, zoom, 1);
    applyRole($('tlData'), role('mono-s'), W, zoom, 1);
    var lead = $('tlLead').style.fontSize;
    inner.style.setProperty('--tl-w', W + 'px');

    $('tlSpecLabel').textContent = sel.name.toUpperCase() + ' · WIDTH ' + state.width + ' · ' + GRADES[state.width].toUpperCase();
    $('tlSpecVp').textContent = W + ' PX' + (state.zoom ? ' LAYOUT · 200% ZOOM' : '');
    $('tlVwOut').textContent = state.vw + ' px';
    $('tlWidthOut').textContent = state.width + ' · ' + GRADES[state.width];
    $('tlCaption').textContent = 'Specimen laid out at ' + W + ' px CSS viewport' + (state.zoom ? ' then scaled 200% (equivalent to 200% browser zoom at ' + state.vw + ' px)' : ' and scaled to fit this panel') + '. Type sizes come from the same clamp() formulas as production.';
    $('tlLimitHint').textContent = state.width === 100 && state.role !== 'marquee'
      ? 'Width 100 is the Marquee grade — section titles only. On an act row use 150, 125, 75 or 50.'
      : (state.width === 50 ? 'Width 50 is the Undercard grade: keep it at 28 px or larger (Poster floor).' : 'Anybody weight stays fixed (800 / 750 / 650): width and size carry the rank.');

    // stage height
    var h = inner.offsetHeight * scale;
    stage.style.height = Math.ceil(h) + 'px';

    // live table
    var rows = table.querySelectorAll('tr');
    rows.forEach(function (tr) {
      var r = role(tr.getAttribute('data-slug'));
      var px = sizeAt(r, W);
      tr.querySelector('.js-px').textContent = px.toFixed(1) + ' px';
      tr.querySelector('.js-rem').textContent = (px / 16).toFixed(3) + ' rem';
      tr.querySelector('.js-lh').textContent = r.leading + ' (' + (px * r.leading).toFixed(0) + ' px)';
      tr.classList.toggle('on', r.slug === state.role);
    });
    $('tlTableNote').textContent = 'Showing sizes at ' + W + ' px CSS viewport' + (state.zoom ? ' (200% zoom applied)' : '') + ' · ' + (state.fallback ? 'fallback faces active' : 'webfonts active') + (state.spacing ? ' · WCAG 1.4.12 overrides applied (line-height 1.5 / paragraph 2em / letter-spacing 0.12em / word-spacing 0.16em)' : '') + '.';

    // contrast readout
    var fg = HW.themes[state.theme][state.fg], bg = HW.themes[state.theme][state.bg];
    var cr = ratio(fg, bg); var pass = cr >= 4.5;
    var sw = $('tlSwatch'); sw.style.background = bg; sw.style.color = fg;
    $('tlRatio').textContent = cr.toFixed(2) + ':1';
    var badge = $('tlPass'); badge.textContent = pass ? 'AA pass · 4.5:1' : 'Fail · below 4.5:1';
    badge.className = 'tl-pass ' + (pass ? 'ok' : 'no');
  }

  // controls
  $('tlVw').addEventListener('input', function (e) { state.vw = +e.target.value; render(); });
  Array.prototype.forEach.call(document.querySelectorAll('.tl-presets button'), function (b) {
    b.addEventListener('click', function () { state.vw = +b.getAttribute('data-vw'); $('tlVw').value = state.vw; render(); announce('Viewport ' + state.vw + ' pixels'); });
  });
  $('tlZoom').addEventListener('click', function () { state.zoom = !state.zoom; $('tlZoom').setAttribute('aria-pressed', state.zoom); render(); announce(state.zoom ? '200 percent zoom on. Layout viewport ' + (state.vw / 2) + ' pixels.' : 'Zoom off.'); });
  $('tlSpace').addEventListener('click', function () { state.spacing = !state.spacing; $('tlSpace').setAttribute('aria-pressed', state.spacing); render(); announce(state.spacing ? 'Text spacing overrides applied: line height 1.5, paragraph spacing 2em, letter spacing 0.12em, word spacing 0.16em.' : 'Text spacing overrides off.'); });
  $('tlFallback').addEventListener('click', function () { state.fallback = !state.fallback; $('tlFallback').setAttribute('aria-pressed', state.fallback); render(); announce(state.fallback ? 'Fallback fonts preview on.' : 'Webfonts preview on.'); });
  $('tlTheme').addEventListener('click', function () { state.theme = state.theme === 'day' ? 'night' : 'day'; $('tlTheme').setAttribute('aria-pressed', state.theme === 'night'); $('tlTheme').textContent = state.theme === 'night' ? 'Day' : 'Night'; render(); announce(state.theme === 'night' ? 'Night theme.' : 'Day theme.'); });
  $('tlRole').addEventListener('change', function (e) { state.role = e.target.value; /* keep chosen width; default width per role only if it is a marquee */ if (state.role === 'marquee') { state.width = 100; $('tlWidth').value = 100; } else if (state.width === 100) { state.width = 75; $('tlWidth').value = 75; } render(); });
  $('tlText').addEventListener('input', function (e) { state.text = e.target.value; render(); });
  $('tlWidth').addEventListener('input', function (e) { state.width = +e.target.value; render(); });
  $('tlFg').addEventListener('change', function (e) { state.fg = e.target.value; render(); });
  $('tlBg').addEventListener('change', function (e) { state.bg = e.target.value; render(); });

  function copyText(txt, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { announce(msg); $('tlCaption').textContent = msg; }, function () { announce('Copy failed — select and copy manually.'); }); }
    else { announce('Copy is unavailable in this browser.'); }
  }
  $('tlCopyCss').addEventListener('click', function () {
    var r = role(state.role);
    var css = '.hw-' + r.slug + ' {\n  font-family: ' + FAM[r.family].replace('var(--hw-font-', "'").replace(')', "')") + ';\n  font-weight: ' + r.weight + ';\n' + (r.width ? '  font-stretch: ' + state.width + '%;\n' : '') + '  font-size: ' + r.clamp + ';\n  line-height: ' + r.leading + ';\n  letter-spacing: ' + r.tracking + 'em;\n  text-transform: ' + r.transform + ';\n}';
    copyText(css, 'CSS copied for ' + r.name + (r.width ? ' at width ' + state.width : '') + '.');
  });
  $('tlCopyDtcg').addEventListener('click', function () {
    var r = role(state.role);
    var obj = { '$type': 'typography', '$value': { fontFamily: r.family, fontWeight: r.weight, fontSize: r.clamp, lineHeight: r.leading, letterSpacing: r.tracking + 'em' } };
    if (r.width) obj.$value.fontStretch = state.width + '%';
    copyText(JSON.stringify({ ['hw.type.' + r.slug]: obj }, null, 2), 'DTCG JSON copied for ' + r.name + '.');
  });

  window.addEventListener('resize', render);
  render();
  window.HEATWAVE_LAB = { state: state, render: render, sizeAt: sizeAt, ratio: ratio };
})();
