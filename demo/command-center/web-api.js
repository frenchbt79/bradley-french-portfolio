(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  var K = q.get('k'), U = q.get('u');
  try { if (K && U) { localStorage.setItem('a2h_web_k', K); localStorage.setItem('a2h_web_u', U); } else { K = localStorage.getItem('a2h_web_k'); U = localStorage.getItem('a2h_web_u'); } } catch (e) {}
  // Review (Oct 19): in Safari the key stays in the address so "Add to Home Screen" keeps it (Oct 16 decision). Running as
  // the Home Screen app (standalone) it has already been kept and is saved on this device, so it comes out of the address there.
  try { var SA = navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); if (SA && q.get('k') && localStorage.getItem('a2h_web_k') === q.get('k')) { var su = new URL(location.href); su.searchParams.delete('k'); su.searchParams.delete('u'); history.replaceState(history.state, '', su.pathname + su.search + su.hash); } } catch (e) {}
  try { if (q.get('native') === '1') sessionStorage.setItem('a2h_native', '1'); } catch (e) {}
  var NATIVE = false; try { NATIVE = sessionStorage.getItem('a2h_native') === '1'; } catch (e) {}
  window.__A2H_WEB = true; window.__A2H_NATIVE = NATIVE;
  // Review (Oct 19): diagnostics (the tap recorder switch on More) only show on a phone opened once with debug=1 (debug=0 hides
  // them again), or while the recorder is on, so it can be switched off
  try { if (q.get('debug') === '1') localStorage.setItem('a2h_debug', '1'); else if (q.get('debug') === '0') localStorage.removeItem('a2h_debug'); window.__A2H_DEBUG = localStorage.getItem('a2h_debug') === '1' || localStorage.getItem('a2h_taplog') === '1'; } catch (e) {}
  // The iPhone demo app opens with demo=<firm id>: a "Back" button returns to its picker
  try { if (q.get('demo')) sessionStorage.setItem('a2h_demo', q.get('demo')); } catch (e) {}
  var DEMO = ''; try { DEMO = NATIVE ? sessionStorage.getItem('a2h_demo') || '' : ''; } catch (e) {}
  window.__A2H_DEMO = DEMO;
  // An iPhone alert that was tapped opens its page. Cold start: the app's pairing page passes go=<page>&gp=<params>.
  // App already open: listen directly when the native bridge is reachable from this page.
  var GO = q.get('go'), GP = null; try { GP = q.get('gp') ? JSON.parse(q.get('gp')) : null; } catch (e) {}
  var goTo = function (page, params) { if (!page) return; var n = 0; var t = setInterval(function () { n++; if (document.querySelector('.main-content, .page-content, .mob-tabs') || n > 40) { clearInterval(t); try { window.dispatchEvent(new CustomEvent('a2h-navigate', { detail: { page: String(page), params: params || {} } })); } catch (e) {} } }, 250); };
  if (GO) { goTo(GO, GP); try { var cu = new URL(location.href); cu.searchParams.delete('go'); cu.searchParams.delete('gp'); history.replaceState(null, '', cu.pathname + cu.search); } catch (e) {} }
  try { var PNw = NATIVE && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications; if (PNw && PNw.addListener) PNw.addListener('pushNotificationActionPerformed', function (a) { var d = (a && a.notification && a.notification.data) || {}; goTo(d.page, d.params); }); } catch (e) {}
  document.documentElement.classList.add('is-web');
  // Sign in with Microsoft (Voss Hale account) issues this device its own key; the password is only typed on Microsoft's page.
  var MS_BTN = '<p style="margin:18px 0 0"><a href="/auth/login' + (NATIVE ? '?native=1' : '') + '" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#2F2F2F;color:#fff;font-weight:600;text-decoration:none">Sign in with Microsoft</a></p>';
  // Review (Oct 19): signed out in a browser with no remembered demo picker could be a dead end (the picker link refused,
  // Microsoft not set up). The pick-a-person link goes to the remembered picker when there is one, is taken away only when
  // this host says the picker is off, and the page always says how to pair with a phone code.
  var DEMO_LINK = '<p class="a2h-demo" style="text-align:center;margin:18px 0 0"><a href="/auth/demo?to=app" style="color:#5CB0C6;font-weight:600;text-decoration:none">Demo: pick a person</a></p>';
  var PAIR_TXT = '<p style="color:#8E8E93;font-size:13px;text-align:center;margin:16px 8px 0">No Microsoft account on this phone? Ask an Voss Hale admin for a phone code (Admin \u203a Shared database \u203a Show phone code) and scan it with the camera.</p>';
  function demoLink() {
    var s = ''; try { s = localStorage.getItem('a2h_demo_picker') || ''; } catch (e) {}
    var href = '/auth/demo?to=app' + (s ? '&' + s : '');
    var els = document.querySelectorAll('.a2h-demo'); for (var i = 0; i < els.length; i++) { var a = els[i].querySelector('a'); if (a) a.href = href; }
    if (s) return;
    try { fetch(href, { cache: 'no-store' }).then(function (r) { if (r && r.status === 403) { var e2 = document.querySelectorAll('.a2h-demo'); for (var j = 0; j < e2.length; j++) e2[j].style.display = 'none'; } }, function () {}); } catch (e) {}
  }
  if (!K || !U) {
    // Demo / Chrome app on the Studio PC (Oct 2026, Bradley): no Microsoft sign-in - straight to pick-a-person
    if (!NATIVE && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) { location.replace('/auth/demo'); return; }
    window.__A2H_NOKEY = true;
    // v3.102 (Bradley): signed out on a phone / phone window = a proper sign-in screen (it could stay black: the page
    // was drawn on DOMContentLoaded, which had sometimes already fired). Microsoft's own page takes the ID and password.
    var signIn = function () {
      var r = document.getElementById('root');
      if (!r) return;
      var h = new Date().getHours();
      var day = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      document.body.style.background = '#000';
      r.innerHTML =
        '<div style="min-height:100vh;background:#000;color:#F2F2F2;font:16px/1.45 -apple-system,Segoe UI,system-ui,sans-serif">' +
        '<section style="position:relative;isolation:isolate;overflow:hidden;padding:calc(54px + env(safe-area-inset-top)) 22px 64px;min-height:300px">' +
        '<div style="position:absolute;inset:0;z-index:-2;background:url(brand/hero-campus.jpg?v=2) 70% 40%/cover no-repeat;opacity:.5;filter:saturate(.85)"></div>' +
        '<div style="position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.1)),linear-gradient(180deg,rgba(0,0,0,.1) 0%,rgba(0,0,0,.4) 55%,#000 100%)"></div>' +
        '<div style="display:flex;align-items:center;gap:12px;margin-bottom:28px"><img src="brand/a2h-logo-reversed.png" alt="Voss Hale" style="height:30px">' +
        '<span style="font:600 12px/13px Segoe UI,sans-serif;letter-spacing:.2em;text-transform:uppercase;padding-left:12px;border-left:1.5px solid #5CB0C6">Command<br>Center</span></div>' +
        '<div style="font-size:12.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.8);margin-bottom:6px">' + day + '</div>' +
        '<h1 style="font:600 32px/38px Segoe UI,sans-serif;margin:0 0 6px">' + (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + '</h1>' +
        '<p style="margin:0;color:rgba(255,255,255,.85)">Sign in with your Voss Hale Microsoft account.</p></section>' +
        '<div style="padding:0 16px;margin-top:-26px;position:relative">' +
        '<a href="/auth/login' + (NATIVE ? '?native=1' : '') + '" style="display:flex;align-items:center;justify-content:center;gap:12px;background:#fff;color:#1B1B1B;border-radius:14px;padding:15px;font-weight:600;font-size:16.5px;text-decoration:none">' +
        '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect width="9" height="9" fill="#F25022"/><rect x="11" width="9" height="9" fill="#7FBA00"/><rect y="11" width="9" height="9" fill="#00A4EF"/><rect x="11" y="11" width="9" height="9" fill="#FFB900"/></svg>Sign in with Microsoft</a>' +
        '<p style="color:#8E8E93;font-size:13px;text-align:center;margin:16px 8px 0">Microsoft asks for your ID and password, and approval on your phone if Voss Hale requires it. Studio never sees your password.</p>' +
        (NATIVE ? '' : DEMO_LINK + PAIR_TXT) +
        (NATIVE ? '<p style="text-align:center;margin:18px 0 0"><a href="capacitor://localhost/?reset=1" style="color:#5CB0C6;font-weight:600;text-decoration:none">Pair this iPhone with a phone code</a></p>' : '') +
        '</div></div>';
      if (!NATIVE) demoLink();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', signIn);
    else signIn();
    return;
  }
  // A per-person phone key (d_...) goes in x-a2h-device and the host decides who you are; an old shared-token link
  // still works on the office Wi-Fi. If the host refuses the key (revoked, or an old link over the internet), go to pairing.
  var AUTH = /^d_/.test(K) ? { 'x-a2h-device': K } : { 'x-a2h-token': K };
  var repairing = false;
  // picker (Oct 2026): the host runs pick-a-person sign-in and this key ended (12 h unused, or signed out): pick again
  // the demo picker this phone signed in from (saved by /auth/demo): sign-out and an ended sign-in go back to it
  function pickerUrl() { try { var s = localStorage.getItem('a2h_demo_picker'); return s ? '/auth/demo?to=app&' + s : ''; } catch (e) { return ''; } }
  function needRepair(msg, picker) {
    if (repairing) return; repairing = true;
    try { localStorage.removeItem('a2h_web_k'); localStorage.removeItem('a2h_web_u'); } catch (e) {}
    if (picker && !NATIVE && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) { location.replace('/auth/demo'); return; }
    if (picker && pickerUrl()) { location.replace(pickerUrl()); return; }
    if (NATIVE) { var o = document.createElement('div'); o.setAttribute('role', 'alertdialog'); o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.45 -apple-system,system-ui,sans-serif;text-align:center'; o.innerHTML = '<div style="max-width:340px"><div style="font-size:21px;font-weight:600;margin-bottom:8px">' + (picker ? 'Pick your name again' : 'This firm needs a new phone code') + '</div><div style="color:#aaa;margin-bottom:22px">' + String(msg || 'The phone key was turned off on the firm\u2019s Studio.').replace(/</g, '&lt;') + '</div><a href="capacitor://localhost/?reset=1" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#2F7A8E;color:#fff;text-decoration:none;font-weight:600">Back to the firm list</a></div>'; (document.body || document.documentElement).appendChild(o); return; }
    var r = document.getElementById('root'); if (r) r.innerHTML = '<div style="max-width:420px;margin:18vh auto;padding:24px;font:15px/1.5 -apple-system,Segoe UI,system-ui,sans-serif"><h2 style="margin:0 0 8px;font-size:20px">' + (picker ? 'Sign in again' : 'Pair this phone again') + '</h2><p style="margin:0;color:#777">' + String(msg || 'This phone needs a new phone code.').replace(/</g, '&lt;') + '</p>' + MS_BTN + DEMO_LINK.replace('text-align:center;', '') + PAIR_TXT.replace('text-align:center;', '') + '</div>';
    if (r) demoLink();
  }
  function toast(msg) { try { window.dispatchEvent(new CustomEvent('a2h-web-toast', { detail: msg })); } catch (e) {} }
  function saveFile(f) {
    try {
      var bin = atob(f.data), n = bin.length, u8 = new Uint8Array(n); for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
      var ext = (f.name.split('.').pop() || '').toLowerCase();
      var type = { pdf: 'application/pdf', csv: 'text/csv', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', txt: 'text/plain', html: 'text/html' }[ext] || 'application/octet-stream';
      var url = URL.createObjectURL(new Blob([u8], { type: type }));
      var a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    } catch (e) { toast('Could not open ' + f.name); }
  }
  // A link never replaces the app. Outlook-on-the-web compose links become mailto (the phone's Mail app); a Gmail compose
  // link (v3.106 default) does too on a phone or tablet, and opens in a new tab on a computer's browser;
  // other links open in a new tab, and when the browser blocks that (not from a tap) a small "Open" banner is shown.
  var IS_PHONE = /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent || ''));
  function toMailto(u) { try { var x = new URL(u); if (/outlook\.(office|office365|live)\.com$/i.test(x.hostname) && /compose/i.test(x.pathname)) { var p = x.searchParams, q = []; ['cc', 'subject', 'body'].forEach(function (k) { if (p.get(k)) q.push(k + '=' + encodeURIComponent(p.get(k))); }); return 'mailto:' + (p.get('to') || '') + (q.length ? '?' + q.join('&') : ''); } if (IS_PHONE && x.hostname === 'mail.google.com' && x.searchParams.get('view') === 'cm') { var g = x.searchParams, r = []; [['cc', 'cc'], ['bcc', 'bcc'], ['su', 'subject'], ['body', 'body']].forEach(function (k) { if (g.get(k[0])) r.push(k[1] + '=' + encodeURIComponent(g.get(k[0]))); }); return 'mailto:' + (g.get('to') || '') + (r.length ? '?' + r.join('&') : ''); } } catch (e) {} return null; }
  function linkBanner(u) { try { var old = document.querySelector('.web-ext'); if (old) old.remove(); var b = document.createElement('div'); b.className = 'web-ext'; b.setAttribute('role', 'status'); var s = document.createElement('span'); s.textContent = 'Open the link?'; var a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open'; a.onclick = function () { setTimeout(function () { b.remove(); }, 50); }; var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Dismiss'); x.onclick = function () { b.remove(); }; b.appendChild(s); b.appendChild(a); b.appendChild(x); document.body.appendChild(b); setTimeout(function () { b.remove(); }, 15000); } catch (e) {} }
  function openUrl(u) {
    u = String(u || ''); var m = toMailto(u); if (m) u = m;
    if (/^(mailto|tel|sms):/i.test(u)) { location.href = u; return; }
    var w = null; try { w = window.open(u, '_blank'); if (w) w.opener = null; } catch (e) {}
    if (!w) linkBanner(u);
  }
  var HOST_READ = /^(get|list|html|pdf$|xlsx|export|preview|status|resolve|totals|summary|scan|search|report$|read|ask|identify|manual$|manualAsset|manualExportPdf|balance|ledger|firm$|pm$|due|reports|schedules|scheduleRuns|datasets|guess|inspect|link$|linkTables|linkTest|linkPick|pickFile|log$|reconcile|aging|forecast|financeCharges$|notes|receipts|retainers|statements|statement$|statementOpen|statementPdf|creditsOf|milestoneReady|milestones$|progress|rules$|templates|weekTotals|images|labourByProject|missingWeeks|myWeeks|pendingWeeks|myProjects|allSummary|batches|openReceipt|openPdf|openProjectFolder|openInMaps|openExternal|composeEmail|holidayHours|outCalendar|dbMode|gatewayStatus|openFile|checkExistingProjects|reqList|reqExport|rolloverExport|empGet|policyGet|aiSettingsGet|settingsGet|test$|imageOpen|remind$|prebill$|email$|statementEmail|notify$|all$|board$|favorites$|history$|projectHours$|retainage$|projectGet$|msInfo$|ceList$|localGet$|prefsGet$|setDirty$|overlay$|popup$|run$|people$|fromScreenshot$|fromText$|ocr$|extractTable$|quiet$)/;
  // A dropped connection (phone changing networks, host restarting) retries before giving up - reads on any failure,
  // everything when the host could not be reached at all (Cloudflare 5xx means the request never got to it)
  // Review (Oct 19): the shim's own word list called reads saves (settingsGet, datasets, openPdf, exports: no retry, emptied the
  // saved reads) and missed saves (decide, void, revoke: retried and cached). The host's list (shared.js READ_RE, the one it
  // audits by) now decides, plus a few lookups it records but that change nothing; the word list is only the fallback.
  var WRITE = /(save|set|add|create|update|upsert|delete|remove|submit|approve|return|reject|import|upload|send|mark|clear|reset|sign|move|rename|toggle|link|write|put|post|cancel|request|record|restore|backup|apply|fix|merge|assign|publish|install|copy|open|export|print|seed|switch|start|stop)/i;
  var LOOKUP = /^(meta|runs|mapList|ajGet|nbList|weekSummary|warnings|costs)$/;
  var READ = { test: function (c) { var v = String(c).split(':').pop(); return HOST_READ ? HOST_READ.test(v) || LOOKUP.test(v) : !WRITE.test(v); } };
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Instant start - the phone keeps the last answer to each read (localStorage, per host and user). A read shows the
  // saved answer if the host takes longer than 0.3 s (or is unreachable), then the fresh answer is saved and the page is told
  // (a2h-fresh-data) so it can redraw. Sensitive areas (HR files, 401(k), signatures, money, audit) are never kept on the phone.
  var CKEY = 'a2hc1:' + location.host + ':' + U + ':';
  // Oct 2026 phone test: queues people act on (weeks to approve, time-off requests, week status) always come from the host -
  // a cached copy showed Ryan an approvals list without Laura's re-sent week for 10+ s
  var NOCACHE = /(401k|k401|sig|salary|cost|rate|invoice|fin|qb|ajera|manual|audit|export|backup|health|clientlog|search|ask|assistant|ai|file|doc|image|attach|pending|approv|week|reqlist|leave|notif|open|settingsGet)/i;
  function cacheable(ch) { return READ.test(ch) && !NOCACHE.test(ch); }
  function ckey(ch, args) { var s = ch + '|' + JSON.stringify(args || []); var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return CKEY + ch + ':' + (h >>> 0).toString(36); }
  function cget(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function cput(k, v) { try { var s = JSON.stringify({ t: Date.now(), v: v }); if (s.length > 1500000) return; try { localStorage.setItem(k, s); } catch (e) { var ks = []; for (var i = 0; i < localStorage.length; i++) { var kk = localStorage.key(i); if (kk && kk.indexOf('a2hc1:') === 0) { var o = cget(kk); ks.push([kk, (o && o.t) || 0]); } } ks.sort(function (a, b) { return a[1] - b[1]; }); ks.slice(0, Math.ceil(ks.length / 2)).forEach(function (x) { localStorage.removeItem(x[0]); }); try { localStorage.setItem(k, s); } catch (e2) {} } } catch (e) {} }
  var freshT = null; function fresh() { clearTimeout(freshT); freshT = setTimeout(function () { window.dispatchEvent(new CustomEvent('a2h-fresh-data')); }, 400); }
  function good(v) { return v != null && !(v && typeof v === 'object' && !Array.isArray(v) && v.error); }
  // Oct 2026 phone speed (P1): a tab switch asked the host for the whole project list again (520 kB, often 2-3 copies at
  // once). Two identical reads in flight share one request; a good answer to a cacheable read is reused for MEMO_MS.
  // Only "pure" reads are shared - read by this file's rule and by the host's (shared.js READ_RE, filled in by build());
  // any other call (a save, anything unclear) empties the memory before it is sent and again when it answers, so nothing
  // read before a save is shown after it. Each caller gets its own copy (a page may sort or edit what it was given).
  var MEMO_MS = 20000, memo = {}, inflight = {}, gen = 0;
  function pureRead(ch) { return READ.test(ch) && !!HOST_READ && HOST_READ.test(String(ch).split(':').pop()); }
  // Review (Oct 16): what other people change from their own phones (status, time off, HR, teams, notes, who is signed in) and
  // reads that do something (run, test, remind) are never kept - only shared while in flight - so a phone never shows a
  // coworker's status or an approved request's balance up to 20 s late
  var MEMO_NO = /^(status|pto|hr|leave|team|notes|devices|save|push|notif|app|auth|win|menu|demo|digest):|:(run|test|remind|getTimesheet|history|report|outCalendar|identify)$/;
  function memoOk(ch) { return cacheable(ch) && !MEMO_NO.test(String(ch)); }
  function forget() { gen++; memo = {}; inflight = {}; }
  // the app coming back to the front starts fresh (the pages reload what they show on visibilitychange / focus)
  try { document.addEventListener('visibilitychange', function () { if (!document.hidden) forget(); }); } catch (e) {}
  function copy(v) { if (v == null || typeof v !== 'object') return v; try { return typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)); } catch (e) { return JSON.parse(JSON.stringify(v)); } }
  function hostRead(channel, args) {
    if (!pureRead(channel)) { forget(); return remote(channel, args).then(function (v) { forget(); return v; }); }
    var k = channel + '|' + JSON.stringify(args || []), m = memo[k];
    if (m && Date.now() - m.t < MEMO_MS) return Promise.resolve(copy(m.v));
    var f = inflight[k];
    if (!f) { var g = gen; f = inflight[k] = remote(channel, args).then(function (v) { if (inflight[k] === f) delete inflight[k]; if (g === gen && good(v) && memoOk(channel)) memo[k] = { t: Date.now(), v: v }; return v; }); }
    return f.then(copy);
  }
  window.__a2hMemo = { forget: forget, size: function () { return Object.keys(memo).length; } };
  function viaCache(channel, args) {
    if (!cacheable(channel)) { if (READ.test(channel)) return hostRead(channel, args); /* a save: forget saved reads of the same area (time:*, status:*, ...) so nothing stale shows after it */ forget(); return remote(channel, args).then(function (v) { forget(); if (good(v)) { try { var pre = CKEY + String(channel).split(':')[0] + ':'; for (var i = localStorage.length - 1; i >= 0; i--) { var kk = localStorage.key(i); if (kk && kk.indexOf(pre) === 0) localStorage.removeItem(kk); } } catch (e) {} } return v; }); }
    var k = ckey(channel, args), c = cget(k), late = false;
    var net = hostRead(channel, args).then(function (v) { if (good(v)) { var same = c && JSON.stringify(c.v) === JSON.stringify(v); cput(k, v); if (c && late && !same) fresh(); } return v; });
    if (!c) return net;
    return Promise.race([net.then(function (v) { return { v: v }; }), wait(300).then(function () { return null; })]).then(function (x) { if (x) return good(x.v) ? x.v : c.v; late = true; return c.v; });
  }
  window.__a2hClearCache = function () { forget(); try { for (var i = localStorage.length - 1; i >= 0; i--) { var kk = localStorage.key(i); if (kk && kk.indexOf('a2hc1:') === 0) localStorage.removeItem(kk); } } catch (e) {} };
  var offCbs = [], offAt = 0;
  function offline(channel, msg) { var n = Date.now(); if (n - offAt < 20000) return; offAt = n; offCbs.forEach(function (cb) { try { cb({ channel: channel, error: msg || OFFLINE }); } catch (e) {} }); }
  // Review (Oct 19): a request the host never answers (Wi-Fi with no way through, a host stuck mid-restart) used to spin for
  // good. Each one now gives up after a while: reads like an unreachable host, a save with a message that it may have gone through.
  var SLOW_MS = 30000, SLOW_WRITE_MS = 90000, LONG_MS = 180000, LONG = /(ask|assistant|ai|ajera|acx|acv|qb|import|upload|export|backup|restore|report|pdf|ocr|fromScreenshot|fromText|sync|run)/i;
  function limitFor(channel) { return LONG.test(channel) ? LONG_MS : READ.test(channel) ? SLOW_MS : SLOW_WRITE_MS; }
  function remote(channel, args, tries) {
    tries = tries || 0;
    var ac = typeof AbortController === 'function' ? new AbortController() : null, late = false;
    var tm = ac ? setTimeout(function () { late = true; try { ac.abort(); } catch (e) {} }, limitFor(channel)) : null;
    function done() { if (tm) clearTimeout(tm); tm = null; }
    return fetch('/api/ipc', { method: 'POST', signal: ac ? ac.signal : undefined, headers: Object.assign({ 'Content-Type': 'application/json' }, AUTH), body: JSON.stringify({ user: U, channel: channel, args: args }) })
      .then(function (r) { if (r.status >= 500) { done(); if (tries < 2) return wait(1200 * (tries + 1)).then(function () { return remote(channel, args, tries + 1); }); if (READ.test(channel)) { offline(channel); return null; } return { error: OFFLINE }; } return r.json().then(function (j) {
        done();
        if (r.status === 401) { needRepair(j && j.error, j && j.picker); return { error: (j && j.error) || 'This device is no longer paired. Scan a new phone code.' }; }
        (j.files || []).forEach(saveFile);
        (j.external || []).forEach(openUrl);
        return j.result;
      }); })
      .catch(function (e) { done(); if (late) { if (READ.test(channel)) { offline(channel, SLOW); return null; } return { error: SLOW_SAVE }; } if (READ.test(channel)) { if (tries < 2 && navigator.onLine !== false) return wait(1200 * (tries + 1)).then(function () { return remote(channel, args, tries + 1); }); offline(channel); return null; } return { error: OFFLINE }; });
  }
  var SLOW = 'Studio is taking too long to answer. Check the connection, then pull down to try again.';
  var SLOW_SAVE = 'Studio did not answer in time. It may still have saved - check before you try again.';
  var OFFLINE = NATIVE ? 'Cannot reach Studio - the host PC has to be on with Studio open.' : 'Cannot reach Studio on the host PC - it has to be running, and this phone on the office Wi-Fi.';
  var list = function (v) { return Array.isArray(v) ? v.filter(Boolean).join(',') : String(v || ''); };
  var LOCAL = {
    'shell:openExternal': function (url) { var u = String(url || '').trim(); if (/^www\./i.test(u)) u = 'https://' + u; if (!/^(https?:\/\/|mailto:|tel:)/i.test(u)) return { error: 'Only web, mailto: and tel: links can be opened' }; openUrl(u); return { success: true }; },
    'shell:openIcs': function (a) { a = a || {}; if (NATIVE) { if (!a.url) return { error: 'Update Studio on the host PC first.' }; try { var BR = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser; if (BR && BR.open) { BR.open({ url: a.url }); return { success: true }; } location.href = 'capacitor://localhost/?openurl=' + encodeURIComponent(a.url) + '&back=' + encodeURIComponent(location.pathname + location.search); return { success: true }; } catch (e) { return { error: e.message }; } } try { var b = new Blob([String(a.text || '')], { type: 'text/calendar' }); var l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = String(a.name || 'calendar.ics'); document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(l.href); l.remove(); }, 4000); return { success: true }; } catch (e) { return { error: e.message }; } },
    'shell:openInMaps': function (query) { var s = String(query || '').trim(); if (!s) return { error: 'Nothing to look up' }; openUrl((/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 'https://maps.apple.com/?q=' : 'https://www.google.com/maps/search/?api=1&query=') + encodeURIComponent(s)); return { success: true }; },
    'shell:composeEmail': function (a) { a = a || {}; var to = list(a.to); if (!to) return { error: 'No valid e-mail addresses selected' }; var p = []; if (a.cc && list(a.cc)) p.push('cc=' + encodeURIComponent(list(a.cc))); if (a.subject) p.push('subject=' + encodeURIComponent(a.subject)); if (a.body) p.push('body=' + encodeURIComponent(a.body)); if (!IS_PHONE) { var g = ['view=cm', 'fs=1', 'to=' + encodeURIComponent(to)]; if (a.cc && list(a.cc)) g.push('cc=' + encodeURIComponent(list(a.cc))); if (a.subject) g.push('su=' + encodeURIComponent(a.subject)); if (a.body) g.push('body=' + encodeURIComponent(String(a.body).slice(0, 4000))); openUrl('https://mail.google.com/mail/?' + g.join('&')); return { success: true, count: to.split(',').length, via: 'gmail' }; } location.href = 'mailto:' + to + (p.length ? '?' + p.join('&') : ''); return { success: true, count: to.split(',').length, via: 'mailto' }; },
    // A phone cannot open the project folder on the server - show the project page instead
    'shell:openProjectFolder': function (projectId) { if (projectId) { try { window.dispatchEvent(new CustomEvent('a2h-navigate', { detail: { page: 'project', params: { projectId: String(projectId) } } })); } catch (e) {} } return { success: true, web: true }; },
    'shared:get': function () { return { mode: 'web', web: true, user: U }; },
    'shared:set': function () { return { error: 'Change the shared database on the host PC.' }; },
    'shared:test': function () { return { error: 'Not available here.' }; },
    'dbshare:get': function () { return { enabled: false, active: false }; },
    'dbshare:set': function () { return { error: 'Not available here.' }; },
    'dbshare:syncNow': function () { return { error: 'Not available here.' }; },
    'upd:status': function () { return { available: false, web: true }; },
    'upd:check': function () { return { available: false }; }, 'upd:install': function () { return { error: 'Updates install on the PCs.' }; }, 'upd:setFeed': function () { return { error: 'Not available here.' }; }, 'upd:setDirty': function () { return { success: true }; },
    'auth:gatewayLogin': function () { return { error: 'Not available here.' }; }, 'auth:gatewayLogout': function () { return { success: true }; }, 'auth:gatewayStatus': function () { return { signedIn: false }; },
    'auth:signInPassword': function () { return { error: 'On a phone, use Sign in with Microsoft.' }; },
    'auth:signInAs': function () { return { error: 'On a phone, pair as that person instead (Admin › Shared database › Show phone code).' }; },
    // Sign out forgets this phone's key (both apps) and leaves; it never resolves, so the caller's reload() can't win the race.
    // Oct 2026: it also asks the host to turn this key off (devices:revokeSelf) - at most 1.5 s, then leaves either way
    'auth:signOut': function () { try { ['a2h_web_k', 'a2h_web_u', 'a2h_k', 'a2h_u'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} var left = false; function leave() { if (left) return; left = true; location.replace(pickerUrl() || (NATIVE ? 'capacitor://localhost/?reset=1' : /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? '/auth/demo' : location.pathname)); } if (K && /^d_/.test(K)) { try { var ac = typeof AbortController === 'function' ? new AbortController() : null; setTimeout(function () { try { if (ac) ac.abort(); } catch (e) {} leave(); }, 1500); fetch('/api/ipc', { method: 'POST', keepalive: true, signal: ac ? ac.signal : undefined, headers: Object.assign({ 'Content-Type': 'application/json' }, AUTH), body: JSON.stringify({ user: U, channel: 'devices:revokeSelf', args: [] }) }).then(leave, leave); } catch (e) { leave(); } } else leave(); return new Promise(function () {}); },
    'app:setDbMode': function () { return { error: 'Switch databases on the host PC.' }; }, 'app:rebuildDemo': function () { return { error: 'Not available here.' }; },
    'file:read': function () { return { error: 'Files are picked on a PC.' }; }, 'file:readText': function () { return { error: 'Files are picked on a PC.' }; },
    'dialog:openFile': function () { return { canceled: true }; }, 'adddata:read': function () { return { error: 'Files are added on a PC.' }; }, 'adddata:pick': function () { return { canceled: true, paths: [] }; },
    'scan:folder': function () { return null; }, 'scan:project': function () { return { error: 'Folder scans run on a PC.' }; }, // the project page's automatic folder look-up is skipped quietly
    'win:overlay': function () { return null; }, 'win:notify': function () { return null; }, 'win:prefsGet': function () { return {}; }, 'win:prefsSet': function () { return { success: true }; }, 'win:progress': function () { return null; }, 'win:openUserData': function () { return { error: 'Not available here.' }; }, 'backup:offsite': function () { return { error: 'Not available here.' }; },
    'menu:popup': function () { return null; }
  };
  var ipcRenderer = {
    invoke: function (channel) { var args = Array.prototype.slice.call(arguments, 1); while (args.length && args[args.length - 1] === undefined) args.pop(); if (LOCAL[channel]) { try { return Promise.resolve(LOCAL[channel].apply(null, args)); } catch (e) { return Promise.resolve({ error: e.message }); } } if (channel === 'app:getSystemInfo') return remote(channel, args).then(function (r) { return r && typeof r === 'object' ? Object.assign({}, r, { shared: { mode: 'web' } }) : r; }); return viaCache(channel, args); },
    on: function () {}, removeListener: function () {}, removeAllListeners: function () {}
  };
  var contextBridge = { exposeInMainWorld: function (k, v) { window[k] = v; } };
  // A browser has no path for a dropped file (Electron's webUtils exists only on the desktop)
  var webUtils = { getPathForFile: function () { return ''; } };

