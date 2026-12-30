#!/usr/bin/env node
// Teacher Tools: the browser test. Opens every page in headless Chrome and uses it
// the way a teacher would, then fails on anything that went wrong in the browser.
// GitHub runs it after each push (.github/workflows/browser.yml); run it yourself with
//
//   node tools/browser-test.mjs                  every page, both widths
//   node tools/browser-test.mjs --only seating-chart.html
//   node tools/browser-test.mjs --verbose        also list what was clicked
//
// It serves the repo itself on 127.0.0.1 (no python server needed) and needs Chrome:
// set CHROME to its path, or it looks in the usual places (Mac, Linux, Windows).
// No packages: Node 22+ only (it talks to Chrome over the DevTools protocol).
//
// WHAT IT DOES, for index.html and every file in tools.js, at 1440×900 and 390×844:
//   - loads the page with fresh browser storage
//   - fails on a console error, an uncaught exception, or a file of ours that did
//     not load (404). Requests to other sites (Google Fonts, the pdf.js CDN) are
//     blocked so the test is the same offline and on GitHub; they are not errors.
//   - fails on page-level sideways scrolling (CLAUDE.md: none at 390 or 1440)
//   - tool pages: a visible Home link (a.home, href="index.html")
//   - index.html: a card linking to every tools.js file; every page: every link to
//     one of our own files answers 200
//   - walks (picked by what is on the page, not by file name, so a rebuilt tool still
//     gets them; EXPECT below says which pages must have which walk):
//       blanks   type into a blank, press its Copy, check what was copied, reload
//                (the text must still be there), press Clear, Undo (back), Clear, reload (gone)
//       roster   paste made-up names into the roster box, press the fill/import
//                button if there is one, check the names show on the page
//       periods  from fresh storage, upload a made-up CSV (periods 1, 2 and 4,
//                with Canvas's "Points Possible" and "Student, Test" rows)
//                through #rosterFile; the saved data must hold exactly those
//                three classes, each with its own students
//       tabs     the same page in two tabs: work in one, then the other (a
//                typed class, an uploaded one, an added name); all of it must
//                still be in the saved data
//   - then types into every empty text box and presses every visible button once
//     (at most 3 buttons with the same label), checking for errors after each.
//     print(), confirm()/prompt() (answered OK), file pickers, downloads and the
//     clipboard are stubbed, so nothing leaves the browser.
//   - then, on a fresh visit to any page with the site's two bars (usage-stats.html too,
//     along with index.html): the bottom bar's lower edge is within 1px of the window's,
//     at the top of the page and at its end; and at 1440 wide, scrolled to the middle, no
//     sticky panel, and no button or heading in one, is under the top bar. Roster pages get a full
//     class first, and the three pages in PANELS must have a panel that really sticks.
//
// Test data is made up. Never point this at a real roster or saved chart file.

import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const VERBOSE = args.includes('--verbose');
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const WIDTHS = [{ w: 1440, h: 900, mobile: false }, { w: 390, h: 844, mobile: true }];

// Which pages must have which walk. A page not in tools.js is skipped here.
// A walk found on a page not listed still runs.
const EXPECT = {
  'sentence-starters.html': ['blanks'],
  'seating-chart.html': ['roster', 'periods', 'tabs'],
  'phone-pocket-poster.html': ['roster', 'periods', 'tabs'],
  'score-sheet.html': ['roster', 'periods', 'tabs'],
  'name-picker.html': ['roster', 'periods', 'tabs'],
  'group-maker.html': ['roster', 'periods', 'tabs'],
};
const NAMES = ['Reyes, Maria', 'Nguyen, David', 'Ortiz, Sam', 'Patel, Asha'];
const TYPED = 'Room 12 test';

// ── the page list ─────────────────────────────────────────────────────────────
const ctx = {};
vm.runInNewContext(readFileSync(join(ROOT, 'tools.js'), 'utf8') + '\n;this.__t = TEACHER_TOOLS;', ctx);
const TOOL_FILES = ctx.__t.map(t => t.file);
// Not on the shelf, but the Build an App prompts send Claude (and teachers) to them, so it must load clean too:
// the look picker.
let PAGES = ['index.html', ...TOOL_FILES, 'looks.html'];
if (ONLY) PAGES = PAGES.filter(p => p === ONLY);
if (!PAGES.length) { console.error(`No page named ${ONLY}.`); process.exit(2); }

