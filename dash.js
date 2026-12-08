// TVET Nexus - student dashboard
// Shows the student's real progress. Everything is saved in this browser (localStorage).
// It shares the progress key with the homepage tracker (progress.js), so ticks match on both pages.
(function () {
  'use strict';

  var KEY_PROGRESS = 'tvethub-progress-v1';
  var KEY_NAME = 'tvethub-name-v1';
  var KEY_DAYS = 'tvethub-days-v1';
  var FALLBACK_HREF = 'index.html#module';

  // Same keys that progress.js builds from the unit names on the homepage.
  var UNITS = [
    { key: 'operating-system', name: 'Operating System', module: 1 },
    { key: 'structured-programming', name: 'Structured Programming', module: 1 },
    { key: 'computational-mathematics', name: 'Computational Mathematics', module: 1 },
    { key: 'computer-application-1-theory', name: 'Computer Application 1 (theory)', module: 1 },
    { key: 'object-oriented-programming', name: 'Object Oriented Programming', module: 2 },
    { key: 'visual-programming', name: 'Visual Programming', module: 2 },
    { key: 'quantitative-analysis', name: 'Quantitative Analysis', module: 2 },
    { key: 'database-management', name: 'Database Management', module: 2 },
    { key: 'computer-application-2-theory', name: 'Computer Application 2 (theory)', module: 2 },
    { key: 'system-analysis', name: 'System Analysis', module: 2 }
  ];
  var MODULES = [1, 2];

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function slug(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function dayStr(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // Number of days in a row, ending on "today", that appear in the list.
  function streak(days, today) {
    var set = {};
    days.forEach(function (d) { set[d] = true; });
    var count = 0;
    var d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    while (set[dayStr(d)]) {
      count++;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // ---------- storage (safe if the browser blocks it) ----------
  var store = null;
  var canSave = true;
  try {
    store = window.localStorage;
    store.getItem(KEY_NAME);
  } catch (e) {
    store = null;
    canSave = false;
  }

  function read(key, fallback) {
    if (!store) return fallback;
    try {
      var raw = store.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    if (!store) return;
    try {
      store.setItem(key, JSON.stringify(value));
    } catch (e) {
      canSave = false;
    }
  }

  function remove(key) {
    if (!store) return;
    try { store.removeItem(key); } catch (e) { canSave = false; }
  }

  // ---------- state ----------
  var done = {};
  var saved = read(KEY_PROGRESS, []);
  if (Array.isArray(saved)) {
    saved.forEach(function (k) { if (typeof k === 'string') done[k] = true; });
  }

  var name = read(KEY_NAME, '');
  if (typeof name !== 'string') name = '';

  var today = new Date();
  var days = read(KEY_DAYS, []);
  if (!Array.isArray(days)) days = [];
  var todayKey = dayStr(today);
  if (days.indexOf(todayKey) === -1) days.push(todayKey);
  days = days.filter(function (d) { return typeof d === 'string'; }).sort().slice(-90);
  write(KEY_DAYS, days);

  function saveProgress() {
    write(KEY_PROGRESS, Object.keys(done));
  }

  function countDone(list) {
    return list.filter(function (u) { return done[u.key]; }).length;
  }

  // ---------- build the module cards once ----------
  var grid = $('module-grid');
  var anchors = {};     // unit key -> <a>
  var boxes = {};       // unit key -> checkbox
  var rows = {};        // unit key -> <li>
  var modParts = {};    // module number -> { count, fill, bar }

  MODULES.forEach(function (m) {
    var card = el('div', 'module');
    var head = el('div', 'mod-head');
    head.appendChild(el('strong', '', 'Module ' + m));
    var count = el('span', 'mod-count');
    head.appendChild(count);
    card.appendChild(head);

    var bar = el('div', 'bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Module ' + m + ' progress');
    bar.setAttribute('aria-valuemin', '0');
    var fill = el('div', 'fill');
    bar.appendChild(fill);
    card.appendChild(bar);

    var ul = el('ul', 'unit-list');
    UNITS.filter(function (u) { return u.module === m; }).forEach(function (u) {
      var li = el('li');
      var box = document.createElement('input');
      box.type = 'checkbox';
      box.id = 'chk-' + u.key;
      box.setAttribute('aria-label', 'Mark ' + u.name + ' as studied');
      var link = el('a', '', u.name);
      link.href = FALLBACK_HREF;
      var tick = el('i', 'fa-solid fa-check tick');
      tick.setAttribute('aria-hidden', 'true');
      li.appendChild(box);
      li.appendChild(link);
      li.appendChild(tick);
      ul.appendChild(li);

      anchors[u.key] = link;
      boxes[u.key] = box;
      rows[u.key] = li;

      box.addEventListener('change', function () {
        if (box.checked) done[u.key] = true;
        else delete done[u.key];
        saveProgress();
        update();
      });
    });
    card.appendChild(ul);
    grid.appendChild(card);
    modParts[m] = { count: count, fill: fill, bar: bar };
  });

  // ---------- update everything that shows numbers ----------
  function update() {
    var total = UNITS.length;
    var n = countDone(UNITS);
    var pct = Math.round((n / total) * 100);

    $('stat-units').textContent = n + ' / ' + total;
    $('stat-percent').textContent = pct + '%';
    $('stat-streak').textContent = plural(streak(days, new Date()), 'day');

    var modulesDone = 0;
    MODULES.forEach(function (m) {
      var list = UNITS.filter(function (u) { return u.module === m; });
      var c = countDone(list);
      if (c === list.length) modulesDone++;
      var p = modParts[m];
      p.count.textContent = c + ' of ' + list.length + ' studied';
      p.fill.style.width = Math.round((c / list.length) * 100) + '%';
      p.bar.setAttribute('aria-valuemax', String(list.length));
      p.bar.setAttribute('aria-valuenow', String(c));
    });
    $('stat-modules').textContent = modulesDone + ' / ' + MODULES.length;

    UNITS.forEach(function (u) {
      boxes[u.key].checked = !!done[u.key];
      rows[u.key].classList.toggle('done', !!done[u.key]);
    });

    // Continue learning: the first unit not studied yet
    var next = null;
    for (var i = 0; i < UNITS.length; i++) {
      if (!done[UNITS[i].key]) { next = UNITS[i]; break; }
    }
    var link = $('continue-link');
    if (next) {
      $('continue-title').textContent = next.name;
      $('continue-desc').textContent = 'Module ' + next.module + ' - ' + (n === 0 ? 'start here' : 'your next unit');
      link.textContent = 'Open notes';
      link.href = anchors[next.key].getAttribute('href');
      if (/\.pdf$/i.test(link.getAttribute('href'))) {
        link.target = '_blank';
        link.rel = 'noopener';
      } else {
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }
    } else {
      $('continue-title').textContent = 'All units studied. Well done!';
      $('continue-desc').textContent = 'Keep your skills sharp with a random quiz.';
      link.textContent = 'Take a quiz';
      link.href = 'index.html#quizgen';
      link.removeAttribute('target');
      link.removeAttribute('rel');
    }

    $('welcome-title').textContent = 'Welcome, ' + (name || 'Student');
    $('storage-note').textContent = canSave
      ? 'Tick a unit when you finish it. Your progress is saved on this device only.'
      : 'Your browser is blocking storage, so progress will be lost when you leave this page.';
  }

  $('today').textContent = today.toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  // ---------- profile and settings ----------
  var nameInput = $('name-input');
  var nameMsg = $('name-msg');
  nameInput.value = name;

  $('name-form').addEventListener('submit', function (e) {
    e.preventDefault();
    name = nameInput.value.trim().slice(0, 30);
    if (name) write(KEY_NAME, name); else remove(KEY_NAME);
    update();
    nameMsg.textContent = name ? 'Saved. Hello, ' + name + '!' : 'Name cleared.';
  });

  $('reset-progress').addEventListener('click', function () {
    if (!window.confirm('Clear all the units you have marked as studied?')) return;
    done = {};
    saveProgress();
    update();
  });

  $('clear-data').addEventListener('click', function () {
    if (!window.confirm('Clear your name, progress and streak from this browser? This cannot be undone.')) return;
    done = {};
    name = '';
    days = [];
    remove(KEY_PROGRESS);
    remove(KEY_NAME);
    remove(KEY_DAYS);
    nameInput.value = '';
    nameMsg.textContent = 'All your data was cleared.';
    update();
  });

  // ---------- mobile menu ----------
  var menuBtn = $('menu-btn');
  var sideNav = $('side-nav');
  menuBtn.addEventListener('click', function () {
    var open = sideNav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });

  update();

  // ---------- read the homepage for note links and the question of the day ----------
  function showQuestion(item) {
    var body = $('qotd-body');
    body.textContent = '';
    body.appendChild(el('span', 'q-unit', item.unit));
    body.appendChild(el('p', 'q-text', item.q));

    var answer = el('div', 'q-answer');
    answer.hidden = true;
    if (item.code) {
      var pre = document.createElement('pre');
      pre.appendChild(el('code', '', item.a));
      answer.appendChild(pre);
    } else {
      answer.appendChild(el('p', '', item.a));
    }

    var btn = el('button', 'btn ghost', 'Show answer');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', function () {
      answer.hidden = !answer.hidden;
      btn.textContent = answer.hidden ? 'Show answer' : 'Hide answer';
      btn.setAttribute('aria-expanded', String(!answer.hidden));
    });
    body.appendChild(btn);
    body.appendChild(answer);
  }

  function questionFallback() {
    var body = $('qotd-body');
    body.textContent = '';
    body.appendChild(el('p', 'muted', 'The question of the day could not be loaded. Open this page from your website and check that index.html is in the same folder.'));
  }

  function readHomepage(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');

    // Note links: match each unit by the same key the tracker uses
    doc.querySelectorAll('#module .module-ict ol li a').forEach(function (a) {
      var key = slug(a.textContent);
      var href = a.getAttribute('href');
      if (anchors[key] && href) anchors[key].setAttribute('href', href);
    });
    update();

    // Question of the day: the same question all day, a new one tomorrow
    var items = [];
    doc.querySelectorAll('#revision .rev-q').forEach(function (q) {
      var summary = q.querySelector('summary');
      var ans = q.querySelector('p, pre');
      var unit = q.closest('.rev-unit');
      if (!summary || !ans || !unit) return;
      var qn = summary.querySelector('.qn');
      var text = summary.textContent;
      if (qn) text = text.replace(qn.textContent, '');
      items.push({
        unit: unit.querySelector('summary').textContent.trim(),
        q: text.trim(),
        a: ans.textContent.trim(),
        code: ans.tagName === 'PRE'
      });
    });
    if (!items.length) { questionFallback(); return; }
    var dayNumber = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
    showQuestion(items[dayNumber % items.length]);
  }

  if (typeof fetch === 'function') {
    fetch('index.html')
      .then(function (r) {
        if (!r.ok) throw new Error('not found');
        return r.text();
      })
      .then(readHomepage)
      .catch(questionFallback);
  } else {
    questionFallback();
  }

  window.TVETDash = { streak: streak, dayStr: dayStr };
})();