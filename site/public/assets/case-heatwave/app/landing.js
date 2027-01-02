/* Heatwave landing page — bill renderer, tabs, ticker pause, day/night toggle. No dependencies. */
(function () {
  'use strict';
  var DAYS = {
    fri: {
      name: 'Friday 9 April', count: 9,
      note: 'Friday 9 April · 9 acts shown · timetable layout sample. Featured: Madonna is billed “In the Dance Tent”.',
      acts: [
        { tier: 'headliner', w: 150, name: 'Dua Lipa', time: '23:10', stage: 'Coachella Stage', sub: '' },
        { tier: 'featured', w: 125, name: 'Madonna', time: '22:40', stage: 'Mojave', sub: 'In the Dance Tent' },
        { tier: 'featured', w: 125, name: 'Phoebe Bridgers', time: '21:25', stage: 'Outdoor Theatre', sub: '' },
        { tier: 'support', w: 75, name: 'Weezer', time: '20:10', stage: 'Sahara', sub: '' },
        { tier: 'support', w: 75, name: 'Zara Larsson', time: '18:55', stage: 'Outdoor Theatre', sub: '' },
        { tier: 'undercard', w: 50, name: 'Kelela', time: '17:45', stage: 'Yuma', sub: '' },
        { tier: 'undercard', w: 50, name: 'Shygirl', time: '16:30', stage: 'Gobi', sub: '' },
        { tier: 'undercard', w: 50, name: 'Muna', time: '15:20', stage: 'Mojave', sub: '' },
        { tier: 'undercard', w: 50, name: 'Underscores', time: '14:10', stage: 'Gobi', sub: '' }
      ]
    },
    sat: {
      name: 'Saturday 10 April', count: 10,
      note: 'Saturday 10 April · 10 acts shown · timetable layout sample. Featured: Daddy Yankee is billed “In the Desert”.',
      acts: [
        { tier: 'headliner', w: 150, name: 'Tame Impala', time: '23:10', stage: 'Coachella Stage', sub: '' },
        { tier: 'featured', w: 125, name: 'Daddy Yankee', time: '22:25', stage: 'Outdoor Theatre', sub: 'In the Desert' },
        { tier: 'featured', w: 125, name: 'Tiësto', time: '21:20', stage: 'Sahara', sub: '' },
        { tier: 'support', w: 75, name: 'Caroline Polachek', time: '20:45', stage: 'Mojave', sub: '' },
        { tier: 'support', w: 75, name: 'Måneskin', time: '19:30', stage: 'Sahara', sub: '' },
        { tier: 'support', w: 75, name: 'Kehlani', time: '18:20', stage: 'Outdoor Theatre', sub: '' },
        { tier: 'undercard', w: 50, name: 'Drain Gang', time: '17:10', stage: 'Sahara', sub: '' },
        { tier: 'undercard', w: 50, name: 'Magdalena Bay', time: '16:00', stage: 'Mojave', sub: '' },
        { tier: 'undercard', w: 50, name: 'Bassvictim', time: '14:55', stage: 'Yuma', sub: '' },
        { tier: 'undercard', w: 50, name: 'Adéla', time: '13:50', stage: 'Gobi', sub: '' }
      ]
    },
    sun: {
      name: 'Sunday 11 April', count: 7,
      note: 'Sunday 11 April · 7 acts shown · timetable layout sample. The last night closes on the Coachella Stage at 23:30.',
      acts: [
        { tier: 'headliner', w: 150, name: 'SZA', time: '21:45', stage: 'Coachella Stage', sub: '' },
        { tier: 'featured', w: 125, name: 'Steve Lacy', time: '20:30', stage: 'Sahara', sub: '' },
        { tier: 'featured', w: 125, name: 'Robyn', time: '19:15', stage: 'Mojave', sub: '' },
        { tier: 'support', w: 75, name: 'Empire of the Sun', time: '18:00', stage: 'Outdoor Theatre', sub: '' },
        { tier: 'support', w: 75, name: 'Peggy Gou', time: '16:50', stage: 'Yuma', sub: '' },
        { tier: 'support', w: 75, name: 'Don Toliver', time: '15:40', stage: 'Sahara', sub: '' },
        { tier: 'undercard', w: 50, name: 'Leon Bridges', time: '14:30', stage: 'Outdoor Theatre', sub: '' }
      ]
    }
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function renderBill(day) {
    var d = DAYS[day]; if (!d) return;
    var list = document.getElementById('billList'), note = document.getElementById('billNote'), panel = document.getElementById('billPanel');
    if (!list) return;
    list.innerHTML = d.acts.map(function (a) {
      return '<div class="hw-row" data-tier="' + a.tier + '">' +
        '<span class="rail"><b>' + esc(a.time) + '</b>' + esc(a.stage) + '</span>' +
        '<span class="act hw-wdth-' + a.w + '">' + esc(a.name) + '</span>' +
        '<span class="sub">' + (a.sub ? esc(a.sub) : '') + '</span></div>';
    }).join('');
    note.textContent = d.note;
    panel.setAttribute('aria-labelledby', 'tab-' + day);
    var tabs = document.querySelectorAll('.hw-tab');
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-day') === day;
      t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
    });
  }
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.hw-tab'));
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { renderBill(t.getAttribute('data-day')); });
    t.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') n = tabs[0];
      else if (e.key === 'End') n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); n.focus(); n.click(); }
    });
  });
  renderBill('fri');

  // Ticker pause/play (WCAG 2.2.2)
  var tgl = document.getElementById('tickerToggle'), track = document.getElementById('hwTicker');
  if (tgl && track) {
    tgl.addEventListener('click', function () {
      var paused = tgl.getAttribute('aria-pressed') === 'true';
      tgl.setAttribute('aria-pressed', paused ? 'false' : 'true');
      tgl.textContent = paused ? 'Pause' : 'Play';
      track.style.animationPlayState = paused ? 'running' : 'paused';
      tgl.setAttribute('aria-label', paused ? 'Pause ticker' : 'Play ticker');
    });
  }

  // Day / Night theme toggle
  var tt = document.getElementById('themeToggle'), lbl = document.getElementById('themeLabel'), root = document.documentElement;
  function setTheme(theme) {
    root.setAttribute('data-hw-theme', theme);
    var night = theme === 'night';
    if (tt) { tt.setAttribute('aria-pressed', night ? 'true' : 'false'); tt.setAttribute('aria-label', night ? 'Switch to day theme' : 'Switch to night theme'); }
    if (lbl) lbl.textContent = night ? 'Day' : 'Night';
  }
  if (tt) tt.addEventListener('click', function () { setTheme(root.getAttribute('data-hw-theme') === 'night' ? 'day' : 'night'); });
  window.HEATWAVE_LANDING = { renderBill: renderBill, setTheme: setTheme, days: DAYS };
})();
