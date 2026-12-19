// Voss Hale Time - phone timesheet (v3.43.0). Talks to the Studio host (/api/ipc) as the paired person.
// Pairing link from Admin > Shared database: http://<host>:3210/m/?k=<token>&u=<windows user>. The link stays in the
// address so "Add to Home Screen" keeps it (iOS gives the home-screen app its own storage).
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var K = qs.get('k') || ls('a2h_k') || ls('a2h_web_k'), U = qs.get('u') || ls('a2h_u') || ls('a2h_web_u'); // v3.46.5: the full app's pairing works here too
  if (qs.get('k')) ls('a2h_k', qs.get('k')); if (qs.get('u')) ls('a2h_u', qs.get('u'));
  // Review (Oct 19): opened from the Home Screen (standalone) the key is already kept and saved here - take it out of the address
  try { if (qs.get('k') && ls('a2h_k') === qs.get('k') && (navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches))) { var su = new URL(location.href); su.searchParams.delete('k'); su.searchParams.delete('u'); history.replaceState(history.state, '', su.pathname + su.search + su.hash); } } catch (e) {}
  // v3.44: the brand goes back to the full Studio (same pairing)
  try { if (K && U) document.getElementById('toApp').href = '/app/?k=' + encodeURIComponent(K) + '&u=' + encodeURIComponent(U); } catch (e) {}
  var PHASES = ['', 'Programming', 'Survey', 'SD', 'DD', 'CD', 'QA/QC', 'Bid', 'CA', 'Closeout', 'PM', 'Add. Services'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var S = { me: null, emp: null, weekOf: sunday(new Date()), day: new Date().getDay(), rows: [], status: 'draft', note: '', dirty: false, projects: null, oh: [], busy: false, failed: '' };
  var $ = function (id) { return document.getElementById(id); };

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function sunday(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - x.getDay()); return iso(x); }
  function addDays(s, n) { var p = s.split('-').map(Number); var d = new Date(p[0], p[1] - 1, p[2] + n); return iso(d); }
  function dateOf(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function fmt(h) { return (Math.round(h * 10) / 10).toString(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shortName(n) { var s = String(n || '').trim(); var m = s.match(/^(.{2,90}?)\s*[-–—]\s*([A-Za-z][A-Za-z .']*?,\s*[A-Z]{2})\s*[-–—]\s*(.{3,})$/); return m ? m[3] : s; }
  function toast(t, bad) { var el = $('toast'); el.textContent = t; el.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(function () { el.className = 'toast'; }, 3200); }

  // Review (Oct 19): no answer in 30 s, or no connection at all, reads as a plain "can't reach" message (like the Project
  // Dashboard phone app), not "Load failed" / "Failed to fetch"
  var NET = 'Can\u2019t reach Studio right now - the host PC may be off, or this phone off the office network. Try again in a minute.';
  function ipc(channel) {
    var args = Array.prototype.slice.call(arguments, 1);
    var ac = typeof AbortController === 'function' ? new AbortController() : null;
    var tm = ac ? setTimeout(function () { try { ac.abort(); } catch (e) {} }, 30000) : null;
    var net = function (e) { clearTimeout(tm); var x = new Error(NET); x.net = true; x.cause = e; throw x; };
    return fetch('/api/ipc', { method: 'POST', signal: ac ? ac.signal : undefined, headers: Object.assign({ 'Content-Type': 'application/json' }, /^d_/.test(K || '') ? { 'x-a2h-device': K } : { 'x-a2h-token': K || '' }), body: JSON.stringify({ user: U, channel: channel, args: args }) })
      .then(function (r) { if (r.status >= 502 && r.status <= 530) net(); if (r.status === 401) { clearTimeout(tm); throw new Error('This phone link is out of date. Scan the code again in Studio (Admin > Shared database).'); } return r.json().catch(net); }, net)
      .then(function (j) { clearTimeout(tm); return j ? j.result : null; });
  }

  // v3.46.1: non-billable lines read "2026  Architecture Discipline", overhead lines "OH  PTO"
  function numOf(pid) { if (/^OH-D-/.test(pid)) { var o = S.oh.find(function (x) { return x.code === pid; }); var y = o && /\b(20\d\d)\b/.exec(o.name); return y ? y[1] : 'NB'; } return /^OH-/.test(pid) ? 'OH' : pid; }
  function nameOf(pid) {
    if (/^OH-/.test(pid)) { var o = S.oh.find(function (x) { return x.code === pid; }); var n = o ? o.name : pid; return /^OH-D-/.test(pid) ? n.replace(/\s*\b20\d\d\b\s*/, ' ').trim() : n; }
    var p = (S.projects || []).find(function (x) { return x.projectId === pid; }); return p ? shortName(p.name) : '';
  }
  function locked() { return S.status === 'submitted' || S.status === 'approved'; }
  function dayTotal(d) { return S.rows.reduce(function (t, r) { return t + (r.hours[d] || 0); }, 0); }
  function weekTotal() { var t = 0; for (var d = 0; d < 7; d++) t += dayTotal(d); return t; }

  function loadWeek() {
    S.busy = true; S.failed = ''; render();
    return ipc('time:getWeek', { employeeId: S.emp.id, weekOf: S.weekOf }).then(function (w) {
      S.busy = false;
      if (!w || w.error) { S.rows = []; S.status = 'draft'; S.failed = (w && w.error) || 'Could not load the week.'; render(); return; }
      var by = {}; (w.entries || []).forEach(function (e) {
        var k = e.projectId + '|' + (e.phase || ''); var d = Math.round((dateOf(e.workDate) - dateOf(S.weekOf)) / 86400000);
        if (!by[k]) by[k] = { projectId: e.projectId, phase: e.phase || '', billable: !!e.billable, note: null, hours: [0, 0, 0, 0, 0, 0, 0] };
        if (d >= 0 && d < 7) by[k].hours[d] = Number(e.hours) || 0; if (d === 0 && e.note) by[k].note = e.note;
      });
      S.rows = Object.keys(by).map(function (k) { return by[k]; });
      S.status = (w.week && w.week.status) || 'draft'; S.note = (w.week && w.week.rejectedNote) || ''; S.dirty = false; render();
    }).catch(function (e) { S.busy = false; S.rows = []; S.failed = e.message; render(); });
  }

  function save(then) {
    S.busy = true; render();
    return ipc('time:saveWeek', { employeeId: S.emp.id, weekOf: S.weekOf, rows: S.rows }).then(function (r) {
      S.busy = false;
      if (!r || r.error) { toast((r && r.error) || 'Not saved', true); render(); return false; }
      S.dirty = false; toast(r.warning ? r.warning : 'Saved - ' + fmt(r.total || weekTotal()) + ' h this week', !!r.warning); render(); if (then) then(); return true;
    }).catch(function (e) { S.busy = false; toast(e.message, true); render(); return false; });
  }
  function setStatus(action) {
    S.busy = true; render();
    ipc('time:setWeekStatus', { employeeId: S.emp.id, weekOf: S.weekOf, action: action }).then(function (r) {
      S.busy = false; if (!r || r.error) { toast((r && r.error) || 'Could not change the week', true); render(); return; }
      toast(action === 'submit' ? 'Week submitted for approval' : 'Week recalled - you can edit it again'); loadWeek();
    }).catch(function (e) { S.busy = false; toast(e.message, true); render(); });
  }
  function shiftWeek(n) {
    var go = function () { S.weekOf = addDays(S.weekOf, 7 * n); S.day = S.weekOf === sunday(new Date()) ? new Date().getDay() : 1; loadWeek(); };
    if (S.dirty && !confirm('Save the changes to this week first?')) { go(); return; }
    if (S.dirty) save(go); else go();
  }
  function step(i, delta) {
    if (locked()) return; var r = S.rows[i]; var v = Math.max(0, Math.min(24, (r.hours[S.day] || 0) + delta)); r.hours[S.day] = Math.round(v * 2) / 2; S.dirty = true; render();
  }
  function typed(i, val) {
    var n = parseFloat(String(val).replace(',', '.')); if (!isFinite(n) || n < 0) n = 0; n = Math.min(24, Math.round(n * 2) / 2);
    S.rows[i].hours[S.day] = n; S.dirty = true; render();
  }

  // ── Sheets: add a project, edit a row
  function openSheet(html) { $('sheet').innerHTML = html; $('sheet').hidden = false; $('sheetBg').hidden = false; }
  function closeSheet() { $('sheet').hidden = true; $('sheetBg').hidden = true; $('sheet').innerHTML = ''; }
  function ensureProjects() {
    if (S.projects) return Promise.resolve(S.projects);
    return ipc('db:getProjects', {}).then(function (p) { S.projects = Array.isArray(p) ? p : []; return S.projects; });
  }
  function addSheet() {
    openSheet('<h3>Add to this week</h3><input class="srch" id="q" type="search" placeholder="Project number or name" autocomplete="off"><div class="res" id="res"><div class="empty">Loading projects...</div></div>');
    var q = $('q'); var paint = function () {
      var t = q.value.trim().toLowerCase(); var have = {}; S.rows.forEach(function (r) { have[r.projectId + '|' + r.phase] = 1; });
      var oh = S.oh.filter(function (o) { return !t || (o.code + ' ' + o.name).toLowerCase().indexOf(t) >= 0; });
      var ps = (S.projects || []).filter(function (p) { return !/complet|closed/i.test(p.status || '') && (!t || (p.projectId + ' ' + p.name + ' ' + (p.projectManager || '')).toLowerCase().indexOf(t) >= 0); }).slice(0, t ? 60 : 25);
      var h = '';
      if (ps.length) h += '<div class="grp">Projects</div>' + ps.map(function (p) { return '<button class="opt" data-pid="' + esc(p.projectId) + '"><div class="num">' + esc(p.projectId) + '</div><div class="nm">' + esc(shortName(p.name)) + '</div><div class="sub">' + esc([p.location, p.projectManager].filter(Boolean).join(' - ')) + '</div></button>'; }).join('');
      var nb = oh.filter(function (o) { return o.nb; }); oh = oh.filter(function (o) { return !o.nb; });
      if (nb.length) h += '<div class="grp">Non-billable</div>' + nb.map(function (o) { var y = /\b(20\d\d)\b/.exec(o.name); return '<button class="opt" data-pid="' + esc(o.code) + '"><div class="num">' + esc(y ? y[1] : 'NB') + '</div><div class="nm">' + esc(o.name.replace(/\s*\b20\d\d\b\s*/, ' ').trim()) + '</div></button>'; }).join('');
      if (oh.length) h += '<div class="grp">Overhead and time off</div>' + oh.map(function (o) { return '<button class="opt" data-pid="' + esc(o.code) + '"><div class="num">OH</div><div class="nm">' + esc(o.name) + '</div></button>'; }).join('');
      $('res').innerHTML = h || '<div class="empty">Nothing matches.</div>';
    };
    ensureProjects().then(paint).catch(function (e) { $('res').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
    q.addEventListener('input', paint); setTimeout(function () { try { q.focus(); } catch (e) {} }, 50);
    $('res').addEventListener('click', function (e) {
      var b = e.target.closest('.opt'); if (!b) return; var pid = b.getAttribute('data-pid');
      if (S.rows.some(function (r) { return r.projectId === pid && r.phase === ''; })) { closeSheet(); toast(pid + ' is already on this week'); return; }
      S.rows.push({ projectId: pid, phase: '', billable: !/^OH-/.test(pid), note: null, hours: [0, 0, 0, 0, 0, 0, 0] }); S.dirty = true; closeSheet(); render();
    });
  }
  function rowSheet(i) {
    var r = S.rows[i]; var oh = /^OH-/.test(r.projectId);
    openSheet('<h3>' + esc(r.projectId) + ' ' + esc(nameOf(r.projectId)) + '</h3>' +
      (oh ? '' : '<label class="fld">Phase<select id="ph">' + PHASES.map(function (p) { return '<option value="' + esc(p) + '"' + (p === r.phase ? ' selected' : '') + '>' + (p || 'No phase') + '</option>'; }).join('') + '</select></label>' +
      '<label class="tgl">Billable<input type="checkbox" id="bl"' + (r.billable ? ' checked' : '') + '></label>') +
      '<div class="acts"><button class="danger" id="rm">Remove row</button><button class="primary" id="ok">Done</button></div>');
    $('rm').onclick = function () { if (r.hours.some(function (h) { return h > 0; }) && !confirm('Remove this row and its ' + fmt(r.hours.reduce(function (a, b) { return a + b; }, 0)) + ' h?')) return; S.rows.splice(i, 1); S.dirty = true; closeSheet(); render(); };
    $('ok').onclick = function () {
      if (!oh) { var ph = $('ph').value; if (ph !== r.phase && S.rows.some(function (x, j) { return j !== i && x.projectId === r.projectId && x.phase === ph; })) { toast('That project and phase is already on another row', true); return; } r.phase = ph; r.billable = $('bl').checked; }
      S.dirty = true; closeSheet(); render();
    };
  }
  $('sheetBg').addEventListener('click', closeSheet);

  // ── Screen
  function render() {
    var app = $('app'); if (!S.emp) return;
    var today = iso(new Date()); var lk = locked(); var end = addDays(S.weekOf, 6);
    var lbl = dateOf(S.weekOf).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' - ' + dateOf(end).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    var rel = S.weekOf === sunday(new Date()) ? 'This week' : S.weekOf < sunday(new Date()) ? 'Past week' : 'Future week';
    var h = '<div class="week"><button class="navb" id="prev" aria-label="Previous week">&lsaquo;</button><div class="lbl">' + rel + '<small>' + lbl + '</small><span class="status st-' + esc(S.status) + '">' + esc(S.status === 'rejected' ? 'returned' : S.status) + '</span></div><button class="navb" id="next" aria-label="Next week">&rsaquo;</button></div>';
    if (S.status === 'rejected' && S.note) h += '<div class="msg" style="margin:4px 12px 8px">Returned: ' + esc(S.note) + '</div>';
    h += '<div class="days">' + DAYS.map(function (d, i) { var ds = addDays(S.weekOf, i); var t = dayTotal(i); return '<button class="day' + (i === S.day ? ' sel' : '') + (ds === today ? ' today' : '') + '" data-day="' + i + '"><div class="d">' + d + '</div><div class="n">' + dateOf(ds).getDate() + '</div><div class="h">' + (t ? fmt(t) : '-') + '</div></button>'; }).join('') + '</div>';
    h += '<div class="list">';
    if (S.failed && !S.busy) h += '<div class="empty" role="alert">' + esc(S.failed) + '<br><button class="retry" id="retry" type="button">Try again</button></div>';
    else if (S.busy && !S.rows.length) h += '<div class="empty">Loading...</div>';
    else if (!S.rows.length) h += '<div class="empty">No projects on this week yet.</div>';
    else h += S.rows.map(function (r, i) {
      return '<div class="row"><button class="p" data-row="' + i + '"><div class="num">' + esc(numOf(r.projectId)) + '</div><div class="nm">' + esc(nameOf(r.projectId) || r.projectId) + '</div><div class="ph">' + esc([r.phase || (/^OH-D-/.test(r.projectId) ? 'Non-billable' : /^OH-/.test(r.projectId) ? 'Overhead' : 'No phase'), /^OH-/.test(r.projectId) ? '' : (r.billable ? 'Billable' : 'Non-billable')].filter(Boolean).join(' - ')) + '</div></button>' +
        '<div class="step"><button data-dec="' + i + '"' + (lk ? ' disabled' : '') + ' aria-label="Less">&minus;</button><input data-in="' + i + '" inputmode="decimal" value="' + (r.hours[S.day] ? fmt(r.hours[S.day]) : '') + '" placeholder="0"' + (lk ? ' disabled' : '') + ' aria-label="Hours"><button data-inc="' + i + '"' + (lk ? ' disabled' : '') + ' aria-label="More">+</button></div></div>';
    }).join('');
    h += '</div>';
    h += '<div class="tot"><span>' + DAYS[S.day] + ' <b>' + fmt(dayTotal(S.day)) + ' h</b></span><span>Week <b>' + fmt(weekTotal()) + ' h</b></span></div>';
    if (S.failed) { app.innerHTML = h; return; }
    if (!lk) h += '<button class="add" id="add">+ Add project or time off</button>';
    var canSubmit = !lk && !S.dirty && weekTotal() > 0 && (S.status === 'draft' || S.status === 'rejected');
    h += '<div class="bar">' + (S.status === 'submitted' ? '<button id="recall"' + (S.busy ? ' disabled' : '') + '>Recall week</button>' : S.status === 'approved' ? '<button disabled>Approved - locked</button>' : '<button id="save"' + (S.dirty && !S.busy ? '' : ' disabled') + '>' + (S.dirty ? 'Save' : 'Saved') + '</button><button class="primary" id="submit"' + (canSubmit && !S.busy ? '' : ' disabled') + '>Submit week</button>') + '</div>';
    var ae = document.activeElement; var focusIdx = ae && ae.getAttribute && ae.getAttribute('data-in');
    app.innerHTML = h;
    if (focusIdx != null) { var el = app.querySelector('[data-in="' + focusIdx + '"]'); if (el) el.focus(); }
  }
  $('app').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.id === 'retry') loadWeek(); else if (t.id === 'retryStart') boot(); else if (t.id === 'prev') shiftWeek(-1); else if (t.id === 'next') shiftWeek(1);
    else if (t.id === 'add') addSheet(); else if (t.id === 'save') save();
    else if (t.id === 'submit') { if (confirm('Submit ' + fmt(weekTotal()) + ' h for approval?')) setStatus('submit'); }
    else if (t.id === 'recall') setStatus('recall');
    else if (t.hasAttribute('data-day')) { S.day = Number(t.getAttribute('data-day')); render(); }
    else if (t.hasAttribute('data-dec')) step(Number(t.getAttribute('data-dec')), -0.5);
    else if (t.hasAttribute('data-inc')) step(Number(t.getAttribute('data-inc')), 0.5);
    else if (t.hasAttribute('data-row') && !locked()) rowSheet(Number(t.getAttribute('data-row')));
  });
  $('app').addEventListener('change', function (e) { var i = e.target.getAttribute('data-in'); if (i != null) typed(Number(i), e.target.value); });
  $('app').addEventListener('focusin', function (e) { if (e.target.hasAttribute('data-in')) setTimeout(function () { try { e.target.select(); } catch (x) {} }, 0); });

  // ── Start
  function stop(html) { $('app').innerHTML = '<div class="msg">' + html + '</div>'; }
  if (!K || !U) { stop('<b>Not paired yet.</b><br>On your PC open Studio, go to Admin &gt; Shared database and scan the phone code with this iPhone\'s camera.'); return; }
  function boot() {
    stop('Loading\u2026');
    ipc('app:getCurrentUser').then(function (me) {
      if (!me || !me.employee) { stop('<b>' + esc(U) + '</b> is not linked to an employee in Studio. Ask an admin to set your Windows login under Employees.'); return; }
      S.me = me; S.emp = me.employee; $('who').textContent = me.employee.name;
      return ipc('time:getMeta').then(function (m) { S.oh = ((m && m.nonBillable) || []).map(function (n) { return { code: n.code, name: n.name, nb: true }; }).concat(((m && m.overheadCodes) || []).filter(function (o) { return !o.legacy; })); }).then(function () { return ensureProjects().catch(function () {}); }).then(loadWeek);
    }).catch(function (e) { stop(esc(e.message) + '<br><br><button class="retry" id="retryStart" type="button">Try again</button>'); });
  }
  boot();
  // back online: pick up where it stopped
  window.addEventListener('online', function () { if (!S.emp) boot(); else if (S.failed) loadWeek(); });
  window.addEventListener('beforeunload', function (e) { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
})();
