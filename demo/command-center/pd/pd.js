// Voss Hale Projects - Record on the phone (v3). Read-only: the summaries Record publishes,
// for the projects this person is on in Studio. Sister app to Studio's phone app (same look).
// Uses the same phone key as Voss Hale Time and the full app; the key is taken off the address once read.
// v3: a dashboard Overview (progress rings, what needs attention, RFI health, schedule bars), a detail sheet for
// every RFI / ASI / change order, and phone gestures: swipe between tabs, swipe from the left edge to go back,
// pull down to refresh, swipe a detail sheet sideways for the next item or down to close.
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  if (qs.get('k')) ls('a2h_k', qs.get('k'));
  var K = qs.get('k') || ls('a2h_k') || ls('a2h_web_k') || '';
  // an office PC on the shared token (the PC's phone demo window) names its person; a phone key (d_...) never needs this
  if (qs.get('u')) ls('a2h_u', qs.get('u'));
  var U = qs.get('u') || ls('a2h_u') || '';
  // signed in: a phone key, or an office PC's shared token with its person named (the PC's phone window)
  var IN = /^d_/.test(K) || !!(K && U);
  var NATIVE = qs.get('native') === '1';
  // The iPhone demo app opens with demo=<firm id>: a "Firms" button in the top bar returns to its firm list
  var DEMO = '';
  try { if (qs.get('demo')) sessionStorage.setItem('a2h_demo', qs.get('demo')); DEMO = NATIVE ? sessionStorage.getItem('a2h_demo') || '' : ''; } catch (e) {}
  if (DEMO) {
    (function addFirms() {
      var top = document.getElementById('top');
      if (!top) return setTimeout(addFirms, 50);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tib tfirms'; b.setAttribute('aria-label', 'Back to the firm list');
      b.innerHTML = '<span aria-hidden="true">&#8249;</span>Firms';
      b.onclick = function () { location.href = 'capacitor://localhost/?reset=1'; };
      top.insertBefore(b, top.firstChild);
    })();
  }
  if (qs.get('k')) { try { qs.delete('k'); qs.delete('u'); history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash); } catch (e) {} }
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var S = { list: null, me: '', brief: {}, tab: {}, open: {}, q: {}, f: {}, d: {}, lib: {}, who: {}, wf: {}, hist: {}, ca: {} };

  // ── helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clean(s) { return String(s == null ? '' : s).replace(/_+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function shortName(n) {
    var s = String(n || '').trim(); var sp = s.split(/\s[-–—]\s/);
    if (sp.length > 1) return sp[sp.length - 1].trim();
    // "Client-City, TN-Project" written without spaces round the dashes: the project is after the state.
    var m = s.match(/,\s*[A-Z]{2}\s*[-–—]\s*(.+)$/); return m ? m[1].trim() : s;
  }
  function toast(t, bad) { var el = $('toast'); el.textContent = t; el.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(function () { el.className = 'toast'; }, 3200); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dt(iso) { if (!iso) return null; var d = new Date(iso); return isNaN(d) ? null : d; }
  function day(iso, year) { var d = dt(iso); if (!d) return ''; return MON[d.getMonth()] + ' ' + d.getDate() + (year === false || d.getFullYear() === new Date().getFullYear() ? '' : ', ' + d.getFullYear()); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  // A wait in words people say: 12 days, 5 months, over 4 years (not "1676 days").
  function ageText(d) { d = Math.max(0, Math.round(d || 0)); if (d < 60) return plural(d, 'day'); if (d < 730) return plural(Math.round(d / 30.4), 'month'); return 'over ' + plural(Math.floor(d / 365.25), 'year'); }
  function days(a, b) { return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); }
  function ago(iso) {
    var d = dt(iso); if (!d) return '';
    var m = Math.round((Date.now() - d) / 60000);
    if (m < 2) return 'just now'; if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    var n = Math.round(h / 24); return n === 1 ? 'yesterday' : n + ' days ago';
  }
  function count(v) { return String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function bigSize(b) { b = Number(b) || 0; return b >= 1099511627776 ? (b / 1099511627776).toFixed(2) + ' TB' : b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : size(b); }
  function size(b) { b = Number(b) || 0; return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function money(v) { var n = Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (v < 0 ? '−$' : '$') + n; }
  function pct(v) { var m = /(-?\d+(?:\.\d+)?)\s*%/.exec(String(v || '')); return m ? Number(m[1]) : null; }
  function initials(n) { var p = String(n || '').split(',')[0].trim().split(/\s+/); return (((p[0] || '')[0] || '') + ((p.length > 1 ? p[p.length - 1] : '')[0] || '')).toUpperCase(); }
  // The firm's own staff: the host marks team members who are employees in Studio (own), so no firm name is
  // written into the app (WHA's staff were drawn as consultants when this compared the company to "Voss Hale").
  function own(m) { return !!(m && m.own); }
  // Avatars show first + last initials everywhere (the top bar did, the team showed the stored initials: RD vs RV).
  // The stored initials stay the key for the drawings' reviewer / drawn-by marks.
  function avIni(m) { return initials(m && m.name) || String((m && m.initials) || '').toUpperCase(); }
  function today() { var d = new Date(); return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate(); }
  function greet() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
  function current() { var m = /^#p=([^&]+)/.exec(location.hash); return m ? decodeURIComponent(m[1]) : ''; }
  function tile(b, label) { return (b.tiles || []).filter(function (t) { return t.label === label; })[0] || null; }

  // Oct 2026: the host no longer takes this phone's key (pick-a-person key unused for 12 h, signed out, or revoked). In the
  // iPhone app, a clear way back to the firm list (which opens the picker again) instead of a dead "Can't load" screen.
  var ended = false;
  function keyEnded(j) {
    if (ended) return; ended = true;
    ls('a2h_k', ''); ls('a2h_web_k', '');
    if (j && j.picker && pickerUrl()) { location.replace(pickerUrl()); return; }
    if (!NATIVE) return;
    var o = document.createElement('div'); o.setAttribute('role', 'alertdialog');
    o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.45 -apple-system,system-ui,sans-serif;text-align:center';
    o.innerHTML = '<div style="max-width:340px"><div style="font-size:21px;font-weight:600;margin-bottom:8px">' + (j && j.picker ? 'Pick your name again' : 'Sign in again') + '</div><div style="color:#aaa;margin-bottom:22px">' + esc((j && j.error) || 'This phone is no longer signed in.') + '</div><a href="capacitor://localhost/?reset=1" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#2F7A8E;color:#fff;text-decoration:none;font-weight:600">Back to the firm list</a></div>';
    (document.body || document.documentElement).appendChild(o);
  }
  function pickerUrl() { var s = ls('a2h_demo_picker'); return s ? '/auth/demo?to=pd&' + s : ''; }
  function api(path, body) {
    return fetch(path, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: Object.assign(/^d_/.test(K) || !U ? { 'x-a2h-device': K } : { 'x-a2h-token': K, 'x-a2h-user': U }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401) { keyEnded(j); throw new Error(j.picker ? 'This sign-in has ended. Pick your name again.' : 'This phone is not signed in. Close the app and sign in again with Microsoft.'); }
          if (!r.ok) { var e = new Error(j.error || 'The office PC did not answer (' + r.status + ').'); e.status = r.status; throw e; }
          return j;
        });
      });
  }

  // ── RFI / CA facts
  // Filed / Reviewed are closed out on the desktop too (its "Open RFIs" counts Open only), so the counts match.
  var DONE_RE = /respond|closed|answered|approved|executed|void|issued|filed|reviewed/i;
  function waiting(x) { return !DONE_RE.test(x.s || ''); }
  // 5-tester round: "TypeError: Load failed" is not a sentence. No signal / office PC asleep reads as such.
  function friendlyErr(e, fallback) {
    var m = String((e && e.message) || '');
    if (navigator.onLine === false) return 'You’re offline. This opens again as soon as the phone has signal.';
    if (!m || (e && e.status >= 502 && e.status <= 530) || /load failed|failed to fetch|network|timed? ?out|abort|typeerror/i.test(m)) return 'Can’t reach the office PC right now (it may be asleep or offline). Try again in a minute.';
    return m || fallback;
  }
  // Ship test (Oct 2026): offline or the office PC restarting left "Failed to fetch" on screen for good. Network
  // failures now read as such, retry every few seconds, and reload the moment the phone is back online.
  function isNetErr(e) { var m = String((e && e.message) || ''); return navigator.onLine === false || !e || (e.status >= 502 && e.status <= 504) || (e.status >= 520 && e.status <= 530) || !e.status && /load failed|failed to fetch|network|timed? ?out|abort|typeerror/i.test(m); }
  var RETRY = { t: 0, n: 0 };
  function retryNow() { clearTimeout(RETRY.t); RETRY.t = 0; var n = current(); if (n) { if (S.brief[n] && S.brief[n].error) loadBrief(n); } else if (!S.list) loadList(); }
  function retrySoon() { if (RETRY.t) return; RETRY.n++; RETRY.t = setTimeout(retryNow, Math.min(15000, 2500 * RETRY.n)); }
  window.addEventListener('online', function () { RETRY.n = 0; retryNow(); });
  function statusTone(s) {
    s = String(s || '').toLowerCase();
    if (/respond|closed|approved|executed|issued|no exception|answered|filed|reviewed/.test(s)) return 'g';
    if (/reject|void|revise/.test(s)) return 'r';
    if (/open|pending|review|draft|signature/.test(s)) return 'a';
    return '';
  }
  function turnaround(x) { var r = dt(x.dt), a = dt(x.ans); return r && a && a >= r ? days(r, a) : null; }
  function rfiStats(items) {
    var w = items.filter(waiting), t = items.map(turnaround).filter(function (v) { return v != null; });
    var oldest = w.map(function (x) { var r = dt(x.dt); return r ? days(r, new Date()) : null; }).filter(function (v) { return v != null; });
    return { total: items.length, waiting: w.length, answered: items.length - w.length, avg: t.length ? t.reduce(function (a, b) { return a + b; }, 0) / t.length : null, oldest: oldest.length ? Math.max.apply(null, oldest) : null };
  }
  function numLabel(x, key) { return String(x.n).replace(/^(RFI|ASI)\s*#?\s*/i, function (m) { return key === 'rfis' || key === 'asis' ? '' : m; }); }

  // Sizes and colors computed here (bars, rings, schedule) are set through the style object: Studio's
  // Content-Security-Policy refuses style="" attributes in markup.
  function applySty(root) {
    (root.querySelectorAll ? Array.prototype.slice.call(root.querySelectorAll('[data-sty]')) : []).concat(root.getAttribute && root.getAttribute('data-sty') ? [root] : []).forEach(function (el) {
      el.getAttribute('data-sty').split(';').forEach(function (d) { var i = d.indexOf(':'); if (i > 0) el.style.setProperty(d.slice(0, i).trim(), d.slice(i + 1).trim()); });
      el.removeAttribute('data-sty');
    });
  }
  new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (nd) { if (nd.nodeType === 1) applySty(nd); }); }); }).observe(document.body, { childList: true, subtree: true });

  // ── top bar: transparent over the hero, solid once scrolled
  function setTop(title) {
    $('chev').hidden = true;
    $('tback').hidden = !title;
    $('title').textContent = title || '';
    $('top').classList.toggle('show', !!title && window.scrollY > 120);
  }
  window.addEventListener('scroll', function () { var y = window.scrollY; $('top').classList.toggle('solid', y > 40); $('top').classList.toggle('show', !!current() && y > 120); }, { passive: true });

  // pic: the project's picture (a signed /api/pd/cover URL) shown full-bleed behind the title
  function picSty(u) { return /^(\/api\/pd\/|rec\/)cover\/[A-Za-z0-9._-]+\.jpg$/.test(u || '') ? ' data-sty="--pic:url(\'' + u + '\')"' : ''; }
  function hero(inner, small, compact, big, pic) {
    var ps = picSty(pic);
    return '<section class="hero' + (small ? ' sm' : '') + (compact ? ' cmp' : '') + (big ? ' big' : '') + (ps ? ' pic' : '') + '"' + ps + '>' + (IN ? '' : '<div class="brandline"><img class="logo" src="../brand/a2h-logo-white.png" alt="Voss Hale"><span class="app">Project<br>Dashboard</span></div>') + inner + '</section>';
  }
  function skeleton(n) { var h = []; for (var i = 0; i < n; i++) h.push('<div class="skel"><i></i><i></i><i></i></div>'); return h.join(''); }

  // Progress ring (SVG). v = percent; over 100 shows full in red.
  function ring(v, label, note, tone) {
    var r = 30, c = 2 * Math.PI * r, f = Math.max(0, Math.min(100, v)) / 100;
    var col = tone || (v > 100 ? 'var(--red)' : 'var(--green)');
    return '<div class="ring"><svg viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="' + r + '" class="rt"/>' +
      '<circle cx="38" cy="38" r="' + r + '" class="rv" data-sty="stroke:' + col + ';stroke-dasharray:' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>' +
      '<b data-sty="color:' + col + '">' + esc(Math.round(v)) + '<small>%</small></b><div class="rl">' + esc(label) + '</div><div class="rn">' + esc(note || '') + '</div></div>';
  }
  function bar(v, tone) { return '<div class="bar"><i data-sty="width:' + Math.max(0, Math.min(100, v)) + '%;background:' + (tone || 'var(--green)') + '"></i></div>'; }

  // ── Home: my projects
  // Oct 11 concept (Bradley: "fit more projects"): one compact row per project - photo, number, phase, name, built / time, open RFIs
  function projBits(p) {
    var con = null, time = null, rfi = null;
    (p.tiles || []).forEach(function (t) { var v = pct(t.value); if (t.label === 'Construction' && v != null) con = v; else if (t.label === 'Contract time' && v != null) time = v; else if (/Open RFIs/i.test(t.label) && Number(t.value)) rfi = Number(t.value); });
    return { con: con, time: time, rfi: rfi, done: con != null && con >= 99 && (time == null || time >= 90) };
  }
  function projCard(p) {
    var x = projBits(p), ps = picSty(p.coverThumb || p.cover);
    var mini = function (v, col, lab) { return '<span class="mb"><i data-sty="width:' + Math.max(0, Math.min(100, v)) + '%;background:' + col + '"></i></span>' + lab + ' ' + Math.round(v) + '%'; };
    var l3 = x.con != null || x.time != null ? '<span class="pl3">' + (x.con != null ? mini(x.con, 'var(--green)', 'Built') : '') + (x.time != null ? '<span class="gap"></span>' + mini(x.time, x.time > 100 ? 'var(--red)' : 'var(--amber)', 'Time') : '') + '</span>'
      : '<span class="pl3">' + esc(p.phase ? 'In ' + p.phase.toLowerCase() : p.generatedAt ? 'Not started' : 'No summary yet') + '</span>';
    return '<button class="proj prow4' + (p.generatedAt ? '' : ' none') + '" data-n="' + esc(p.number) + '">' +
      '<span class="pth"' + ps + '></span><span class="ptx"><span class="pl1"><i class="pnum">' + esc(p.number) + '</i>' + esc([p.phase ? phaseAbbr(p.phase) : '', p.role || ''].filter(Boolean).join(' · ')) + '</span>' +
      '<span class="pnm">' + esc(shortName(p.name)) + '</span>' + l3 + '</span>' +
      (S.edit ? '<span class="prm" data-rm="' + esc(p.number) + '" role="button" aria-label="Remove ' + esc(p.number) + ' from my list">Remove</span>' :
        x.rfi ? '<span class="prf" data-cj="Open RFIs">' + x.rfi + (x.rfi === 1 ? ' RFI' : ' RFIs') + '</span>' : '<span class="ch"></span>') + '</button>';
  }
  function addingCard(p) {
    return '<button class="proj adding" data-n="' + esc(p.number) + '"><div class="ph"><span class="num">' + esc(p.number) + '</span>' + (S.edit ? '<span class="prm" data-rm="' + esc(p.number) + '" role="button" aria-label="Remove ' + esc(p.number) + ' from my list">Remove</span>' : '<span class="phase add"><i class="spin"></i>Adding</span>') + '</div>' +
      '<div class="nm">' + esc(shortName(p.name)) + '</div><div class="sub">' + esc(p.role || '') + ' · the office PC is reading the project folder</div></button>';
  }
  // ── Home. Drawn once; when the bell's list or the project list changes only the parts that changed are
  // redrawn, and never under your finger (a redraw while touching swallowed taps and made the page jump).
  var HOME_SIG = '';
  function homeHero() {
    var first = String(S.me || '').trim().split(/\s+/)[0], st = (ME && ME.status) || null;
    return hero('<h1>' + esc(greet() + (first ? ', ' + first : '')) + '</h1><p>' + esc(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })) +
      (st ? ' <button class="spill" id="spill" type="button"><i class="sd inl ' + (st.state === 'out' ? 'out' : st.kind === 'remote' || st.kind === 'site' ? 'away' : 'in') + '"></i>' + esc(st.label) + '</button>' : '') + '</p>', false, false, true);
  }
  function homeParts() {
    var L = S.list || [];
    var ready = L.filter(function (p) { return p.generatedAt; }), adding = L.filter(function (p) { return !p.generatedAt && p.requestedAt; }), later = L.filter(function (p) { return !p.generatedAt && !p.requestedAt; });
    var num = function (re, kinds) { return ALERTS.filter(function (a) { return kinds.test(a.kind); }).reduce(function (t, a) { var m = re.exec(a.t); return t + (m ? Number(m[1]) : 1); }, 0); };
    var rw = num(/^(\d+)/, /^rfi-wait$/), wk = num(/(\d+) new or updated/, /^docs:/), rwp = ALERTS.filter(function (a) { return a.kind === 'rfi-wait'; }).length;
    var out = {};
    out.glance = glanceHtml([
      { k: 'Projects', v: String(L.length), s: adding.length ? adding.length + ' being added' : 'on your list', attr: 'data-hs="mine"' },
      { k: 'RFIs waiting', v: String(rw), tone: rw ? 'am' : '', s: rw ? 'on ' + plural(rwp, 'project') : 'none waiting', attr: 'data-bell="1"' },
      { k: 'This week', v: String(wk), s: wk === 1 ? 'document' : 'documents', attr: 'data-bell="1"' },
    ]);
    var needs = ALERTS.filter(function (a) { return /^(rfi-wait|co|warn:)/.test(a.kind); }).slice(0, 4);
    out.needs = needs.length ? secH('Needs you') + '<div class="grp">' + needs.map(function (a) {
      var p0 = (S.list || []).filter(function (x) { return x.number === a.n; })[0] || {}, ag = /waited (\d+) day/.exec(a.s || '');
      return needRow({ tone: ag && Number(ag[1]) > 14 ? 'r' : 'a', pic: p0.coverThumb || p0.cover, t: projName(a), s: '<i class="pnum">' + esc(a.n) + '</i> · ' + esc(a.t.replace(/ on Offset$/, '')), raw: true, age: ag ? ag[1] + 'd' : '' }, 'data-al="' + ALERTS.indexOf(a) + '"');
    }).join('') + '</div>' : '';
    // Oct 21 (Bradley: "people only need 2-3 projects. They can add more later"): your list - a starting pick of the
    // projects you lead or work on, then what you add. Edit shows a Remove on each; Add a project puts more on.
    if (!L.length) S.edit = false;
    out.mine = (!L.length ? '<div class="msg mempty"><b>Your list is empty.</b><br>Add the projects you want to follow - any project in Studio.<button class="primary" type="button" data-add="1">Add a project</button></div>' : '') +
      (L.length ? (function () {
        var act = ready.filter(function (p) { return !projBits(p).done; }), fin = ready.filter(function (p) { return projBits(p).done; });
        return '<div class="sh" id="mine"><h3>Your projects</h3><span class="shbs"><button type="button" data-edit="1">' + (S.edit ? 'Done' : 'Edit') + '</button>' + (S.edit ? '' : '<button type="button" data-add="1">Add</button>') + '</span></div>' +
          (S.edit ? '<p class="mhint">Remove takes a project off your list. Add it back any time with Add a project.</p>' : '') +
          '<div class="plist">' + adding.map(addingCard).join('') + act.map(projCard).join('') + later.map(projCard).join('') +
          (fin.length ? '<button class="finrow" type="button" data-fin="1"><span>Finished &amp; closed</span><b>' + fin.length + '</b><span class="ch' + (S.open.fin ? ' up' : '') + '"></span></button>' + (S.open.fin ? fin.map(projCard).join('') : '') : '') + '</div>';
      })() : '');
    var latest = ALERTS.filter(function (a) { return a.at && /^(docs:|rfi-new|rfi-ans|asi|sheets)/.test(a.kind); }).slice(0, 5);
    out.latest = latest.length ? secH('Latest', 'All', 'data-bell="1"') + '<div class="grp">' + latest.map(function (a) {
      return needRow({ tone: 'b', svg: svg(AICON[a.kind] || (/^docs:Drawings|^docs:Signed/.test(a.kind) ? 'sheets' : 'docs')), pre: a.n, t: a.t, s: ago(a.at) + ' · ' + projName(a) }, 'data-al="' + ALERTS.indexOf(a) + '"');
    }).join('') + '</div>' : '';
    out.add = L.length ? '<button class="addp" data-add="1"><span>+</span>Add a project</button>' : '';
    out.adding = adding.length;
    return out;
  }
  var HOME_KEYS = ['glance', 'needs', 'mine', 'latest', 'add'];
  function renderList() {
    setTop(null);
    paintBar(null);
    var P = homeParts();
    $('app').innerHTML = homeHero() + '<div class="wrap ov">' + HOME_KEYS.map(function (k) { return '<div id="h-' + k + '">' + P[k] + '</div>'; }).join('') + '</div>';
    HOME_SIG = JSON.stringify(P);
    bindHome($('app'));
    pollAdding(P.adding);
  }
  // only the parts that changed, when no finger is on the screen
  function refreshHome() {
    if (current() || !$('h-glance')) return;
    whenIdle(function () {
      if (current() || !$('h-glance')) return;
      var P = homeParts(), sig = JSON.stringify(P);
      if (sig === HOME_SIG) return;
      HOME_SIG = sig;
      HOME_KEYS.forEach(function (k) { var el = $('h-' + k); if (el && el.innerHTML !== P[k]) { el.innerHTML = P[k]; bindHome(el); } });
      pollAdding(P.adding);
    });
  }
  // Voss Hale 1.1 (Bradley: "tapping on everything"): a figure on a project card opens the project where that figure lives
  function chipGo(n, label) {
    var l = String(label || '');
    if (/rfi/i.test(l)) { S.tab[n] = 'rfis'; S.f[n + 'rfis'] = 'wait'; return; }
    S.tab[n] = 'over';
    S.goTo = { n: n, id: /construction|phase|time|schedule/i.test(l) ? 'sched' : 'figs' };
  }
  function bindHome(root) {
    all('.proj', root).forEach(function (b) { b.onclick = function (e) { var rm = e && e.target && e.target.closest ? e.target.closest('[data-rm]') : null; if (rm) return removeProject(rm.getAttribute('data-rm')); if (S.edit) return; if (b.classList.contains('adding')) return toast('Still adding ' + b.getAttribute('data-n') + '. It opens here as soon as the office PC has read it.'); S.fromList = true; var cj = e && e.target && e.target.closest ? e.target.closest('[data-cj]') : null; if (cj) chipGo(b.getAttribute('data-n'), cj.getAttribute('data-cj')); location.hash = 'p=' + encodeURIComponent(b.getAttribute('data-n')); }; });
    all('[data-add]', root).forEach(function (el) { el.onclick = function () { S.edit = false; openAdd(); }; });
    all('[data-edit]', root).forEach(function (el) { el.onclick = function () { S.edit = !S.edit; if (S.edit) S.open.fin = true; var y = window.scrollY; renderList(); window.scrollTo(0, y); }; });
    all('[data-fin]', root).forEach(function (el) { el.onclick = function () { S.open.fin = !S.open.fin; var y = window.scrollY; renderList(); window.scrollTo(0, y); }; });
    if ($('spill')) $('spill').onclick = openAccount;
    all('[data-bell]', root).forEach(function (el) { el.onclick = openAlerts; });
    all('[data-hs]', root).forEach(function (el) { el.onclick = function () { var t = $(el.getAttribute('data-hs')); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - $('top').getBoundingClientRect().bottom - 4, behavior: 'smooth' }); }; });
    all('.nr[data-al]', root).forEach(function (el) { el.onclick = function () { goAlert(ALERTS[Number(el.getAttribute('data-al'))]); }; });
  }
  function pollAdding(n) {
    clearTimeout(renderList.poll);
    if (n) renderList.poll = setTimeout(function () { if (!current()) loadList(true).then(function () { (S.list || []).forEach(function (p) { if (p.generatedAt && S.added && S.added[p.number]) { delete S.added[p.number]; toast(p.number + ' is ready'); } }); }); }, 12000);
  }
  // Take a project off my list (my-projects.json on the office PC; the desktop Record shows the same list)
  function removeProject(n, then) {
    var p = (S.list || []).filter(function (x) { return x.number === n; })[0];
    return api('/api/pd/remove', { n: n }).then(function () {
      S.list = (S.list || []).filter(function (x) { return x.number !== n; });
      delete S.brief[n];
      toast((p && p.name ? shortName(p.name) : n) + ' removed from your list');
      if (then) then(); else if (!current()) { var y = window.scrollY; renderList(); window.scrollTo(0, y); }
      loadList(true);
    }, function (e) { toast(friendlyErr(e, 'Could not remove it. Try again.'), true); });
  }
  // run fn once the finger is off the screen and the page has stopped moving
  var TOUCHING = false, LAST_SCROLL = 0;
  window.addEventListener('scroll', function () { LAST_SCROLL = Date.now(); }, { passive: true });
  function whenIdle(fn) { if (TOUCHING || Date.now() - LAST_SCROLL < 250 || $('sheet').classList.contains('open')) return setTimeout(function () { whenIdle(fn); }, 300); fn(); }
  function loadList(quiet) {
    if (!quiet || !S.list) $('app').innerHTML = homeHero() + '<div class="wrap">' + skeleton(3) + '</div>';
    return api('/api/pd/projects').then(function (j) {
      S.list = j.projects || []; S.me = j.me || ''; ME = j.meInfo || ME; paintMe(); RETRY.n = 0;
      if (current()) return true;
      if (quiet && $('h-glance')) refreshHome(); else renderList();
      return true;
    }).catch(function (e) {
      if (isNetErr(e) && !S.list) retrySoon();
      if (!current() && !S.list) {
        // a Try again button, as on a project that could not load
        $('app').innerHTML = hero('<h1>Can’t load</h1><p>' + esc(friendlyErr(e, 'Something went wrong. Pull down to try again.')) + '</p><p style="margin:14px 0 0"><button class="primary" id="retry" type="button">Try again</button></p>', false, false, true);
        if ($('retry')) $('retry').onclick = function () { RETRY.n = 0; clearTimeout(RETRY.t); RETRY.t = 0; loadList(); };
      }
      return false;
    });
  }

  // ── One project
  // Summary text: "• " lines are bullets; a short line followed by bullets is a heading.
  function textHtml(t) {
    var lines = String(t || '').split('\n'), out = [], ul = false;
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (!l) { if (ul) { out.push('</ul>'); ul = false; } continue; }
      if (/^•\s*/.test(l)) { if (!ul) { out.push('<ul>'); ul = true; } out.push('<li>' + esc(l.replace(/^•\s*/, '')) + '</li>'); continue; }
      if (ul) { out.push('</ul>'); ul = false; }
      var next = (lines[i + 1] || '').trim();
      out.push(l.length <= 48 && /^•/.test(next) && !/[.:]$/.test(l) ? '<h4>' + esc(l) + '</h4>' : '<p>' + esc(l) + '</p>');
    }
    if (ul) out.push('</ul>');
    return out.join('');
  }
  function firstLine(t) { var l = String(t || '').split('\n').filter(function (x) { return x.trim(); })[0] || ''; return l.replace(/^•\s*/, ''); }
  var EXT = { '.pdf': 'PDF', '.xlsx': 'XLS', '.xls': 'XLS', '.docx': 'DOC', '.doc': 'DOC', '.jpg': 'JPG', '.jpeg': 'JPG', '.png': 'PNG' };
  var OPEN_FIRST = { meeting: 1 };

  // Every page of a project, in swipe order. The bottom bar shows the first four that exist, then More.
  var ICON = {
    over: '<path d="M4 13h6V4H4zm0 7h6v-5H4zm10 0h6v-9h-6zm0-16v5h6V4z"/>',
    sheets: '<path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm8 1.5V8h4.5M8 12h8M8 16h8M8 8h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    rfis: '<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8.5a2 2 0 1 1 2.7 1.9c-.5.2-.7.6-.7 1.1v.5M12 14.2v.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    asis: '<path d="M14 3l7 7-11 11H3v-7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 5l7 7" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    cos: '<path d="M12 2v20M17 6.5c-1-1.3-2.8-2-5-2-2.8 0-4.5 1.3-4.5 3.2 0 4.6 10 2.3 10 7.2 0 2-2 3.3-5 3.3-2.4 0-4.3-.8-5.3-2.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    team: '<circle cx="9" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.9.8 3.2 2.6 3.5 5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    docs: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    more: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
    lib: '<path d="M4 4h4v16H4zM10 4h4v16h-4zM16.2 4.6l3.8-1 3.9 15.5-3.8 1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  };
  // Library groups, in the desktop sidebar's order, with a line icon each
  var G = {
    'PROJECT': '<path d="M3 21V9l9-6 9 6v12M9 21v-7h6v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    'CLIENT': '<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    'BUSINESS': '<path d="M4 8h16v12H4zM9 8V5h6v3M4 13h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    'MONEY': ICON.cos,
    'FINANCIAL': ICON.cos,
    'PROGRAMMING': '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    'DESIGN': '<path d="M3 21l3.5-1 12-12-2.5-2.5-12 12zM14.5 6.5l2.5 2.5M15 4l1.5-1.5 5 5L20 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    'DRAWINGS': ICON.sheets,
    'PRINTS & SETS': '<path d="M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    'CONSTRUCTION': '<path d="M3 20h18M5 20v-5a7 7 0 0 1 14 0v5M12 8V5M9 9l-1-3M15 9l1-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    'CLOSEOUT': '<path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    'RECORDS': '<path d="M3 7l9 6 9-6M3 6h18v13H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  };
  // 2026-10-05: the desktop sidebar folded Client / Business into Project and
  // Financial became Money; the old names stay for briefs written before that.
  var GORDER = ['PROJECT', 'CLIENT', 'BUSINESS', 'MONEY', 'FINANCIAL', 'PROGRAMMING', 'DESIGN', 'DRAWINGS', 'PRINTS & SETS', 'CONSTRUCTION', 'CLOSEOUT', 'RECORDS'];
  function gsvg(g) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (G[g] || ICON.docs) + '</svg>'; }
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON[k] || '') + '</svg>'; }
  function tabsFor(b) {
    // Bradley 2026-10-02: the bar is fixed - Overview, Drawings, RFIs, Team, More - "drawings are most important".
    // Swipe order follows the bar (RFIs, ASIs and change orders are the three pages under RFIs); Library and Documents live in More.
    // swipe order follows the bar: Overview, Team, Drawings, CA (RFIs, ASIs, change orders), then Library
    var t = [['over', 'Overview', 0], ['team', 'Team', 0], ['sheets', 'Drawings', (b.sheets || []).length]];
    t.push(['rfis', 'RFIs', rfiStats(b.rfis || []).waiting], ['asis', 'ASIs', 0], ['cos', 'Change orders', 0]);
    t.push(['lib', 'Library', 0]);
    if ((b.docs || []).length) t.push(['docs', 'Documents', 0]);
    return t;
  }
  var CATAB = { rfis: 1, asis: 1, cos: 1 };
  var TITLE = { lib: 'Library', over: 'Overview', sheets: 'Drawings', rfis: 'RFIs', asis: 'ASIs', cos: 'Change orders', docs: 'Documents', team: 'Team' };

  // Status: the phase, time left, and rings for construction complete / contract time used
  function statusCard(b) {
    var ph = tile(b, 'Phase'), con = tile(b, 'Construction'), time = tile(b, 'Contract time');
    var cur = (b.schedule || []).filter(function (x) { return x.kind === 'phase' && x.status === 'In Progress'; })[0];
    var end = cur ? dt(cur.end) : null, left = end ? days(new Date(), end) : null;
    var rings = [];
    if (con && pct(con.value) != null) rings.push(ring(pct(con.value), 'Construction', (con.note || '').replace(/^complete\s*·?\s*/i, '') || 'complete'));
    if (time && pct(time.value) != null) rings.push(ring(pct(time.value), 'Contract time', pct(time.value) > 100 ? 'over the contract' : 'used', pct(time.value) > 100 ? 'var(--red)' : 'var(--amber)'));
    var phase = (ph && ph.value) || (b.project || {}).phase || '';
    if (!phase && !rings.length) return '';
    return '<div class="card status"><div class="sh"><div><div class="k">Current phase</div><div class="pv">' + esc(phase) + '</div>' +
      (end ? '<div class="pn">' + (left >= 0 ? '<b>' + plural(left, 'day') + ' left</b> · ends ' + esc(day(cur.end, true)) : 'ended ' + esc(day(cur.end, true))) + '</div>' : ph && ph.note ? '<div class="pn">' + esc(ph.note) + '</div>' : '') +
      '</div></div>' + (rings.length ? '<div class="rings">' + rings.join('') + '</div>' : '') + '</div>';
  }

  // What needs attention: waiting RFIs, pending change orders, warnings from the summary tiles
  // Section header as on Studio's Overview: a title, and a link on the right
  function secH(title, link, attr, id) { return '<div class="sh"' + (id ? ' id="' + id + '"' : '') + '><h3>' + esc(title) + '</h3>' + (link ? '<button type="button" ' + attr + '>' + esc(link) + '</button>' : '') + '</div>'; }
  // Three numbers under the photo; each opens where it comes from
  function glanceHtml(cols) {
    return '<div class="glance">' + cols.map(function (c) {
      return '<button type="button" ' + (c.attr || 'disabled') + '><small>' + esc(c.k) + '</small><b class="' + (c.tone || '') + '">' + esc(c.v) + (c.u ? '<em>' + esc(c.u) + '</em>' : '') + '</b><span>' + esc(c.s || '') + '</span></button>';
    }).join('') + '</div>';
  }
  // "Needs you": quiet rows with the action on the right
  function needRow(r, attr) {
    var lead = r.tag ? '<span class="ntag ' + (r.tone || 'a') + '">' + esc(r.tag) + '</span>' : r.pic && picSty(r.pic) ? '<span class="nth"' + picSty(r.pic) + '></span>' : '<span class="nico ' + (r.tone || 'a') + '">' + (r.svg || esc(r.icon)) + '</span>';
    return '<div class="nr nr4" role="button" tabindex="0" ' + attr + '>' + lead + '<span class="nt"><b>' + (r.pre ? '<i>' + esc(r.pre) + '</i>' : '') + esc(r.t) + '</b>' + (r.s ? '<span>' + (r.raw ? r.s : esc(r.s)) + '</span>' : '') + '</span>' +
      (r.age ? '<span class="nage ' + (r.tone === 'r' ? 'r' : '') + '">' + esc(r.age) + '</span>' : r.act ? '<span class="nact">' + esc(r.act) + '</span>' : '<span class="ch"></span>') + '</div>';
  }
  // A phase's status as the dates have it today: ended = Complete, not started = Upcoming, under way =
  // In Progress (the desktop's "effective" status). Stops a project showing SD "in progress" a year later.
  function fixSchedule(b) {
    if (!b) return;
    // "(the minutes could not be read)" read like an error; the minutes themselves are under Key documents.
    (b.sections || []).forEach(function (x) { if (x && typeof x.text === 'string') x.text = x.text.replace(/\s*\(the minutes could not be read\)/g, ''); });
    if (!Array.isArray(b.schedule)) return;
    var t = new Date(), t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    b.schedule.forEach(function (x) {
      if (x.kind !== 'phase') return;
      var s0 = dt(x.start), e0 = dt(x.end);
      if (e0 && e0 < t0) x.status = 'Complete';
      else if (s0 && s0 > t0) { if (x.status !== 'Complete') x.status = 'Upcoming'; }
      else if (s0 && x.status !== 'Complete') x.status = 'In Progress';
    });
  }
  function curPhase(b) {
    var cur = (b.schedule || []).filter(function (x) { return x.kind === 'phase' && x.status === 'In Progress'; })[0];
    var ph = tile(b, 'Phase');
    return { name: (cur && cur.name) || (ph && ph.value) || (b.project || {}).phase || '', end: cur ? dt(cur.end) : null };
  }
  // the phase in the small line under a number: whole if it fits, else "CA phase" (no "Construction A...")
  function fitPhase(n) { n = String(n || ''); return n.length <= 15 ? n : phaseAbbr(n) + ' phase'; }
  function phaseAbbr(n) {
    var s = String(n || '').toLowerCase();
    if (/programming/.test(s)) return 'PR'; if (/schematic/.test(s)) return 'SD'; if (/design dev/.test(s)) return 'DD';
    if (/construction doc|\bcd\b|50%|95%|100%/.test(s)) return 'CD'; if (/bid|permit/.test(s)) return 'BP'; if (/construction admin|\bca\b/.test(s)) return 'CA';
    if (/closeout|close-out/.test(s)) return 'CO'; if (/concept|feasib/.test(s)) return 'FS';
    var w = s.split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + ((w[1] || '')[0] || '')).toUpperCase();
  }
  // the next thing on the schedule, for a project with no phase under way
  function nextUp(b) {
    var t = new Date(), t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate()), best = null;
    (b.schedule || []).forEach(function (x) { [[x.start, 'starts'], [x.end, 'ends']].forEach(function (p) { var d = dt(p[0]); if (d && d >= t0 && (!best || d < best.d)) best = { d: d, n: x.name, w: x.kind === 'phase' ? p[1] : '' }; }); });
    if (!best) return null;
    var n = days(t0, best.d);
    return { k: 'Next', v: String(n), u: n === 1 ? ' day' : ' days', s: best.n + (best.w ? ' ' + best.w : ''), attr: 'data-scroll="sched"' };
  }
  function weekCount(b) { return (b.recent || []).reduce(function (a, g) { return a + (g && g.n || 0); }, 0); }

  // Project Overview: three numbers, what needs you, what's coming
  function projGlance(b) {
    var ph = curPhase(b), rs = rfiStats(b.rfis || []), wk = weekCount(b), cols = [];
    var left = ph.end ? days(new Date(), ph.end) : null, con = tile(b, 'Construction');
    cols.push(left != null && left >= 0 ? { k: 'Phase ends', v: String(left), u: left === 1 ? ' day' : ' days', s: day(ph.end.toISOString(), true), attr: 'data-scroll="sched"' }
      : ph.name ? { k: 'Phase', v: phaseAbbr(ph.name), s: fitPhase(ph.name), attr: 'data-scroll="sched"' }
      : nextUp(b) || { k: 'Folder', v: count((b.folder || {}).files || 0), s: (b.folder ? bigSize(b.folder.bytes) : 'not read yet'), attr: 'data-fold="1"' });
    if ((b.rfis || []).length) cols.push({ k: 'RFIs waiting', v: String(rs.waiting), tone: rs.waiting ? (rs.oldest > 14 ? 'rd' : 'am') : '', s: rs.waiting ? 'oldest ' + ageText(rs.oldest || 0) : 'all answered', attr: 'data-go="rfis" data-f="wait"' });
    else { var sh0 = b.sheets || [], tr = sh0.some(function (x) { return x.pct != null; }); cols.push({ k: 'Sheets', v: String(sh0.length), s: tr ? Math.round(sh0.reduce(function (a, x) { return a + (x.pct || 0); }, 0) / Math.max(1, sh0.length)) + '% done' : 'current', attr: 'data-go="sheets"' }); }
    cols.push({ k: 'This week', v: String(wk), s: wk === 1 ? 'document' : wk ? 'documents' : 'nothing new', attr: wk ? 'data-scroll="week"' : '' });
    return glanceHtml(cols);
  }
  // Oct 11 concept: the waiting RFIs and pending change orders by name, oldest first, each with how long it has waited
  function needItems(b) {
    var t0 = new Date(), out = [];
    var w = (b.rfis || []).filter(waiting).map(function (x) { var r = dt(x.dt); return { x: x, a: r ? days(r, t0) : 0 }; }).sort(function (p, q) { return q.a - p.a; });
    w.slice(0, 3).forEach(function (o) { out.push({ tag: 'RFI ' + numLabel(o.x, 'rfis'), tone: o.a > 14 ? 'r' : 'a', t: clean(o.x.t) || o.x.n, s: 'Received ' + day(o.x.dt), age: o.a + 'd', attr: 'data-go="rfis" data-f="wait"' }); });
    if (w.length > 3) out.push({ tag: '+' + (w.length - 3), tone: 'a', t: plural(w.length - 3, 'more RFI') + ' waiting', s: w.slice(3, 7).map(function (o) { return numLabel(o.x, 'rfis'); }).join(', '), attr: 'data-go="rfis" data-f="wait"' });
    (b.cos || []).filter(function (x) { return /pending|review|open|draft/i.test(x.s || ''); }).map(function (x) { var r = dt(x.dt); return { x: x, a: r ? days(r, t0) : null }; }).sort(function (p, q) { return (q.a || 0) - (p.a || 0); }).slice(0, 2).forEach(function (o) {
      out.push({ tag: String(o.x.n).replace(/^COR\s*#?0*/i, 'COR '), tone: 'b', t: clean(o.x.t) || o.x.n, s: (typeof o.x.amt === 'number' ? (o.x.amt > 0 ? '+' : '') + money(o.x.amt) + ' · ' : '') + (o.x.s || 'pending'), age: o.a != null ? o.a + 'd' : '', attr: 'data-go="cos"' });
    });
    attnRows(b).forEach(function (r) { if (r.go === 'rfis' || r.go === 'cos') return; out.push({ tag: '!', tone: r.tone, t: r.t, s: r.s, attr: r.lp ? 'data-lp="' + r.lp + '"' : '' }); });
    return out;
  }
  function needsYou(b) {
    var rows = needItems(b); if (!rows.length) return '';
    return '<div class="sh"><h3>Needs you <span class="cnt a">' + rows.length + '</span></h3></div><div class="grp">' + rows.map(function (r) { return needRow(r, r.attr || ''); }).join('') + '</div>';
  }
  // Oct 11 concept: progress says what it measures (construction from the pay app, contract time used)
  function progCard(b) {
    var con = tile(b, 'Construction'), time = tile(b, 'Contract time'), rows = [];
    if (con && pct(con.value) != null) rows.push(['Construction', (con.note || '').replace(/^complete\s*·?\s*/i, ''), pct(con.value), 'var(--green)']);
    if (time && pct(time.value) != null) rows.push(['Contract time used', '', pct(time.value), pct(time.value) > 100 ? 'var(--red)' : 'var(--amber)']);
    if (!rows.length) return '';
    return '<div class="card prog4">' + rows.map(function (r) { return '<div class="pg"><div class="pgl"><span>' + esc(r[0]) + (r[1] ? ' <em>· ' + esc(r[1]) + '</em>' : '') + '</span><b>' + Math.round(r[2]) + '%</b></div>' + bar(r[2], r[3]) + '</div>'; }).join('') + '</div>';
  }
  // Coming up: what the schedule has next, grouped by day like Studio
  function comingUp(b) {
    var t = new Date(), t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate()), ev = [];
    (b.schedule || []).forEach(function (x) {
      var s0 = dt(x.start), e0 = dt(x.end);
      if (x.kind === 'phase') {
        if (s0 && s0 >= t0) ev.push({ d: s0, t: x.name, s: 'Starts' + (e0 ? ' · ends ' + day(x.end, true) : ''), a: phaseAbbr(x.name) });
        else if (e0 && e0 >= t0) ev.push({ d: e0, t: x.name, s: 'Ends' + (x.status ? ' · ' + x.status : ''), a: phaseAbbr(x.name), now: true });
      } else if (s0 && s0 >= t0) ev.push({ d: s0, t: x.name, s: 'Milestone', a: '◆' });
    });
    ev.sort(function (a, c) { return a.d - c.d; });
    ev = ev.filter(function (e) { return days(t0, e.d) <= 180; }).slice(0, 6);
    if (!ev.length) return '';
    var h = [secH('Coming up', 'Schedule', 'data-scroll="sched"') + '<div class="grp">'], last = null;
    ev.forEach(function (e, i) {
      var n = days(t0, e.d), g = n === 0 ? 'Today' : n < 7 - t0.getDay() ? 'This week' : n < 14 - t0.getDay() ? 'Next week' : 'Later', when = MON[e.d.getMonth()] + ' ' + e.d.getDate() + (e.d.getFullYear() !== t0.getFullYear() ? ', ' + e.d.getFullYear() : '');
      if (g !== last || g === 'Later') { if (i) h.push('<div class="gline"></div>'); h.push('<div class="gday' + (n === 0 ? ' today' : '') + '"><span>' + (n === 0 ? '<i></i>' : '') + esc(g === 'Later' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][e.d.getDay()] + ' · in ' + plural(n, 'day') : g) + '</span><span>' + esc(when) + '</span></div>'); last = g; }
      h.push('<div class="nr go" role="button" tabindex="0" data-scroll="sched" aria-label="' + esc(e.t + ', ' + when + ': open the schedule') + '"><span class="nico b">' + esc(e.a) + '</span><span class="nt"><b>' + esc(e.t) + '</b><span>' + esc(e.s) + '</span></span></div>'); // tap: the schedule
    });
    h.push('</div>');
    return h.join('');
  }

  function attnRows(b) {
    var rows = [], rs = rfiStats(b.rfis || []);
    if (rs.waiting) rows.push({ tone: rs.oldest > 14 ? 'r' : 'a', icon: rs.waiting, t: plural(rs.waiting, 'RFI') + ' waiting', s: rs.oldest != null ? 'Oldest has waited ' + ageText(rs.oldest) : '', go: 'rfis', f: 'wait' });
    var pend = (b.cos || []).filter(function (x) { return /pending|review|open|draft/i.test(x.s || ''); });
    if (pend.length) rows.push({ tone: 'a', icon: pend.length, t: plural(pend.length, 'change order') + ' pending', s: pend.slice(0, 2).map(function (x) { return x.n; }).join(', ') + (pend.length > 2 ? ' +' + (pend.length - 2) : ''), go: 'cos' });
    (b.tiles || []).forEach(function (t) {
      if (t.tone !== 'warn' || /Open RFIs|Contract time/.test(t.label)) return;
      var fees = /owed|invoice|fee|billed/i.test(t.label) && (b.library || []).some(function (pg) { return pg.key === 'fees'; });
      rows.push({ tone: 'a', icon: '!', t: t.label + ' ' + t.value, s: t.note || '', lp: fees ? 'fees' : '' });
    });
    var time = tile(b, 'Contract time');
    if (time && pct(time.value) > 100) rows.push({ tone: 'r', icon: '!', t: 'Contract time ' + time.value + ' used', s: time.note || '' });
    return rows;
  }
  function attention(b) {
    var rows = [], rs = rfiStats(b.rfis || []);
    if (rs.waiting) rows.push({ tone: rs.oldest > 14 ? 'r' : 'a', icon: rs.waiting, t: plural(rs.waiting, 'RFI') + ' waiting', s: rs.oldest != null ? 'Oldest has waited ' + ageText(rs.oldest) : '', go: 'rfis', f: 'wait' });
    var pend = (b.cos || []).filter(function (x) { return /pending|review|open|draft/i.test(x.s || ''); });
    if (pend.length) rows.push({ tone: 'a', icon: pend.length, t: plural(pend.length, 'change order') + ' pending', s: pend.slice(0, 2).map(function (x) { return x.n; }).join(', ') + (pend.length > 2 ? ' +' + (pend.length - 2) : ''), go: 'cos' });
    (b.tiles || []).forEach(function (t) {
      if (t.tone !== 'warn' || /Open RFIs|Contract time/.test(t.label)) return;
      var fees = /owed|invoice|fee|billed/i.test(t.label) && (b.library || []).some(function (pg) { return pg.key === 'fees'; });
      rows.push({ tone: 'a', icon: '!', t: t.label + ' ' + t.value, s: t.note || '', lp: fees ? 'fees' : '' });
    });
    var time = tile(b, 'Contract time');
    if (time && pct(time.value) > 100) rows.push({ tone: 'r', icon: '!', t: 'Contract time ' + time.value + ' used', s: time.note || '' });
    var h = ['<div class="sec"><h3>Needs attention</h3></div><div class="card">'];
    if (!rows.length) h.push('<div class="row flat"><span class="dotc g">&#10003;</span><span class="tx"><b>Nothing waiting</b><span>No open RFIs or pending change orders</span></span></div>');
    rows.forEach(function (r) {
      h.push('<button class="row' + (r.go || r.lp ? '' : ' flat') + '"' + (r.go ? ' data-go="' + r.go + '"' + (r.f ? ' data-f="' + r.f + '"' : '') : r.lp ? ' data-lp="' + r.lp + '"' : '') + '><span class="dotc ' + r.tone + '">' + esc(r.icon) + '</span><span class="tx"><b>' + esc(r.t) + '</b>' + (r.s ? '<span>' + esc(r.s) + '</span>' : '') + '</span>' + (r.go || r.lp ? '<span class="ch"></span>' : '') + '</button>');
    });
    h.push('</div>');
    return h.join('');
  }

  // RFI health: answered vs waiting, and how fast Voss Hale answers
  function rfiHealth(b) {
    var items = b.rfis || []; if (!items.length) return '';
    var s = rfiStats(items), a = s.total ? s.answered / s.total * 100 : 0;
    var avg = s.avg == null ? '' : s.avg < 0.5 ? 'same day' : (Math.round(s.avg * 10) / 10) + (Math.round(s.avg * 10) / 10 === 1 ? ' day' : ' days');
    return '<div class="sec"><h3>RFIs</h3><span>' + s.total + ' total</span></div><button class="card health" data-go="rfis">' +
      '<div class="hn"><div><b>' + s.answered + '</b><span>answered</span></div><div><b class="' + (s.waiting ? 'a' : '') + '">' + s.waiting + '</b><span>waiting</span></div>' + (avg ? '<div><b>' + esc(avg) + '</b><span>Voss Hale turnaround</span></div>' : '') + '</div>' +
      '<div class="stack"><i class="g" data-sty="width:' + a + '%"></i><i class="a" data-sty="width:' + (100 - a) + '%"></i></div></button>';
  }

  // Schedule as bars on one time line, today marked
  function scheduleCard(b) {
    var sch = (b.schedule || []).filter(function (x) { return dt(x.start); }).slice().sort(function (a, c) { return String(a.start).localeCompare(String(c.start)); });
    if (!sch.length) return '';
    var today = new Date(), lo = Infinity, hi = -Infinity;
    sch.forEach(function (x) { var s = dt(x.start), e = dt(x.end) || s; lo = Math.min(lo, +s); hi = Math.max(hi, +e); });
    // Today is on the chart only while it is near the dates; a job that wrapped up years ago keeps its own
    // span instead of shrinking every phase to a dot at the left.
    var showToday = +today - hi < 183 * 864e5;
    if (showToday) { lo = Math.min(lo, +today); hi = Math.max(hi, +today); }
    var span = Math.max(1, hi - lo);
    var at = function (d) { return ((+d - lo) / span * 100).toFixed(2); };
    var tpos = at(today);
    // Oct 11 concept: one track for the whole job (today marked once), then one line per phase - was a track per phase
    var h = ['<div class="sec" id="sched"><h3>Schedule</h3><span>' + esc(MON[new Date(lo).getMonth()] + ' ’' + String(new Date(lo).getFullYear()).slice(2) + ' – ' + MON[new Date(hi).getMonth()] + ' ’' + String(new Date(hi).getFullYear()).slice(2)) + '</span></div><div class="card gantt4"><div class="trk">'];
    sch.forEach(function (x) { var s = dt(x.start), e = dt(x.end); if (x.kind !== 'phase' || !e) return; h.push('<i class="' + (x.status === 'Complete' ? 'done' : x.status === 'In Progress' ? 'now' : 'next') + '" data-sty="left:' + at(s) + '%;width:' + Math.max(1, at(e) - at(s)) + '%"></i>'); });
    if (showToday) h.push('<u data-sty="left:' + tpos + '%"></u>');
    h.push('</div><div class="ax"><span>' + esc(MON[new Date(lo).getMonth()] + ' ’' + String(new Date(lo).getFullYear()).slice(2)) + '</span>' + (showToday ? '<span class="td" data-sty="left:' + tpos + '%">Today</span>' : '') + '<span>' + esc(MON[new Date(hi).getMonth()] + ' ’' + String(new Date(hi).getFullYear()).slice(2)) + '</span></div>');
    sch.forEach(function (x, gi) {
      var s = dt(x.start), e = dt(x.end), ph = x.kind === 'phase' && e;
      var cls = ph ? (x.status === 'Complete' ? 'done' : x.status === 'In Progress' ? 'now' : 'next') : 'ms';
      var when = ph ? day(x.start) + ' – ' + day(x.end) : day(x.start, true);
      h.push('<div class="g4 ' + cls + '" role="button" tabindex="0" data-ph="' + gi + '" aria-label="' + esc(x.name + ': dates and details') + '"><i></i><b>' + esc(x.name) + '</b><span>' + esc(when) + '</span></div>');
    });
    h.push('</div>');
    return h.join('');
  }

  function infoCard(b) {
    var pr = b.project || {};
    var info = [{ group: 'Project', label: 'Client', value: pr.client }].concat(b.info || []).filter(function (x) { return x.value; });
    // Oct 11 (Bradley's review): the list repeated the client and the codes, showed map coordinates, a raw map-lookup address
    // and section numbers as codes ("IBC 1004"). Same facts, once each, readable.
    var seen = {}, gord = [], base = function (l) { return String(l || '').replace(/\s*\(.*\)\s*$/, '').toLowerCase(); };
    var cityOf = (info.filter(function (x) { return /^(city|location)$/i.test(x.label); })[0] || {}).value || '';
    var keep = [];
    info.forEach(function (x) {
      var v = String(x.value).trim(), k = base(x.label);
      if (/^(latitude|longitude|project name|project number)$/i.test(x.label)) return false;
      if (seen[k] || seen['v:' + k + '|' + v.toLowerCase()]) return false;
      if (/code/i.test(x.label) && /^(IBC|IPC|IMC|IECC|IFC)\s*\d{3,4}$/i.test(v)) return false; // a section number, not a code
      seen[k] = 1; seen['v:' + k + '|' + v.toLowerCase()] = 1;
      if (/address/i.test(x.label) && v.split(',').length > 5) {
        var parts = v.split(',').map(function (t) { return t.trim(); }), i = parts.findIndex(function (t) { return /^\d+[a-z]?$/i.test(t); });
        var zip = parts.filter(function (t) { return /^\d{5}(-\d{4})?$/.test(t); })[0] || '';
        if (i >= 0 && parts[i + 1]) x = { group: x.group, label: x.label, value: parts[i] + ' ' + parts[i + 1] + ', ' + String(cityOf) + (zip ? ' ' + zip : '') };
      }
      if (v.length < 3 && !/^\d+$/.test(v)) x = { group: x.group, label: x.label, value: 'Not read — check the code sheet', flag: 1 };
      if (gord.indexOf(x.group) < 0) gord.push(x.group);
      keep.push(x);
    });
    var cs = keep.filter(function (x) { return /^construction start$/i.test(x.label); })[0], ce = keep.filter(function (x) { return /^construction end$/i.test(x.label); })[0];
    if (cs && ce) { keep[keep.indexOf(cs)] = { group: cs.group, label: 'Construction', value: cs.value + ' – ' + ce.value }; keep.splice(keep.indexOf(ce), 1); }
    info = keep;
    info.sort(function (a, c) { return gord.indexOf(a.group) - gord.indexOf(c.group); });
    if (!(info.length > 1 || (info.length && (b.info || []).length))) return '';
    var h = ['<div class="sec" id="pinfo"><h3>Project information</h3></div><div class="card">'], g = null;
    info.forEach(function (x) {
      if (x.group && x.group !== g && (b.info || []).some(function (y) { return y.group !== x.group; })) { g = x.group; h.push('<div class="gh">' + esc(g) + '</div>'); }
      var v = String(x.value), tel = v.replace(/[^\d+]/g, ''), link = '';
      if (/@/.test(v) && /^\S+@\S+\.\S+$/.test(v.trim())) link = ' href="mailto:' + esc(v.trim()) + '"';
      else if (/phone|fax|cell|mobile/i.test(x.label) && tel.length >= 7) link = ' href="tel:' + esc(tel) + '"';
      else if (/location|address|site|city/i.test(x.label)) link = ' href="#" data-ext="https://maps.apple.com/?q=' + esc(encodeURIComponent(v)) + '"';
      h.push(link ? '<a class="kv lk"' + link + '><div class="k">' + esc(x.label) + '</div><div class="v">' + esc(v) + '</div><span class="ch"></span></a>' : '<button type="button" class="kv tp" data-kv="' + esc(x.label) + '" data-kvv="' + esc(v) + '"><div class="k">' + esc(x.label) + '</div><div class="v' + (x.flag ? ' flag' : '') + '">' + esc(v) + '</div><span class="ch"></span></button>');
    });
    h.push('</div>');
    return h.join('');
  }

  function docsCard(b) {
    if (!(b.docs || []).length) return '';
    return '<div class="sec"><h3>Key documents</h3><span>' + b.docs.length + '</span></div><div class="hscroll docs">' + b.docs.map(function (d) {
      if (/newest set|current set/i.test(d.kind || '') && (b.sheets || []).length) {
        var last = (b.sheets || []).map(function (x) { return x.dt || ''; }).sort().pop();
        return '<button class="doc" data-go="sheets"><span class="dk">Current set</span><b>' + esc(plural(b.sheets.length, 'sheet')) + '</b><span class="dm"><i>SET</i>' + esc(last ? 'latest ' + day(last, true) : 'every discipline') + '</span></button>';
      }
      return '<button class="doc" data-id="' + esc(d.id) + '"><span class="dk">' + esc(d.kind) + '</span><b>' + esc(clean(d.title || d.name)) + '</b><span class="dm"><i>' + esc(EXT[d.ext] || 'FILE') + '</i>' + esc([day(d.date, true), size(d.size)].filter(Boolean).join(' · ')) + '</span></button>';
    }).join('') + '</div>';
  }

  // This week: every document added or changed in the project folder in the last 7 days, by kind (the bell's list)
  function weekDay(iso) { var d = dt(iso); if (!d) return ''; var t = new Date(), y = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1); if (d.toDateString() === t.toDateString()) return 'Today ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase(); if (d.toDateString() === y.toDateString()) return 'Yesterday'; return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ' + day(iso); }
  function weekCard(b) {
    var G = (b.recent || []).filter(function (g) { return g && g.n && (g.items || []).length; });
    if (!G.length) return '';
    var tot = G.reduce(function (a, g) { return a + g.n; }, 0), h = [secH('This week', null, null, 'week') + '<div class="card wkc">'];
    // short at first (two per kind), all of them on "Show all"
    var key = 'wk:' + ((b.project || {}).number || ''), full = !!S.open[key], per = full ? 1e4 : 2, hidden = 0;
    G.forEach(function (g) {
      hidden += Math.max(0, g.items.length - per);
      h.push('<div class="gh">' + esc(g.k === 'Other' ? 'Other files' : g.k) + ' <span>' + g.n + '</span></div>');
      g.items.slice(0, per).forEach(function (x) {
        var t = EXTN(x.id, b);
        h.push('<button class="row" data-id="' + esc(x.id) + '"><span class="tile ' + (t === 'PDF' ? 'r' : t === 'XLS' ? 'g' : t === 'DOC' ? 'b' : '') + '">' + esc(t) + '</span><span class="tx"><b>' + esc(clean(x.t)) + '</b><span>' + esc(weekDay(x.d)) + '</span></span><span class="ch"></span></button>');
      });
      if (full && g.n > g.items.length) h.push('<div class="wkm">+ ' + (g.n - g.items.length) + ' more ' + esc(g.k.toLowerCase()) + '</div>');
    });
    if (!full && tot > 0 && (hidden || G.some(function (g) { return g.n > per; }))) h.push('<button class="showall wka" type="button" data-wkall="' + esc(key) + '">Show all ' + tot + '</button>');
    h.push('</div>');
    return h.join('');
  }
  // "ASI #26" / "RFI #12" / "ADD #3": what last reissued a sheet, coloured by kind
  function revKind(src) { var m = /^(RFI|ASI|ADD)/i.exec(String(src || '')); return m ? m[1].toUpperCase() : ''; }
  // Oct 10: with the sheet's history in the brief, the tag says how many earlier items it hides ("ASI #5 +2") and a tap on it
  // lists them all (the desktop's hover popup) instead of opening the drawing
  function revTag(s) {
    var hx = s.hx || [];
    if (!s.src && !hx.length) return '';
    var top = s.src || hx[0].n, more = hx.length > 1 ? ' +' + (hx.length - 1) : '';
    return '<em class="rv k' + revKind(top) + (hx.length ? ' hx' : '') + '"' + (hx.length ? ' data-hx="' + esc(s.id) + '" role="button" aria-label="History of this sheet"' : '') + '>' + esc(top) + more + '</em> ';
  }
  function showHistory(n, sid) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    var s = (b.sheets || []).filter(function (x) { return x.id === sid; })[0]; if (!s || !(s.hx || []).length) return;
    var cnt = {}; s.hx.forEach(function (x) { cnt[x.k] = (cnt[x.k] || 0) + 1; });
    var h = ['<div class="sec"><h3>' + esc(s.n + (clean(s.t) ? ' · ' + clean(s.t) : '')) + '</h3><span>' + Object.keys(cnt).map(function (k) { return cnt[k] + ' ' + k; }).join(' · ') + '</span></div><div class="card">'];
    s.hx.forEach(function (x, i) {
      var later = s.hx.slice(0, i).some(function (y) { return y.k === x.k; });
      h.push('<button class="row" data-id="' + esc(x.id) + '"><span class="tx"><b><em class="rv k' + esc(x.k) + '">' + esc(x.n) + '</em>' + (!later && cnt[x.k] > 1 ? ' <small>Latest</small>' : '') + '</b><span>' + esc(day(x.dt, true)) + '</span></span><span class="ch"></span></button>');
    });
    h.push('</div><button class="row" data-id="' + esc(s.id) + '"><span class="tx"><b>Open ' + esc(s.n) + '</b><span>The current sheet</span></span><span class="ch"></span></button>');
    showPanel(h.join(''));
    all('#sheetc [data-id]').forEach(function (el) { el.onclick = function () { openDoc(n, el.getAttribute('data-id'), el); }; });
  }
  // Recent drawings: the newest sheets in the current set (issued, or revised by an RFI or ASI), tap one to open it
  function recentDrawings(b) {
    var sh = (b.sheets || []).filter(function (s) { return dt(s.dt); }); if (!sh.length) return '';
    sh = sh.slice().sort(function (a, c) { return String(c.dt).localeCompare(String(a.dt)) || String(a.n).localeCompare(String(c.n)); }).slice(0, 6);
    return secH('Recent drawings', 'All ' + (b.sheets || []).length, 'data-go="sheets"', 'recent') + '<div class="card">' + sh.map(function (s) {
      return '<button class="row" data-id="' + esc(s.id) + '"><span class="tile sn' + (s.src ? ' a' : '') + '">' + esc(s.n) + '</span><span class="tx"><b>' + esc(clean(s.t) || s.n) + '</b><span>' + revTag(s) + esc(s.d + ' · ' + day(s.dt, true)) + '</span></span><span class="ch"></span></button>';
    }).join('') + '</div>';
  }
  // Drawings: % done per discipline (the discipline pages' tracking), tap one for its sheets
  // Oct 11 concept: the current set as discipline tiles - code, revisions, name, sheet count; tap one for its sheets
  function discList(b) {
    var ds = [];
    (b.sheets || []).forEach(function (s) {
      var d = ds.filter(function (x) { return x.d === s.d; })[0];
      if (!d) { d = { d: s.d, n: 0, r: 0, code: (/^([A-Z]{1,2})\s*-?\s*\d/i.exec(String(s.n || '')) || [])[1] || String(s.d || '?').charAt(0) }; ds.push(d); }
      d.n++; if (s.src) d.r++;
    });
    return ds;
  }
  function discTiles(ds, sel) {
    return '<div class="dtiles">' + ds.map(function (d) {
      return '<button type="button" class="dt' + (sel === d.d ? ' on' : '') + '" data-disc="' + esc(d.d) + '"><span class="dt1"><i>' + dsvg(d.d) + '</i>' + (d.r ? '<em>' + d.r + ' rev</em>' : '') + '</span><b>' + esc(DLABEL[d.d] || d.d) + '</b><span>' + plural(d.n, 'sheet') + '</span></button>';
    }).join('') + '</div>';
  }
  // Oct 11 (Bradley): on the Drawings page the disciplines are a list in the set's order (the sheet index's order,
  // as the desktop sidebar lists them) - code, name, sheet count, revisions
  // Oct 11 (Bradley): the same discipline symbols as the desktop sidebar (Fluent UI System Icons, 20 regular, MIT)
  var DICON = {"General":"<path d=\"M7.5 11c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 2 16.5v-4c0-.83.67-1.5 1.5-1.5zm9 0c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4c0-.83.67-1.5 1.5-1.5zm-9 1h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m9 0h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m-9-10C8.33 2 9 2.67 9 3.5v4C9 8.33 8.33 9 7.5 9h-4A1.5 1.5 0 0 1 2 7.5v-4C2 2.67 2.67 2 3.5 2zm9 0c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 11 7.5v-4c0-.83.67-1.5 1.5-1.5zm-9 1h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m9 0h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5\"/>","Hazardous Materials":"<path d=\"M7.37 3.56a3 3 0 0 1 5.26 0l5.5 10A3 3 0 0 1 15.5 18h-11a3 3 0 0 1-2.63-4.44zm4.38.48a2 2 0 0 0-3.5 0l-5.5 10A2 2 0 0 0 4.5 17h11a2 2 0 0 0 1.75-2.96zM10 12.75a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m0-6.25c.28 0 .5.22.5.5v4a.5.5 0 0 1-1 0V7c0-.28.22-.5.5-.5\"/>","Survey":"<path d=\"M5.05 4.05a7 7 0 1 1 9.9 9.9l-1.13 1.12-2.43 2.37a2 2 0 0 1-2.64.12l-.14-.12-2.04-1.99-1.52-1.5a7 7 0 0 1 0-9.9m9.2.7a6 6 0 0 0-8.67 8.32l.17.18.58.57 2.98 2.9.09.08a1 1 0 0 0 1.2 0l.1-.08 2.22-2.17 1.32-1.3.18-.18a6 6 0 0 0-.18-8.31M10 6.26a2.75 2.75 0 1 1 0 5.5 2.75 2.75 0 0 1 0-5.5m0 1a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5\"/>","Civil":"<path d=\"M2 10a8 8 0 1 1 16 0 8 8 0 0 1-16 0m8-7h-.25q.18.34.37.83c.28.74.52 1.82.08 2.76-.4.86-1.1 1.08-1.63 1.22l-.1.02c-.5.13-.75.2-.93.46-.17.26-.12.58.04 1.12l.04.12q.11.33.18.69c.05.28.06.63-.11.97q-.27.5-.69.72-.4.2-.75.24l-.08.01c-.41.07-.65.12-.87.35q-.26.3-.34.94l-.05.54v.1q-.02.3-.09.6v.02a7 7 0 0 0 8.86 1.25l-.27-.31c-.27-.34-.61-.91-.5-1.57.06-.31.23-.58.4-.8a6 6 0 0 1 .7-.7q.22-.2.39-.37a1 1 0 0 0 .2-.26c.07-.23-.02-.4-.13-.5-.1-.06-.3-.13-.6.07l-.33.19q-.13.07-.34.12a.6.6 0 0 1-.54-.18 1 1 0 0 1-.18-.37l-.03-.28v-.07l-.02-.23q-.02-.33-.15-.83c-.12-.49-.44-.89-.76-1.3l-.14-.18c-.16-.2-.37-.48-.44-.77a.9.9 0 0 1 .38-1 19 19 0 0 0 1.74-1.65q.47-.48.77-.82h.01A7 7 0 0 0 10 3m4.64 1.76a42 42 0 0 1-2.71 2.66q.04.1.24.36l.12.16c.32.4.78.97.96 1.68q.15.6.17.98v.01c.6-.33 1.21-.3 1.66.06.46.35.66.97.47 1.57-.08.27-.27.5-.43.66l-.44.43-.11.1q-.3.26-.48.48a1 1 0 0 0-.19.34q-.05.35.29.78.15.19.3.3 0 .02.02.03a7 7 0 0 0 .13-10.6M8.8 3.36l-.13-.23a7 7 0 0 0-4.72 10.39l.02-.2c.06-.46.2-1.06.6-1.49.46-.5 1.02-.59 1.4-.65l.1-.02q.3-.04.45-.13.15-.06.28-.3.05-.07.02-.34l-.15-.54-.05-.15c-.15-.5-.37-1.26.09-1.96.4-.6 1.04-.76 1.48-.87l.13-.03c.47-.12.77-.24.98-.68.26-.56.14-1.3-.12-1.98a6 6 0 0 0-.38-.83\"/>","Landscape":"<path d=\"M10 2a3.5 3.5 0 0 0-3.39 2.61A3.5 3.5 0 0 0 4.05 8.6 3.5 3.5 0 0 0 6 15h2v1.75c0 .69.56 1.25 1.25 1.25h1.5c.69 0 1.25-.56 1.25-1.25V15h2a3.5 3.5 0 0 0 1.95-6.4 3.5 3.5 0 0 0-2.56-3.99A3.5 3.5 0 0 0 10 2m1 13v1.75q-.02.23-.25.25h-1.5a.25.25 0 0 1-.25-.25V15zM7.53 5.11a2.5 2.5 0 0 1 4.94 0c.03.22.2.39.42.42A2.5 2.5 0 0 1 14.9 8.7a.5.5 0 0 0 .25.58A2.5 2.5 0 0 1 14 14H6a2.5 2.5 0 0 1-1.15-4.72.5.5 0 0 0 .25-.58A2.5 2.5 0 0 1 7.1 5.53a.5.5 0 0 0 .42-.42\"/>","Structural":"<path d=\"M4.44 2a1.5 1.5 0 0 0-1.5 1.4l-.87 13a1.5 1.5 0 0 0 1.5 1.6h2.86a1.5 1.5 0 0 0 1.5-1.6l-.87-13A1.5 1.5 0 0 0 5.56 2zm-.5 1.47a.5.5 0 0 1 .5-.47h1.12c.27 0 .49.2.5.47l.87 13a.5.5 0 0 1-.5.53H3.57a.5.5 0 0 1-.5-.53zM16.5 18H8.43q.34-.45.45-1H10v-4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4h.5a.5.5 0 0 0 .5-.5V6.62l-4.17 3.75A.5.5 0 0 1 12 10V6.62L8.49 9.78 8.4 8.51l3.76-3.38a.5.5 0 0 1 .84.37v3.38l4.16-3.75a.5.5 0 0 1 .84.37v11c0 .83-.67 1.5-1.5 1.5M11 17h4v-4h-4z\"/>","Architectural":"<path d=\"M12.5 2c.83 0 1.5.67 1.5 1.5v13c0 .83-.67 1.5-1.5 1.5h-5A1.5 1.5 0 0 1 6 16.5v-13C6 2.67 6.67 2 7.5 2zm-5 1a.5.5 0 0 0-.5.5v1h2.5a.5.5 0 0 1 0 1H7V7h3.5a.5.5 0 0 1 0 1H7v1.5h2.5a.5.5 0 0 1 0 1H7V12h3.5a.5.5 0 0 1 0 1H7v1.5h2.5a.5.5 0 0 1 0 1H7v1c0 .28.22.5.5.5h5a.5.5 0 0 0 .5-.5v-13a.5.5 0 0 0-.5-.5z\"/>","Interiors":"<path d=\"M5.5 2a.5.5 0 0 0-.5.5V11c0 1.1.9 2 2 2h1v3a2 2 0 1 0 4 0v-3h1a2 2 0 0 0 2-2V2.5a.5.5 0 0 0-.5-.5zm.5 8h8v1a1 1 0 0 1-1 1h-1.5a.5.5 0 0 0-.5.5V16a1 1 0 1 1-2 0v-3.5a.5.5 0 0 0-.5-.5H7a1 1 0 0 1-1-1zm8-1H6V3h4v1.5a.5.5 0 0 0 1 0V3h1v2.5a.5.5 0 0 0 1 0V3h1z\"/>","Equipment":"<path d=\"M4.67 2a1.3 1.3 0 0 0-1.29 1.07C3.23 3.89 3 5.34 3 6.5a3.5 3.5 0 0 0 1.6 2.94c.27.17.4.4.4.6v.46l-.27 2.63A49 49 0 0 0 4.5 16a2 2 0 1 0 4 0c0-.42-.11-1.68-.23-2.87L8 10.45v-.41c0-.2.13-.43.4-.6A3.5 3.5 0 0 0 10 6.5c0-1.16-.23-2.61-.38-3.43A1.3 1.3 0 0 0 8.32 2q-.51.01-.87.34a1.5 1.5 0 0 0-1.9 0Q5.2 2 4.67 2M6 3.5a.5.5 0 0 1 1 0v3a.5.5 0 0 0 1 0V3.33c0-.18.15-.33.33-.33q.25.01.3.25c.15.81.37 2.19.37 3.25a2.5 2.5 0 0 1-1.14 2.1c-.44.28-.86.78-.86 1.44v.57c.04.25.16 1.42.28 2.62.11 1.21.22 2.41.22 2.77a1 1 0 1 1-2 0c0-.36.1-1.56.22-2.77L6 10.45v-.41c0-.66-.42-1.16-.86-1.44A2.5 2.5 0 0 1 4 6.5c0-1.06.22-2.44.36-3.25A.3.3 0 0 1 4.67 3c.18 0 .33.15.33.33V6.5a.5.5 0 0 0 1 0zm5 3A4.5 4.5 0 0 1 15.5 2c.28 0 .5.22.5.5v6.98l.02.22.23 2.7c.12 1.5.25 3.16.25 3.6a2 2 0 1 1-4 0c0-.44.13-2.1.25-3.6l.17-2.04.03-.36h-.45A1.5 1.5 0 0 1 11 8.5zm3 3.04-.02.25-.23 2.69A87 87 0 0 0 13.5 16a1 1 0 1 0 2 0c0-.39-.12-1.98-.25-3.52l-.23-2.7-.02-.24v-6.5c-1.7.24-3 1.7-3 3.46v2c0 .28.22.5.5.5h1a.5.5 0 0 1 .5.54\"/>","Fire Protection":"<path d=\"M4 11.75q0-.81.19-1.59a6 6 0 0 1 .86-1.93 1 1 0 0 1 .18-.17.5.5 0 0 1 .48 0q.12.06.18.17l1.04 1.7q.07.12.19.18t.26.07q.27 0 .42-.2a.8.8 0 0 0 .06-.82q-.32-.69-.52-1.36a5 5 0 0 1 .12-3.17q.33-.75.92-1.27.58-.53 1.36-.86A8 8 0 0 1 11.5 2q.18 0 .32.12.18.15.18.38 0 1.17.4 2.23.4 1.07 1.1 2l.87 1.13q.44.57.8 1.19.37.61.6 1.28.22.66.23 1.42a6.5 6.5 0 0 1-.8 3.1 6.6 6.6 0 0 1-2.12 2.27 5.7 5.7 0 0 1-4.71.65 6 6 0 0 1-1.44-.64 6.5 6.5 0 0 1-2.13-2.27 6.2 6.2 0 0 1-.8-3.1m11-.05q0-.6-.23-1.2-.23-.58-.57-1.14a11 11 0 0 0-.75-1.06q-.4-.5-.75-.98a9 9 0 0 1-1.14-1.98 8 8 0 0 1-.54-2.23q-.63.16-1.15.43-.53.27-.92.67t-.6.94q-.2.54-.22 1.22 0 .63.17 1.2.15.57.44 1.13.1.2.15.4l.06.45q0 .33-.11.62a1.54 1.54 0 0 1-2.76.28l-.6-.96a5.45 5.45 0 0 0 1.95 6.77 4.84 4.84 0 0 0 7.2-2.55q.35-.96.37-2.01\"/>","Fire Alarm":"<path d=\"M10 2a5.9 5.9 0 0 1 5.98 5.36l.02.22v3.82l.92 2.22.06.17.01.08.01.13a1 1 0 0 1-.75.97l-.11.02L16 15h-3.5v.17a2.5 2.5 0 0 1-5 0V15H4l-.26-.03-.13-.04a1 1 0 0 1-.6-1.05l.02-.13.05-.13L4 11.4V7.57A5.9 5.9 0 0 1 10 2m1.5 13h-3v.15a1.5 1.5 0 0 0 1.36 1.34l.14.01c.78 0 1.42-.6 1.5-1.36zM10 3a4.9 4.9 0 0 0-4.98 4.38L5 7.6v3.9l-.04.2L4 14h12l-.96-2.3-.04-.2V7.61A4.9 4.9 0 0 0 10 3\"/>","Plumbing":"<path d=\"M9.65 2.15c.2-.2.5-.2.7 0 .54.53 1.8 2.06 2.95 3.9 1.13 1.82 2.2 4.05 2.2 5.95 0 1.84-.53 3.35-1.5 4.4a5.3 5.3 0 0 1-4 1.6c-1.61 0-3-.54-4-1.6A6.3 6.3 0 0 1 4.5 12c0-1.9 1.07-4.13 2.2-5.95a25 25 0 0 1 2.95-3.9m-2.1 4.43C6.43 8.38 5.5 10.4 5.5 12c0 1.66.47 2.9 1.24 3.72A4.3 4.3 0 0 0 10 17a4.3 4.3 0 0 0 3.26-1.28A5.3 5.3 0 0 0 14.5 12c0-1.6-.93-3.62-2.05-5.42A27 27 0 0 0 10 3.24c-.59.67-1.56 1.9-2.45 3.34\"/>","Mechanical":"<path d=\"M1.91 7.38A8.5 8.5 0 0 1 3.7 4.3a.5.5 0 0 1 .54-.13l1.92.68a1 1 0 0 0 1.32-.76l.36-2a.5.5 0 0 1 .4-.4 9 9 0 0 1 3.55 0q.32.08.38.4l.37 2a1 1 0 0 0 1.32.76l1.92-.68a.5.5 0 0 1 .54.13 8.5 8.5 0 0 1 1.78 3.08q.08.31-.15.54l-1.56 1.32a1 1 0 0 0 0 1.52l1.56 1.32a.5.5 0 0 1 .15.54 8.5 8.5 0 0 1-1.78 3.08.5.5 0 0 1-.54.13l-1.92-.68a1 1 0 0 0-1.32.76l-.37 2a.5.5 0 0 1-.38.4 8.5 8.5 0 0 1-3.56 0 .5.5 0 0 1-.39-.4l-.36-2a1 1 0 0 0-1.32-.76l-1.92.68a.5.5 0 0 1-.54-.13 8.5 8.5 0 0 1-1.78-3.08.5.5 0 0 1 .15-.54l1.56-1.32a1 1 0 0 0 0-1.52L2.06 7.92a.5.5 0 0 1-.15-.54m1.06 0 1.3 1.1a2 2 0 0 1 0 3.04l-1.3 1.1q.45 1.19 1.25 2.16l1.6-.58a2 2 0 0 1 2.63 1.53l.3 1.67a8 8 0 0 0 2.5 0l.3-1.67a2 2 0 0 1 2.64-1.53l1.6.58a8 8 0 0 0 1.24-2.16l-1.3-1.1a2 2 0 0 1 0-3.04l1.3-1.1a8 8 0 0 0-1.25-2.16l-1.6.58a2 2 0 0 1-2.63-1.53l-.3-1.67a8 8 0 0 0-2.5 0l-.3 1.67A2 2 0 0 1 5.81 5.8l-1.6-.58a8 8 0 0 0-1.24 2.16M7.5 10a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0m1 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0\"/>","Electrical":"<path d=\"M6.2 2.77C6.31 2.31 6.73 2 7.2 2h5.25c.73 0 1.24.71 1 1.4L12.22 7h2.56c.95 0 1.4 1.14.77 1.81l-8.68 8.86c-.76.79-2.06.06-1.8-1L6.23 12H4.96c-.7 0-1.21-.68-1.02-1.36zM7.2 3a.1.1 0 0 0-.06.05L4.9 10.92q0 .07.06.08h1.91a.5.5 0 0 1 .49.62l-1.33 5.3v.04l.03.03.04.01h.01l.03-.02 8.68-8.86.01-.03v-.05l-.03-.03-.03-.01H11.5a.5.5 0 0 1-.47-.67l1.5-4.25a.06.06 0 0 0-.07-.08z\"/>","Telecommunications":"<path d=\"M3.5 9.5a6.5 6.5 0 0 1 13 0 .5.5 0 0 0 1 0 7.5 7.5 0 0 0-15 0 .5.5 0 0 0 1 0m6.5-4a4 4 0 0 0-4 4 .5.5 0 0 1-1 0 5 5 0 0 1 10 0 .5.5 0 0 1-1 0 4 4 0 0 0-4-4M7.75 9.25a2.25 2.25 0 1 1 2.75 2.2V13h4a2.5 2.5 0 0 1 0 5h-9a2.5 2.5 0 0 1 0-5h4v-1.56a2.25 2.25 0 0 1-1.75-2.19M10 8a1.25 1.25 0 1 0 0 2.5A1.25 1.25 0 0 0 10 8m-4.5 6a1.5 1.5 0 0 0 0 3h9a1.5 1.5 0 0 0 0-3z\"/>","Telecom":"<path d=\"M3.5 9.5a6.5 6.5 0 0 1 13 0 .5.5 0 0 0 1 0 7.5 7.5 0 0 0-15 0 .5.5 0 0 0 1 0m6.5-4a4 4 0 0 0-4 4 .5.5 0 0 1-1 0 5 5 0 0 1 10 0 .5.5 0 0 1-1 0 4 4 0 0 0-4-4M7.75 9.25a2.25 2.25 0 1 1 2.75 2.2V13h4a2.5 2.5 0 0 1 0 5h-9a2.5 2.5 0 0 1 0-5h4v-1.56a2.25 2.25 0 0 1-1.75-2.19M10 8a1.25 1.25 0 1 0 0 2.5A1.25 1.25 0 0 0 10 8m-4.5 6a1.5 1.5 0 0 0 0 3h9a1.5 1.5 0 0 0 0-3z\"/>","Audio Visual":"<path d=\"M5 4a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3v-.32l3.04 2.1c.83.57 1.96-.03 1.96-1.03v-7.5c0-1-1.13-1.6-1.96-1.03L13 7.32V7a3 3 0 0 0-3-3zm8 4.54 3.6-2.5c.17-.1.4.01.4.21v7.5c0 .2-.23.32-.4.2L13 11.46zM3 7c0-1.1.9-2 2-2h5a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>","Security":"<path d=\"M9.72 2.08a.5.5 0 0 1 .56 0q2.9 1.94 6.3 2.43A.5.5 0 0 1 17 5v4.5c0 3.9-2.3 6.73-6.82 8.47a.5.5 0 0 1-.36 0C5.31 16.23 3 13.39 3 9.5V5a.5.5 0 0 1 .43-.5 15 15 0 0 0 6.3-2.42M9.6 3.35A16 16 0 0 1 4 5.43V9.5c0 3.4 1.97 5.86 6 7.46 4.03-1.6 6-4.07 6-7.46V5.43a16 16 0 0 1-5.6-2.08L10 3.1z\"/>"};
  var DLABEL = { Telecommunications: 'Telecom', 'Hazardous Materials': 'Hazardous' };
  function dsvg(d) { return '<svg viewBox="0 0 20 20" aria-hidden="true">' + (DICON[d] || DICON.General) + '</svg>'; }
  function discRows(ds, sel) {
    return '<div class="card drows">' + ds.map(function (d) {
      return '<button type="button" class="drw' + (sel === d.d ? ' on' : '') + '" data-disc="' + esc(d.d) + '"><i>' + dsvg(d.d) + '</i><span class="dtx"><b>' + esc(DLABEL[d.d] || d.d) + '</b><span>' + plural(d.n, 'sheet') + '</span></span>' +
        (d.r ? '<em>' + d.r + ' rev</em>' : '') + '<span class="ch"></span></button>';
    }).join('') + '</div>';
  }
  function drawingsCard(b) {
    var sh = b.sheets || []; if (!sh.length) return '';
    return '<div class="sh" id="cset"><h3>Current set <span class="cnt">' + sh.length + '</span></h3><button type="button" data-go="sheets">Drawings</button></div>' + discTiles(discList(b));
  }
  // The team as a row of faces; tap one for their card
  function teamStrip(b) {
    var t = b.team || []; if (!t.length) return '';
    return secH('Team', 'All ' + t.length, 'data-go="team"') + '<div class="hscroll faces">' + t.map(function (m, i) {
      return '<button class="face" data-person="' + i + '"><span class="av' + (own(m) ? '' : ' o') + '">' + esc(avIni(m)) + '</span><b>' + esc(String(m.name || '').split(' ')[0]) + '</b><span>' + esc(shortRole(m.role || m.title || '')) + '</span></button>';
    }).join('') + '</div>';
  }
  function shortRole(r) { r = String(r || ''); var m = { 'project manager': 'PM', 'project architect': 'PA', 'principal': 'Principal', 'project coordinator': 'Coordinator', 'qa/qc reviewer': 'QA/QC' }; return m[r.toLowerCase()] || r.split(/[|·,]/)[0].trim(); }
  function overview(n, b) {
    // the team sits high up (Bradley 2026-10-01: reach the team members from the Overview without a long scroll)
    // Bradley 2026-10-02: "shows all the information on the project - recent drawings, RFIs, overview, team. Drawings are most important."
    var h = ['<div class="ov">', projGlance(b), progCard(b), needsYou(b), drawingsCard(b), recentDrawings(b), rfiHealth(b), teamStrip(b), comingUp(b), weekCard(b), scheduleCard(b)];
    var other = (b.tiles || []).filter(function (t) { return t.tone !== 'warn' && !/^(Phase|Construction|Contract time|Open RFIs)$/.test(t.label); });
    if (other.length) h.push('<div class="sec" id="figs"><h3>At a glance</h3></div><div class="figs">' + other.map(function (t) { return '<button type="button" class="fig' + (t.tone === 'warn' ? ' warn' : '') + '" data-fig="' + esc(t.label) + '"><div class="l">' + esc(t.label) + '</div><div class="v">' + esc(t.value) + '</div><div class="n">' + esc(t.note || '') + '</div></button>'; }).join('') + '</div>');
    h.push(docsCard(b), infoCard(b));
    var secs = (b.sections || []).filter(function (s) { return !Array.isArray(b[s.key]); }); // the rest are the timeline or their own tab
    if (secs.length) {
      h.push('<div class="sec"><h3>Summary</h3></div>');
      secs.forEach(function (s) {
        var open = S.open[n + s.key] != null ? S.open[n + s.key] : !!OPEN_FIRST[s.key];
        h.push('<details class="card sm" data-k="' + esc(s.key) + '"' + (open ? ' open' : '') + '><summary><span class="tx"><b>' + esc(s.title) + '</b><span>' + esc(firstLine(s.text)) + '</span></span></summary>' + clipBody(n + s.key, textHtml(s.text)) + '</details>');
      });
    }
    h.push('</div>');
    return h.join('');
  }

  function clipBody(k, html) {
    var parts = (html.match(/<(li|p|h4)>/g) || []).length;
    if (parts <= 9 || S.open['all:' + k]) return '<div class="body">' + html + '</div>';
    return '<div class="body clip">' + html + '</div><button class="showall" data-more="' + esc(k) + '">Show all</button>';
  }
  function match(q, parts) { q = String(q || '').trim().toLowerCase(); if (!q) return true; var hay = parts.join(' ').toLowerCase(); return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }); }

  // Current sheets, by discipline (the newest copy of each sheet, from drawings, RFIs or ASIs)
  function sheetsTab(n, b) {
    var q = S.q[n + 'sheets'] || '', dsel = S.d[n] || '', h = [];
    var discs = []; (b.sheets || []).forEach(function (s) { if (discs.indexOf(s.d) < 0) discs.push(s.d); });
    var revised = (b.sheets || []).filter(function (s) { return s.src; }).length;
    var wf = S.wf[n] || '', who = S.who[n];
    var rows = (b.sheets || []).filter(function (s) {
      return (!dsel || (dsel === '*rev' ? s.src : dsel.charAt(0) === '*' ? revKind(s.src) === dsel.slice(1) : s.d === dsel)) && match(q, [s.n, s.t, s.d, s.src || '', s.rv || '', s.as || '']) &&
        (!who || s[who.r] === who.i) && (!wf || (wf === 'none' ? s.pct == null : wf === 'done' ? s.pct === 100 : s.pct != null && s.pct < 100));
    });
    // The rest of the closeout package, one tap away from the set: closeout records, signed and phase sets, addenda
    var pk = [['closeout', 'Closeout records'], ['signedPrints', 'Signed sets'], ['drawingPhases', 'Drawings by phase'], ['addenda', 'Addenda']], have = {};
    libPages(b).forEach(function (p) { have[p.key] = p; });
    var pkg = pk.filter(function (k) { return have[k[0]] && have[k[0]].count; }).map(function (k) {
      return '<button class="row" data-lp="' + esc(k[0]) + '"><span class="ico">' + (k[0] === 'closeout' ? gsvg('CLOSEOUT') : svg('sheets')) + '</span><span class="tx"><b>' + esc(k[1]) + '</b></span><span class="cnt">' + have[k[0]].count + '</span><span class="ch"></span></button>';
    });
    // In design the set is whatever has been issued so far; say so rather than talk about closeout (2026-10-09)
    var ph = String((b.project && b.project.phase) || '');
    var early = /schematic|design development/i.test(ph);
    if (!(b.sheets || []).length) return '<div class="card"><div class="empty">' + (early
      ? 'No sheets issued yet. ' + esc(ph) + ' sheets show here once a set is issued into Scanned Drawings; presentations are under More.'
      : b.folder && (b.folder.files || 0) < 50
        ? 'No drawings in the project folder yet (' + plural(b.folder.files || 0, 'file') + ' so far). Sheets show here as soon as a set is issued into Scanned Drawings.'
        : 'No current sheets yet. The closeout set builds itself from each discipline\'s newest issued sheet, including revisions from RFIs and ASIs.') + '</div></div>' + (pkg.length ? '<div class="sec"><h3>Closeout package</h3></div><div class="card">' + pkg.join('') + '</div>' : '');
    if (!q && !wf && !who && dsel.charAt(0) !== '*') h.push(discRows(discList(b), dsel));
    if (pkg.length && !q && !dsel && !wf && !who) h.push('<div class="card pkg">' + pkg.join('') + '</div>');
    if (!rows.length) return h.join('') + '<div class="card"><div class="empty">No sheets match.</div></div>';
    // One header per discipline (WHA's set came interleaved and listed "Architectural" twice): group the rows in the
    // order each discipline first appears - the summary's own order, which follows the latest sheet index - keeping
    // the sheets' order inside each group.
    var dAt = {}; discs.forEach(function (d, i) { dAt[d] = i; });
    rows = rows.map(function (s, i) { return [s, i]; }).sort(function (a, c) { return (dAt[a[0].d] - dAt[c[0].d]) || (a[1] - c[1]); }).map(function (x) { return x[0]; });
    var g = null, g0 = 0;
    rows.forEach(function (s) {
      if (s.d !== g) {
        if (g !== null) h.push('</div>'); g = s.d;
        var gs = rows.filter(function (x) { return x.d === g; }), all_ = (b.sheets || []).filter(function (x) { return x.d === g; });
        var avg = all_.some(function (x) { return x.pct != null; }) ? Math.round(all_.reduce(function (a, x) { return a + (x.pct || 0); }, 0) / all_.length) : null;
        h.push('<div class="sec"' + (g0++ ? '' : ' id="shs0"') + '><h3>' + esc(g) + '</h3><span>' + gs.length + (avg != null ? ' · <b class="avg">' + avg + '% done</b>' : '') + '</span></div>' + (avg != null ? '<div class="dbar"><i data-sty="width:' + avg + '%"></i></div>' : '') + '<div class="card">');
      }
      // Right side: % done (Signed when the signed set makes it 100%), and reviewer · drawn-by initials under it
      // labelled (a bare "RV · FP" read as a code; the tooltip never shows on a phone)
      var ppl = s.rv || s.as ? '<small title="Reviewer · drawn by">' + esc([s.rv ? 'Rev ' + s.rv : '', s.as ? 'Drawn ' + s.as : ''].filter(Boolean).join(' · ')) + '</small>' : '';
      var pc = s.pct == null ? '' : '<span class="pc p' + s.pct + '">' + (s.sg && s.pct === 100 ? 'Signed' : s.pct + '%') + '</span>';
      h.push('<button class="row" data-id="' + esc(s.id) + '"><span class="tile sn' + (s.src ? ' a' : '') + '">' + esc(s.n) + '</span><span class="tx"><b>' + esc(clean(s.t) || s.n) + '</b><span>' + revTag(s) + esc(day(s.dt, true)) + '</span></span>' + (pc || ppl ? '<span class="wk">' + pc + ppl + '</span>' : '') + '<span class="ch"></span></button>');
    });
    h.push('</div>');
    return h.join('');
  }

  // RFIs / ASIs / change orders
  function caRows(n, b, key) {
    var items = b[key] || [], f = S.f[n + key] || 'all', q = S.q[n + key] || '';
    return items.filter(function (x) { return (key !== 'rfis' || f === 'all' || (f === 'wait') === waiting(x)) && match(q, [x.n, x.t, x.sh || '', x.s || '']); });
  }
  function caSub(x, key) {
    if (key === 'rfis') {
      var r = dt(x.dt), a = dt(x.ans), today = new Date();
      if (a) return 'Answered ' + day(x.ans) + (r && days(r, a) >= 0 ? ' · ' + (days(r, a) === 0 ? 'same day' : ageText(days(r, a))) : ''); // no turnaround when the log's dates are back to front
      if (waiting(x)) return 'Received ' + day(x.dt) + (r ? ' · waiting ' + ageText(days(r, today)) : '');
      return (x.s || '') + (x.dt ? ' · ' + day(x.dt) : '');
    }
    return [day(x.dt), x.sh ? 'Sheets ' + x.sh : ''].filter(Boolean).join(' · ');
  }
  function caTab(n, b, key) {
    var items = b[key] || [], f = S.f[n + key] || 'all', isRfi = key === 'rfis', isCo = key === 'cos', h = [];

    if (isCo) {
      // Three buckets, not one column per status (seven columns ran into each other on a phone).
      // Net change is the approved ones only; pending is exposure, rejected / void count for nothing (5-user test 2026-10-03).
      var pend = 0, ok = 0, shut = 0, net = 0, expo = 0, known = 0;
      items.forEach(function (x) {
        var s = String(x.s || ''), a = typeof x.amt === 'number' ? x.amt : null;
        if (a !== null) known++;
        if (/approved|executed/i.test(s)) { ok++; net += a || 0; } else if (/reject|cancel|void|withdrawn|denied/i.test(s)) shut++; else { pend++; expo += a || 0; }
      });
      h.push('<div class="card cosum"><div class="hn"><div><b class="' + (pend ? 'a' : '') + '">' + pend + '</b><span>pending</span></div><div><b class="g">' + ok + '</b><span>approved</span></div><div><b>' + shut + '</b><span>rejected or void</span></div></div>' +
        '<div class="cofoot">' + plural(items.length, 'change order') + (known ? ' · approved net change <b>' + esc((net > 0 ? '+' : '') + money(net)) + '</b>' + (expo ? ' · pending <b class="a">' + esc((expo > 0 ? '+' : '') + money(expo)) + '</b>' : '') : '') + '</div></div>');
    }
    var rows = caRows(n, b, key);
    h.push('<div class="card">');
    if (!rows.length) h.push('<div class="empty">' + (!(b[key] || []).length ? ({ rfis: 'No RFIs yet.', asis: 'No ASIs issued yet.', cos: 'No change orders yet.' }[key] || 'Nothing here yet.') : isRfi && f === 'wait' ? 'Nothing waiting on an answer.' : 'Nothing matches.') + '</div>');
    rows.forEach(function (x, i) {
      var tone = statusTone(x.s);
      var wd = isRfi && waiting(x) && dt(x.dt) ? days(dt(x.dt), new Date()) : null;
      h.push('<button class="row ca4" data-ca="' + i + '"><span class="tile ' + (isRfi ? (waiting(x) ? 'a' : 'g') : tone || 'r') + '">' + esc(numLabel(x, key)) + '</span><span class="tx"><b>' + esc(clean(x.t) || x.n) + '</b><span>' + (wd != null ? '<i class="ageb"><i data-sty="width:' + Math.min(100, Math.round(wd / 21 * 100)) + '%"' + (wd > 14 ? ' class="r"' : '') + '></i></i>' : '') + esc(caSub(x, key)) + '</span></span>' +
        (wd != null ? '<span class="nage' + (wd > 14 ? ' r' : '') + '">' + wd + 'd</span>' : '') +
        (isCo && typeof x.amt === 'number' ? '<span class="amt' + (x.amt < 0 ? ' cr' : '') + '">' + esc((x.amt > 0 ? '+' : '') + money(x.amt)) + '</span>' : !isRfi && x.s ? '<span class="st ' + tone + '">' + esc(x.s) + '</span>' : '') +
        '<span class="ch"></span></button>');
    });
    h.push('</div>');
    return h.join('');
  }

  function teamTab(b) {
    if (!(b.team || []).length) return '<div class="card"><div class="empty">No team listed for this project yet.</div></div>';
    var groups = {}, order = [];
    // the firm's own staff in one group, first, under the company most of them carry; everyone else by company
    var oc = {}, ocN = 0, OWN = '';
    (b.team || []).forEach(function (m) { if (own(m) && m.company) { oc[m.company] = (oc[m.company] || 0) + 1; if (oc[m.company] > ocN) { ocN = oc[m.company]; OWN = m.company; } } });
    OWN = OWN || 'Our team';
    (b.team || []).forEach(function (m) { var c = own(m) ? OWN : m.company || 'Team'; if (!groups[c]) { groups[c] = []; order.push(c); } groups[c].push(m); });
    order.sort(function (a, c) { return (a === OWN ? -1 : 0) - (c === OWN ? -1 : 0); });
    return order.map(function (c) {
      return '<div class="sec"><h3>' + esc(c) + '</h3><span>' + groups[c].length + '</span></div><div class="card">' + groups[c].map(function (m) {
        var tel = String(m.phone || '').replace(/[^\d+]/g, '');
        var ix = (b.team || []).indexOf(m);
        return '<div class="row prow"><button class="pb" type="button" data-person="' + ix + '"><span class="av' + (own(m) ? '' : ' o') + '">' + esc(avIni(m)) + '</span><span class="tx"><b>' + esc(m.name) + '</b><span>' + esc(roleLine(m)) + '</span></span></button><span class="act">' +
          (tel ? '<a href="tel:' + esc(tel) + '" aria-label="Call ' + esc(m.name) + '"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg></a>' : '') +
          (m.email ? '<a href="mailto:' + esc(m.email) + '" aria-label="Email ' + esc(m.name) + '"><svg viewBox="0 0 24 24"><path d="M4 5h16c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V7c0-1.1.9-2 2-2zm8 7 8-5H4z"/></svg></a>' : '') + '</span><button class="pb pch" type="button" data-person="' + ix + '" aria-label="Open ' + esc(m.name) + '"><span class="ch"></span></button></div>';
      }).join('') + '</div>';
    }).join('');
  }

  function roleLine(m) {
    var r = String(m.role || '').trim(), t = String(m.title || '').trim();
    if (!t || t.toLowerCase() === r.toLowerCase()) return r;
    if (!r || t.toLowerCase().indexOf(r.toLowerCase()) >= 0) return t;
    return r + ' · ' + t;
  }
  function docsTab(b) {
    return '<div class="card">' + (b.docs || []).map(function (d) {
      return '<button class="row" data-id="' + esc(d.id) + '"><span class="tile r">' + esc(EXT[d.ext] || 'FILE') + '</span><span class="tx"><em>' + esc(d.kind) + '</em><b>' + esc(clean(d.title || d.name)) + '</b><span>' + esc([day(d.date, true), size(d.size)].filter(Boolean).join(' · ')) + '</span></span><span class="ch"></span></button>';
    }).join('') + '</div>';
  }

  // ── Library: everything in the desktop app's sidebar, grouped the same way. Tap a folder for its files.
  var EXTN = function (id, b) { var f = b.files && b.files[id], m = f && /\.([A-Za-z0-9]{2,4})$/.exec(f.name || ''); return m ? (EXT['.' + m[1].toLowerCase()] || m[1].toUpperCase()) : 'FILE'; };
  // The desktop sidebar, page for page (Bradley 2026-10-02: "missing RFIs, ASIs, change orders, schedules, all the sidebar info").
  // Every page is listed even when nothing is filed there yet, so the phone reads like the desktop. 'go' rows open a tab
  // when the brief has those items; otherwise they open an empty page. R = Principal / PM only.
  var SIDEBAR = [
    ['PROJECT', [['go:team', 'Project team'], ['go:docs', 'Key documents'], ['clientProvided', 'Client Provided'], ['contracts', 'Contracts', 1], ['scheduleFiles', 'Schedule']]],
    ['MONEY', [['fees', 'Fees & Invoices', 1], ['budget', 'Budget', 1]]],
    ['DESIGN', [['programming', 'Programming'], ['design-calcs', 'Calculations'], ['design-data', 'Product Data'], ['design-redlines', 'Redlines & Permits'], ['design-refs', 'Working Files'], ['images', 'Images'], ['presentations', 'Presentations']]],
    ['DRAWINGS', [['disc', 'Current Set']]],
    ['PRINTS & SETS', [['drawingPhases', 'Drawings by Phase'], ['progressPrints', 'Progress Prints'], ['signedPrints', 'Signed Prints'], ['otherDisciplines', 'Other Disciplines'], ['specs', 'Specifications'], ['addenda', 'Addenda']]],
    ['CONSTRUCTION', [['go:rfis', 'RFIs'], ['go:asis', 'ASIs'], ['submittals', 'Submittals'], ['go:cos', 'Change Orders'], ['fieldReports', 'Field Reports'], ['payApps', 'Pay Applications'], ['meetings', 'Meetings'], ['punchlists', 'Punch Lists']]],
    ['CLOSEOUT', [['closeout', 'Closeout Records']]],
    ['RECORDS', [['correspondence', 'Correspondence'], ['agency', 'Agency Review'], ['photos', 'Photos'], ['forms', 'Office Forms']]],
  ];
  // Addenda (issued during bidding) read as a Prints & Sets page. withEmpty: also every sidebar page with nothing in it yet.
  function libPages(b, withEmpty) {
    var L = (b.library || []).filter(function (pg) { return pg && pg.count; });
    // Briefs written before 2026-10-05 still carry the old group names.
    var REGROUP = { CLIENT: 'PROJECT', BUSINESS: 'PROJECT', PROGRAMMING: 'DESIGN', FINANCIAL: 'MONEY' };
    L = L.map(function (pg) {
      var g = pg.key === 'scheduleFiles' ? 'PROJECT' : REGROUP[pg.group];
      return g && g !== pg.group ? Object.assign({}, pg, { group: g }) : pg;
    });
    var ad = (b.addenda || []).filter(function (a) { return a && a.n; });
    if (ad.length && !L.some(function (pg) { return pg.key === 'addenda'; })) {
      var at = 0; L.forEach(function (pg, i) { if (pg.group === 'PRINTS & SETS') at = i + 1; });
      L.splice(at || L.length, 0, { group: 'PRINTS & SETS', key: 'addenda', label: 'Addenda', count: ad.length,
        items: ad.map(function (a) { return { t: a.n + ' · ' + (a.t || ''), d: a.dt, id: a.id }; }) });
    }
    if (withEmpty) {
      var have = {}; L.forEach(function (pg) { have[pg.key] = 1; });
      SIDEBAR.forEach(function (g) {
        g[1].forEach(function (e) {
          var key = e[0].replace(/^go:/, '');
          if (have[key] || e[0] === 'disc' && (b.sheets || []).length || e[0] === 'go:team' || e[0] === 'go:docs') return;
          if (e[2] && !b.canSeeFees) return;
          if (/^go:/.test(e[0]) && (b[key] || []).length) return;
          L.push({ group: g[0], key: e[0] === 'disc' ? 'currentSet' : key, label: e[1], count: 0, items: [], restricted: !!e[2], empty: true });
        });
      });
    }
    return L;
  }
  function libIndex(n, b) {
    var R = libRows(n, b), h = [];
    R.order.forEach(function (g) {
      var rows = R.rows[g]; if (!rows || !rows.length) return;
      var tot = rows.reduce(function (a, r) { return a + (r.c || 0); }, 0);
      h.push('<div class="sec lg"><h3><i class="gi">' + gsvg(g) + '</i>' + esc(g.charAt(0) + g.slice(1).toLowerCase()) + '</h3><span>' + tot + '</span></div><div class="card">');
      rows.forEach(function (r) { h.push(libRowHtml(r)); });
      h.push('</div>');
    });
    if (!h.length) return '<div class="card"><div class="empty">Nothing filed for this project yet.</div></div>';
    return h.join('');
  }
  function libRowHtml(r) {
    var attr = r.page ? ' data-lp="' + esc(r.page) + '"' : r.disc ? ' data-disc="' + esc(r.disc) + '"' : ' data-go="' + r.go + '"';
    return '<button class="row lr' + (r.empty ? ' mt' : '') + '"' + attr + '><span class="tx"><b>' + esc(r.l) + '</b>' + (r.s || r.lock ? '<span' + (r.warn ? ' class="wn"' : '') + '>' + (r.lock ? '<em class="lock">PM &amp; Principal</em>' : '') + esc(r.s) + '</span>' : '') + '</span><span class="cnt">' + (r.empty ? '' : r.c) + '</span><span class="ch"></span></button>';
  }
  // The desktop sidebar as rows by group, in its order: { order: [group...], rows: { group: [row...] } }.
  function libRows(n, b) {
    var pages = libPages(b, true), byKey = {}, rows = {}, discs = [];
    pages.forEach(function (pg) { byKey[pg.key] = pg; });
    var pageRow = function (pg) { var x = (pg.items || [])[0]; return { page: pg.key, l: pg.label, s: pg.empty ? 'Nothing filed yet' : x ? (x.d ? day(x.d, true) + ' · ' : '') + clean(x.t) : '', c: pg.count, lock: pg.restricted, empty: pg.empty }; };
    (b.sheets || []).forEach(function (s) { if (discs.indexOf(s.d) < 0) discs.push(s.d); });
    var cur = (b.schedule || []).filter(function (x) { return x.kind === 'phase' && x.status === 'In Progress'; })[0];
    var nextPh = (b.schedule || []).filter(function (x) { return x.kind === 'phase' && x.start && String(x.start) > new Date().toISOString(); }).sort(function (a, c) { return String(a.start).localeCompare(String(c.start)); })[0];
    SIDEBAR.forEach(function (g) {
      var R = rows[g[0]] = [];
      g[1].forEach(function (e) {
        var key = e[0];
        if (key === 'go:team') { if ((b.team || []).length) R.push({ go: 'team', l: 'Project team', s: b.team.map(function (m) { return m.name; }).slice(0, 3).join(', '), c: b.team.length }); return; }
        if (key === 'go:docs') { if ((b.docs || []).length) R.push({ go: 'docs', l: 'Key documents', s: clean(b.docs[0].title || b.docs[0].name), c: b.docs.length }); return; }
        if (key === 'disc') {
          if (!discs.length) { if (byKey.currentSet) R.push(pageRow(byKey.currentSet)); return; }
          discs.forEach(function (d) {
            var ds = b.sheets.filter(function (s) { return s.d === d; }), rev = ds.filter(function (s) { return s.src; }).length;
            var last = ds.map(function (s) { return String(s.dt || ''); }).sort().pop();
            R.push({ disc: d, l: d, s: [rev ? rev + ' revised' : '', last ? 'latest ' + day(last, true) : ''].filter(Boolean).join(' · ') || 'Current sheets', c: ds.length });
          });
          return;
        }
        if (key === 'go:rfis' && (b.rfis || []).length) { var rs = rfiStats(b.rfis); R.push({ go: 'rfis', l: 'RFIs', s: rs.waiting ? plural(rs.waiting, 'RFI') + ' waiting' : 'All answered', c: b.rfis.length, warn: !!rs.waiting }); return; }
        if (key === 'go:asis' && (b.asis || []).length) { R.push({ go: 'asis', l: 'ASIs', s: 'Latest ' + day(b.asis[0].dt, true), c: b.asis.length }); return; }
        if (key === 'go:cos' && (b.cos || []).length) { R.push({ go: 'cos', l: 'Change Orders', s: 'Latest ' + day(b.cos[0].dt, true), c: b.cos.length }); return; }
        var pg = byKey[key.replace(/^go:/, '')];
        if (!pg) return;
        var r = pageRow(pg);
        if (key === 'scheduleFiles' && cur) r.s = cur.name + ' · ends ' + day(cur.end, true) + (pg.empty ? '' : ' · ' + plural(pg.count, 'file'));
        else if (key === 'scheduleFiles' && nextPh) r.s = nextPh.name + ' starts ' + day(nextPh.start, true) + (pg.empty ? '' : ' · ' + plural(pg.count, 'file'));
        R.push(r);
      });
    });
    return { order: GORDER.slice(), rows: rows };
  }
  function libItemRow(b, x, sub) {
    var t = x.id ? EXTN(x.id, b) : '—';
    return '<button class="row"' + (x.id ? ' data-id="' + esc(x.id) + '"' : ' disabled') + '><span class="tile ' + (t === 'PDF' ? 'r' : t === 'XLS' ? 'g' : t === 'DOC' ? 'b' : '') + '">' + esc(t) + '</span><span class="tx"><b>' + esc(clean(x.t)) + '</b><span>' + esc([x.d ? day(x.d, true) : '', sub].filter(Boolean).join(' · ')) + '</span></span>' + (x.id ? '<span class="ch"></span>' : '') + '</button>';
  }
  function monthOf(iso) { var d = dt(iso); return d ? MON[d.getMonth()] + ' ' + d.getFullYear() : 'Undated'; }
  function libSearch(n, b, q) {
    var h = [], hits = 0;
    libPages(b).forEach(function (pg) {
      var r = (pg.items || []).filter(function (x) { return match(q, [x.t, x.k || '', pg.label]); });
      if (!r.length) return; hits += r.length;
      h.push('<div class="sec"><h3>' + esc(pg.label) + '</h3><span>' + r.length + '</span></div><div class="card">' + r.slice(0, 25).map(function (x) { return libItemRow(b, x, kindLabel(x.k, pg.label)); }).join('') + '</div>');
    });
    var sh = (b.sheets || []).filter(function (s) { return match(q, [s.n, s.t, s.d]); });
    if (sh.length) h.unshift('<div class="card"><button class="row lr" data-qs="1"><span class="tx"><b>' + plural(sh.length, 'sheet') + ' match</b><span>' + esc(sh.slice(0, 3).map(function (s) { return s.n; }).join(', ')) + '</span></span><span class="ch"></span></button></div>');
    return hits || sh.length ? h.join('') : '<div class="card"><div class="empty">Nothing in the library matches.</div></div>';
  }
  function libPage(n, b, pg) {
    var q = S.q[n + 'lib:' + pg.key] || '', f = S.f[n + 'lib:' + pg.key] || '', h = [];
    var items = (pg.items || []).slice().sort(function (a, c) { return String(c.d || '').localeCompare(String(a.d || '')); });
    var kinds = []; items.forEach(function (x) { if (x.k && kinds.indexOf(x.k) < 0) kinds.push(x.k); });
    var KL = function (k) { return kindLabel(k, pg.label); };
    var rows = items.filter(function (x) { return (!f || x.k === f) && match(q, [x.t, x.k || '']); });
    if (!items.length) return '<div class="card"><div class="empty">Nothing filed on ' + esc(pg.label) + ' yet. When the office PC finds documents for this page in the project folder they show here.</div></div>';
    if (!rows.length) return h.join('') + '<div class="card"><div class="empty">Nothing matches.</div></div>';
    var byKind = kinds.length > 1 && !f, g = null;
    if (byKind) rows = kinds.reduce(function (a, k) { return a.concat(rows.filter(function (x) { return x.k === k; })); }, []).concat(rows.filter(function (x) { return !x.k; }));
    rows.forEach(function (x) {
      var gk = byKind ? KL(x.k) || 'Other' : monthOf(x.d);
      if (gk !== g) { if (g !== null) h.push('</div>'); g = gk; h.push('<div class="sec"><h3>' + esc(gk) + '</h3><span>' + rows.filter(function (y) { return (byKind ? KL(y.k) || 'Other' : monthOf(y.d)) === gk; }).length + '</span></div><div class="card">'); }
      h.push(libItemRow(b, x, byKind ? '' : KL(x.k)));
    });
    h.push('</div>');
    if (pg.count > (pg.items || []).length) h.push('<div class="note">Newest ' + (pg.items || []).length + ' of ' + pg.count + '. The rest are on the desktop app.</div>');
    return h.join('');
  }
  // The filter strip for a page (drawn in the sticky bar, not in the list)
  // CA: one button on the bar, three logs - the switch heads the page, above the search
  function caSwitch(b, tab) {
    return '<div class="seg cas" id="cas">' + [['rfis', 'RFIs'], ['asis', 'ASIs'], ['cos', 'COs']].map(function (c) {
      return '<button data-cat="' + c[0] + '" class="' + (c[0] === tab ? 'on' : '') + '">' + c[1] + ' <small>' + (b[c[0]] || []).length + '</small></button>';
    }).join('') + '</div>';
  }
  function filtersHtml(n, b, tab) {
    if (tab === 'sheets') {
      var sh = b.sheets || [], dsel = S.d[n] || '', wf = S.wf[n] || '', who = S.who[n], ds = [];
      sh.forEach(function (s) { if (ds.indexOf(s.d) < 0) ds.push(s.d); });
      var rev = sh.filter(function (s) { return s.src; }).length, cnt = function (d) { return sh.filter(function (s) { return s.d === d; }).length; };
      var h = '<div class="hscroll fchips" id="disc"><button data-d="" class="' + (!dsel ? 'on' : '') + '">All <small>' + sh.length + '</small></button>' +
(rev ? '<button data-d="*rev" class="' + (dsel === '*rev' ? 'on' : '') + '">Revised <small>' + rev + '</small></button>' : '') +
        ['RFI', 'ASI', 'ADD'].map(function (k) { var c = sh.filter(function (s) { return revKind(s.src) === k; }).length; return c ? '<button data-d="*' + k + '" class="k' + k + (dsel === '*' + k ? ' on' : '') + '">' + (k === 'ADD' ? 'Addenda' : k + 's') + ' <small>' + c + '</small></button>' : ''; }).join('') +
        (dsel && dsel.charAt(0) !== '*' ? '<button data-d="' + esc(dsel) + '" class="on">' + esc(dsel) + ' <small>' + cnt(dsel) + '</small></button>' : '') + '</div>';
      // progress only where the discipline pages track it
      if (sh.some(function (s) { return s.pct != null; }) || who) {
        // progress as one segmented control that always fits; the person filter (from someone's card) sits above it
        var W = [['', 'All'], ['none', 'To do'], ['prog', 'In progress'], ['done', 'Done']];
        if (who) h += '<div class="whoc"><button data-who="1" class="who">' + esc(who.name + (who.r === 'rv' ? ' · reviewing' : ' · drawing')) + ' <b>&#10005;</b></button></div>';
        h += '<div class="seg sm" id="wf">' + W.map(function (w) { return '<button data-wf="' + w[0] + '" class="' + (wf === w[0] ? 'on' : '') + '">' + w[1] + '</button>'; }).join('') + '</div>';
      }
      return h;
    }
    if (tab === 'asis' || tab === 'cos') return '';
    if (tab === 'rfis') {
      var f = S.f[n + 'rfis'] || 'all', st = rfiStats(b.rfis || []);
      return '<div class="seg" id="seg"><button data-f="all" class="' + (f === 'all' ? 'on' : '') + '">All <small>' + st.total + '</small></button><button data-f="wait" class="' + (f === 'wait' ? 'on' : '') + '">Waiting <small>' + st.waiting + '</small></button><button data-f="done" class="' + (f === 'done' ? 'on' : '') + '">Answered <small>' + st.answered + '</small></button></div>';
    }
    var pg = tab === 'lib' ? curPage(n, b) : null;
    if (pg) {
      var kinds = [], fk = S.f[n + 'lib:' + pg.key] || '';
      (pg.items || []).forEach(function (x) { if (x.k && kinds.indexOf(x.k) < 0) kinds.push(x.k); });
      if (kinds.length > 1) return '<div class="hscroll fchips" id="lk"><button data-k="" class="' + (!fk ? 'on' : '') + '">All</button>' + kinds.map(function (k) { return '<button data-k="' + esc(k) + '" class="' + (fk === k ? 'on' : '') + '">' + esc(kindLabel(k, pg.label)) + '</button>'; }).join('') + '</div>';
    }
    return '';
  }
  // Redraw the strip after a tap (keeping where each strip was scrolled), then only the rows
  function setFilter(n, fn) {
    fn();
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    var keep = {}; all('#flt .hscroll').forEach(function (el) { keep[el.id] = el.scrollLeft; });
    $('flt').innerHTML = filtersHtml(n, b, S.tab[n] || 'over');
    all('#flt .hscroll').forEach(function (el) { if (keep[el.id] != null) el.scrollLeft = keep[el.id]; });
    bindFilters(n);
    refreshList(n);
    // if the bar is stuck at the top, start the rows right under it
    var s0 = $('stk0'), top = $('top').getBoundingClientRect().bottom;
    if (s0 && s0.getBoundingClientRect().top < top) window.scrollTo(0, window.scrollY + s0.getBoundingClientRect().top - top);
    // Oct 11 (Bradley): picking a filter or a discipline on Drawings goes straight down to those sheets
    var hit = S.tab[n] === 'sheets' && S.d[n] ? $('shs0') : null;
    if (hit) {
      var st = $('stick'), under = st ? st.getBoundingClientRect().height : 0;
      window.scrollTo({ top: Math.max(0, window.scrollY + hit.getBoundingClientRect().top - top - under - 4), behavior: 'smooth' });
    }
  }
  function bindFilters(n) {
    all('#cas [data-cat]').forEach(function (el) { el.onclick = function () { var t = el.getAttribute('data-cat'); if (t !== S.tab[n]) goTab(n, t, null, true); }; });
    all('#seg [data-f]').forEach(function (el) { el.onclick = function () { setFilter(n, function () { S.f[n + 'rfis'] = el.getAttribute('data-f'); }); }; });
    all('#disc [data-d]').forEach(function (el) { el.onclick = function () { setFilter(n, function () { S.d[n] = el.getAttribute('data-d'); }); }; });
    all('#wf [data-wf]').forEach(function (el) { el.onclick = function () { setFilter(n, function () { S.wf[n] = el.getAttribute('data-wf'); }); }; });
    all('#flt [data-who]').forEach(function (el) { el.onclick = function () { setFilter(n, function () { S.who[n] = null; }); }; });
    all('#lk [data-k]').forEach(function (el) { el.onclick = function () { setFilter(n, function () { S.f[n + 'lib:' + S.lib[n]] = el.getAttribute('data-k'); }); }; });
  }
  // the chosen chip in view, moving only the strip (scrollIntoView also moved the page on iOS)
  function showChosen() {
    all('#flt .hscroll').forEach(function (strip) {
      var on = strip.querySelector('.on'); if (!on || on === strip.firstElementChild) return;
      strip.scrollLeft = Math.max(0, on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2);
    });
  }
  function curPage(n, b) { var k = S.lib[n]; return k ? libPages(b, true).filter(function (pg) { return pg.key === k; })[0] || null : null; }
  function libTab(n, b) {
    var pg = curPage(n, b);
    if (pg) return libPage(n, b, pg);
    var q = S.q[n + 'lib'] || '';
    return q.trim() ? libSearch(n, b, q) : libIndex(n, b);
  }
  function underHero() { var w = document.querySelector('.hero'); window.scrollTo(0, w ? Math.max(0, w.offsetHeight - 110) : 0); }
  function openLib(n, key) { S.lib[n] = key; S.tab[n] = 'lib'; renderBrief(n); underHero(); }
  function kindLabel(k, label) { var t = String(k || ''), l = ' · ' + String(label || '').toLowerCase(); return t.toLowerCase().slice(-l.length) === l ? t.slice(0, -l.length) : t; }

  var SEARCH = { lib: 'Search every folder', sheets: 'Sheet number or title', rfis: 'Number, subject or sheet', asis: 'Search ASIs', cos: 'Search change orders' };
  function listHtml(n, b, tab) {
    if (tab === 'sheets') return sheetsTab(n, b);
    if (tab === 'rfis' || tab === 'asis' || tab === 'cos') return caTab(n, b, tab);
    if (tab === 'team') return teamTab(b);
    if (tab === 'docs') return docsTab(b);
    if (tab === 'lib') return libTab(n, b);
    return overview(n, b);
  }
  function goTab(n, t, f, noHist) {
    if (f) S.f[n + t] = f;
    var was = S.tab[n] || 'over';
    if (!noHist && was !== t) { (S.hist[n] = S.hist[n] || []).push(was); if (S.hist[n].length > 30) S.hist[n].shift(); }
    S.tab[n] = t;
    if (t === 'rfis' || t === 'asis' || t === 'cos') S.ca[n] = t;
    closeMore();
    var y = window.scrollY, w = document.querySelector('.hero'), top = w ? Math.max(0, w.offsetHeight - 110) : 0;
    renderBrief(n);
    window.scrollTo(0, Math.min(y, top));
  }
  function bindList(n) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    all('#list [data-id]').forEach(function (el) {
      el.onclick = function (ev) {
        var t = ev && ev.target && ev.target.closest ? ev.target.closest('[data-hx]') : null;
        if (t && el.contains(t)) { ev.stopPropagation(); return showHistory(n, t.getAttribute('data-hx')); }
        openDoc(n, el.getAttribute('data-id'), el);
      };
    });
    all('#list [data-go]').forEach(function (el) { el.onclick = function () { goTab(n, el.getAttribute('data-go'), el.getAttribute('data-f')); }; });
    all('#list [data-ca]').forEach(function (el) { el.onclick = function () { openSheet(n, S.tab[n], Number(el.getAttribute('data-ca'))); }; });
    all('#list .sm').forEach(function (el) { el.addEventListener('toggle', function () { S.open[n + el.getAttribute('data-k')] = el.open; }); });
    all('#list [data-person]').forEach(function (el) { el.onclick = function (e) { e.preventDefault(); openPerson(n, Number(el.getAttribute('data-person'))); }; });
    all('#list [data-wkall]').forEach(function (el) { el.onclick = function () { S.open[el.getAttribute('data-wkall')] = true; var y = window.scrollY; refreshList(n); window.scrollTo(0, y); }; });
    all('#list [data-fold]').forEach(function (el) { el.onclick = function () { openFolder(n); }; });
    all('#list [data-scroll]').forEach(function (el) { el.onclick = function () { var t = $(el.getAttribute('data-scroll')); if (t) window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - $('top').getBoundingClientRect().bottom - 4); }; });
    all('#list [data-more]').forEach(function (el) { el.onclick = function () { S.open['all:' + el.getAttribute('data-more')] = true; var bd = el.previousElementSibling; if (bd) bd.classList.remove('clip'); el.remove(); }; });
    all('#list [data-lp]').forEach(function (el) { el.onclick = function () { openLib(n, el.getAttribute('data-lp')); }; });
    all('#list [data-disc]').forEach(function (el) { el.onclick = function () { var d = el.getAttribute('data-disc'); if (S.tab[n] === 'sheets') return setFilter(n, function () { S.d[n] = S.d[n] === d ? '' : d; }); S.d[n] = d; S.q[n + 'sheets'] = ''; goTab(n, 'sheets'); underHero(); setTimeout(function () { var t = $('shs0'), st = $('stick'); if (t) window.scrollTo(0, Math.max(0, window.scrollY + t.getBoundingClientRect().top - $('top').getBoundingClientRect().bottom - (st ? st.getBoundingClientRect().height : 0) - 4)); }, 60); }; });
    all('#list [data-qs]').forEach(function (el) { el.onclick = function () { S.q[n + 'sheets'] = S.q[n + 'lib']; S.d[n] = ''; goTab(n, 'sheets'); }; });
    all('#list [data-ph]').forEach(function (el) { el.onclick = function () { openPhase(n, Number(el.getAttribute('data-ph'))); }; });
    all('#list [data-fig]').forEach(function (el) { el.onclick = function () { figGo(n, el.getAttribute('data-fig')); }; });
    all('#list [data-kv]').forEach(function (el) { el.onclick = function () { kvGo(n, el.getAttribute('data-kv'), el.getAttribute('data-kvv')); }; });
  }
  // ── Voss Hale 1.1 (Bradley: "tapping on everything to be interactive"): the schedule, the figures and the project facts answer a tap
  function schedSorted(b) { return (b.schedule || []).filter(function (x) { return dt(x.start); }).slice().sort(function (a, c) { return String(a.start).localeCompare(String(c.start)); }); }
  function libKey(b, re) { var pg = libPages(b).filter(function (p) { return re.test(String(p.label || '') + ' ' + String(p.key || '')); })[0]; return pg ? pg.key : null; }
  function scrollToId(id) { var t = $(id); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - $('top').getBoundingClientRect().bottom - 4, behavior: 'smooth' }); }
  function openPhase(n, i) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    var sch = schedSorted(b), x = sch[i]; if (!x) return;
    var t = new Date(), t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate()), s = dt(x.start), e = dt(x.end), ph = x.kind === 'phase' && e;
    var facts = [], tone = 'b', status = '';
    if (ph) {
      var len = Math.max(1, days(s, e)), done = Math.max(0, Math.min(len, days(s, t0)));
      status = x.status || (e < t0 ? 'Complete' : s > t0 ? 'Upcoming' : 'In Progress'); tone = status === 'Complete' ? 'g' : status === 'In Progress' ? 'a' : 'b';
      facts.push(['Starts', day(x.start, true)], ['Ends', day(x.end, true)], ['Length', len >= 21 ? Math.round(len / 7) + ' weeks' : plural(len, 'day')]);
    } else {
      status = s < t0 ? 'Passed' : 'Coming up'; tone = s < t0 ? 'g' : 'b';
      facts.push(['Date', day(x.start, true)], [s < t0 ? 'Was' : 'In', s < t0 ? ageText(days(s, t0)) + ' ago' : plural(days(t0, s), 'day')]);
    }
    var h = ['<div class="grab"></div><div class="shd"><span class="tile ' + tone + '">' + esc(ph ? phaseAbbr(x.name) : '\u25C6') + '</span><span class="kind">' + (ph ? 'Phase' : 'Milestone') + '</span><span class="st ' + tone + '">' + esc(status) + '</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div>'];
    h.push('<h2>' + esc(x.name) + '</h2>');
    h.push('<div class="facts">' + facts.map(function (f) { return '<div><span>' + esc(f[0]) + '</span><b>' + esc(f[1]) + '</b></div>'; }).join('') + '</div>');
    if (ph && status === 'In Progress') {
      var left = days(t0, e), pc = Math.round(done * 100 / len);
      h.push('<div class="shl">Time used</div><div class="card" style="padding:12px 14px"><div class="ml" style="display:flex;justify-content:space-between;font-size:14px"><span>Day ' + done + ' of ' + len + '</span><b>' + plural(left, 'day') + ' left</b></div>' + bar(pc, pc > 85 ? 'var(--amber)' : 'var(--blue)') + '</div>');
    } else if (ph && status === 'Upcoming') h.push('<p class="hint">Starts in ' + esc(plural(days(t0, s), 'day')) + '.</p>');
    else if (ph) h.push('<p class="hint">Finished ' + esc(ageText(Math.max(0, days(e, t0)))) + ' ago.</p>');
    var inside = ph ? sch.filter(function (y) { var d = dt(y.start); return y !== x && y.kind !== 'phase' && d >= s && d <= e; }) : [];
    if (inside.length) h.push('<div class="shl">Milestones in this phase</div><div class="card">' + inside.map(function (y) { return '<div class="kv"><div class="k">' + esc(day(y.start, true)) + '</div><div class="v">' + esc(y.name) + '</div></div>'; }).join('') + '</div>');
    var go = [], sk = libKey(b, /schedule/i), ab = phaseAbbr(x.name);
    if ((ab === 'CA' || ab === 'CO') && (b.rfis || []).length) go.push(['rfis', 'RFIs', rfiStats(b.rfis).waiting ? plural(rfiStats(b.rfis).waiting, 'RFI') + ' waiting' : 'All answered']);
    if ((ab === 'CD' || ab === 'DD' || ab === 'SD' || ab === 'BP') && (b.sheets || []).length) go.push(['sheets', 'Closeout set', plural(b.sheets.length, 'sheet')]);
    if (sk) go.push(['lp:' + sk, 'Project schedule', 'The schedule in the project folder']);
    if (go.length) h.push('<div class="card" style="margin-top:12px">' + go.map(function (g) { return '<button class="row" data-pgo="' + esc(g[0]) + '"><span class="ico">' + svg(g[0].indexOf('lp:') ? g[0] : 'docs') + '</span><span class="tx"><b>' + esc(g[1]) + '</b><span>' + esc(g[2]) + '</span></span><span class="ch"></span></button>'; }).join('') + '</div>');
    h.push('<div class="pager"><button id="php"' + (i ? '' : ' disabled') + '>&#8249; Earlier</button><span>' + (i + 1) + ' of ' + sch.length + '</span><button id="phn"' + (i < sch.length - 1 ? '' : ' disabled') + '>Later &#8250;</button></div>');
    var was = $('sheet').classList.contains('open');
    showPanel(h.join(''));
    SH.phase = { n: n, i: i, max: sch.length };
    if (was) { var c = $('sheetc'); c.classList.remove('in-l', 'in-r'); void c.offsetWidth; c.classList.add(openPhase.dir > 0 ? 'in-r' : 'in-l'); }
    $('mx').onclick = closeSheet;
    $('php').onclick = function () { openPhase.dir = -1; openPhase(n, i - 1); };
    $('phn').onclick = function () { openPhase.dir = 1; openPhase(n, i + 1); };
    all('#sheetc [data-pgo]').forEach(function (el) { el.onclick = function () { var g = el.getAttribute('data-pgo'); closeSheet(); if (g.indexOf('lp:') === 0) openLib(n, g.slice(3)); else goTab(n, g, g === 'rfis' ? 'wait' : null); underHero(); }; });
  }
  function figGo(n, label) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    var l = String(label || ''), k = null;
    if (/owed|invoice|fee|billed|paid|receiv/i.test(l)) k = libKey(b, /fee|invoice|billing/i);
    else if (/contract|construction cost|agreement/i.test(l)) k = libKey(b, /contract|agreement/i);
    if (k) { openLib(n, k); underHero(); return; }
    if (/area|sf|square|size|stor|floor|unit|key|room/i.test(l)) { scrollToId('pinfo'); return; }
    if (/date|time|complet|schedule|phase/i.test(l)) { scrollToId('sched'); return; }
    if ((b.docs || []).length) { goTab(n, 'docs'); underHero(); return; }
    scrollToId('pinfo');
  }
  function kvGo(n, label, value) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    var l = String(label || '');
    if (/client|owner/i.test(l)) {
      var i = -1; (b.team || []).forEach(function (m, j) { if (i < 0 && m.company && !own(m) && String(value || '').toLowerCase().indexOf(String(m.company).toLowerCase().split(',')[0]) >= 0) i = j; });
      if (i < 0) (b.team || []).forEach(function (m, j) { if (i < 0 && m.company && !own(m)) i = j; });
      if (i >= 0) { openPerson(n, i); return; }
    }
    if (/start|end|date|complet|substantial|phase|schedule|ntp/i.test(l)) { scrollToId('sched'); return; }
    if (/architect of record|architect|firm/i.test(l) && (b.team || []).length) { goTab(n, 'team'); underHero(); return; }
    try { navigator.clipboard.writeText(String(value || '')).then(function () { toast('Copied ' + l.toLowerCase()); }, function () { toast(l + ': ' + value); }); } catch (e) { toast(l + ': ' + value); }
  }
  function refreshList(n) {
    var r = S.brief[n]; if (!r || !r.brief) return;
    $('list').innerHTML = listHtml(n, r.brief, S.tab[n] || 'over');
    bindList(n);
  }

  function renderBrief(n) {
    var r = S.brief[n];
    var p = (S.list || []).filter(function (x) { return x.number === n; })[0] || {};
    setTop(n);
    if (!r || r.error) paintBar(null);
    if (!r) { $('app').innerHTML = hero('<span class="pill">' + esc(n) + '</span><h1>' + esc(shortName(p.name || '')) + '</h1><p>Loading&hellip;</p>', true, false, false, p.cover) + '<div class="wrap">' + skeleton(3) + '</div>'; return; }
    if (r.error) { $('app').innerHTML = hero('<span class="pill">' + esc(n) + '</span><h1>' + esc(shortName(p.name || '')) + '</h1>', true, false, false, p.cover) + '<div class="wrap"><div class="msg">' + esc(r.error) + (r.net ? '<p style="margin:14px 0 0"><button class="primary" id="retry" type="button">Try again</button></p>' : '') + '</div></div>'; if ($('retry')) $('retry').onclick = function () { RETRY.n = 0; S.brief[n] = null; renderBrief(n); loadBrief(n); }; return; }
    var b = r.brief, pr = b.project || {}, tabs = tabsFor(b), tab = S.tab[n] || 'over';
    if (!tabs.some(function (t) { return t[0] === tab; })) tab = S.tab[n] = 'over';
    var fo = folderOf(n);
    // Oct 11 concept (Bradley: "the project on top takes up too much space"): a slim header - photo, name, number and phase - not a 230 pt photo
    var phN = curPhase(b).name || pr.phase || '';
    var h = ['<section class="phead"><span class="phth"' + picSty(r.cover || p.cover || p.coverThumb) + '></span><div class="phtx"><h1>' + esc(shortName(pr.name)) + '</h1><p><i class="pnum">' + esc(pr.number || n) + '</i>' + esc([phN, r.role].filter(Boolean).map(function (x) { return ' · ' + x; }).join('')) + '</p>' +
      (fo ? '<button class="fstat" id="fstat" type="button" aria-label="Project folder size"><span>' + fstatHtml(fo) + '</span></button>' : '') + '</div><button class="hrf" id="refresh" type="button" aria-label="Refresh">&#8635;</button></section>'];
    var cnt = (tabs.filter(function (t) { return t[0] === tab; })[0] || [])[2];
    var lp = tab === 'lib' ? curPage(n, b) : null, qk = lp ? 'lib:' + lp.key : tab;
    if (tab === 'lib' && S.lib[n] && !lp) S.lib[n] = null;
    if (lp) h.push('<div class="wrap"><button class="crumb" id="libback">&#8249; Library</button><div class="ptitle"><h2>' + esc(lp.label) + '</h2><span>' + (lp.restricted ? 'PM &amp; Principal · ' : '') + plural(lp.count, 'file') + '</span></div>');
    else if (tab === 'over') h.push('<div class="wrap">');
    else h.push('<div class="wrap"><div class="ptitle"><h2>' + esc(CATAB[tab] ? 'Construction admin' : TITLE[tab]) + '</h2>' + (tab === 'lib' ? '<span>Same folders as the desktop app</span>' : '') + (tab === 'sheets' ? '<span>' + (b.sheets || []).length + ' current</span>' : tab === 'rfis' ? '<span>' + (cnt ? cnt + ' RFIs waiting' : (b.rfis || []).length ? 'RFIs all answered' : 'No RFIs yet') + '</span>' : tab === 'asis' ? '<span>' + plural((b.asis || []).length, 'ASI') + '</span>' : tab === 'cos' ? '<span>' + plural((b.cos || []).length, 'change order') + '</span>' : tab === 'over' && (curPhase(b).name || pr.phase) ? '<span>' + esc(curPhase(b).name || pr.phase) + '</span>' : '') + '</div>');
    var ph = lp ? 'Search ' + lp.label : SEARCH[tab];
    var flt = filtersHtml(n, b, tab);
    // the search and the filters stay at the top while the rows scroll (stk0 marks where the bar starts)
    if (ph || flt) h.push('<i id="stk0"></i><div class="stick" id="stick">');
    if (CATAB[tab]) h.push(caSwitch(b, tab));
    if (ph) h.push('<div class="search"><svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 0 1 5.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg><input id="q" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="' + esc(ph) + '" value="' + esc(S.q[n + qk] || '') + '"><button class="x" id="qx" type="button" aria-label="Clear"' + (S.q[n + qk] ? '' : ' hidden') + '>&#10005;</button></div>');
    if (ph || flt) h.push('<div id="flt">' + flt + '</div></div>');
    h.push('<div id="list" class="list">' + listHtml(n, b, tab) + '</div>');
    h.push('<div class="foot">From Record · updated ' + esc(ago(b.generatedAt)) + '</div></div>');
    $('app').innerHTML = h.join('');
    paintBar(n, tabs, tab);
    var qi = $('q');
    if (qi) {
      qi.addEventListener('input', function () { S.q[n + qk] = qi.value; $('qx').hidden = !qi.value; refreshList(n); });
      qi.addEventListener('keydown', function (e) { if (e.key === 'Enter') qi.blur(); });
      $('qx').onclick = function () { qi.value = ''; S.q[n + qk] = ''; $('qx').hidden = true; refreshList(n); };
    }
    if ($('fstat')) $('fstat').onclick = function () { openFolder(n); };
    $('refresh').onclick = function () { var el = $('refresh'); el.classList.add('spin1'); refreshNow().then(function () { el.classList.remove('spin1'); }); };
    if ($('libback')) $('libback').onclick = function () { S.lib[n] = null; renderBrief(n); underHero(); };
    bindFilters(n);
    showChosen();
    bindList(n);
    var wk = $('week');
    if (S.goTo && S.goTo.n === n && $(S.goTo.id)) { var gid = S.goTo.id; S.goTo = null; setTimeout(function () { var t = $(gid); if (t) window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - $('top').getBoundingClientRect().bottom - 6); }, 60); }
    if (S.goWeek === n && wk) { S.goWeek = null; setTimeout(function () { window.scrollTo(0, wk.getBoundingClientRect().top + window.scrollY - $('top').getBoundingClientRect().bottom - 6); }, 30); }
  }

  // ── Bottom tab bar, as on Studio's phone app: four pages, then More
  function paintBar(n, tabs, tab) {
    var bar = $('tabbar');
    if (!n || !tabs) { bar.hidden = true; document.body.classList.remove('hasbar'); return; }
    // Bradley 2026-10-02: five fixed buttons on every project, in his order of importance -
    //   Overview · Drawings (the closeout set: every discipline's current sheet) · CA (construction admin: RFIs, ASIs and change orders on one page) · Team · More (the sidebar, Library search)
    var CA = ['rfis', 'asis', 'cos'], b = S.brief[n] && S.brief[n].brief || {};
    var waitN = rfiStats(b.rfis || []).waiting, inCa = CA.indexOf(tab) >= 0;
    // Oct 11 (Bradley): Overview · Team · Drawings · CA · More
    var main = [['over', 'Overview', 'over'], ['team', 'Team', 'team'], ['sheets', 'Drawings', 'sheets'], ['ca', 'CA', 'rfis']];
    var rest = tabs.filter(function (t) { return t[0] !== 'over' && t[0] !== 'sheets' && t[0] !== 'team' && CA.indexOf(t[0]) < 0; }), inMore = rest.some(function (t) { return t[0] === tab; });
    bar.innerHTML = main.map(function (t) {
      var on = t[0] === 'ca' ? inCa : t[0] === tab;
      return '<button data-t="' + t[0] + '" class="' + (on ? 'on' : '') + '">' + svg(t[2]) + (t[0] === 'ca' && waitN ? '<i class="badge">' + waitN + '</i>' : '') + '<span>' + esc(t[1]) + '</span></button>';
    }).join('') + '<button data-t="more" class="' + (inMore ? 'on' : '') + '">' + svg('more') + '<span>' + esc(inMore ? ({ docs: 'Docs', team: 'Team' }[tab] || TITLE[tab]) : 'More') + '</span></button>';
    bar.hidden = false; document.body.classList.add('hasbar');
    all('#tabbar [data-t]').forEach(function (el) {
      el.onclick = function () { var t = el.getAttribute('data-t'); if (t === 'ca') { if (inCa) window.scrollTo({ top: 0, behavior: 'smooth' }); else goTab(n, caPick(n, b)); return; } if (t === 'more') { if (SH && SH.panel && $('sheet').classList.contains('open')) { if (Date.now() - RAISED_AT > 400) closeSheet(); } else openMore(n, rest); } else if (t === 'lib' && S.tab[n] === 'lib' && S.lib[n]) { S.lib[n] = null; renderBrief(n); underHero(); } else if (t === S.tab[n] || (t === 'over' && !S.tab[n])) window.scrollTo({ top: 0, behavior: 'smooth' }); else goTab(n, t); };
    });
  }
  // The CA button opens RFIs, or ASIs / change orders if that is where you last were
  function caPick(n, b) {
    return S.ca[n] || 'rfis';
  }
  function openMore(n, rest) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    // Bradley 2026-10-02: More is the desktop sidebar - every group and page with something in it, each opening its page.
    var R = libRows(n, b), any = false, h = ['<div class="grab"></div><div class="shd"><span class="kind big">More</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div>'];
    h.push('<div class="card"><button class="row" data-go="lib"><span class="ico">' + svg('lib') + '</span><span class="tx"><b>Library</b><span>Search every project folder</span></span><span class="ch"></span></button></div>');
    R.order.forEach(function (g) {
      var rows = R.rows[g]; if (!rows || !rows.length) return;
      any = true;
      h.push('<div class="shl mg"><i class="gi">' + gsvg(g) + '</i>' + esc(g.charAt(0) + g.slice(1).toLowerCase()) + '</div><div class="card">' + rows.map(libRowHtml).join('') + '</div>');
    });
    if (!any) {
      var cnt = { asis: (b.asis || []).length, cos: (b.cos || []).length, docs: (b.docs || []).length, team: (b.team || []).length };
      h.push('<div class="card">');
      rest.forEach(function (t) { if (t[0] === 'lib') return; h.push('<button class="row" data-t="' + t[0] + '"><span class="ico">' + svg(t[0]) + '</span><span class="tx"><b>' + esc(t[1]) + '</b></span><span class="cnt">' + (cnt[t[0]] || '') + '</span><span class="ch"></span></button>'); });
      h.push('</div>');
    }
    h.push('<div class="shl mg">This app</div><div class="card"><button class="row" data-a="home"><span class="ico">' + svg('over') + '</span><span class="tx"><b>All my projects</b></span><span class="ch"></span></button>' +
      '<button class="row" data-a="add"><span class="ico add">+</span><span class="tx"><b>Add a project</b><span>Ask the office PC to summarize another of your projects</span></span><span class="ch"></span></button>' +
      '<button class="row" data-a="refresh"><span class="ico">&#8635;</span><span class="tx"><b>Refresh</b><span>Updated ' + esc(ago(b.generatedAt)) + '</span></span></button>' +
      '<button class="row out" id="mrm"><span class="ico rm">&#8722;</span><span class="tx"><b>Remove from my list</b><span>Add it back any time with Add a project</span></span></button></div>');
    showPanel(h.join(''));
    var rmArmed = false;
    $('mrm').onclick = function () {
      if (!rmArmed) { rmArmed = true; $('mrm').querySelector('b').textContent = 'Tap again to remove'; return; }
      closeSheet();
      removeProject(n, function () { location.hash = ''; });
    };
    $('mx').onclick = closeSheet;
    all('#sheetc [data-t]').forEach(function (el) { el.onclick = function () { closeSheet(); goTab(n, el.getAttribute('data-t')); }; });
    all('#sheetc [data-lp]').forEach(function (el) { el.onclick = function () { closeSheet(); openLib(n, el.getAttribute('data-lp')); window.scrollTo(0, 0); }; });
    all('#sheetc [data-disc]').forEach(function (el) { el.onclick = function () { closeSheet(); S.d[n] = el.getAttribute('data-disc'); S.q[n + 'sheets'] = ''; goTab(n, 'sheets'); underHero(); }; });
    all('#sheetc [data-go]').forEach(function (el) { el.onclick = function () { closeSheet(); goTab(n, el.getAttribute('data-go')); }; });
    all('#sheetc [data-a]').forEach(function (el) {
      el.onclick = function () { var a = el.getAttribute('data-a'); closeSheet(); if (a === 'home') location.hash = ''; else if (a === 'add') openAdd(); else refreshNow(); };
    });
  }
  function closeMore() { if (SH && SH.panel) closeSheet(); }

  // ── Project folder size, as on the desktop info bar: "6,512 files · 14.2 GB". Tap for where the space goes.
  var KCOL = { 'PDFs': 'var(--red)', 'CAD & BIM': 'var(--blue)', 'Images & video': 'var(--green)', 'Office & email': 'var(--amber)' };
  function folderOf(n) { var r = n && S.brief[n]; return r && r.brief && r.brief.folder && r.brief.folder.files ? r.brief.folder : null; }
  // "1,244 files · 270 folders · 11.5 MB", as the desktop strip (Bradley 2026-10-23: helps with marketing).
  function fstatText(f) { return count(f.files) + ' files' + (f.folders ? ' · ' + count(f.folders) + ' folders' : '') + ' · ' + bigSize(f.bytes); }
  // Header form: the folders part drops first on the narrowest phones (pd.css .fsd).
  function fstatHtml(f) { return esc(count(f.files) + ' files') + (f.folders ? '<span class="fsd">' + esc(' · ' + count(f.folders) + ' folders') + '</span>' : '') + esc(' · ' + bigSize(f.bytes)); }
  function openFolder(n) {
    var f = folderOf(n); if (!f) return;
    var kinds = (f.kinds || []).filter(function (k) { return k.b > 0; }), tot = Math.max(1, f.bytes), top = f.top || [], big = top.length ? Math.max(1, top[0].b) : 1;
    var h = ['<div class="grab"></div><div class="shd"><span class="kind big">Project folder</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div>'];
    h.push('<div class="facts fs3"><div><span>Files</span><b>' + count(f.files) + '</b></div><div><span>Folders</span><b>' + count(f.folders) + '</b></div><div><span>On the drive</span><b>' + bigSize(f.bytes) + '</b></div></div>');
    if (kinds.length) {
      h.push('<div class="kbar">' + kinds.map(function (k) { return '<i data-sty="flex:' + Math.max(1, Math.round(k.b * 1000 / tot)) + ';background:' + (KCOL[k.n] || 'var(--t3)') + '"></i>'; }).join('') + '</div>');
      h.push('<div class="klg">' + (f.kinds || []).map(function (k) { return '<span><i data-sty="background:' + (KCOL[k.n] || 'var(--t3)') + '"></i>' + esc(k.n) + ' <em>' + esc(bigSize(k.b)) + '</em></span>'; }).join('') + '</div>');
    }
    if (top.length) {
      h.push('<div class="shl">Largest folders</div><div class="card fbars">' + top.map(function (t) {
        return '<div class="fb"><div class="fbt"><b>' + esc(t.n) + '</b><span>' + esc(bigSize(t.b) + ' · ' + count(t.f)) + '</span></div><div class="fbb"><i data-sty="width:' + Math.max(1.5, t.b * 100 / big).toFixed(1) + '%"></i></div></div>';
      }).join('') + (f.more ? '<div class="fb more">+ ' + f.more + ' more folders</div>' : '') + '</div>');
    }
    h.push('<p class="hint">From the office PC’s last read of the project folder' + (f.scannedAt ? ' (' + esc(ago(f.scannedAt)) + ')' : '') + '. Folders are counted when they hold files; temp and lock files are left out.</p>');
    showPanel(h.join(''));
    $('mx').onclick = closeSheet;
  }

  // ── A person on the team: call, message, email, Teams, and the sheets they review or draw.
  var PI = {
    call: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/>',
    text: '<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2z"/>',
    mail: '<path d="M4 5h16c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V7c0-1.1.9-2 2-2zm8 7 8-5H4z"/>',
    teams: '<path d="M14 7h7a1 1 0 0 1 1 1v6a4 4 0 0 1-4 4h-1M3 6h10v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM6 9.5h4M8 9.5V16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18" cy="4" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  };
  function personInitials(b, m) {
    if (m.initials) return String(m.initials).toUpperCase();
    var pe = b.people || {}, k = Object.keys(pe).filter(function (i) { return String(pe[i]).toLowerCase() === String(m.name || '').toLowerCase(); })[0];
    return k || '';
  }
  function openPerson(n, i) {
    var b = S.brief[n] && S.brief[n].brief, m = b && (b.team || [])[i]; if (!m) return;
    var tel = String(m.phone || '').replace(/[^\d+]/g, ''), mail = String(m.email || '').trim(), ini = personInitials(b, m);
    // Teams chat: same Microsoft 365 organization as the person signed in (the domain of their own e-mail; this
    // was hard-coded to the A2H domain, so Voss Hale and WHA never had a Teams button). Unknown: the firm's own staff.
    var myDom = (/@([^@\s]+)$/.exec(String((ME && ME.email) || '').trim()) || [])[1], dom = (/@([^@\s]+)$/.exec(mail) || [])[1];
    var teams = !!dom && (myDom ? dom.toLowerCase() === myDom.toLowerCase() : own(m));
    // Initials can be shared (BF: Bradley French, Bethany Fritz); the sheets are theirs only when the summary names them.
    var named = (b.people || {})[ini], mine = ini && (!named || String(named).toLowerCase() === String(m.name || '').toLowerCase());
    var rv = mine ? (b.sheets || []).filter(function (s) { return s.rv === ini; }) : [], dr = mine ? (b.sheets || []).filter(function (s) { return s.as === ini; }) : [];
    function act(k, label, href, ext) { return href ? '<a class="pa" ' + (ext ? 'href="#" data-ext="' + esc(href) + '"' : 'href="' + esc(href) + '"') + '><span>' + '<svg viewBox="0 0 24 24">' + PI[k] + '</svg></span>' + label + '</a>' : '<span class="pa off"><span><svg viewBox="0 0 24 24">' + PI[k] + '</svg></span>' + label + '</span>'; }
    var h = ['<div class="grab"></div><div class="shd"><span class="kind">' + esc(m.company || 'Team') + '</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div>'];
    h.push('<div class="pers"><span class="av xl' + (own(m) ? '' : ' o') + '">' + esc(avIni(m) || ini) + '</span><h2>' + esc(m.name) + '</h2><p>' + esc(m.title || m.role || '') + '</p>' +
      (m.discipline || m.office ? '<p class="sub">' + esc([m.discipline, m.office].filter(Boolean).join(' · ')) + '</p>' : '') + '</div>');
    h.push('<div class="pacts">' + act('call', 'Call', tel ? 'tel:' + tel : '') + act('text', 'Message', tel ? 'sms:' + tel : '') + act('mail', 'Email', mail ? 'mailto:' + mail : '') + act('teams', 'Teams', teams ? 'https://teams.microsoft.com/l/chat/0/0?users=' + encodeURIComponent(mail) : '', true) + '</div>');
    var rows = [];
    if (m.role) rows.push('<div class="kv"><div class="k">On this project</div><div class="v">' + esc(m.role) + '</div></div>');
    if (tel) rows.push('<a class="kv lk" href="tel:' + esc(tel) + '"><div class="k">Phone</div><div class="v">' + esc(m.phone) + '</div><span class="ch"></span></a>');
    if (mail) rows.push('<a class="kv lk" href="mailto:' + esc(mail) + '"><div class="k">Email</div><div class="v">' + esc(mail) + '</div><span class="ch"></span></a>');
    if (rows.length) h.push('<div class="card">' + rows.join('') + '</div>');
    if (rv.length || dr.length) {
      h.push('<div class="shl">On the drawings' + (ini !== avIni(m) ? ' as ' + esc(ini) : '') + '</div><div class="card">');
      if (rv.length) h.push('<button class="row" data-pw="rv"><span class="ico">' + svg('sheets') + '</span><span class="tx"><b>Reviewing ' + plural(rv.length, 'sheet') + '</b><span>' + esc(workLine(rv)) + '</span></span><span class="ch"></span></button>');
      if (dr.length) h.push('<button class="row" data-pw="as"><span class="ico">' + svg('asis') + '</span><span class="tx"><b>Drawing ' + plural(dr.length, 'sheet') + '</b><span>' + esc(workLine(dr)) + '</span></span><span class="ch"></span></button>');
      h.push('</div>');
    }
    showPanel(h.join(''));
    $('mx').onclick = closeSheet;
    all('#sheetc [data-pw]').forEach(function (el) { el.onclick = function () { closeSheet(); S.who[n] = { i: ini, r: el.getAttribute('data-pw'), name: m.name }; S.d[n] = ''; S.wf[n] = ''; goTab(n, 'sheets'); underHero(); }; });
  }
  function workLine(rows) {
    var done = rows.filter(function (s) { return s.pct === 100; }).length, ds = [];
    rows.forEach(function (s) { if (ds.indexOf(s.d) < 0) ds.push(s.d); });
    return (ds.length > 2 ? ds.slice(0, 2).join(', ') + ' +' + (ds.length - 2) : ds.join(', ')) + ' · ' + (done === rows.length ? 'all done' : done + ' of ' + rows.length + ' done');
  }

  // ── Top bar: Search, notifications, your account (Studio's phone top bar)
  var ME = null, ALERTS = [];
  function seen() { try { return JSON.parse(ls('pd_seen') || '[]'); } catch (e) { return []; } }
  function paintMe() {
    $('srch').hidden = $('bell').hidden = $('meb').hidden = !IN;
    var m = ME || {}, st = m.status || {};
    $('meini').textContent = m.initials || initials(m.name || S.me) || '·';
    $('medot').className = 'sd ' + (!m.status ? 'none' : st.state === 'out' ? 'out' : st.kind === 'remote' || st.kind === 'site' ? 'away' : 'in');
    $('meb').title = m.name ? m.name + (st.label ? ' · ' + st.label : '') : '';
    // The number by the bell (Oct 2026, Bradley: notifications are "files uploaded in the last week or team
    // info"): one line per project with new files you have not opened the bell on yet (a file added after you
    // looked brings that project back), plus team news. RFIs waiting, change orders and warnings stay on the
    // home screen's Needs you, not the bell.
    var s = seen(), nNew = bellItems().filter(function (a) { return s.indexOf(a.id) < 0; }).length;
    $('nbc').hidden = !nNew; $('nbc').textContent = nNew > 99 ? '99+' : String(nNew);
  }
  var FILE_K = /^(docs:|rfi-new|rfi-ans|asi|sheets)/;
  function bellItems() {
    var by = {}, out = [];
    ALERTS.forEach(function (a) {
      if (a.kind === 'team' || a.kind === 'team-out') { out.push(a); return; }
      if (!FILE_K.test(a.kind)) return;
      var g = by[a.n];
      if (!g) { g = by[a.n] = { n: a.n, name: a.name, kind: 'files', at: null, files: [], parts: [], go: 'week', f: '', src: a }; out.push(g); }
      var seenId = {};
      g.files.forEach(function (x) { seenId[x.id] = 1; });
      (a.files || []).forEach(function (x) { if (!seenId[x.id]) { g.files.push(x); seenId[x.id] = 1; } });
      var k = /^docs:/.test(a.kind) ? a.kind.slice(5) : a.kind === 'asi' ? 'ASIs' : a.kind === 'sheets' ? 'Revised sheets' : 'RFIs';
      var c = (a.files || []).length || Number((/(\d+)/.exec(a.t) || [0, 1])[1]);
      var hit = g.parts.filter(function (p) { return p.k === k; })[0];
      if (hit) hit.c += c; else g.parts.push({ k: k, c: c });
      if (a.at && (!g.at || a.at > g.at)) g.at = a.at;
    });
    out.forEach(function (g) {
      if (g.kind !== 'files') return;
      // newest file first, and the line's time is its newest file's (it read "4 days ago" over a file from today)
      g.files.sort(function (x, y) { return (y.d ? Date.parse(y.d) : 0) - (x.d ? Date.parse(x.d) : 0); });
      if (g.files[0] && g.files[0].d && (!g.at || Date.parse(g.files[0].d) > Date.parse(g.at))) g.at = new Date(Date.parse(g.files[0].d)).toISOString();
      var nf = g.files.length || g.parts.reduce(function (t, p) { return t + p.c; }, 0);
      g.id = g.n + '|files|' + (g.at || '');
      g.t = nf + ' new file' + (nf === 1 ? '' : 's') + ' this week';
      g.s = g.parts.map(function (p) { return p.k + ' ' + p.c; }).join(' · ');
    });
    // team news first (who joined, who is out soon), then files, newest first
    var tm = function (a) { return a.kind === 'files' ? 1 : 0; };
    out.sort(function (a, c) { return tm(a) - tm(c) || (c.at ? Date.parse(c.at) : 0) - (a.at ? Date.parse(a.at) : 0); });
    // the six projects with the newest files; the rest of the week is on the home screen's This week
    var nf = 0;
    return out.filter(function (a) { return a.kind !== 'files' || ++nf <= 6; });
  }
  function seenFiles() { try { return JSON.parse(ls('pd_seenf') || '[]'); } catch (e) { return []; } }
  function fileKey(a, x) { return a.n + '|' + x.id + '|' + (x.d || ''); }
  function loadAlerts() { return api('/api/pd/alerts').then(function (j) { ALERTS = j.alerts || []; paintMe(); if (!current() && S.list) refreshHome(); }, function () {}); }
  setInterval(function () { if (!document.hidden && IN) loadAlerts(); }, 300000);

  var AICON = { 'rfi-wait': 'rfis', 'rfi-new': 'rfis', 'rfi-ans': 'rfis', asi: 'asis', co: 'cos', sheets: 'sheets', files: 'docs', team: 'team', 'team-out': 'team' };
  function projName(a) { var p = (S.list || []).filter(function (x) { return x.number === a.n; })[0]; var nm = shortName((p && p.name) || a.name); return (nm.match(/-/g) || []).length >= 2 ? nm.replace(/^.*-\s*/, '') : nm; }
  function openAlerts() {
    var B = bellItems(), s = seen(), fresh = B.filter(function (a) { return s.indexOf(a.id) < 0; }), old = B.filter(function (a) { return s.indexOf(a.id) >= 0; });
    function row(a, i) {
      var tone = /^warn|rfi-wait|co/.test(a.kind) ? ' a' : '';
      var F = (a.files || []).slice(0, 4), more = (a.files || []).length - F.length, docs = false;
      return '<button class="row al" data-al="' + i + '"><span class="ico' + tone + '">' + svg(AICON[a.kind] || (/^docs:Drawings|^docs:Signed/.test(a.kind) ? 'sheets' : /^docs:/.test(a.kind) ? 'docs' : 'over')) + '</span><span class="tx"><em>' + esc(a.n + ' · ' + projName(a)) + '</em><b>' + esc(a.t) + '</b>' + (a.s && !docs ? '<span>' + esc(a.s) + '</span>' : '') + '</span>' + (a.at ? '<span class="ago">' + esc(ago(a.at)) + '</span>' : '') + '</button>' +
        // v3.95: every file added or changed this week, not just the first three names
        (F.length ? '<div class="alf">' + F.map(function (x) {
          var t = EXT[String(x.ext || '').toLowerCase()] || (x.ext ? String(x.ext).replace('.', '').toUpperCase().slice(0, 4) : 'FILE');
          return '<button class="row alfi" data-fn="' + esc(a.n) + '" data-fid="' + esc(x.id) + '"><span class="tile ' + (t === 'PDF' ? 'r' : t === 'XLS' ? 'g' : t === 'DOC' ? 'b' : '') + '">' + esc(t) + '</span><span class="tx"><b>' + esc(clean(x.t)) + '</b><span>' + esc(weekDay(x.d)) + '</span></span></button>';
        }).join('') + (more > 0 ? '<button class="row alfi" data-al="' + i + '"><span class="tx"><span>+' + more + ' more - open the week\u2019s files</span></span></button>' : '') + '</div>' : '');
    }
    var h = ['<div class="grab"></div><div class="shd"><span class="kind big">Notifications</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div>'];
    if (!B.length) h.push('<div class="card"><div class="empty">No new files or team news on your projects this week.</div></div>');
    if (fresh.length) h.push('<div class="shl">New</div><div class="card">' + fresh.map(function (a) { return row(a, B.indexOf(a)); }).join('') + '</div>');
    if (old.length) h.push('<div class="shl">Earlier this week</div><div class="card">' + old.map(function (a) { return row(a, B.indexOf(a)); }).join('') + '</div>');
    showPanel(h.join(''));
    $('mx').onclick = closeSheet;
    ls('pd_seen', JSON.stringify(B.map(function (a) { return a.id; }).concat(s).slice(0, 400)));
    var fk = []; ALERTS.forEach(function (a) { (a.files || []).forEach(function (x) { fk.push(fileKey(a, x)); }); });
    ls('pd_seenf', JSON.stringify(fk.concat(seenFiles().filter(function (k) { return fk.indexOf(k) < 0; })).slice(0, 3000)));
    paintMe();
    all('#sheetc [data-al]').forEach(function (el) {
      el.onclick = function () { closeSheet(); goAlert(B[Number(el.getAttribute('data-al'))]); };
    });
    // a file opens right from the bell (its project's summary is fetched first if it isn't loaded yet)
    all('#sheetc [data-fid]').forEach(function (el) {
      el.onclick = function () {
        var n = el.getAttribute('data-fn'), id = el.getAttribute('data-fid');
        var ready = S.brief[n] && S.brief[n].brief ? Promise.resolve() : loadBrief(n);
        el.classList.add('busy');
        ready.then(function () { el.classList.remove('busy'); openDoc(n, id, null); });
      };
    });
  }
  function goAlert(a) {
    if (!a) return;
    (function () {
        S.tab[a.n] = a.go === 'week' ? 'over' : a.go || 'over'; if (a.f) S.f[a.n + a.go] = a.f;
        if (a.go === 'week') S.goWeek = a.n;
        if (current() === a.n) { renderBrief(a.n); underHero(); } else { S.fromList = !current(); location.hash = 'p=' + encodeURIComponent(a.n); }
    })();
  }

  function openAccount() {
    var m = ME || { name: S.me }, st = m.status || {};
    var h = ['<div class="grab"></div><div class="shd"><span class="kind">Signed in</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div>'];
    h.push('<div class="pers"><span class="av xl">' + esc(m.initials || initials(m.name)) + '</span><h2>' + esc(m.name || 'You') + '</h2>' + (m.title ? '<p>' + esc(m.title) + '</p>' : '') +
      (m.status ? '<p class="sub"><i class="sd inl ' + (st.state === 'out' ? 'out' : st.kind === 'remote' || st.kind === 'site' ? 'away' : 'in') + '"></i>' + esc(st.label) + '</p>' : '') + '</div>');
    h.push('<div class="card"><div class="kv"><div class="k">Account</div><div class="v">' + esc(m.email || 'Voss Hale Microsoft account') + '</div></div><div class="kv"><div class="k">App</div><div class="v">Record · from the office PC</div></div></div>');
    h.push('<div class="card"><button class="row" data-a="refresh"><span class="ico">&#8635;</span><span class="tx"><b>Refresh</b></span></button>' +
      '<button class="row" data-a="add"><span class="ico add">+</span><span class="tx"><b>Add a project</b></span><span class="ch"></span></button>' +
      '<button class="row" data-a="home"><span class="ico">' + svg('over') + '</span><span class="tx"><b>All my projects</b></span><span class="ch"></span></button></div>');
    h.push('<div class="card"><button class="row out" id="signout"><span class="tx"><b>Sign out</b><span>' + (pickerUrl() ? 'Back to \u201cWho is signing in?\u201d' : 'This phone signs in again with your Voss Hale Microsoft account') + '</span></span></button></div>');
    showPanel(h.join(''));
    $('mx').onclick = closeSheet;
    all('#sheetc [data-a]').forEach(function (el) { el.onclick = function () { var a = el.getAttribute('data-a'); closeSheet(); if (a === 'home') location.hash = ''; else if (a === 'add') openAdd(); else refreshNow(); }; });
    var armed = false;
    $('signout').onclick = function () {
      if (!armed) { armed = true; $('signout').querySelector('b').textContent = 'Tap again to sign out'; return; }
      ls('a2h_k', ''); ls('a2h_web_k', ''); ls('pd_seen', ''); ls('pd_seenf', '');
      // Oct 2026: the host turns this phone's own key off too (never the TestFlight demo pass) - at most 1.5 s, then leave
      var left = false;
      function leave() { if (left) return; left = true; var pu = pickerUrl(); if (pu) location.replace(pu); else if (NATIVE) location.href = 'capacitor://localhost/?reset=1'; else location.replace(location.pathname); }
      if (K && /^d_/.test(K)) {
        try {
          var ac = typeof AbortController === 'function' ? new AbortController() : null;
          setTimeout(function () { try { if (ac) ac.abort(); } catch (e) {} leave(); }, 1500);
          fetch('/api/ipc', { method: 'POST', keepalive: true, signal: ac ? ac.signal : undefined, headers: { 'Content-Type': 'application/json', 'x-a2h-device': K }, body: JSON.stringify({ user: U || '', channel: 'devices:revokeSelf', args: [] }) }).then(leave, leave);
        } catch (e) { leave(); }
      } else leave();
    };
  }

  // Search: your projects, and inside the open project its sheets, RFIs, ASIs, change orders, people and library
  function openSearch() {
    showPanel('<div class="grab"></div><div class="shd"><span class="kind big">Search</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div><div class="search"><svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 0 1 5.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg><input id="gq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="' + (current() ? 'Sheets, RFIs, people, files, projects' : 'Project number or name') + '"></div><div id="gr"></div>');
    $('mx').onclick = closeSheet;
    var gq = $('gq'), n = current(), b = n && S.brief[n] && S.brief[n].brief, hits = [];
    function run() {
      var q = gq.value.trim(), h = []; hits = [];
      function grp(title, arr, fn) { if (!arr.length) return; h.push('<div class="shl">' + esc(title) + '</div><div class="card">' + arr.slice(0, 8).map(function (x) { hits.push(x); return fn(x, hits.length - 1); }).join('') + '</div>'); }
      var P = (S.list || []).filter(function (p) { return p.generatedAt && match(q, [p.number, p.name]); });
      if (b && q) {
        grp('Sheets', (b.sheets || []).filter(function (s) { return match(q, [s.n, s.t, s.d]); }).map(function (s) { return { k: 'doc', id: s.id, t: s.n + ' · ' + clean(s.t), s: s.d }; }), hrow);
        ['rfis', 'asis', 'cos'].forEach(function (key) { grp(TITLE[key], (b[key] || []).filter(function (x) { return match(q, [x.n, x.t, x.sh || '']); }).map(function (x) { return { k: 'ca', key: key, n: x.n, t: numLabel(x, '') + ' · ' + clean(x.t), s: x.s || '' }; }), hrow); });
        grp('People', (b.team || []).filter(function (m) { return match(q, [m.name, m.role, m.company]); }).map(function (m) { return { k: 'person', i: b.team.indexOf(m), t: m.name, s: [m.role, m.company].filter(Boolean).join(' · ') }; }), hrow);
        var L = []; libPages(b).forEach(function (pg) { (pg.items || []).forEach(function (x) { if (match(q, [x.t, x.k || ''])) L.push({ k: 'doc', id: x.id, t: clean(x.t), s: pg.label + (x.d ? ' · ' + day(x.d, true) : '') }); }); });
        grp('Files', L, hrow);
      }
      grp(n ? 'Your other projects' : 'Your projects', P.filter(function (p) { return p.number !== n; }).map(function (p) { return { k: 'proj', n: p.number, t: p.number + ' · ' + shortName(p.name), s: p.role }; }), hrow);
      if (q.length >= 2) h.push('<div class="shl">All Voss Hale projects</div><div id="gall">' + (allHits ? '' : skeleton(1)) + '</div>');
      $('gr').innerHTML = h.join('') || (q ? '<div class="card"><div class="empty">Nothing matches.</div></div>' : '<p class="hint">' + (n ? 'Sheets, RFIs, ASIs, change orders, people and files in this project, and every Voss Hale project.' : 'Every Voss Hale project in Studio, as on the desktop.') + '</p>');
      all('#gr [data-h]').forEach(function (el) { el.onclick = function () { go(hits[Number(el.getAttribute('data-h'))], el); }; });
      if (allHits) paintAll();
    }
    var allHits = null, tm = null, seq = 0;
    function paintAll() {
      var el = $('gall'); if (!el) return;
      var ownR = (S.list || []).filter(function (p) { return p.generatedAt; }).map(function (p) { return p.number; });
      var F = allHits.filter(function (p) { return ownR.indexOf(p.number) < 0; });
      el.innerHTML = F.length ? '<div class="card">' + F.map(function (p) { return projRow(p, [p.location, p.mine ? p.role : ''].filter(Boolean).join(' · ')); }).join('') + '</div>' : '<div class="card"><div class="empty">No other project matches.</div></div>';
      bindProjRows('#gall');
    }
    function runAll() {
      var q = gq.value.trim(), my = ++seq; allHits = null; clearTimeout(tm);
      if (q.length < 2) return;
      tm = setTimeout(function () { searchAll(q).then(function (r) { if (my !== seq) return; allHits = r; paintAll(); }, function () {}); }, 220);
    }
    function hrow(x, i) { return '<button class="row" data-h="' + i + '"><span class="tx"><b>' + esc(x.t) + '</b>' + (x.s ? '<span>' + esc(x.s) + '</span>' : '') + '</span><span class="ch"></span></button>'; }
    function go(x, el) {
      if (x.k === 'doc') { if (x.id) openDoc(n, x.id, el); return; }
      closeSheet();
      if (x.k === 'proj') { S.fromList = !current(); location.hash = 'p=' + encodeURIComponent(x.n); return; }
      if (x.k === 'person') { openPerson(n, x.i); return; }
      if (x.k === 'ca') { S.q[n + x.key] = String(x.n); S.f[n + x.key] = 'all'; goTab(n, x.key); underHero(); }
    }
    gq.addEventListener('input', function () { runAll(); run(); });
    gq.addEventListener('keydown', function (e) { if (e.key === 'Enter') gq.blur(); });
    run();
    setTimeout(function () { gq.focus(); }, 250);
  }
  $('srch').onclick = openSearch;
  $('bell').onclick = openAlerts;
  $('meb').onclick = openAccount;

  // ── Add a project: any project this person is on in Studio that has no summary yet.
  // Studio leaves a request for Record on the office PC, which pins the project and summarizes it.
  // Add a project: yours first, and a search of every Voss Hale project in Studio (as the desktop search does).
  // Tap one and it is added; one that is already summarized opens straight away.
  function addProject(num, row) {
    var lab = row && row.querySelector('.addb');
    if (row) { if (row.disabled) return; row.disabled = true; if (lab) lab.textContent = 'Adding…'; }
    return api('/api/pd/request', { n: num }).then(function (r) {
      closeSheet();
      if (r && r.ready) return loadList(true).then(function () { S.fromList = !current(); location.hash = 'p=' + encodeURIComponent(num); });
      S.added = S.added || {}; S.added[num] = 1;
      if (current()) location.hash = ''; else renderList();
      toast('Adding ' + num + '. It opens here in a minute or two.');
      return loadList(true);
    }, function (e) { if (row) { row.disabled = false; if (lab) lab.textContent = 'Add'; } toast(friendlyErr(e), true); });
  }
  function projRow(p, sub) {
    var on = p.ready && p.mine, adding = !p.ready && p.requestedAt && p.mine;
    return '<button class="row addr" type="button" data-n="' + esc(p.number) + '"' + (on ? ' data-open="1"' : '') + '><span class="tile">' + esc(p.number) + '</span><span class="tx"><b>' + esc(shortName(p.name)) + '</b><span>' + esc(sub) + '</span></span>' +
      (on ? '<span class="addb on">Open</span>' : adding ? '<span class="addb on">Adding</span>' : '<span class="addb">Add</span>') + '</button>';
  }
  function bindProjRows(root) {
    all(root + ' .addr').forEach(function (row) {
      row.onclick = function () {
        var num = row.getAttribute('data-n');
        if (row.getAttribute('data-open')) { closeSheet(); S.fromList = !current(); location.hash = 'p=' + encodeURIComponent(num); return; }
        if (/Adding/.test(row.textContent)) { closeSheet(); toast('Still adding ' + num + '.'); return; }
        addProject(num, row);
      };
    });
  }
  function searchAll(q) { return api('/api/pd/search?q=' + encodeURIComponent(q)).then(function (j) { return j.results || []; }); }
  function openAdd() {
    showPanel('<div class="grab"></div><div class="shd"><span class="kind big">Add a project</span><button class="close" id="mx" aria-label="Close">&#10005;</button></div>' +
      '<div class="search"><svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 0 1 5.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg><input id="aq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Any project number, name or city"></div><div class="addl">' + skeleton(2) + '</div>');
    $('mx').onclick = closeSheet;
    var aq = $('aq'), mineL = [], t = null, seq = 0;
    function paint(found) {
      var q = aq.value.trim(), h = [];
      var M = mineL.filter(function (p) { return !p.generatedAt && !p.requestedAt && match(q, [p.number, p.name]); });
      if (!q) h.push('<p class="hint">Search every Voss Hale project in Studio, or tap one you are on. It is added to your phone.</p>');
      if (M.length) h.push('<div class="shl">On your list, no summary yet</div><div class="card">' + M.map(function (p) { return projRow({ number: p.number, name: p.name, mine: true }, p.role); }).join('') + '</div>');
      if (found) {
        var F = found.filter(function (p) { return !M.some(function (m) { return m.number === p.number; }); });
        h.push('<div class="shl">All Voss Hale projects</div>' + (F.length ? '<div class="card">' + F.map(function (p) { return projRow(p, [p.location, p.mine ? p.role : '', p.ready ? 'summarized' : ''].filter(Boolean).join(' · ')); }).join('') + '</div>' : '<div class="card"><div class="empty">No project matches “' + esc(q) + '”.</div></div>'));
      } else if (q.length >= 2) h.push('<div class="shl">All Voss Hale projects</div>' + skeleton(1));
      if (!q && !M.length) h.push('<div class="card"><div class="empty">Search above for any project to put on your list.</div></div>');
      $('sheetc').querySelector('.addl').innerHTML = h.join('');
      bindProjRows('#sheetc .addl');
    }
    function run() {
      var q = aq.value.trim(), my = ++seq; clearTimeout(t); paint(null);
      if (q.length < 2) return;
      t = setTimeout(function () { searchAll(q).then(function (r) { if (my === seq) paint(r); }, function (e) { if (my === seq) toast(friendlyErr(e), true); }); }, 220);
    }
    aq.addEventListener('input', run);
    aq.addEventListener('keydown', function (e) { if (e.key === 'Enter') aq.blur(); });
    api('/api/pd/projects').then(function (j) { S.list = j.projects || []; mineL = S.list; run(); }, function (e) { $('sheetc').querySelector('.addl').innerHTML = '<div class="msg">' + esc(friendlyErr(e)) + '</div>'; });
    setTimeout(function () { aq.focus(); }, 250);
  }

  var RESTORE = null; // where you were before a file opened outside the app
  function loadBrief(n) {
    return api('/api/pd/brief?n=' + encodeURIComponent(n)).then(function (j) { fixSchedule(j && j.brief); feeDocs(j && j.brief); S.brief[n] = j; RETRY.n = 0; return true; }, function (e) { var net = isNetErr(e); if (!S.brief[n] || S.brief[n].error) S.brief[n] = { error: friendlyErr(e, 'Could not load this project.'), net: net }; else toast(friendlyErr(e), true); if (net) retrySoon(); return false; })
      .then(function (ok) { if (current() === n && !$('sheet').classList.contains('open') && !VW.open) { var y = RESTORE ? RESTORE.y : window.scrollY; RESTORE = null; renderBrief(n); window.scrollTo(0, y); } return ok; });
  }
  // Key documents that are fee data (the contract, the newest estimate) only for those who see fees - the host leaves
  // them out too; an older host listed the estimate and then refused to open it.
  function feeDocs(b) {
    if (b && !b.canSeeFees && Array.isArray(b.docs)) b.docs = b.docs.filter(function (d) { return !/contract|estimate/i.test((d && d.kind) || ''); });
  }

  // ── Detail sheet: one RFI / ASI / change order, swipe sideways for the next, down to close
  var SH = null; // { n, key, rows, i }
  var KIND = { rfis: 'RFI', asis: 'ASI', cos: 'Change order' };
  function sheetHtml() {
    var b = S.brief[SH.n].brief, x = SH.rows[SH.i], key = SH.key, isRfi = key === 'rfis';
    var tone = isRfi ? (waiting(x) ? 'a' : 'g') : statusTone(x.s);
    var status = isRfi ? (waiting(x) ? 'Waiting on Voss Hale' : 'Answered') : (x.s || '');
    var facts = [];
    if (isRfi) {
      var r = dt(x.dt), a = dt(x.ans);
      facts.push(['Received', x.dt ? day(x.dt, true) : '—']);
      facts.push(a ? ['Answered', day(x.ans, true)] : ['Waiting', r ? ageText(days(r, new Date())) : '—']);
      if (r && a && days(r, a) >= 0) facts.push(['Turnaround', days(r, a) === 0 ? 'Same day' : ageText(days(r, a))]);
    } else {
      facts.push([key === 'asis' ? 'Issued' : 'Date', x.dt ? day(x.dt, true) : '—']);
      if (typeof x.amt === 'number') facts.push(['Amount', (x.amt > 0 ? '+' : '') + money(x.amt)]);
    }
    var sh = String(x.sh || '').split(/[,;]\s*/).filter(Boolean);
    var known = {}; (b.sheets || []).forEach(function (s) { known[s.n.toUpperCase()] = s; });
    var h = ['<div class="grab"></div><div class="shd"><span class="tile ' + tone + '">' + esc(numLabel(x, key)) + '</span><span class="kind">' + esc(KIND[key]) + '</span>' + (status ? '<span class="st ' + tone + '">' + esc(status) + '</span>' : '') + '<button class="close" id="shx" aria-label="Close">&#10005;</button></div>'];
    h.push('<h2>' + esc(clean(x.t) || x.n) + '</h2>');
    h.push('<div class="facts">' + facts.map(function (f) { return '<div><span>' + esc(f[0]) + '</span><b>' + esc(f[1]) + '</b></div>'; }).join('') + '</div>');
    if (sh.length) {
      h.push('<div class="shl">Sheets</div><div class="shs">' + sh.map(function (s) {
        var k = known[s.toUpperCase()];
        return k ? '<button class="sref" data-id="' + esc(k.id) + '"><b>' + esc(s) + '</b><span>' + esc(clean(k.t)) + '</span></button>' : '<span class="sref"><b>' + esc(s) + '</b></span>';
      }).join('') + '</div>');
    }
    h.push(x.id ? '<button class="primary" id="shopen" data-id="' + esc(x.id) + '">Open ' + esc(isRfi && x.ans ? 'Voss Hale’s answer' : KIND[key] === 'Change order' ? 'change order' : KIND[key]) + '</button>' : '<div class="nodoc">No document on file for this one yet.</div>');
    h.push('<div class="pager"><button id="shp"' + (SH.i ? '' : ' disabled') + '>&#8249; Newer</button><span>' + (SH.i + 1) + ' of ' + SH.rows.length + '</span><button id="shn"' + (SH.i < SH.rows.length - 1 ? '' : ' disabled') + '>Older &#8250;</button></div>');
    return h.join('');
  }
  function paintSheet(dir) {
    var el = $('sheetc');
    el.innerHTML = sheetHtml();
    if (dir) { el.classList.remove('in-l', 'in-r'); void el.offsetWidth; el.classList.add(dir > 0 ? 'in-r' : 'in-l'); }
    $('shx').onclick = closeSheet;
    $('shp').onclick = function () { stepSheet(-1); };
    $('shn').onclick = function () { stepSheet(1); };
    all('#sheetc [data-id]').forEach(function (b) { b.onclick = function () { openDoc(SH.n, b.getAttribute('data-id'), b); }; });
  }
  // a detail sheet, or a schedule phase, has a next / previous one to swipe to
  function sideCan(dx) { if (!SH) return false; if (SH.phase) return dx < 0 ? SH.phase.i < SH.phase.max - 1 : SH.phase.i > 0; return !SH.panel && !!SH.rows && (dx < 0 ? SH.i < SH.rows.length - 1 : SH.i > 0); }
  function stepSheet(d) { if (!SH || SH.panel) return; var j = SH.i + d; if (j < 0 || j >= SH.rows.length) return; SH.i = j; paintSheet(d); }
  function openSheet(n, key, i) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return;
    SH = { n: n, key: key, rows: caRows(n, b, key), i: i };
    if (!SH.rows[i]) return;
    paintSheet(0);
    $('sheet').classList.add('detail');
    raise();
  }
  // Ship test (Oct 2026), accessibility: the sheet is a dialog, so it takes its name from its own heading
  function nameSheet() { var sh = $('sheet'), hd = $('sheetc').querySelector('.shd .kind, h1, h2, h3, b'); sh.setAttribute('aria-label', (hd && hd.textContent.trim().slice(0, 80)) || 'Details'); }
  function showPanel(html) { SH = { panel: true }; $('sheet').classList.remove('detail'); $('sheetc').innerHTML = html; raise(); }
  var LOCK_Y = null;
  function lockPage() { if (LOCK_Y != null) return; LOCK_Y = window.scrollY; document.body.style.top = -LOCK_Y + 'px'; document.body.classList.add('locked'); }
  function unlockPage() { if (LOCK_Y == null) return; var y = LOCK_Y; LOCK_Y = null; document.body.classList.remove('locked'); document.body.style.top = ''; window.scrollTo(0, y); }
  var RAISED_AT = 0; // a tap on the backdrop right after a sheet opens is the same finger tapping twice, not "close"
  function raise() { nameSheet(); $('sheet').scrollTop = 0; $('scrim').classList.add('open'); $('sheet').classList.add('open'); $('sheet').style.transform = ''; RAISED_AT = Date.now(); lockPage(); }
  function closeSheet() {
    var was = $('sheet').classList.contains('open');
    $('scrim').classList.remove('open'); $('sheet').classList.remove('open'); $('sheet').style.transform = '';
    SH = null; if (was && !VW.open) unlockPage();
  }
  // 5-tester round: a double tap on More landed its second tap on the row that slid in under the finger
  // (opening a random page). Taps inside a sheet in its first 400 ms are the same finger, not a choice.
  document.addEventListener('click', function (e) {
    var c = document.getElementById('sheetc');
    if (c && c.contains(e.target) && Date.now() - RAISED_AT < 400) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  // ── Document viewer. PDFs are drawn on the page with pdf.js (pinch or double-tap to zoom, page count),
  // pictures are shown full screen; the list underneath keeps its place. "Open" hands the file to the phone
  // (Share / Save to Files) the old way.
  var VW = { open: false };
  var PDFJS = null;
  function pdfjs() {
    if (!PDFJS) PDFJS = import('./vendor/pdf.min.mjs').then(function (m) { m.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs'; return m; });
    return PDFJS;
  }
  function fileMeta(n, id) {
    var b = S.brief[n] && S.brief[n].brief; if (!b) return {};
    var f = (b.files || {})[id];
    if (f) return { name: f.name, ext: (f.ext || (/\.[A-Za-z0-9]{2,4}$/.exec(f.name || '') || [''])[0]).toLowerCase() };
    var d = (b.docs || []).filter(function (x) { return x.id === id; })[0];
    return d ? { name: d.title || d.name, ext: String(d.ext || '').toLowerCase() } : {};
  }
  function viewerEl() {
    var v = $('vw'); if (v) return v;
    v = document.createElement('div'); v.id = 'vw'; v.className = 'vw';
    v.innerHTML = '<div class="vbar"><button class="vx" id="vx" type="button" aria-label="Close">&#10005;</button><div class="vt"><b id="vtt"></b><span id="vpg"></span></div><button class="vnav" id="vprev" type="button" aria-label="Previous document" hidden>&#8249;</button><button class="vnav" id="vnext" type="button" aria-label="Next document" hidden>&#8250;</button><button class="vo" id="vo" type="button">Open</button></div><div class="vsc" id="vsc"><div class="vin" id="vin"></div></div><div class="vzoom" id="vzoom"><button type="button" id="vzo" aria-label="Zoom out">&#8722;</button><button type="button" id="vzl" aria-label="Fit to window">100%</button><button type="button" id="vzi" aria-label="Zoom in">+</button></div>';
    document.body.appendChild(v);
    $('vx').onclick = closeViewer;
    $('vprev').onclick = function () { vStep(-1); };
    $('vnext').onclick = function () { vStep(1); };
    // zoom buttons (shown where there is a mouse - the PC's phone window): zoom about the middle; the % fits
    $('vzo').onclick = function () { setZoom((VW.zoom || 1) / 1.5); };
    $('vzi').onclick = function () { setZoom((VW.zoom || 1) * 1.5); };
    $('vzl').onclick = function () { setZoom(1); };
    return v;
  }
  function closeViewer() {
    if (!VW.open) return;
    VW.open = false; VW.gen = (VW.gen || 0) + 1;
    var v = $('vw'); v.classList.remove('open');
    if (VW.doc) { try { VW.doc.destroy(); } catch (e) {} VW.doc = null; }
    if (VW.io) { VW.io.disconnect(); VW.io = null; }
    setTimeout(function () { if (!VW.open) $('vin').innerHTML = ''; }, 260);
    if (!$('sheet').classList.contains('open')) unlockPage();
  }
  function openDoc(n, id, el) {
    var m = fileMeta(n, id), ext = m.ext || '';
    if (/^\.(pdf|jpe?g|png|gif|webp|heic)$/.test(ext)) return viewDoc(n, id, m, el);
    openOutside(n, id, el);
  }
  // The documents beside the one opened (same list or card), so a swipe left / right turns to the next one
  function vNeighbor(d) { if (!VW.list || VW.list.length < 2) return null; var i = VW.list.indexOf(VW.id); return i < 0 ? null : VW.list[i + d] || null; }
  function vStep(d) {
    var id = vNeighbor(d); if (!id) return;
    viewDoc(VW.n, id, fileMeta(VW.n, id), null, true);
    var vi = $('vin'); vi.classList.remove('in-l', 'in-r'); void vi.offsetWidth; vi.classList.add(d > 0 ? 'in-r' : 'in-l');
    var i = VW.list.indexOf(id); toast((i + 1) + ' of ' + VW.list.length);
  }
  function viewDoc(n, id, m, el, keep) {
    var v = viewerEl(), gen = VW.gen = (VW.gen || 0) + 1;
    if (!keep) {
      var box = el && el.closest ? el.closest('#list, #sheetc') : null;
      VW.list = box ? all('[data-id]', box).map(function (x) { return x.getAttribute('data-id'); }).filter(function (x, k, a) { return a.indexOf(x) === k && /^\.(pdf|jpe?g|png|gif|webp|heic)$/.test(fileMeta(n, x).ext || ''); }) : [];
    }
    VW.open = true; VW.n = n; VW.id = id; VW.zoom = 1; VW.pages = []; if ($('vzl')) $('vzl').textContent = '100%';
    $('vtt').textContent = clean(String(m.name || 'Document').replace(/\.[A-Za-z0-9]{2,4}$/, ''));
    $('vpg').textContent = '';
    $('vin').style.width = ''; $('vin').innerHTML = '<div class="vload"><i class="spin"></i>Opening…</div>';
    $('vo').onclick = function () { openOutside(n, id, $('vo')); };
    // every swipe has a button: ‹ › turn to the previous / next document, as a swipe left / right does
    var many = VW.list && VW.list.length > 1, at = many ? VW.list.indexOf(id) : -1;
    $('vprev').hidden = $('vnext').hidden = !many; if (many) { $('vprev').disabled = at <= 0; $('vnext').disabled = at < 0 || at >= VW.list.length - 1; }
    $('vsc').scrollTop = 0; $('vsc').scrollLeft = 0;
    lockPage(); v.classList.add('open');
    api('/api/pd/link', { n: n, id: id }).then(function (j) {
      if (gen !== VW.gen) return;
      var url = new URL(j.url, location.href).href;
      VW.url = url;
      if (!/\.pdf$/.test(m.ext)) {
        $('vin').innerHTML = '<img class="vimg" alt="" src="' + esc(url) + '">';
        $('vpg').textContent = 'Pinch to zoom';
        return;
      }
      return pdfjs().then(function (lib) {
        return lib.getDocument({ url: url, isEvalSupported: false, rangeChunkSize: 262144 }).promise;
      }).then(function (doc) {
        if (gen !== VW.gen) { doc.destroy(); return; }
        VW.doc = doc;
        return doc.getPage(1).then(function (p1) {
          var vp = p1.getViewport({ scale: 1 }), ratio = vp.height / vp.width, h = [];
          for (var i = 1; i <= doc.numPages; i++) h.push('<div class="vpage" data-p="' + i + '" data-sty="aspect-ratio:' + (1 / ratio).toFixed(4) + '"><canvas></canvas><span class="vpn">' + i + '</span></div>');
          $('vin').innerHTML = h.join('');
          VW.pages = all('#vin .vpage');
          $('vpg').textContent = doc.numPages === 1 ? '1 page' : '1 of ' + doc.numPages;
          VW.io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) drawPage(e.target); }); }, { root: $('vsc'), rootMargin: '600px 0px' });
          VW.pages.forEach(function (pg) { VW.io.observe(pg); });
        });
      });
    }).catch(function (e) {
      if (gen !== VW.gen) return;
      $('vin').innerHTML = '<div class="vload err">' + esc(friendlyErr(e, 'Could not open this file.')) + '<button class="primary" id="vout">Open it outside the app</button></div>';
      $('vout').onclick = function () { openOutside(n, id, $('vout')); };
    });
  }
  // Draw a page at the width it shows (times the screen's pixel ratio and the zoom), kept under iOS's canvas limit
  function drawPage(pg) {
    if (!VW.doc) return;
    var want = Math.round(pg.clientWidth * Math.min(3, window.devicePixelRatio || 2));
    if (pg._w && Math.abs(pg._w - want) < 8) return;
    pg._w = want;
    var gen = VW.gen, num = Number(pg.getAttribute('data-p'));
    VW.doc.getPage(num).then(function (page) {
      if (gen !== VW.gen) return;
      var vp1 = page.getViewport({ scale: 1 }), sc = want / vp1.width;
      if (vp1.width * sc * vp1.height * sc > 16e6) sc = Math.sqrt(16e6 / (vp1.width * vp1.height));
      var vp = page.getViewport({ scale: sc }), c = document.createElement('canvas');
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      if (pg._task) try { pg._task.cancel(); } catch (e) {}
      pg._task = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
      return pg._task.promise.then(function () { if (gen !== VW.gen) return; var old = pg.querySelector('canvas:not(.vdet)'); pg.replaceChild(c, old); pg._base = c.width; pg.classList.add('ok'); if ((VW.zoom || 1) > 1) drawDetail(pg); });
    }).catch(function () {});
  }
  // Zoom goes to 12x. The whole page is one canvas, which iOS caps (16 MP): on a big sheet that is
  // reached around 3-5x, so past that the part of the page on screen is drawn again, sharp, on top
  // (plus a margin so a small pan stays sharp); it is redrawn when a pinch or a pan settles.
  var ZMAX = 12;
  function drawDetail(pg) {
    var old = pg.querySelector('canvas.vdet');
    if (!VW.doc || !VW.open) { if (old) old.remove(); return; }
    var dpr = Math.min(3, window.devicePixelRatio || 2), need = pg.clientWidth * dpr;
    if (!pg._base || need <= pg._base * 1.15) { if (old) old.remove(); return; }
    var box = $('vsc').getBoundingClientRect(), r = pg.getBoundingClientRect(), m = 140;
    var x0 = Math.max(0, Math.max(r.left, box.left) - r.left - m), y0 = Math.max(0, Math.max(r.top, box.top) - r.top - m);
    var x1 = Math.min(r.width, Math.min(r.right, box.right) - r.left + m), y1 = Math.min(r.height, Math.min(r.bottom, box.bottom) - r.top + m);
    if (x1 - x0 < 8 || y1 - y0 < 8) { if (old) old.remove(); return; }
    var gen = VW.gen, z = VW.zoom, num = Number(pg.getAttribute('data-p'));
    VW.doc.getPage(num).then(function (page) {
      if (gen !== VW.gen || z !== VW.zoom) return;
      var vp1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: need / vp1.width, offsetX: -x0 * dpr, offsetY: -y0 * dpr });
      var c = document.createElement('canvas');
      c.className = 'vdet'; c.width = Math.floor((x1 - x0) * dpr); c.height = Math.floor((y1 - y0) * dpr);
      c.style.left = x0 + 'px'; c.style.top = y0 + 'px'; c.style.width = (x1 - x0) + 'px'; c.style.height = (y1 - y0) + 'px';
      if (pg._dtask) try { pg._dtask.cancel(); } catch (e) {}
      pg._dtask = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
      return pg._dtask.promise.then(function () {
        if (gen !== VW.gen || z !== VW.zoom) return;
        var o = pg.querySelector('canvas.vdet'); if (o) o.remove();
        pg.insertBefore(c, pg.querySelector('.vpn'));
      });
    }).catch(function () {});
  }
  function detailsSoon(ms) {
    clearTimeout(VW.dt);
    VW.dt = setTimeout(function () { (VW.pages || []).forEach(function (pg) { var r = pg.getBoundingClientRect(); if (r.bottom > 0 && r.top < window.innerHeight) drawDetail(pg); else { var o = pg.querySelector('canvas.vdet'); if (o) o.remove(); } }); }, ms);
  }
  function setZoom(z, cx, cy) {
    var sc = $('vsc'), old = VW.zoom || 1; z = Math.max(1, Math.min(ZMAX, z));
    if (Math.abs(z - old) < 0.01) return;
    var px = (sc.scrollLeft + (cx == null ? sc.clientWidth / 2 : cx)) / old, py = (sc.scrollTop + (cy == null ? sc.clientHeight / 2 : cy)) / old;
    VW.zoom = z; $('vin').style.width = (z * 100) + '%';
    if ($('vzl')) $('vzl').textContent = Math.round(z * 100) + '%';
    all('#vin canvas.vdet').forEach(function (c) { c.remove(); });
    sc.scrollLeft = px * z - (cx == null ? sc.clientWidth / 2 : cx); sc.scrollTop = py * z - (cy == null ? sc.clientHeight / 2 : cy);
    clearTimeout(VW.zt); VW.zt = setTimeout(function () { VW.pages.forEach(function (pg) { var r = pg.getBoundingClientRect(); if (r.bottom > -600 && r.top < window.innerHeight + 600) drawPage(pg); }); detailsSoon(350); }, 120);
  }
  // turning the phone redraws the pages at the new width
  window.addEventListener('resize', function () { if (!VW.open || !VW.pages) return; clearTimeout(VW.rt); VW.rt = setTimeout(function () { VW.pages.forEach(function (pg) { var r = pg.getBoundingClientRect(); if (r.bottom > -600 && r.top < window.innerHeight + 600) drawPage(pg); }); }, 200); });
  (function viewerGestures() {
    var g = null, lastTap = 0, tap0 = null;
    document.addEventListener('touchstart', function (e) {
      if (!VW.open || !e.target.closest || !e.target.closest('#vsc')) return;
      if (e.touches.length === 2) {
        var a = e.touches[0], b = e.touches[1], r = $('vsc').getBoundingClientRect();
        g = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: VW.zoom, cx: (a.clientX + b.clientX) / 2 - r.left, cy: (a.clientY + b.clientY) / 2 - r.top };
      } else if (e.touches.length === 1) {
        var t = e.touches[0]; tap0 = { x: t.clientX, y: t.clientY, t: Date.now() };
      }
    }, { passive: true });
    // a double tap is two real taps (short, not moved, close together); two quick scroll flicks are not
    document.addEventListener('touchend', function (e) {
      if (!VW.open || !tap0 || e.touches.length || !e.changedTouches) return;
      var c = e.changedTouches[0], now = Date.now(), moved = Math.hypot(c.clientX - tap0.x, c.clientY - tap0.y);
      if (now - tap0.t > 250 || moved > 10) { tap0 = null; lastTap = 0; return; }
      if (lastTap && now - lastTap.t < 320 && Math.hypot(c.clientX - lastTap.x, c.clientY - lastTap.y) < 40) {
        var r2 = $('vsc').getBoundingClientRect(); setZoom(VW.zoom > 1.2 ? 1 : 2.5, c.clientX - r2.left, c.clientY - r2.top); lastTap = 0;
      } else lastTap = { x: c.clientX, y: c.clientY, t: now };
      tap0 = null;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!g || e.touches.length !== 2) return;
      e.preventDefault();
      var a = e.touches[0], b = e.touches[1], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      $('vin').style.transformOrigin = (g.cx + $('vsc').scrollLeft) + 'px ' + (g.cy + $('vsc').scrollTop) + 'px';
      $('vin').style.transform = 'scale(' + (Math.max(1, Math.min(ZMAX, g.z * d / g.d)) / VW.zoom) + ')';
      g.last = g.z * d / g.d;
    }, { passive: false });
    document.addEventListener('touchend', function (e) {
      if (!g || e.touches.length > 1) return;
      $('vin').style.transform = ''; var z = g.last; var cx = g.cx, cy = g.cy; g = null;
      if (z) setZoom(z, cx, cy);
    }, { passive: true });
    $('vsc') || viewerEl();
    // A mouse (the PC's phone window): the wheel zooms at the pointer - on a multi-page document the wheel scrolls
    // and Ctrl+wheel (or a trackpad pinch) zooms; click and drag moves the sheet; double-click zooms in / back.
    var lastTouch = 0, drag = null;
    document.addEventListener('touchstart', function () { lastTouch = Date.now(); }, { passive: true, capture: true });
    $('vsc').addEventListener('wheel', function (e) {
      if (!VW.open) return;
      var many = VW.doc && VW.doc.numPages > 1;
      if (many && !e.ctrlKey) return;
      e.preventDefault();
      var r = $('vsc').getBoundingClientRect(), dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      setZoom((VW.zoom || 1) * Math.exp(-dy * (Math.abs(dy) >= 40 ? 0.0022 : 0.01)), e.clientX - r.left, e.clientY - r.top); // a mouse notch ~25%, a trackpad pinch smooth
    }, { passive: false });
    $('vsc').addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !VW.open) return;
      var sc = $('vsc'); drag = { x: e.clientX, y: e.clientY, l: sc.scrollLeft, t: sc.scrollTop, moved: false };
      sc.classList.add('drag'); e.preventDefault();
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var sc = $('vsc'), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      sc.scrollLeft = drag.l - dx; sc.scrollTop = drag.t - dy;
    });
    window.addEventListener('pointerup', function () { if (!drag) return; drag = null; $('vsc').classList.remove('drag'); });
    $('vsc').addEventListener('dblclick', function (e) {
      if (!VW.open || Date.now() - lastTouch < 800) return; // a finger's double tap is handled above
      var r = $('vsc').getBoundingClientRect(); setZoom(VW.zoom > 1.2 ? 1 : 2.5, e.clientX - r.left, e.clientY - r.top);
    });
    document.addEventListener('keydown', function (e) {
      if (!VW.open || e.target.closest && e.target.closest('input,textarea')) return;
      if (e.key === '+' || e.key === '=') setZoom((VW.zoom || 1) * 1.5);
      else if (e.key === '-' || e.key === '_') setZoom((VW.zoom || 1) / 1.5);
      else if (e.key === '0') setZoom(1);
    });
    $('vsc').addEventListener('scroll', function () {
      if (!VW.pages || !VW.pages.length || !VW.doc) return;
      var mid = $('vsc').getBoundingClientRect().top + $('vsc').clientHeight / 3, cur = 1;
      VW.pages.forEach(function (pg, i) { if (pg.getBoundingClientRect().top <= mid) cur = i + 1; });
      $('vpg').textContent = VW.doc.numPages === 1 ? '1 page' : cur + ' of ' + VW.doc.numPages;
      if ((VW.zoom || 1) > 1) detailsSoon(180);
    }, { passive: true });
  })();

  // Opening a file outside the page: the phone's own viewer (Share / Save to Files). In the iPhone app the Browser
  // plugin when this page can reach it, otherwise the app's start page opens it and brings you back to this page
  // (where you were is kept for that round trip).
  function openOutside(n, id, el) {
    if (el && el.classList.contains('busy')) return;
    var Br = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
    var w = NATIVE || Br ? null : window.open('', '_blank');
    if (el) el.classList.add('busy');
    api('/api/pd/link', { n: n, id: id })
      .then(function (j) {
        var url = new URL(j.url, location.href).href;
        if (Br && Br.open) return Br.open({ url: url, presentationStyle: 'fullscreen' });
        if (NATIVE) { saveState(); location.href = 'capacitor://localhost/?openurl=' + encodeURIComponent(url) + '&back=' + encodeURIComponent('./?native=1#p=' + encodeURIComponent(n)); return; }
        if (w) w.location.href = url; else location.href = url;
      })
      .catch(function (e) { if (w) w.close(); toast(friendlyErr(e), true); })
      .then(function () { if (el) el.classList.remove('busy'); });
  }

  function saveState() {
    try { sessionStorage.setItem('pd_state', JSON.stringify({ at: Date.now(), hash: location.hash, y: VW.open ? (LOCK_Y || 0) : window.scrollY, tab: S.tab, lib: S.lib, d: S.d, q: S.q, f: S.f, wf: S.wf, who: S.who })); } catch (e) {}
  }
  function restoreState() {
    try {
      var st = JSON.parse(sessionStorage.getItem('pd_state') || 'null'); sessionStorage.removeItem('pd_state');
      if (!st || Date.now() - st.at > 30 * 60 * 1000 || st.hash !== location.hash) return null;
      ['tab', 'lib', 'd', 'q', 'f', 'wf', 'who'].forEach(function (k) { if (st[k]) S[k] = st[k]; });
      return st;
    } catch (e) { return null; }
  }
  function openExt(url) {
    var Br = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
    if (Br && Br.open) Br.open({ url: url }); else window.open(url, '_blank');
  }
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-ext]'); if (a) { e.preventDefault(); e.stopPropagation(); openExt(a.getAttribute('data-ext')); } }, true);

  // ── Gestures
  function refreshNow() {
    var n = current();
    // a refresh that failed says so (offline it said "Up to date")
    return (n ? loadBrief(n) : loadList(true)).then(function (ok) {
      if (ok === false) return toast(navigator.onLine === false ? 'Not updated · you’re offline' : 'Not updated · can’t reach the office PC', true);
      var f = folderOf(n); toast(f ? 'Up to date · ' + fstatText(f) : 'Up to date');
    });
  }
  (function gestures() {
    var t0 = null, mode = '', pull = $('pull');
    function pt(e) { var t = e.touches ? e.touches[0] : e; return { x: t.clientX, y: t.clientY }; }
    // Pressed look the iOS way: a row lights up only after the finger rests on it for a moment, never while a
    // scroll starts; a quick tap still flashes. (CSS :active lights rows instantly on iPhone, even mid-scroll.)
    var PRESS = '.fig, .kv.tp, .gr[data-ph], .row, .proj, .doc, .addp, .tabbar button, .health, .primary, a.kv.lk, .prow, .pa, .dp, .face, .pb, .tib, .tav, .nr:not(.flat), .glance button:not([disabled]), .fchips button, .seg button, .sh button, .showall, .spill, .vnav';
    var PR = { el: null, tm: 0 };
    function pressStart(tgt) { pressEnd(true); var el = tgt && tgt.closest ? tgt.closest(PRESS) : null; if (!el) return; PR.el = el; PR.tm = setTimeout(function () { if (PR.el === el) el.classList.add('pressed'); }, 90); }
    function pressEnd(now, tapped) {
      var el = PR.el; clearTimeout(PR.tm); PR.el = null; if (!el) return;
      if (now) { el.classList.remove('pressed'); return; }
      if (tapped) el.classList.add('pressed');
      setTimeout(function () { el.classList.remove('pressed'); }, tapped ? 130 : 60);
    }
    window.addEventListener('scroll', function () { if (PR.el) pressEnd(true); }, { passive: true });
    document.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') { var el = e.target.closest && e.target.closest(PRESS); if (el) { el.classList.add('pressed'); var off = function () { el.classList.remove('pressed'); document.removeEventListener('pointerup', off); }; document.addEventListener('pointerup', off); } } });
    // Put everything a half-finished gesture moved back where it belongs (a call, Control Center or the system
    // taking over cancels the touch on iPhone; before this, a half-dragged page or sheet stayed stuck).
    function springBack() {
      var sh = $('sheet'), sc = $('scrim');
      sh.classList.remove('drag'); sc.classList.remove('drag'); sh.style.transform = ''; sc.style.opacity = '';
      var sc2 = $('sheetc'); if (sc2) { sc2.style.transition = 'transform .22s cubic-bezier(.32,.72,0,1)'; sc2.style.transform = ''; setTimeout(function () { sc2.style.transition = ''; }, 240); }
      ['app', 'top', 'tabbar'].map($).filter(Boolean).forEach(function (el) { el.style.transition = 'transform .25s cubic-bezier(.32,.72,0,1), opacity .25s'; el.style.transform = ''; el.style.opacity = ''; setTimeout(function () { el.style.transition = ''; }, 270); });
      var l = $('list'); if (l) { l.style.transition = 'transform .25s cubic-bezier(.32,.72,0,1)'; l.style.transform = ''; setTimeout(function () { l.style.transition = ''; }, 270); }
      var app = $('app'); app.classList.remove('pulling'); app.style.setProperty('--pull', '0px');
      pull.classList.remove('ready', 'drag'); pull.style.transform = ''; pull.style.opacity = ''; var pc = pull.querySelector('.pr'); if (pc) pc.style.strokeDashoffset = '';
      var vw = $('vw'); if (vw) vw.style.transform = ''; var vi = $('vin'); if (vi) { vi.style.transition = 'transform .22s'; vi.style.transform = ''; setTimeout(function () { vi.style.transition = ''; }, 240); }
    }
      // your ready projects in home order: the photo header swipes through them
    function projOrder() { return (S.list || []).filter(function (p) { return p.generatedAt; }).map(function (p) { return p.number; }); }
    function projStep(d) { var o = projOrder(), i = o.indexOf(current()); return i < 0 ? null : o[i + d] || null; }
    function projName(n) { var p = (S.list || []).filter(function (x) { return x.number === n; })[0]; return p ? clean(p.name || '') : ''; }
    function tabInfo() {
      var n = current(), b = n && S.brief[n] && S.brief[n].brief; if (!b) return null;
      var ts = tabsFor(b).map(function (t) { return t[0]; }), i = ts.indexOf(S.tab[n] || 'over');
      return { n: n, ts: ts, i: i < 0 ? 0 : i };
    }
    document.addEventListener('touchstart', function (e) {
      TOUCHING = true;
      if (e.touches.length !== 1) { t0 = null; pressEnd(true); return; }
      var p = pt(e), tgt = e.target;
      if (VW.open) { t0 = { x: p.x, y: p.y, t: Date.now(), viewer: true, vedge: p.x < 22 }; mode = ''; return; }
      pressStart(tgt);
      t0 = { x: p.x, y: p.y, t: Date.now(), sy: window.scrollY };
      mode = '';
      if ($('sheet').classList.contains('open')) { t0.sheet = !!(tgt.closest && tgt.closest('#sheet, #scrim')); return; }
      t0.edge = p.x < 22 && !!current();
      t0.nosw = !!(tgt.closest && tgt.closest('.hscroll, .tabbar, input, .seg'));
      t0.hero = !!(current() && tgt.closest && tgt.closest('#app > .hero'));
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!t0) return;
      var p = pt(e), dx = p.x - t0.x, dy = p.y - t0.y;
      if (t0.viewer) {
        if (!mode) {
          if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
          if (t0.vedge && dx > 0 && Math.abs(dx) > Math.abs(dy)) mode = 'vback';
          else if ((VW.zoom || 1) <= 1.01 && Math.abs(dx) > Math.abs(dy) * 1.8) mode = 'vside';
          else mode = 'none';
        }
        if (mode === 'vback') $('vw').style.transform = 'translateX(' + Math.max(0, dx) + 'px)';
        else if (mode === 'vside') {
          if (e.cancelable) e.preventDefault();
          var nb = vNeighbor(dx < 0 ? 1 : -1), off = nb || dx > 0 ? dx * (nb ? 0.85 : 1) : dx * 0.25;
          if (dx > 0 && !nb) off = dx; // nothing before: a swipe right closes, like going back
          $('vin').style.transform = 'translateX(' + off + 'px)';
          if (dx > 0 && !nb) $('vw').style.transform = 'translateX(' + Math.max(0, dx * 0.6) + 'px)';
        }
        return;
      }
      if (!mode) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        pressEnd(true);
        if (t0.sheet !== undefined) {
          var sh = $('sheet');
          if (!t0.sheet) mode = 'none';
          else if (Math.abs(dx) > Math.abs(dy) * 1.5) mode = (SH && !SH.panel && SH.rows && SH.rows.length > 1) || (SH && SH.phase && SH.phase.max > 1) ? 'sside' : 'none';
          else if (dy > 0 && sh.scrollTop <= 0) mode = 'sdown';
          else if (dy < 0 && sh.scrollHeight <= sh.clientHeight + 1) mode = 'sdown'; // nothing to scroll: a little give upward
          else mode = 'none';
          if (mode === 'sdown') { sh.classList.add('drag'); $('scrim').classList.add('drag'); t0.h = sh.offsetHeight; }
        }
        else if (t0.edge && dx > 0 && Math.abs(dx) > Math.abs(dy)) mode = 'back';
        else if (t0.hero && Math.abs(dx) > Math.abs(dy) * 2 && current() && projStep(dx < 0 ? 1 : -1)) mode = 'proj';
        else if (Math.abs(dx) > Math.abs(dy) * 2.2 && !t0.nosw && current()) {
          var ti = tabInfo(); t0.ti = ti;
          mode = ti && ti.i === 0 && dx > 0 ? 'back' : 'tab'; // the first page: a swipe right goes home, like the edge swipe
        }
        else if (dy > 0 && dy > Math.abs(dx) * 1.5 && t0.sy <= 0 && window.scrollY <= 0) mode = 'pull';
        else if (!current() && Math.abs(dx) > Math.abs(dy) * 2.2 && !t0.nosw && dx < 0 && t0.x > 60 && S.lastP) mode = 'home';
        else mode = 'none';
      }
      if (mode === 'sdown') {
        if (e.cancelable) e.preventDefault();
        var off = dy >= 0 ? dy : -Math.sqrt(-dy) * 2; // resists going up
        $('sheet').style.transform = 'translateY(' + off + 'px)';
        $('scrim').style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / (t0.h || 600)));
        var now = Date.now();
        if (t0.lastT && now > t0.lastT) t0.v = 0.6 * ((p.y - t0.lastY) / (now - t0.lastT)) + 0.4 * (t0.v || 0); // px per ms, recent moves count most
        t0.lastY = p.y; t0.lastT = now;
      }
      else if (mode === 'sside') {
        if (e.cancelable) e.preventDefault();
        var can = sideCan(dx);
        $('sheetc').style.transform = 'translateX(' + (can ? dx * 0.6 : dx * 0.18) + 'px)';
      }
      else if (mode === 'proj') {
        if (e.cancelable) e.preventDefault();
        ['app', 'top'].map($).forEach(function (el) { el.style.transform = 'translateX(' + dx * 0.85 + 'px)'; el.style.opacity = String(Math.max(0.5, 1 - Math.abs(dx) / 600)); });
      }
      else if (mode === 'home') {
        // home: a swipe left goes forward to the project you just left (a swipe right there brings you back)
        var l0 = $('app'); l0.style.transform = 'translateX(' + Math.max(-60, dx * 0.25) + 'px)';
      }
      if (mode === 'back' || mode === 'proj' || mode === 'home') $('app').classList.add('pulling'); // follow the finger with no lag
      if (mode === 'back') { if (e.cancelable) e.preventDefault(); ['app', 'top', 'tabbar'].forEach(function (id) { var el = $(id); if (el) { el.style.transform = 'translateX(' + Math.max(0, dx) + 'px)'; el.style.opacity = String(1 - Math.min(0.4, dx / 800)); } }); }
      else if (mode === 'tab') {
        var l = $('list');
        if (Math.abs(dy) > 36 || Math.abs(window.scrollY - t0.sy) > 24) { mode = 'none'; springBack(); return; } // turned into a scroll
        if (e.cancelable) e.preventDefault();
        var ti2 = t0.ti, last = ti2 && dx < 0 && ti2.i >= ti2.ts.length - 1;
        if (l) { l.style.transform = 'translateX(' + (last ? dx * 0.2 : dx * 0.85) + 'px)'; l.style.opacity = String(last ? 1 : Math.max(0.55, 1 - Math.abs(dx) / 700)); }
      }
      else if (mode === 'pull') {
        if (e.cancelable) e.preventDefault();
        var d = Math.max(0, Math.min(120, dy * 0.45)); // back above where it started: flat, never above the screen
        var ap = $('app'), pr = Math.min(1, d / 64), pc = pull.querySelector('.pr');
        ap.classList.add('pulling'); ap.style.transform = 'translateY(' + d + 'px)'; ap.style.setProperty('--pull', d + 'px');
        pull.classList.add('drag'); pull.style.transform = 'translateY(' + Math.round((pr - 1) * 10) + 'px) scale(' + (0.8 + pr * 0.2) + ')'; pull.style.opacity = String(Math.min(1, Math.max(0, (d - 10) / 30)));
        if (pc) pc.style.strokeDashoffset = String(66 * (1 - pr)); pull.classList.toggle('ready', d >= 64);
      }
    }, { passive: false });
    document.addEventListener('touchcancel', function () { TOUCHING = false; pressEnd(true); if (t0 && mode && mode !== 'none') springBack(); t0 = null; mode = ''; }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!e.touches || !e.touches.length) setTimeout(function () { TOUCHING = false; }, 120);
      if (!t0) return;
      if (mode !== 'pull') $('app').classList.remove('pulling');
      var p = e.changedTouches ? { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY } : t0, dx = p.x - t0.x, dy = p.y - t0.y, fast = Date.now() - t0.t < 300, n = current();
      if (t0.viewer) {
        var vw = $('vw'), go = Math.abs(dx) > 90 || (fast && Math.abs(dx) > 40);
        if (mode === 'vback' && dx > 0 && go) { vw.style.transform = ''; closeViewer(); }
        else if (mode === 'vside' && go && vNeighbor(dx < 0 ? 1 : -1)) { vw.style.transform = ''; $('vin').style.transform = ''; vStep(dx < 0 ? 1 : -1); }
        else if (mode === 'vside' && go && dx > 0) { vw.style.transform = ''; $('vin').style.transform = ''; closeViewer(); }
        else springBack();
        t0 = null; mode = ''; return;
      }
      if (!mode) pressEnd(false, Date.now() - t0.t < 400); else pressEnd(true);
      if (mode === 'sdown') {
        var sh2 = $('sheet'), sc = $('scrim'), v = Math.max(t0.v || 0, dy / Math.max(1, Date.now() - t0.t));
        sh2.classList.remove('drag'); sc.classList.remove('drag'); sc.style.opacity = '';
        if (dy > (t0.h || 600) * 0.3 || (dy > 30 && v > 0.45)) closeSheet(); else sh2.style.transform = '';
      }
      else if (mode === 'sside') {
        var can2 = sideCan(dx);
        if (can2 && (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 35))) { $('sheetc').style.transform = ''; if (SH.phase) { openPhase.dir = dx < 0 ? 1 : -1; openPhase(SH.phase.n, SH.phase.i + (dx < 0 ? 1 : -1)); } else stepSheet(dx < 0 ? 1 : -1); }
        else springBack();
      }
      else if (mode === 'home') {
        if (S.lastP && (dx < -90 || (fast && dx < -45))) { $('app').style.transform = ''; S.fromList = true; location.hash = 'p=' + encodeURIComponent(S.lastP); } else springBack();
      }
      else if (mode === 'proj') {
        var pj = projStep(dx < 0 ? 1 : -1);
        if (pj && (Math.abs(dx) > 90 || (fast && Math.abs(dx) > 45))) {
          ['app', 'top'].map($).forEach(function (el) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; });
          location.hash = 'p=' + encodeURIComponent(pj);
          setTimeout(function () { var a2 = $('app'); a2.classList.remove('in-l', 'in-r'); void a2.offsetWidth; a2.classList.add(dx < 0 ? 'in-r' : 'in-l'); setTimeout(function () { a2.classList.remove('in-l', 'in-r'); }, 300); toast(pj + ' · ' + projName(pj)); }, 30);
        } else springBack();
      }
      else if (mode === 'back') {
        var els = ['app', 'top', 'tabbar'].map($).filter(Boolean);
        els.forEach(function (el) { el.style.transition = 'transform .22s cubic-bezier(.32,.72,0,1), opacity .22s'; });
        var go = dx > 110 || (fast && dx > 45), home = !!t0.ti;
        els.forEach(function (el) { el.style.transform = go ? 'translateX(100%)' : ''; el.style.opacity = go ? '0' : ''; });
        setTimeout(function () { els.forEach(function (el) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }); if (go) { if (home) goHome(); else ($('tback') || $('back')).onclick(); } }, go ? 200 : 240);
      } else if (mode === 'tab') {
        var b = S.brief[n] && S.brief[n].brief, done = false;
        if (b && Math.abs(dx) > Math.abs(dy) * 2 && (Math.abs(dx) > 80 || (fast && Math.abs(dx) > 45))) {
          var ts = tabsFor(b).map(function (t) { return t[0]; }), i = ts.indexOf(S.tab[n] || 'over'), j = i + (dx < 0 ? 1 : -1);
          if (j >= 0 && j < ts.length) { var ol = $('list'); if (ol) { ol.style.transform = ''; ol.style.opacity = ''; } goTab(n, ts[j]); var nl = $('list'); if (nl) { nl.classList.remove('in-l', 'in-r'); void nl.offsetWidth; nl.classList.add(dx < 0 ? 'in-r' : 'in-l'); } done = true; }
        }
        if (!done) springBack();
      } else if (mode === 'pull') {
        var ready = pull.classList.contains('ready'), app = $('app');
        pull.classList.remove('ready'); pull.classList.remove('drag'); app.classList.remove('pulling');
        if (ready) {
          app.style.transform = 'translateY(48px)'; app.style.setProperty('--pull', '48px'); pull.classList.add('busy'); pull.style.transform = 'translateY(0) scale(1)'; pull.style.opacity = '1';
          var done = function () { pull.classList.remove('busy'); pull.style.transform = ''; pull.style.opacity = ''; app.style.transform = ''; app.style.setProperty('--pull', '0px'); var c2 = pull.querySelector('.pr'); if (c2) c2.style.strokeDashoffset = ''; };
          var t1 = Date.now(); Promise.resolve().then(refreshNow).catch(function () { toast('Couldn\u2019t refresh'); }).then(function () { setTimeout(done, Math.max(0, 450 - (Date.now() - t1))); });
        } else { app.style.transform = ''; app.style.setProperty('--pull', '0px'); pull.style.transform = ''; pull.style.opacity = ''; var c3 = pull.querySelector('.pr'); if (c3) c3.style.strokeDashoffset = ''; }
      }
      t0 = null; mode = '';
    }, { passive: true });
  })();

  function route() {
    closeViewer();
    closeSheet();
    var n = current();
    if (S.cur && S.cur !== n) S.lastP = S.cur;
    S.cur = n;
    if (!n) { window.scrollTo(0, 0); return S.list ? renderList() : loadList(); }
    renderBrief(n);
    if (!S.list) loadList(true);
    loadBrief(n);
    window.scrollTo(0, 0);
  }

  // Back (round arrow, top left - as in Studio): close a library folder, else the tab you came from,
  // else the project list. The Voss Hale logo goes straight home to the list.
  function goHome() { if (current()) { if (S.fromList) { S.fromList = false; history.back(); } else location.hash = ''; } else window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function goBack() {
    var cn = current();
    if (!cn) return;
    if (S.tab[cn] === 'lib' && S.lib[cn]) { S.lib[cn] = null; renderBrief(cn); underHero(); return; }
    var h = S.hist[cn];
    if (h && h.length) { goTab(cn, h.pop(), null, true); return; }
    goHome();
  }
  $('tback').onclick = goBack;
  $('back').onclick = goHome;
  $('scrim').onclick = function () { if (Date.now() - RAISED_AT < 450) return; closeSheet(); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (VW.open) closeViewer(); else closeSheet(); } });
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', function () { if (document.hidden) return; if (current()) loadBrief(current()); else if (S.list) { if ($('h-glance')) refreshHome(); else renderList(); } });
  if (!IN) {
    // In the iPhone app the start page signs in. In a browser (the desktop test window), Sign in with Microsoft:
    // Microsoft's page opens in a small window (the password is only ever typed there); Studio issues this
    // browser its own key (saved as a2h_web_k, which this page reads) and the page picks it up. Or paste a phone code.
    $('app').innerHTML = hero('<div class="kick">' + esc(today()) + '</div><h1>Sign in</h1><p>' + (NATIVE ? 'Open the Voss Hale Projects app and sign in with your Voss Hale Microsoft account.' : 'Use your Voss Hale Microsoft account.') + '</p>') +
      (NATIVE ? '' : '<div class="wrap"><button class="primary ms" id="ms"><span class="msq"><i></i><i></i><i></i><i></i></span>Sign in with Microsoft</button>' +
        '<details class="card sm paste"><summary><span class="tx"><b>Use a phone code instead</b></span></summary><div class="body"><div class="search"><input id="code" type="password" autocomplete="off" spellcheck="false" placeholder="d_\u2026"></div><button class="primary" id="use">Use this code</button></div></details></div>');
    if (!NATIVE) {
      $('use').onclick = function () { var v = $('code').value.trim(); if (!/^d_[A-Za-z0-9_-]{30,80}$/.test(v)) return toast('That is not a phone code.', true); ls('a2h_k', v); location.reload(); };
      $('ms').onclick = function () {
        var w = window.open('/auth/login', 'a2h-ms', 'width=520,height=700');
        if (!w) { location.href = '/auth/login'; return; }
        var t = setInterval(function () {
          var k = ls('a2h_web_k');
          if (/^d_/.test(k || '')) { clearInterval(t); try { w.close(); } catch (e) {} location.reload(); }
          else if (w.closed) clearInterval(t);
        }, 600);
      };
    }
    return;
  }
  RESTORE = restoreState();
  paintMe();
  loadAlerts();
  route();
})();