// ── a tiny static server ──────────────────────────────────────────────────────
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = normalize(join(ROOT, p));
  if (!f.startsWith(ROOT) || /[\\/](\.git|tools)[\\/]/.test(f.slice(ROOT.length)) || !existsSync(f) || !statSync(f).isFile()) {
    res.writeHead(404); return res.end('not found');
  }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ── Chrome ────────────────────────────────────────────────────────────────────
function findChrome() {
  const c = [process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/opt/pw-browsers/chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'];
  return c.find(p => p && existsSync(p) && statSync(p).isFile());
}
const CHROME = findChrome();
if (!CHROME) { console.error('Chrome not found: set CHROME to its path.'); process.exit(2); }
const profile = mkdtempSync(join(tmpdir(), 'tt-browser-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--no-sandbox', '--hide-scrollbars=false',
  '--disable-extensions', '--disable-background-networking', '--disable-component-update', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = '';
  const t = setTimeout(() => reject(new Error('Chrome did not start in 30 s')), 30000);
  chrome.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); resolve(m[1]); } });
  chrome.on('exit', c => reject(new Error(`Chrome exited (${c}) before it started`)));
});
function cleanup() { try { chrome.kill('SIGKILL'); } catch {} server.close(); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
const watchdog = setTimeout(() => { console.error('browser test: gave up after 10 minutes'); cleanup(); process.exit(3); }, 600000);

// ── the DevTools protocol, minimal ────────────────────────────────────────────
const ws = new WebSocket(wsUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let nextId = 1;
const pending = new Map(), listeners = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.j(new Error(`${p.method}: ${m.error.message}`)) : p.r(m.result); }
  else if (m.method) listeners.forEach(l => l(m));
};
function send(method, params = {}, sessionId) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params, sessionId }));
  return new Promise((r, j) => {
    pending.set(id, { r, j, method });
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); j(new Error(`${method}: no answer in 20 s`)); } }, 20000);
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

await send('Browser.setDownloadBehavior', { behavior: 'deny' }).catch(() => {});
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
const cdp = (m, p) => send(m, p, S);

