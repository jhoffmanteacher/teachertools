/* ══════════════════════════════════════════════════════════════════════
   TEACHER TOOLS — usage counts.

   Every page loads this file. When a page opens it saves one small record
   in Jonathan's Firestore database (collection ttUsage), and one more when
   a copy, print or download button is pressed. usage-stats.html (private,
   not on the shelf) adds them up: uses and different browsers per tool.

   A record holds exactly four things, and the database rules refuse any
   other shape:
     tool     the page's file name without .html ("seating-chart")
     kind     "open", "copy", "print" or "download"
     visitor  a random 16-letter id this browser made up once and keeps in
              localStorage (teachertools:visitor:v1). It is not tied to a
              person; it only lets the stats page count different browsers.
     at       the server's clock
   NEVER send typed text, names, rosters, a button's own words, or anything
   a teacher entered. tools/checks.mjs check 9 holds this file to that.

   Off until TT_FIREBASE.projectId is filled in; never counts on localhost,
   a file:// page, or the stats page itself.
   ══════════════════════════════════════════════════════════════════════ */
var TT_FIREBASE = {
  apiKey: 'AIzaSyDLm5OaVQutwp4c5ujvlWlRkkQVvpVpl0E',
  authDomain: 'teacher-tools-52fa6.firebaseapp.com',
  projectId: 'teacher-tools-52fa6',
  appId: '1:998669682418:web:78121e928ddc0048a1f26b'
};

(function () {
  var page = (location.pathname.replace(/^.*\//, '') || 'index.html').replace(/\.html$/, '');
  if (!TT_FIREBASE.projectId || !/github\.io$/.test(location.hostname) || page === 'usage-stats') return;
  if (!/^[a-z0-9-]{1,40}$/.test(page)) return;

  var VISITOR_KEY = 'teachertools:visitor:v1';
  function randomId(n) {
    var a = new Uint8Array(n), s = '', abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
    crypto.getRandomValues(a);
    for (var i = 0; i < n; i++) s += abc[a[i] % 36];
    return s;
  }
  var visitor = null;
  try {
    visitor = localStorage.getItem(VISITOR_KEY);
    if (!/^[a-z0-9]{16}$/.test(visitor || '')) { visitor = randomId(16); localStorage.setItem(VISITOR_KEY, visitor); }
  } catch (e) { visitor = randomId(16); }

  var base = 'projects/' + TT_FIREBASE.projectId + '/databases/(default)/documents';
  function send(kind) {
    var body = { writes: [{
      update: { name: base + '/ttUsage/' + randomId(20), fields: {
        tool: { stringValue: page }, kind: { stringValue: kind }, visitor: { stringValue: visitor } } },
      updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
      currentDocument: { exists: false }
    }] };
    try {
      fetch('https://firestore.googleapis.com/v1/' + base + ':commit?key=' + encodeURIComponent(TT_FIREBASE.apiKey), {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      }).catch(function () {});
    } catch (e) {}
  }

  send('open');

  // Button presses: only the kind is sent, worked out from how the label starts.
  var KINDS = [['click here to copy', 'copy'], ['copy', 'copy'], ['print', 'print'], ['download', 'download']];
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('button');
    if (!b) return;
    var label = (b.textContent || '').trim().toLowerCase();
    for (var i = 0; i < KINDS.length; i++) if (label.indexOf(KINDS[i][0]) === 0) { send(KINDS[i][1]); return; }
  }, true);
})();