// Every handler returns { error } on failure. The renderer registers one listener (onApiError) and shows a toast,
// so a failed save never disappears silently. Callers still get the { error } result as before.
let errorListener = null;
const inv = (channel, ...args) =>
  ipcRenderer.invoke(channel, ...args).then(r => {
    if (r && typeof r === 'object' && r.error && errorListener) {
      try {
        errorListener({ channel, error: String(r.error) });
      } catch (e) {}
    }
    return r;
  });

contextBridge.exposeInMainWorld('api', {
  // Electron 32+ removed File.path; a dropped file's path on disk comes from webUtils
  pathForFile: f => {
    try {
      return (webUtils && webUtils.getPathForFile(f)) || '';
    } catch {
      return '';
    }
  },
  onApiError: cb => {
    errorListener = typeof cb === 'function' ? cb : null;
  },
  // Milestone completion flags
  expGetMeta: () => inv('exp:getMeta'),
  expGetWeek: args => inv('exp:getWeek', args),
  expSave: args => inv('exp:save', args),
  expDelete: args => inv('exp:delete', args),
  expSaveSettings: args => inv('exp:saveSettings', args),
  expReport: args => inv('exp:report', args),
  feeGetForProject: args => inv('fee:getForProject', args),
  feeGetSummary: () => inv('fee:getSummary'),
  wcGetWeeks: args => inv('wc:getWeeks', args),
  wcSave: args => inv('wc:save', args),
  wcGetLast: args => inv('wc:getLast', args),
  wcGetProjectLog: args => inv('wc:getProjectLog', args),
  teamMyProjects: args => inv('team:myProjects', args),
  teamHideProject: args => inv('team:hideProject', args),
  teamLeaveProject: args => inv('team:leaveProject', args),
  teamGet: args => inv('team:get', args),
  teamAllSummary: () => inv('team:allSummary'),
  plannerWeekTotals: () => inv('planner:weekTotals'),
  planMine: args => inv('plan:mine', args),
  planProject: args => inv('plan:project', args),
  planSave: args => inv('plan:save', args),
  planWeekTotal: args => inv('plan:weekTotal', args),
  wtasksList: args => inv('wtasks:list', args),
  wtasksAdd: args => inv('wtasks:add', args),
  wtasksSet: args => inv('wtasks:set', args),
  wtasksDelete: args => inv('wtasks:delete', args),
  teamSet: args => inv('team:set', args),
  winOverlay: a => inv('win:overlay', a),
  winPrefsGet: () => inv('win:prefsGet'),
  winPrefsSet: a => inv('win:prefsSet', a),
  winProgress: v => inv('win:progress', { value: v }),
  openUserData: () => inv('win:openUserData'),
  menuPopup: items => inv('menu:popup', { items }),
  notify: a => inv('win:notify', a),
  scanFolder: a => inv('scan:folder', a),
  scanProject: a => inv('scan:project', a),
  contactsGet: args => inv('contacts:get', args),
  contactsSave: args => inv('contacts:save', args),
  contactsDelete: args => inv('contacts:delete', args),
  composeEmail: args => inv('shell:composeEmail', args),
  hrNotify: args => inv('hr:notify', args),
  openInMaps: query => inv('shell:openInMaps', query),
  msGetAll: () => inv('ms:getAll'),
  // Firm features
  dirList: () => inv('dir:list'),
  dirSaveFirm: args => inv('dir:saveFirm', args),
  dirSavePerson: args => inv('dir:savePerson', args),
  dirDelete: args => inv('dir:delete', args),
  dirAddToProject: args => inv('dir:addToProject', args),
  dirSyncContact: args => inv('dir:syncContact', args),
  dirImportCsv: args => inv('dir:importCsv', args),
  settingsGet: () => inv('settings:get'),
  hrManual: () => inv('hr:manual'),
  hrSearch: args => inv('hr:search', args),
  hrOpenPdf: args => inv('hr:openPdf', args),
  hrManualAsset: args => inv('hr:manualAsset', args),
  hrImportManual: args => inv('hr:importManual', args),
  hrManualExportPdf: () => inv('hr:manualExportPdf'),
  hrPolicyGet: () => inv('hr:policyGet'),
  hrPolicySet: patch => inv('hr:policySet', patch),
  hrHolidayHours: args => inv('hr:holidayHours', args),
  hrEmpGet: args => inv('hr:empGet', args),
  hrEmpSet: args => inv('hr:empSet', args),
  hrListRoster: args => inv('hr:listRoster', args),
  hrEmpBulk: args => inv('hr:empBulk', args),
  hrSetSignature: args => inv('hr:setSignature', args),
  hrAsk: args => inv('hr:ask', args),
  aiAsk: args => inv('ai:ask', args),
  aiStatus: () => inv('ai:status'),
  hrOutCalendar: args => inv('hr:outCalendar', args),
  statusBoard: () => inv('status:board'),
  statusSet: args => inv('status:set', args),
  statusAwayRemove: args => inv('status:awayRemove', args),
  hrAiSettingsGet: () => inv('hr:aiSettingsGet'),
  hrAiSettingsSet: args => inv('hr:aiSettingsSet', args),
  hrExtractTable: args => inv('hr:extractTable', args),
  k401GetInfo: args => inv('k401:getInfo', args),
  k401GetElection: args => inv('k401:getElection', args),
  k401SaveElection: args => inv('k401:saveElection', args),
  k401Pdf: args => inv('k401:pdf', args),
  k401Email: args => inv('k401:email', args),
  k401OpenDoc: args => inv('k401:openDoc', args),
  k401ImportDocs: args => inv('k401:importDocs', args),
  ptoBalance: args => inv('pto:balance', args),
  ptoLedger: args => inv('pto:ledger', args),
  ptoAdjust: args => inv('pto:adjust', args),
  ptoFirm: args => inv('pto:firm', args),
  ptoReqList: args => inv('pto:reqList', args),
  ptoReqSave: args => inv('pto:reqSave', args),
  ptoReqDecide: args => inv('pto:reqDecide', args),
  ptoReqDelete: args => inv('pto:reqDelete', args),
  ptoReqToTimesheet: args => inv('pto:reqToTimesheet', args),
  ptoReqExport: args => inv('pto:reqExport', args),
  hrCalendarExport: args => inv('hr:calendarExport', args),
  openIcs: args => inv('shell:openIcs', args),
  pushStatus: () => inv('push:status'),
  pushTest: () => inv('push:test'),
  digestPreview: () => inv('digest:preview'),
  offsiteBackup: action => inv('backup:offsite', { action }),
  authMsInfo: () => inv('auth:msInfo'),
  authSignInDemo: args => inv('auth:signInDemo', args || {}),
  authSignInMicrosoft: a => inv('auth:signInMicrosoft', a),
  ptoRolloverExport: args => inv('pto:rolloverExport', args),
  leaveList: args => inv('leave:list', args),
  leaveSave: args => inv('leave:save', args),
  leaveDecide: args => inv('leave:decide', args),
  leaveDelete: args => inv('leave:delete', args),
  leaveExport: args => inv('leave:export', args),
  phList: args => inv('ph:list', args),
  phSave: args => inv('ph:save', args),
  phApplyTemplate: args => inv('ph:applyTemplate', args),
  phSetComplete: args => inv('ph:setComplete', args),
  phTemplates: () => inv('ph:templates'),
  amendList: args => inv('amend:list', args),
  amendSave: args => inv('amend:save', args),
  amendDecide: args => inv('amend:decide', args),
  amendDelete: args => inv('amend:delete', args),
  ratesProjectGet: args => inv('rates:projectGet', args),
  ratesProjectSave: args => inv('rates:projectSave', args),
  ratesProjectDelete: args => inv('rates:projectDelete', args),
  ratesResolve: args => inv('rates:resolve', args),
  costList: () => inv('cost:list'),
  costSave: args => inv('cost:save', args),
  vendList: args => inv('vend:list', args),
  vendSave: args => inv('vend:save', args),
  vendSetStatus: args => inv('vend:setStatus', args),
  wipList: args => inv('wip:list', args),
  wipSummary: args => inv('wip:summary', args),
  wipSetStatus: args => inv('wip:setStatus', args),
  billSettingsGet: () => inv('bill:settingsGet'),
  invDraft: args => inv('inv:draft', args),
  invRunPreview: args => inv('inv:runPreview', args),
  invRunCreate: args => inv('inv:runCreate', args),
  invPrebill: args => inv('inv:prebill', args),
  invRetainage: args => inv('inv:retainage', args),
  invRetainageSet: args => inv('inv:retainageSet', args),
  invRetainageRelease: args => inv('inv:retainageRelease', args),
  invGet: args => inv('inv:get', args),
  invList: args => inv('inv:list', args),
  invSave: args => inv('inv:save', args),
  invDelete: args => inv('inv:delete', args),
  invSetStatus: args => inv('inv:setStatus', args),
  invExport: args => inv('inv:export', args),
  invPdf: args => inv('inv:pdf', args),
  invHtml: args => inv('inv:html', args),
  invEmail: args => inv('inv:email', args),
  arReceipts: args => inv('ar:receipts', args),
  arReceiptAdd: args => inv('ar:receiptAdd', args),
  arReceiptVoid: args => inv('ar:receiptVoid', args),
  arAging: args => inv('ar:aging', args),
  arSummary: () => inv('ar:summary'),
  arNotes: args => inv('ar:notes', args),
  arNoteAdd: args => inv('ar:noteAdd', args),
  arRetainers: args => inv('ar:retainers', args),
  arRetainerAdd: args => inv('ar:retainerAdd', args),
  arRetainerApply: args => inv('ar:retainerApply', args),
  arRetainerVoid: args => inv('ar:retainerVoid', args),
  arFinanceCharges: args => inv('ar:financeCharges', args),
  arFinanceChargesCreate: args => inv('ar:financeChargesCreate', args),
  arRemind: args => inv('ar:remind', args),
  arStopWork: args => inv('ar:stopWork', args),
  arForecast: args => inv('ar:forecast', args),
  arImportPreview: args => inv('ar:importPreview', args),
  arImportCommit: args => inv('ar:importCommit', args),
  cbRules: args => inv('cb:rules', args),
  cbRulesSave: args => inv('cb:rulesSave', args),
  cbMilestones: args => inv('cb:milestones', args),
  cbMilestonesSave: args => inv('cb:milestonesSave', args),
  cbMilestoneReady: args => inv('cb:milestoneReady', args),
  cbProgress: args => inv('cb:progress', args),
  cbCreditMemo: args => inv('cb:creditMemo', args),
  cbCreditsOf: args => inv('cb:creditsOf', args),
  pulseFirm: args => inv('pulse:firm', args),
  pulsePm: args => inv('pulse:pm', args),
  pulseReports: () => inv('pulse:reports'),
  pulseSchedules: () => inv('pulse:schedules'),
  pulseDue: () => inv('pulse:due'),
  pulseScheduleSave: args => inv('pulse:scheduleSave', args),
  pulseScheduleDelete: args => inv('pulse:scheduleDelete', args),
  pulseScheduleRun: args => inv('pulse:scheduleRun', args),
  pulseScheduleRuns: args => inv('pulse:scheduleRuns', args),
  ajeraDatasets: () => inv('ajera:datasets'),
  ajeraPickFile: () => inv('ajera:pickFile'),
  ajeraInspect: args => inv('ajera:inspect', args),
  ajeraGuess: args => inv('ajera:guess', args),
  ajeraPreview: args => inv('ajera:preview', args),
  ajeraCommit: args => inv('ajera:commit', args),
  ajeraLog: () => inv('ajera:log'),
  ajeraReconcile: () => inv('ajera:reconcile'),
  ajeraLink: () => inv('ajera:link'),
  ajeraLinkSet: args => inv('ajera:linkSet', args),
  ajeraLinkPick: args => inv('ajera:linkPick', args),
  ajeraLinkTest: () => inv('ajera:linkTest'),
  ajeraLinkTables: () => inv('ajera:linkTables'),
  acxMeta: () => inv('acx:meta'),
  acxSettingsSet: args => inv('acx:settingsSet', args),
  acxMapList: args => inv('acx:mapList', args),
  acxMapSet: args => inv('acx:mapSet', args),
  acxPreview: args => inv('acx:preview', args),
  acxExport: args => inv('acx:export', args),
  acxBatches: args => inv('acx:batches', args),
  acxUndoBatch: args => inv('acx:undoBatch', args),
  acxOpenFolder: args => inv('acx:openFolder', args),
  acxAjGet: () => inv('acx:ajGet'),
  acxAjSet: args => inv('acx:ajSet', args),
  acxAjTest: () => inv('acx:ajTest'),
  acxAjMatch: args => inv('acx:ajMatch', args),
  acxAjPlan: args => inv('acx:ajPlan', args),
  acxAjPush: args => inv('acx:ajPush', args),
  acvMeta: () => inv('acv:meta'),
  acvPickFile: () => inv('acv:pickFile'),
  acvInspect: args => inv('acv:inspect', args),
  acvRun: args => inv('acv:run', args),
  acvRuns: () => inv('acv:runs'),
  acvGet: args => inv('acv:get', args),
  acvReport: args => inv('acv:report', args),
  acvSample: args => inv('acv:sample', args),
  backupWarnings: () => inv('backup:warnings'),
  backupStatus: args => inv('backup:status', args),
  backupRestore: args => inv('backup:restore', args),
  backupRelaunch: () => inv('backup:relaunch'),
  backupAck: () => inv('backup:ack'),
  demoStatus: () => inv('demo:status'),
  demoSnapshot: () => inv('demo:snapshot'),
  demoReset: () => inv('demo:reset'),
  backupOpenFolder: args => inv('backup:openFolder', args),
  arStatement: args => inv('ar:statement', args),
  arStatementPdf: args => inv('ar:statementPdf', args),
  arStatementEmail: args => inv('ar:statementEmail', args),
  arStatements: () => inv('ar:statements'),
  arStatementOpen: args => inv('ar:statementOpen', args),
  arStatementDelete: args => inv('ar:statementDelete', args),
  arStatementRun: args => inv('ar:statementRun', args),
  arExport: args => inv('ar:export', args),
  qbSettingsGet: () => inv('qb:settingsGet'),
  officeAll: () => inv('office:all'),
  officeImage: a => inv('office:image', a),
  officeAssign: a => inv('office:assign', a),
  officePinSave: a => inv('office:pinSave', a),
  officePinDelete: a => inv('office:pinDelete', a),
  officePlanSave: a => inv('office:planSave', a),
  officeImportKnack: a => inv('office:importKnack', a),
  evList: a => inv('ev:list', a),
  evSave: a => inv('ev:save', a),
  evDelete: a => inv('ev:delete', a),
  evFromScreenshot: a => inv('ev:fromScreenshot', a),
  evIcs: a => inv('ev:ics', a),
  evFromText: a => inv('ev:fromText', a),
  evOcr: a => inv('ev:ocr', a),
  addDataRead: a => inv('adddata:read', a),
  addDataPick: a => inv('adddata:pick', a),
  qbsStatus: () => inv('qbs:status'),
  qbsSettingsSet: a => inv('qbs:settingsSet', a),
  qbsDesktopSetup: a => inv('qbs:desktopSetup', a),
  qbsRetry: a => inv('qbs:retry', a),
  qbsMarkDone: a => inv('qbs:markDone', a),
  qbsSyncNow: () => inv('qbs:syncNow'),
  qbsOnlineAuthUrl: a => inv('qbs:onlineAuthUrl', a),
  qbsOnlineExchange: a => inv('qbs:onlineExchange', a),
  qbsOnlineManual: a => inv('qbs:onlineManual', a),
  qbsDisconnect: a => inv('qbs:disconnect', a),
  qbsCosts: a => inv('qbs:costs', a),
  qbwcLocalGet: () => inv('qbwc:localGet'),
  qbwcLocalSet: a => inv('qbwc:localSet', a),
  qbwcWriteQwc: a => inv('qbwc:writeQwc', a),
  qboListen: a => inv('qbo:listen', a),
  qboWait: () => inv('qbo:wait'),
  qbSettingsSet: args => inv('qb:settingsSet', args),
  qbPreview: args => inv('qb:preview', args),
  qbExport: args => inv('qb:export', args),
  qbBatches: () => inv('qb:batches'),
  qbUndoBatch: args => inv('qb:undoBatch', args),
  rptList: () => inv('rpt:list'),
  rptRun: args => inv('rpt:run', args),
  rptXlsx: args => inv('rpt:xlsx', args),
  rptClose: args => inv('rpt:close', args),
  periodList: () => inv('period:list'),
  periodLock: args => inv('period:lock', args),
  billSettingsSet: args => inv('bill:settingsSet', args),
  settingsSet: patch => inv('settings:set', patch),
  holList: () => inv('hol:list'),
  holSeedYear: args => inv('hol:seedYear', args),
  holSave: args => inv('hol:save', args),
  timeMissingWeeks: args => inv('time:missingWeeks', args),
  timePendingWeeks: () => inv('time:pendingWeeks'),
  timeMyWeeks: args => inv('time:myWeeks', args),
  healthScan: () => inv('health:scan'),
  healthQuiet: a => inv('health:quiet', a),
  healthMarkCompleted: a => inv('health:markCompleted', a),
  healthRestoreStatus: a => inv('health:restoreStatus', a),
  budgetGet: args => inv('budget:get', args),
  budgetTotals: () => inv('budget:totals'),
  budgetSave: args => inv('budget:save', args),
  pursuitSetOutcome: args => inv('pursuit:setOutcome', args),
  pursuitAward: args => inv('pursuit:award', args),
  expAttachReceipt: args => inv('exp:attachReceipt', args),
  expOpenReceipt: args => inv('exp:openReceipt', args),
  msSet: args => inv('ms:set', args),

  // Time & Billing
  timeGetMeta: () => inv('time:getMeta'),
  timeNbList: () => inv('time:nbList'),
  timeNbSave: a => inv('time:nbSave', a),
  timeGetWeek: args => inv('time:getWeek', args),
  timeWeekTotals: args => inv('time:weekTotals', args),
  timeSaveWeek: args => inv('time:saveWeek', args),
  timeSetWeekStatus: args => inv('time:setWeekStatus', args),
  timeGetPreviousRows: args => inv('time:getPreviousRows', args),
  timeGetRates: () => inv('time:getRates'),
  timeSaveRates: args => inv('time:saveRates', args),
  timeReport: args => inv('time:report', args),
  timeLabourByProject: () => inv('time:labourByProject'),

  // Employees
  getEmployees: filters => inv('db:getEmployees', filters),
  getEmployee: id => inv('db:getEmployee', id),
  createEmployee: employee => inv('db:createEmployee', employee),
  updateEmployee: (id, employee) => inv('db:updateEmployee', id, employee),
  setEmployeeActive: args => inv('db:setEmployeeActive', args),
  projImages: args => inv('proj:images', args),
  projImageAdd: args => inv('proj:imageAdd', args),
  projImageCaption: args => inv('proj:imageCaption', args),
  projImageDelete: args => inv('proj:imageDelete', args),
  projImageOpen: args => inv('proj:imageOpen', args),
  deleteEmployee: id => inv('db:deleteEmployee', id),

  // Projects
  getProjects: filters => inv('db:getProjects', filters),
  getProject: id => inv('db:getProject', id),
  createProject: project => inv('db:createProject', project),
  updateProject: (id, project) => inv('db:updateProject', id, project),
  deleteProject: id => inv('db:deleteProject', id),

  // Tasks
  getTasks: filters => inv('db:getTasks', filters),
  createTask: task => inv('db:createTask', task),
  updateTask: (id, task) => inv('db:updateTask', id, task),
  deleteTask: id => inv('db:deleteTask', id),

  // Stats & Analytics
  getStats: () => inv('db:getStats'),

  // Import
  importProjects: (projects, mappedFields) => inv('db:importProjects', projects, mappedFields),
  importEmployees: employees => inv('db:importEmployees', employees),
  importTimesheets: entries => inv('db:importTimesheets', entries),
  checkExistingProjects: projectIds => inv('db:checkExistingProjects', projectIds),
  getAllEmployees: () => inv('db:getAllEmployees'),
  readFile: filePath => inv('file:read', filePath),
  readText: filePath => inv('file:readText', filePath),

  // Timesheet
  saveTimesheet: data => inv('db:saveTimesheet', data),
  getTimesheet: data => inv('db:getTimesheet', data),
  getProjectTeamHours: data => inv('db:getProjectTeamHours', data),
  getProjectTeamHoursMany: data => inv('db:getProjectTeamHoursMany', data),
  getEmployeeProjects: data => inv('db:getEmployeeProjects', data),

  // Shell/File operations
  openProjectFolder: projectId => inv('shell:openProjectFolder', projectId),

  // Auth
  identify: () => inv('auth:identify'),
  gatewayLogin: () => inv('auth:gatewayLogin'),
  gatewayLogout: () => inv('auth:gatewayLogout'),
  gatewayStatus: () => inv('auth:gatewayStatus'),
  onMenuAction: callback => {
    const channels = [
      'menu:import',
      'menu:exportCSV',
      'menu:importDatabase',
      'menu:resetDatabase',
      'menu:navigate',
      'menu:refresh',
      'menu:shortcuts',
      'menu:about',
    ];
    channels.forEach(ch => ipcRenderer.on(ch, (event, ...args) => callback(ch, ...args)));
    return () => channels.forEach(ch => ipcRenderer.removeAllListeners(ch));
  },

  // Dialogs
  openFile: opts => inv('dialog:openFile', opts),
  openExternal: url => inv('shell:openExternal', url),

  // App info & export
  getAppVersion: () => inv('app:getVersion'),
  getSystemInfo: () => inv('app:getSystemInfo'),
  dbMode: () => inv('app:dbMode'),
  tsFavorites: d => inv('ts:favorites', d),
  tsFavoritesSet: d => inv('ts:favoritesSet', d),
  tsWeekSummary: d => inv('ts:weekSummary', d),
  tsHistory: d => inv('ts:history', d),
  tsProjectHours: d => inv('ts:projectHours', d),
  tsWeekPdf: d => inv('ts:weekPdf', d),
  tsWeekHtml: d => inv('ts:weekHtml', d),
  notifList: d => inv('notif:list', d),
  notifMarkRead: d => inv('notif:markRead', d),
  notifClear: () => inv('notif:clear'),
  notesList: d => inv('notes:list', d),
  notesSave: d => inv('notes:save', d),
  notesDelete: d => inv('notes:delete', d),
  notesCommentAdd: d => inv('notes:commentAdd', d),
  notesCommentEdit: d => inv('notes:commentEdit', d),
  notesCommentDelete: d => inv('notes:commentDelete', d),
  devicesIssue: a => inv('devices:issue', a),
  devicesList: () => inv('devices:list'),
  devicesRevoke: a => inv('devices:revoke', a),
  devicesPrunePicker: a => inv('devices:prunePicker', a),
  sharedGet: () => inv('shared:get'),
  dbshareGet: () => inv('dbshare:get'),
  dbshareSet: a => inv('dbshare:set', a),
  dbshareSyncNow: () => inv('dbshare:syncNow'),
  onDbsharePulled: callback => {
    const h = () => callback();
    ipcRenderer.on('dbshare:pulled', h);
    return () => ipcRenderer.removeListener('dbshare:pulled', h);
  },
  onBackupChanged: callback => {
    const h = () => callback();
    ipcRenderer.on('backup:changed', h);
    return () => ipcRenderer.removeListener('backup:changed', h);
  },
  saveStatus: () => inv('save:status'),
  saveRetry: () => inv('save:retry'),
  onSaveStatus: callback => {
    const h = (event, st) => callback(st);
    ipcRenderer.on('save:status', h);
    return () => ipcRenderer.removeListener('save:status', h);
  },
  updStatus: () => inv('upd:status'),
  updCheck: () => inv('upd:check'),
  updInstall: data => inv('upd:install', data),
  updSetFeed: data => inv('upd:setFeed', data),
  updSetDirty: data => inv('upd:setDirty', data),
  onUpdateAvailable: callback => {
    const h = (event, info) => callback(info);
    ipcRenderer.on('upd:available', h);
    return () => ipcRenderer.removeListener('upd:available', h);
  },
  sharedSet: data => inv('shared:set', data),
  sharedTest: data => inv('shared:test', data),
  auditList: data => inv('audit:list', data),
  setDbMode: data => inv('app:setDbMode', data),
  rebuildDemo: () => inv('app:rebuildDemo'),
  getCurrentUser: () => inv('app:getCurrentUser'),
  authSignInAs: a => inv('auth:signInAs', a),
  authSignInPassword: a => inv('auth:signInPassword', a),
  authSignOut: () => inv('auth:signOut'),
  authPeople: () => inv('auth:people'),
  exportDatabase: () => inv('app:exportDatabase'),
  importDatabase: () => inv('app:importDatabase'),
  resetFromSource: () => inv('app:resetFromSource'),
  exportCSV: tableName => inv('app:exportCSV', tableName),
});

  window.api.getWebUser = function () { return U; };
  // one "cannot reach the host" message every 20 s, not one per request
  var onErr = window.api.onApiError, lastOff = 0;
  window.api.onApiError = function (cb) { if (typeof cb !== 'function') return onErr(cb); offCbs.push(cb); onErr(function (e) { if (e && (e.error === OFFLINE || e.error === SLOW)) { var n = Date.now(); if (n - lastOff < 20000) return; lastOff = n; } cb(e); }); };
  // (Oct 2026 gesture test: the old month swipe that lived here clicked "Next month" on top of the month grid's own
  // swipe (renderer lib/swipe.jsx), so one swipe moved two months - removed; the grid's swipe does it alone)
  // pull down at the top of a page to refresh (like Mail or Messages)
  (function () {
    var pc = null, y0 = 0, on = false, ind = null;
    function el() { if (!ind) { ind = document.createElement('div'); ind.className = 'ptr'; ind.setAttribute('aria-hidden', 'true'); ind.innerHTML = '<span></span>'; document.body.appendChild(ind); } return ind; }
    document.addEventListener('touchstart', function (e) { pc = e.target && e.target.closest ? e.target.closest('.page-content') : null; if (!pc || pc.scrollTop > 0 || document.querySelector('.modal-overlay, .sidebar.open, .gs-overlay, .pps-bg, .pc-bg, .sx, .psc-sh, .nb-pop, .oc-pbg') || (e.target.closest && e.target.closest('[role="dialog"], .oc-panel'))) { pc = null; return; } /* Oct 2026: dragging a sheet down to close it reloaded the app */ y0 = e.touches[0].clientY; on = true; }, { passive: true });
    document.addEventListener('touchmove', function (e) { if (!on || !pc) return; if (pc.scrollTop > 0) { on = false; el().style.opacity = 0; return; } var d = e.touches[0].clientY - y0; var i = el(); if (d <= 0) { i.style.opacity = 0; return; } i.style.opacity = Math.min(d / 90, 1); i.style.transform = 'translate(-50%,' + Math.round(Math.min(d, 120) * 0.55) + 'px) rotate(' + Math.round(d * 3) + 'deg)'; i.classList.toggle('ready', d > 90); }, { passive: true });
    document.addEventListener('touchend', function () { if (!on) return; on = false; var i = el(); if (i.classList.contains('ready')) { i.classList.add('spin'); setTimeout(function () { location.reload(); }, 180); } else { i.style.opacity = 0; } }, { passive: true });
  })();
  // Tap recorder (phone only, temporary): what the iPhone reports for each touch and click, sent to the host's logs\phone-taps.log
  // Off unless switched on for this phone (More > Diagnostics, admins) - it recorded every tap for everyone
  (function () {
    if (window.innerWidth >= 768) return;
    var on = false; try { on = localStorage.getItem('a2h_taplog') === '1'; } catch (e) {} if (!on) return;
    var buf = [], n = 0, t0 = Date.now();
    function d(el) { if (!el || !el.tagName) return '-'; var c = (typeof el.className === 'string' ? el.className.split(' ')[0] : ''); var tx = (el.innerText || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 18); return el.tagName.toLowerCase() + (c ? '.' + c : '') + (tx ? ' "' + tx + '"' : ''); }
    function sh() { var s = document.querySelector('.pps, .pc, .sx, .psc-sh'); if (!s) return ''; var r = s.getBoundingClientRect(); return ' sheet(top=' + Math.round(r.top) + ',scroll=' + Math.round(s.scrollTop) + ',tf=' + (s.style.transform || '-') + ')'; }
    function add(s) { if (n++ > 600) return; buf.push(((Date.now() - t0) / 1000).toFixed(2) + ' ' + s); }
    window.__a2hLog = add;
    document.addEventListener('touchstart', function (e) { var t = e.touches[0]; add('touchstart ' + Math.round(t.clientX) + ',' + Math.round(t.clientY) + ' on ' + d(e.target) + ' | at ' + d(document.elementFromPoint(t.clientX, t.clientY)) + sh() + ' pc=' + Math.round((document.querySelector('.page-content') || {}).scrollTop || 0) + ' doc=' + Math.round(document.scrollingElement.scrollTop)); }, { capture: true, passive: true });
    var moved = 0; document.addEventListener('touchmove', function (e) { moved++; }, { capture: true, passive: true });
    window.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; add('touchend ' + Math.round(t.clientX) + ',' + Math.round(t.clientY) + ' moves=' + moved + ' prevented=' + e.defaultPrevented + sh()); moved = 0; }, { passive: true });
    document.addEventListener('click', function (e) { add('click ' + Math.round(e.clientX) + ',' + Math.round(e.clientY) + ' on ' + d(e.target)); }, true);
    window.addEventListener('error', function (e) { add('ERROR ' + (e.message || '') + ' ' + (e.filename || '').split('/').pop() + ':' + (e.lineno || '')); });
    window.addEventListener('unhandledrejection', function (e) { add('REJECT ' + String(e.reason && (e.reason.message || e.reason)).slice(0, 160)); });
    add('start ' + navigator.userAgent.replace(/.*(iPhone OS [\d_]+).*/, '$1') + ' ' + window.innerWidth + 'x' + window.innerHeight + ' native=' + NATIVE);
    setInterval(function () { if (!buf.length || !K) return; var lines = buf.splice(0, buf.length); fetch('/api/clientlog', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, AUTH), body: JSON.stringify({ user: U, lines: lines }) }).catch(function () {}); }, 2000);
  })();
  // When the host has been updated, reload so the phone runs the new version (checked on return to the app and every 2 minutes)
  (function () {
    function chk() { var v = window.__A2H_V; if (!v) return; fetch('/api/health?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (j && (j.build || j.version) && (j.build || j.version) !== v && !document.querySelector('input:focus, textarea:focus')) location.reload(); }).catch(function () {}); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) chk(); });
    setInterval(chk, 120000);
  })();
  // back on the phone after 10 minutes or more: reload so every screen is current
  var hiddenAt = 0; document.addEventListener('visibilitychange', function () { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 600000) location.reload(); });
})();