// What went wrong on the current page. Reset before each page.
let errors = [], external = new Set(), loaded = false, copied = [];
const tabs = new Set([S]);      // the page's tab, plus a second one during the tabs walk
listeners.push(async m => {
  if (!tabs.has(m.sessionId)) return;
  const p = m.params, cdp = (method, params) => send(method, params, m.sessionId);
  switch (m.method) {
    case 'Page.loadEventFired': if (m.sessionId === S) loaded = true; break;
    case 'Runtime.exceptionThrown': {
      const d = p.exceptionDetails;
      errors.push(`uncaught: ${(d.exception && d.exception.description || d.text).split('\n')[0]} (${(d.url || '').replace(BASE, '')}:${d.lineNumber + 1})`);
      break;
    }
    case 'Runtime.consoleAPICalled':
      if (p.type === 'error' || p.type === 'assert')
        errors.push(`console.${p.type}: ${p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200)}`);
      break;
    case 'Log.entryAdded':
      // Blocked outside requests log an error too; those are expected.
      if (p.entry.level === 'error' && !/ERR_BLOCKED_BY_CLIENT|ERR_FAILED/.test(p.entry.text) && !(p.entry.url && !p.entry.url.startsWith(BASE)) && !/\/favicon\.ico$/.test(p.entry.url || ''))
        errors.push(`console: ${p.entry.text.slice(0, 200)}${p.entry.url ? ' (' + p.entry.url.replace(BASE, '') + ')' : ''}`);
      break;
    case 'Network.responseReceived':
      // favicon.ico: Chrome asks for it on its own; the site has none, and that is fine.
      if (p.response.url.startsWith(BASE) && p.response.status >= 400 && !p.response.url.endsWith('/favicon.ico'))
        errors.push(`${p.response.status} for ${p.response.url.replace(BASE, '')}`);
      break;
    case 'Fetch.requestPaused':
      if (p.request.url.startsWith(BASE) || /^(data|blob):/.test(p.request.url)) cdp('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {});
      else { external.add(new URL(p.request.url).host); cdp('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }).catch(() => {}); }
      break;
    case 'Page.javascriptDialogOpening':
      cdp('Page.handleJavaScriptDialog', { accept: true, promptText: p.defaultPrompt || 'Test' }).catch(() => {});
      break;
    case 'Runtime.bindingCalled':
      if (p.name === '__ttCopied') copied.push(p.payload);
      break;
  }
});
async function watch(on) {
  for (const m of ['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable']) await on(m);
  await on('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
}
await watch(cdp);
await cdp('Page.setInterceptFileChooserDialog', { enabled: true });
await cdp('Runtime.addBinding', { name: '__ttCopied' });
// Stubs that keep everything inside the browser and let the test see what was copied.
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.print = function(){};
  window.open = function(){ return null; };
  try {
    const cb = { writeText: t => { window.__ttCopied(String(t)); return Promise.resolve(); },
                 write: () => Promise.resolve(), readText: () => Promise.resolve('') };
    Object.defineProperty(navigator, 'clipboard', { value: cb, configurable: true });
  } catch (e) {}
  const ec = document.execCommand.bind(document);
  document.execCommand = function(c){ if (c === 'copy') { window.__ttCopied(String(getSelection() || (document.activeElement && document.activeElement.value) || '')); return true; } return ec.apply(null, arguments); };
` });

async function evaluate(expression, userGesture = false) {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture });
  if (r.exceptionDetails) throw new Error(`in-page script failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
  return r.result.value;
}
async function go(url, settle = 250) {
  loaded = false;
  await cdp('Page.navigate', { url });
  for (let i = 0; i < 100 && !loaded; i++) await sleep(100);
  if (!loaded) errors.push(`${url.replace(BASE, '')} did not finish loading in 10 s`);
  await sleep(settle);
}
const reload = () => evaluate('location.href').then(go);

// In-page helpers, installed by name so the walks below stay short.
const HELPERS = `
  window.__tt = {
    vis(el){ const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden],[inert]'); },
    label(el){ return (el.innerText || el.value || el.getAttribute('aria-label') || el.title || '').replace(/\\s+/g, ' ').trim().slice(0, 50); },
    buttons(root){ return [...(root || document).querySelectorAll('button, [role=button], input[type=button], input[type=submit], summary')]
      .filter(b => !b.disabled && __tt.vis(b)); },
    blank(){ return [...document.querySelectorAll('[contenteditable]:not([contenteditable=false])')].filter(__tt.vis)[0]; },
    near(el, re, not){ for (let a = el.parentElement; a; a = a.parentElement) {
      const b = __tt.buttons(a).filter(b => re.test(__tt.label(b)) && !(not && not.test(__tt.label(b))));
      if (b.length) return b.find(x => /primary/.test(x.className)) || b[0]; } return null; },
    // Inside a box that scrolls or clips sideways, or fixed: not the page's own overflow.
    clipped(e){ for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a); if (s.overflowX !== 'visible' || s.position === 'fixed') return true; } return false; },
    pageText(){ const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let s = '', n;
      while ((n = w.nextNode())) if (!n.parentElement.closest('textarea,script,style,template,option')) s += n.nodeValue + ' ';
      return s; },
  };`;
const tt = async (code, gesture) => { await evaluate(HELPERS); return evaluate(code, gesture); };
async function focusAndType(selectorCode, text) {
  const ok = await tt(`(() => { const el = ${selectorCode}; if (!el) return false; el.scrollIntoView({block:'center'}); el.focus();
    const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true; })()`);
  if (ok) await cdp('Input.insertText', { text });
  return ok;
}

// ── uploads, saved data and a second tab ──────────────────────────────────────
// A made-up file through the page's own file input.
const upload = (on, lines) => on(`(() => { const dt = new DataTransfer();
  dt.items.add(new File([${JSON.stringify(lines.join('\n'))}], 'roster.csv', { type: 'text/csv' }));
  const i = document.getElementById('rosterFile'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
// Type one more line at the end of the roster box.
const addName = (on, name) => on(`(() => { const t = document.getElementById('roster'); t.focus();
  t.value = (t.value.trim() ? t.value.trim() + '\\n' : '') + ${JSON.stringify(name)}; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
// The classes this page has saved: [{label, names}], whichever of the two shapes it uses.
const SAVED = `(() => { for (const k of Object.keys(localStorage)) { if (!k.startsWith('teachertools:')) continue;
    let d; try { d = JSON.parse(localStorage.getItem(k)); } catch (e) { continue; }
    const list = d && Array.isArray(d.periods) ? d.periods.map(p => [p.label, p.text])
      : d && d.charts ? Object.entries(d.charts).map(([n, c]) => [n, c && c.roster]) : null;
    if (list) return list.map(([label, text]) => ({ label: String(label || '').replace(/^period\\s*/i, ''),
      names: String(text || '').split('\\n').map(l => l.trim()).filter(Boolean).sort() })); }
  return []; })()`;
// Waits for the saved data to pass ok(); returns it either way.
async function savedWhen(on, ok) {
  let got = [];
  for (let i = 0; i < 60; i++) { got = await on(SAVED); if (ok(got)) break; await sleep(50); }
  return got;
}
const holds = names => got => names.every(n => got.some(c => c.names.includes(n)));
async function freshPage() {
  const url = await evaluate('location.href');
  await go('about:blank', 0);   // first, so the page's last save can't land after the clearing
  await cdp('Storage.clearDataForOrigin', { origin: BASE.slice(0, -1), storageTypes: 'all' });
  await go(url, 0);
  return url;
}
async function secondTab(url) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  tabs.add(sessionId);
  const on = (m, p) => send(m, p, sessionId);
  await watch(on);
  await on('Page.navigate', { url });
  const run = async expression => {
    const r = await on('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`in-page script failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    return r.result.value;
  };
  for (let i = 0; i < 100 && !(await run(`location.href !== 'about:blank' && document.readyState === 'complete'`).catch(() => false)); i++) await sleep(50);
  return { run, front: () => on('Page.bringToFront'),
    close: async () => { tabs.delete(sessionId); await send('Target.closeTarget', { targetId }); await cdp('Page.bringToFront'); } };
}

// ── the walks ─────────────────────────────────────────────────────────────────
const WALKS = {
  async blanks(fail) {
    const found = await tt(`(() => { const b = __tt.blank(); return !!(b && __tt.near(b, /^copy/i)); })()`);
    if (!found) return false;
    const key = await tt(`(() => { const b = __tt.blank(); b.setAttribute('data-tt', '1'); return b.getAttribute('data-key'); })()`);
    const pick = key ? `document.querySelector('[data-key="${key}"]')` : `__tt.blank()`;
    await focusAndType(pick, TYPED);
    const got = await tt(`(${pick}).textContent`);
    if (!String(got).includes(TYPED)) fail(`blanks: typed "${TYPED}" but the blank holds "${got}"`);
    copied = [];
    await tt(`__tt.near(${pick}, /^copy/i).click()`, true);
    await sleep(300);
    if (!copied.some(c => c.includes(TYPED))) fail(`blanks: Copy did not copy the typed text (copied: ${JSON.stringify(copied).slice(0, 120)})`);
    await reload();
    const kept = await tt(`(${pick} || {}).textContent`);
    if (!String(kept).includes(TYPED)) fail(`blanks: after a reload the blank holds "${kept}", not "${TYPED}"`);
    const cleared = await tt(`(() => { const b = __tt.buttons().find(b => /^clear/i.test(__tt.label(b))); if (!b) return false; b.click(); return true; })()`, true);
    if (!cleared) { fail('blanks: no visible Clear button'); return true; }
    await sleep(200);
    if (String(await tt(`(${pick}).textContent`)).trim()) fail('blanks: Clear left text in the blank');
    const undid = await tt(`(() => { const b = __tt.buttons().find(b => /^undo/i.test(__tt.label(b))); if (!b) return false; b.click(); return true; })()`, true);
    if (!undid) fail('blanks: no visible Undo after Clear');
    else if (!String(await tt(`(${pick}).textContent`)).includes(TYPED)) fail('blanks: Undo did not put the typed text back');
    await tt(`__tt.buttons().find(b => /^clear/i.test(__tt.label(b))).click()`, true);
    await sleep(200);
    await reload();
    if (String(await tt(`(${pick}).textContent`)).trim()) fail('blanks: after Clear and a reload the text came back');
    return true;
  },
  async roster(fail) {
    const sel = `[...document.querySelectorAll('textarea')].filter(__tt.vis).find(t => /roster|student|name/i.test(t.id + ' ' + t.name + ' ' + t.placeholder + ' ' + (t.getAttribute('aria-label') || '') + ' ' + ((t.labels && t.labels[0] && t.labels[0].innerText) || '')))`;
    if (!(await tt(`!!(${sel})`))) return false;
    // On a line of its own: a box left holding a name by an earlier run would
    // otherwise run the first name into it ("Patel, AshaReyes, Maria").
    const had = await tt(`(${sel}).value.trim() !== ''`);
    await focusAndType(sel, (had ? '\n' : '') + NAMES.join('\n'));
    const pressed = await tt(`(() => { const b = __tt.near(${sel}, /fill|seat|import|add|load|use|place|go/i, /clear|upload|shuffle|remove|undo|print/i); if (!b) return ''; b.click(); return __tt.label(b); })()`, true);
    // No fill button is fine when the page updates as you type (the pocket poster does).
    await sleep(400);
    const text = await tt('__tt.pageText()');
    const missing = NAMES.map(n => n.split(', ')[1]).filter(f => !text.includes(f));
    if (missing.length) fail(`roster: ${pressed ? `pressed "${pressed}"` : 'pasted the names (no fill button found)'} but ${missing.length} of ${NAMES.length} names are not on the page (${missing.join(', ')})`);
    return true;
  },
  async periods(fail) {
    if (!(await evaluate(`!!document.getElementById('rosterFile')`))) return false;
    await freshPage();
    const want = { 1: ['Nguyen, David', 'Reyes, Maria'], 2: ['Ortiz, Sam', 'Patel, Asha'], 4: ['Kim, Jordan', 'Lopez, Ana'] };
    const rows = Object.entries(want).flatMap(([p, names]) => names.map(n => `"${n}",${p}`));
    await upload(evaluate, ['Student,Period', '"    Points Possible",', '"Student, Test",2', ...rows]);
    const same = got => got.length === 3 && Object.entries(want).every(([p, names]) =>
      got.some(c => c.label === p && c.names.join('|') === names.join('|')));
    const got = await savedWhen(evaluate, same);
    if (!same(got)) fail(`periods: uploaded periods 1, 2 and 4 (2 students each), but saved ${got.map(c => `"${c.label}" [${c.names.join('; ')}]`).join(', ') || 'nothing'}`);
    return true;
  },
  async tabs(fail) {
    if (!(await evaluate(`!!document.getElementById('rosterFile')`))) return false;
    const url = await freshPage();
    const all = [];
    const check = async (on, names, what) => {
      all.push(...names);
      const got = await savedWhen(on, holds(all));
      const lost = all.filter(n => !holds([n])(got));
      if (lost.length) fail(`tabs: after ${what}, the saved data has lost ${lost.join('; ')}`);
      return !lost.length;
    };
    await addName(evaluate, 'Reyes, Maria');
    if (!(await check(evaluate, ['Reyes, Maria'], 'typing a name in the first tab'))) return true;
    const b = await secondTab(url);
    try {
      await upload(b.run, ['Student,Period', '"Ortiz, Sam",4']);
      if (!(await check(b.run, ['Ortiz, Sam'], 'uploading a class in the second tab'))) return true;
      await cdp('Page.bringToFront');
      await sleep(100);
      await addName(evaluate, 'Patel, Asha');
      if (!(await check(evaluate, ['Patel, Asha'], 'typing a name in the first (older) tab'))) return true;
      await b.front();
      await sleep(100);
      await addName(b.run, 'Kim, Jordan');
      await check(b.run, ['Kim, Jordan'], 'typing a name back in the second tab');
    } finally { await b.close(); }
    return true;
  },
};

// Type into empty boxes, then press every visible button once (≤3 per label).
async function clickThrough(url, fail) {
  await tt(`[...document.querySelectorAll('input:not([type]), input[type=text], input[type=search], textarea')].filter(__tt.vis)
    .filter(i => !i.value && !i.readOnly && !i.disabled).forEach(i => { i.value = i.tagName === 'TEXTAREA' ? ${JSON.stringify(NAMES.join('\n'))} : 'Test';
      i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); })`);
  const done = new Set(), perLabel = {};
  let clicks = 0;
  for (let round = 0; round < 150 && clicks < 120; round++) {
    const before = errors.length;
    const next = await tt(`(() => { const seen = new Set(${JSON.stringify([...done])}), per = ${JSON.stringify(perLabel)};
      const counts = {};
      for (const b of __tt.buttons()) { const l = __tt.label(b); counts[l] = (counts[l] || 0) + 1;
        const sig = b.tagName + '#' + b.id + '|' + l + '|' + counts[l];
        if (seen.has(sig) || (per[l] || 0) >= 3) continue;
        b.click(); return { sig, label: l }; }
      return null; })()`, true).catch(e => { fail(e.message); return null; });
    if (!next) break;
    done.add(next.sig); perLabel[next.label] = (perLabel[next.label] || 0) + 1; clicks++;
    if (VERBOSE) console.log(`        click "${next.label}"`);
    await sleep(150);
    if (errors.length > before) errors.splice(before, 0, `(after pressing "${next.label}")`);
    if ((await evaluate('location.href')) .split('#')[0] !== url) await go(url);
  }
  return clicks;
}

// ── the two bars ──────────────────────────────────────────────────────────────
const CLASS = Array.from({ length: 36 }, (_, i) => NAMES[i % NAMES.length].replace(',', ` ${i + 1},`));
const PANELS = ['seating-chart.html', 'group-maker.html', 'phone-pocket-poster.html'];
async function bars(page, W, fail) {
  await cdp('Storage.clearDataForOrigin', { origin: BASE.slice(0, -1), storageTypes: 'all' });
  await go(BASE + page);
  if (!(await tt(`!!document.querySelector('.topbar')`))) return;   // the look picker has no bars
  const filled = await tt(`(() => { const t = document.querySelector('textarea#roster'); if (!t) return false;
    t.value = ${JSON.stringify(CLASS.join('\n'))}; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  // Seating chart: a room, then Fill. Group maker: Make groups.
  if (filled) for (const sel of ['#pickList button', '#bFill', '#bMake']) {
    await sleep(400);
    await tt(`(() => { const b = document.querySelector('${sel}'); if (b && __tt.vis(b)) b.click(); })()`, true);
  }
  await sleep(filled ? 600 : 100);
  const scroll = async part => {
    await evaluate(`scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * ${part}, behavior: 'instant' })`);
    await sleep(100);
  };
  for (const [part, where] of [[0, 'at the top'], [1, 'at the end']]) {
    await scroll(part);
    const off = await tt(`(() => { const b = document.querySelector('.botbar'); return b && __tt.vis(b) ? b.getBoundingClientRect().bottom - innerHeight : null; })()`);
    if (off === null) fail(`bars: ${page} has no visible bottom bar`);
    else if (Math.abs(off) > 1) fail(`bars: ${page} ${where}, the bottom bar ends ${Math.round(Math.abs(off))}px ${off < 0 ? 'above' : 'below'} the window's bottom`);
  }
  if (W.w !== 1440) return;
  await scroll(0.5);
  const got = await tt(`(() => { const top = document.querySelector('.topbar').getBoundingClientRect().bottom;
    const panels = [...document.querySelectorAll('body *')].filter(e => !e.matches('.topbar, .botbar') && getComputedStyle(e).position === 'sticky' && __tt.vis(e));
    return { stuck: panels.some(p => { const y = p.getBoundingClientRect().top; return y >= 0 && y <= top + 30; }),
      under: panels.flatMap(p => [p, ...p.querySelectorAll('h1, h2, h3, h4, button, summary, [role=button]')])
        .filter(e => { const r = e.getBoundingClientRect(); return __tt.vis(e) && r.top < top - 1 && r.bottom > 0; })
        .map(e => panels.includes(e) ? 'the panel itself' : '"' + __tt.label(e) + '"') }; })()`);
  if (got.under.length) fail(`bars: ${page} scrolled to the middle, ${got.under.length} sticky things are under the top bar (${got.under.slice(0, 4).join(', ')})`);
  if (PANELS.includes(page) && !got.stuck) fail(`bars: ${page} scrolled to the middle, no panel is stuck, so nothing was checked`);
}

// ── run ───────────────────────────────────────────────────────────────────────
const results = [];
const linkStatus = new Map();
for (const page of PAGES) {
  for (const W of WIDTHS) {
    const problems = [];
    const fail = m => problems.push(m);
    errors = []; external = new Set();
    await cdp('Storage.clearDataForOrigin', { origin: BASE.slice(0, -1), storageTypes: 'all' });
    await cdp('Emulation.setDeviceMetricsOverride', { width: W.w, height: W.h, deviceScaleFactor: 1, mobile: W.mobile });
    const url = BASE + page;
    await go(url);

    const info = await tt(`(() => ({
      title: document.title, text: document.body.innerText.trim().length,
      sw: document.documentElement.scrollWidth, iw: innerWidth,
      wide: [...document.querySelectorAll('body *')].filter(e => __tt.vis(e) && e.getBoundingClientRect().right > ${W.w} + 1 && !__tt.clipped(e))
              .slice(0, 3).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')),
      home: !!([...document.querySelectorAll('a.home')].find(a => a.getAttribute('href') === 'index.html' && __tt.vis(a))),
      cards: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
      links: [...new Set([...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => h.startsWith(${JSON.stringify(BASE)})).map(h => h.split('#')[0]))],
    }))()`);
    if (!info.title) fail('no <title>');
    if (info.text < 20) fail(`the page shows almost no text (${info.text} characters)`);
    // Against the window's width, not innerWidth: a phone zooms out to fit a too-wide
    // page, and then innerWidth grows with it.
    if (info.sw > W.w + 1) fail(`sideways scroll: the page is ${info.sw}px wide in a ${W.w}px window (${info.wide.join(', ') || 'cause not found'})`);
    if (page !== 'index.html' && !info.home) fail('no visible Home link (a.home with href="index.html")');
    if (page === 'index.html') TOOL_FILES.filter(f => !info.cards.includes(f)).forEach(f => fail(`the shelf has no card linking to ${f}`));
    for (const l of info.links) {
      if (!linkStatus.has(l)) linkStatus.set(l, await fetch(l).then(r => r.status, () => 0));
      if (linkStatus.get(l) !== 200) fail(`link to ${l.replace(BASE, '')} answers ${linkStatus.get(l)}`);
    }

    const ran = [];
    for (const [name, walk] of Object.entries(WALKS)) {
      try { if (await walk(fail)) ran.push(name); } catch (e) { fail(`${name}: ${e.message}`); ran.push(name); }
    }
    (EXPECT[page] || []).filter(w => !ran.includes(w)).forEach(w =>
      fail(`expected the ${w} walk, but the page has nothing it can use (${w === 'blanks' ? 'a typeable blank with a Copy button next to it' : 'a roster text box'})`));

    await go(url);
    let clicks = 0;
    try { clicks = await clickThrough(url, fail); } catch (e) { fail(`clicking through: ${e.message}`); }
    await sleep(200);

    try {
      for (const p of page === 'index.html' ? [page, 'usage-stats.html'] : [page]) await bars(p, W, fail);
    } catch (e) { fail(`bars: ${e.message}`); }

    // The same error twice in a row (a 404 seen by two listeners, a repeat) prints once.
    errors.forEach((e, i) => { if (!problems.includes(e) || errors[i - 1] !== e) if (!problems.includes(e)) problems.push(e); });
    const tag = `${page} @${W.w}`;
    const note = `${clicks} buttons pressed${ran.length ? ', ' + ran.join(' + ') + ' walk' : ''}${external.size ? '; blocked ' + [...external].join(' ') : ''}`;
    results.push({ tag, problems });
    console.log(problems.length ? `  FAIL ${tag} (${note})` : `  ok   ${tag} (${note})`);
    problems.forEach(p => console.log(`         - ${p}`));
  }
}

clearTimeout(watchdog);
cleanup();
const bad = results.filter(r => r.problems.length);
if (bad.length) { console.log(`\n${bad.length} of ${results.length} page loads FAILED.`); process.exit(1); }
console.log(`\nAll ${results.length} page loads passed (${PAGES.length} pages × ${WIDTHS.length} widths, ${linkStatus.size} links).`);
process.exit(0);
