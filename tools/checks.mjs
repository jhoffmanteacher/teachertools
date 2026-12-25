#!/usr/bin/env node
// Teacher Tools: the repo checks. Run `node tools/checks.mjs` before every push;
// GitHub runs it again after each push (.github/workflows/checks.yml).
// Read-only, offline, no dependencies. Exit 1 when any check fails.
//
//   1  tools.js loads, and every TEACHER_TOOLS entry has a file, a name and a known category
//      (one of TOOL_CATEGORIES, with its .cat-<id> colors in index.html)
//   2  every entry's file exists, and no entry is listed twice
//   3  every tool page in the root is listed in tools.js (no orphans)
//   4  every page starts with <!doctype html> and has <html lang> and a viewport tag
//   5  every tool page links back to the shelf (href="index.html")
//   6  a page that uses browser storage keys it under "teachertools:"
//   7  no data files are committed (the site is public; see CLAUDE.md)
//   8  pages that share starter data (SAME_DATA) hold identical DATA blocks
//   9  every page loads count.js (usage counts), and count.js talks only to Firestore, keeps only
//      its visitor id, and reads nothing a teacher typed or stored
//  10  every page that takes a roster file (id="rosterFile") holds the same ROSTER READER block,
//      byte for byte, so a parser fix reaches every roster tool, and the same drop area (markup
//      and ROSTER DROP CSS), so every roster upload takes several files by picking or dropping, and
//      the same Clear roster button and handler, and the same "Bring in a class" box (#otherBox),
//      each page calling Roster.bringIn
//  11  every step-by-step page (<main id="flow">) holds the same SITE LOOK (CSS) and STEP FLOW
//      (script) blocks, byte for byte, and one number circle per step
//  12  looks.html (the mix-and-match look picker Build an App offers): every option in its four rows, and every
//      whole app look, has a radio button, a visible rule for Claude and a commented style block, it links its own raw code,
//      and it never says the site's name (Claude repeats it to teachers as the name of their look)
//  13  the classroom tools (PAPER_PAGES) hold the same PAPER LOOK block, byte for byte, and load no web fonts
//      (the Paper look uses system fonts); no other page holds the block
//  14  every page but the look picker, which Claude reads as a sample (NO_TOP_BAR), has the top and bottom bars: the
//      same TOP BAR CSS block byte for byte, a .topbar holding the Home link (not on the shelf) and the site name ("Claude Prompts &
//      Productivity Tools for Teachers"), a .botbar after the content holding the quick-links list, and topbar.js,
//      which adds the date and clock and fills the list
//  15  every page in the root has a non-empty <meta name="description"> (looks.html never names the site: check 12),
//      and each tools.js page's description is its blurb, word for word

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fails = [];
let passed = 0;
function check(id, what, problems) {
  if (problems.length) { fails.push(`${id} ${what}`); problems.forEach(p => fails.push(`     - ${p}`)); }
  else { passed++; console.log(`  ok  ${id} ${what}`); }
}

// 1 — tools.js
let tools = [];
const p1 = [];
try {
  const ctx = {};
  vm.runInNewContext(readFileSync(join(ROOT, 'tools.js'), 'utf8') + '\n;this.__t = TEACHER_TOOLS; this.__c = typeof TOOL_CATEGORIES === "undefined" ? null : TOOL_CATEGORIES;', ctx);
  tools = ctx.__t;
  const cats = Array.isArray(ctx.__c) ? ctx.__c.map(c => c && c.id) : [];
  if (!cats.length) p1.push('TOOL_CATEGORIES is missing or empty');
  const shelf = readFileSync(join(ROOT, 'index.html'), 'utf8');
  cats.forEach(id => { if (!shelf.includes(`.cat-${id}{`)) p1.push(`category ${id} has no .cat-${id}{ colors in index.html`); });
  if (!Array.isArray(tools)) p1.push('TEACHER_TOOLS is not a list');
  else tools.forEach((t, i) => {
    if (!t || typeof t.file !== 'string' || !t.file) p1.push(`entry ${i + 1} has no file`);
    if (!t || typeof t.name !== 'string' || !t.name) p1.push(`entry ${i + 1} has no name`);
    if (t && !cats.includes(t.category)) p1.push(`${t && t.file}: category ${JSON.stringify(t && t.category)} is not in TOOL_CATEGORIES`);
    if (t && t.mark !== undefined && String(t.mark).length > 2) p1.push(`${t.file}: mark is longer than 2 letters`);
  });
} catch (e) { p1.push(`tools.js does not load: ${e.message}`); }
if (!Array.isArray(tools)) tools = [];
check('1', `tools.js loads (${tools.length} tools)`, p1);

// 2 — listed files exist, no duplicates
const listed = tools.map(t => t && t.file).filter(Boolean);
const p2 = [];
listed.forEach(f => { if (!existsSync(join(ROOT, f))) p2.push(`${f} is listed but missing`); });
listed.filter((f, i) => listed.indexOf(f) !== i).forEach(f => p2.push(`${f} is listed twice`));
check('2', `every listed file exists (${listed.length} of ${listed.length} checked)`, p2);

// 3 — no orphan pages
const pages = readdirSync(ROOT).filter(f => f.endsWith('.html'));
// Pages that are deliberately NOT on the shelf (Jonathan's own stats page; the layout page the Build an App
// prompt points Claude to; the look picker): exempt from check 3 only.
const PRIVATE_PAGES = ['usage-stats.html', 'looks.html'];
const toolPages = pages.filter(f => f !== 'index.html');
check('3', `every tool page is in tools.js (${toolPages.length} pages)`,
  toolPages.filter(f => !listed.includes(f) && !PRIVATE_PAGES.includes(f)).map(f => `${f} is not in tools.js`));

// 4, 5, 6 — per page
const p4 = [], p5 = [], p6 = [];
for (const f of pages) {
  const s = readFileSync(join(ROOT, f), 'utf8');
  if (!/^\s*<!doctype html>/i.test(s)) p4.push(`${f}: does not start with <!doctype html>`);
  if (!/<html[^>]*\slang=/i.test(s)) p4.push(`${f}: no <html lang="…">`);
  if (!/<meta[^>]+name=["']viewport["']/i.test(s)) p4.push(`${f}: no viewport meta tag`);
  if (f !== 'index.html' && !/href=["']index\.html["']/.test(s)) p5.push(`${f}: no link back to index.html`);
  if (/\b(localStorage|sessionStorage|indexedDB)\b/.test(s) && !/["'`]teachertools:/.test(s))
    p6.push(`${f}: uses browser storage but no key starts with "teachertools:"`);
}
check('4', `every page has a doctype, lang and viewport (${pages.length} pages)`, p4);
check('5', `every tool page links home (${toolPages.length} pages)`, p5);
check('6', 'browser storage is keyed under "teachertools:"', p6);

// 7 — no data files
const DATA = /\.(csv|tsv|xlsx?|json|pdf|docx?)$/i;
let files;
try { files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean); }
catch { files = readdirSync(ROOT); }
check('7', `no data files committed (${files.length} files)`,
  files.filter(f => DATA.test(f)).map(f => `${f} looks like a data file; the site is public`));

// 8 — the Sentence Starters page shows the starters and the Claude Starter Kit's interview prompt lists the same
// starters, so their DATA blocks must match character for character.
const SAME_DATA = [['sentence-starters.html', 'claude-starter-kit.html']];
const p8 = [];
const dataBlock = f => {
  if (!existsSync(join(ROOT, f))) return null;
  const m = readFileSync(join(ROOT, f), 'utf8').match(/\n  var DATA = (\{[\s\S]*?\n  \});\n/);
  return m ? m[1] : null;
};
for (const [a, b] of SAME_DATA) {
  const da = dataBlock(a), db = dataBlock(b);
  if (da === null) p8.push(`${a}: no DATA block found`);
  else if (db === null) p8.push(`${b}: no DATA block found`);
  else if (da !== db) {
    let i = 0; while (da[i] === db[i]) i++;
    const line = da.slice(0, i).split('\n').length;
    p8.push(`${a} and ${b}: DATA differs at line ${line} of the block ("${da.slice(i, i + 40).split('\n')[0]}" vs "${db.slice(i, i + 40).split('\n')[0]}")`);
  }
}
check('8', `shared starter data matches (${SAME_DATA.length} pair)`, p8);

// 9 — usage counts. count.js is the one outside call every page makes besides Google Fonts. It may
// reach only Firestore, it may keep only its random visitor id (VISITOR_KEY), and it must never read
// what a teacher typed or saved: no form values, no page text, no other storage, no URL beyond the path.
const p9 = [];
const countJs = existsSync(join(ROOT, 'count.js')) ? readFileSync(join(ROOT, 'count.js'), 'utf8') : null;
if (countJs === null) p9.push('count.js is missing');
else {
  const code = countJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  (code.match(/https?:\/\/[^'"\s]+|['"]\/\/[^'"\s]+/g) || []).forEach(u => {
    if (!/^https:\/\/firestore\.googleapis\.com\//.test(u)) p9.push(`count.js reaches ${u}; only firestore.googleapis.com is allowed`);
  });
  [/\.value\b/, /innerText|innerHTML|outerHTML/, /sessionStorage|indexedDB|document\.cookie/, /location\.(search|hash|href)/, /getSelection|clipboard/]
    .forEach(re => { if (re.test(code)) p9.push(`count.js matches ${re}: it must not read what a teacher typed or saved`); });
  code.split('\n').filter(l => /localStorage/.test(l) && !/localStorage\.(get|set)Item\(VISITOR_KEY\b/.test(l))
    .forEach(l => p9.push(`count.js uses localStorage for something other than VISITOR_KEY: ${l.trim().slice(0, 80)}`));
  if (!/VISITOR_KEY = 'teachertools:visitor:v1'/.test(code)) p9.push('count.js: VISITOR_KEY is not teachertools:visitor:v1');
  // textContent is read only to see how a BUTTON's label starts; it must never be sent.
  const sendBody = (code.match(/function send\([\s\S]*?\n  \}/) || [''])[0];
  if (!sendBody) p9.push('count.js: no send() function found');
  else if (/textContent|label/.test(sendBody)) p9.push('count.js: send() touches page text');
}
pages.forEach(f => { if (!/<script src="count\.js"( defer)?><\/script>/.test(readFileSync(join(ROOT, f), 'utf8'))) p9.push(`${f}: does not load count.js`); });
check('9', `usage counts: count.js loaded on every page (${pages.length} pages), Firestore only`, p9);

// 10 — the roster reader (parser, period splitter, Edit names list, Excel and PDF reading) is
// copied into every roster page. Copies drift, and every bug the sample rosters found lived in
// one copy and not another (2026-12-05), so the copies must match.
const p10 = [];
const START = '/* ===== ROSTER READER: start =====', END = '/* ===== ROSTER READER: end ===== */';
const rosterPages = pages.filter(f => /id="rosterFile"/.test(readFileSync(join(ROOT, f), 'utf8')));
let firstBlock = null, firstPage = null;
rosterPages.forEach(f => {
  const src = readFileSync(join(ROOT, f), 'utf8');
  const a = src.indexOf(START), b = src.indexOf(END);
  if (a < 0 || b < a) { p10.push(`${f}: takes a roster file but has no ROSTER READER block`); return; }
  if (src.indexOf(START, a + 1) >= 0) { p10.push(`${f}: holds the ROSTER READER block twice`); return; }
  const block = src.slice(a, b + END.length);
  if (firstBlock === null) { firstBlock = block; firstPage = f; return; }
  if (block !== firstBlock) {
    const x = block.split('\n'), y = firstBlock.split('\n');
    let i = 0; while (i < x.length && x[i] === y[i]) i++;
    p10.push(`${f}: ROSTER READER differs from ${firstPage} at block line ${i + 1}: ${JSON.stringify((x[i] || '').trim().slice(0, 70))}`);
  }
});
// The drop area: the same markup and CSS on every roster page (2026-12-06, Jonathan: "make all
// roster uploads drag/drop", several single-class PDFs at once).
const DROP_CSS = '  /* ROSTER DROP: the same on every roster page */';
let firstDrop = null;
rosterPages.forEach(f => {
  const src = readFileSync(join(ROOT, f), 'utf8');
  const m = src.match(/<div class="drop" id="rosterDrop">[\s\S]*?<\/div>/);
  if (!m) { p10.push(`${f}: takes a roster file but has no drop area (<div class="drop" id="rosterDrop">)`); return; }
  if (!/<input type="file" id="rosterFile"[^>]*\bmultiple\b/.test(m[0])) p10.push(`${f}: the roster file input is not inside the drop area, or lacks "multiple"`);
  if (!/Roster\.drop\(\$\("rosterDrop"\)/.test(src)) p10.push(`${f}: never calls Roster.drop on the drop area`);
  const a = src.indexOf(DROP_CSS);
  if (a < 0) { p10.push(`${f}: has no ROSTER DROP CSS`); return; }
  const css = src.slice(a, src.indexOf('\n', src.indexOf('.drop.over>span', a)));
  // Clear roster: the same button and the same two-press handler on every roster page.
  const cm = src.match(/<div class="row" id="clearRow" hidden>[\s\S]*?<\/div>/);
  const ca = src.indexOf('  /* ---------- Clear roster (the same on every roster page)');
  if (!cm || ca < 0) { p10.push(`${f}: has no Clear roster button (#clearRow) or its shared handler`); return; }
  const ch = src.slice(ca, src.indexOf('\n  });\n', ca));
  // Bring in a class from another tool: the same box on every roster page, filled by Roster.bringIn.
  const om = src.match(/<div id="otherBox" hidden>[\s\S]*?<\/div>\s*<\/div>/);
  if (!om) { p10.push(`${f}: has no "Bring in a class from another tool" box (#otherBox)`); return; }
  if (!/Roster\.bringIn\(\{/.test(src)) p10.push(`${f}: never calls Roster.bringIn`);
  const both = m[0] + '\n' + css + '\n' + cm[0] + '\n' + ch + '\n' + om[0];
  if (firstDrop === null) firstDrop = { both, f };
  else if (both !== firstDrop.both) p10.push(`${f}: drop area, ROSTER DROP CSS, Clear roster or the other-tool box differs from ${firstDrop.f}`);
});
if (rosterPages.length < 4) p10.push(`only ${rosterPages.length} roster pages found; expected at least 4`);
check('10', `roster reader, drop area, Clear roster and the other-tool box are the same on every roster page (${rosterPages.length} pages)`, p10);

// 11 — the step-by-step pages (the ones with <main id="flow">) share one look and one step flow:
// the SITE LOOK block of CSS and the STEP FLOW block of script. Pages drifted apart when each kept
// its own copy (two layouts and three kinds of step number, 2026-12-05), so the copies must match.
const p11 = [];
const stepPages = pages.filter(f => /<main id="flow">/.test(readFileSync(join(ROOT, f), 'utf8')));
[['SITE LOOK', '/* ── SITE LOOK start', '/* ── SITE LOOK end ── */'], ['STEP FLOW', '/* ── STEP FLOW start', '/* ── STEP FLOW end ── */']].forEach(([name, start, end]) => {
  let first = null, firstPg = null;
  stepPages.forEach(f => {
    const src = readFileSync(join(ROOT, f), 'utf8');
    const a = src.indexOf(start), b = src.indexOf(end);
    if (a < 0 || b < a) { p11.push(`${f}: is a step-by-step page but has no ${name} block`); return; }
    if (src.indexOf(start, a + 1) >= 0) { p11.push(`${f}: holds the ${name} block twice`); return; }
    const block = src.slice(a, b + end.length);
    if (first === null) { first = block; firstPg = f; return; }
    if (block !== first) {
      const x = block.split('\n'), y = first.split('\n');
      let i = 0; while (i < x.length && x[i] === y[i]) i++;
      p11.push(`${f}: ${name} differs from ${firstPg} at block line ${i + 1}: ${JSON.stringify((x[i] || '').trim().slice(0, 70))}`);
    }
  });
});
stepPages.forEach(f => {
  const src = readFileSync(join(ROOT, f), 'utf8');
  const steps = (src.match(/<section class="step" [^>]*aria-labelledby=/g) || []).length, nums = (src.match(/<div class="num" aria-hidden="true"><\/div>/g) || []).length;
  if (steps < 2) p11.push(`${f}: has <main id="flow"> but fewer than 2 steps`);
  if (steps !== nums) p11.push(`${f}: ${steps} steps but ${nums} number circles (each step starts with <div class="num" aria-hidden="true"></div>)`);
});
if (stepPages.length < 5) p11.push(`only ${stepPages.length} step-by-step pages found; expected at least 5`);
check('11', `step-by-step pages share one look and one step flow (${stepPages.length} pages)`, p11);

// 12 — the look picker. Claude reads its rules as text and copies its style blocks, so every option must
// have all three, or Claude is told about an option it cannot copy (or shown one it was never told about).
const p12 = [];
const looks = existsSync(join(ROOT, 'looks.html')) ? readFileSync(join(ROOT, 'looks.html'), 'utf8') : '';
if (!looks) p12.push('looks.html is missing');
// The four mix-and-match rows, and "whole": the whole app looks (one radio, one rule, one style block each).
const ROWS = { text: 'TEXT AND COLOR', shape: 'SHAPES', layout: 'LAYOUT', menu: 'MENU', whole: 'WHOLE APP' };
let options = 0;
for (const [row, label] of Object.entries(ROWS)) {
  const opts = [...looks.matchAll(new RegExp(`<input type="radio" name="${row}" value="([a-z-]+)"[^>]*><span>([^<]+)</span>`, 'g'))];
  // Jonathan kept two text-and-color options, Notebook and Big Screen (2026-12-25); every other row still needs three.
  const min = row === 'text' ? 2 : 3;
  if (looks && opts.length < min) p12.push(`looks.html: the ${row} row has ${opts.length} options; expected at least ${min}`);
  for (const [, id, name] of opts) {
    options++;
    if (!looks.includes(`<li id="rule-${row}-${id}"><strong>${name}.</strong>`)) p12.push(`looks.html: ${row} "${name}" has no rule for Claude (li#rule-${row}-${id})`);
    if (!looks.includes(`/* ${label}: ${name} */`)) p12.push(`looks.html: ${row} "${name}" has no /* ${label}: ${name} */ style block`);
  }
}
if (looks && !looks.includes('raw.githubusercontent.com/jhoffmanteacher/teachertools/main/looks.html')) p12.push('looks.html does not link its own raw code');
// The Build an App prompts name the page and this heading, so neither may change without them.
if (looks && !/<h2 id="hRules">Rules for Claude<\/h2>/.test(looks)) p12.push('looks.html: no "Rules for Claude" heading; the Build an App prompts send Claude to it by that name');
if (/Teacher Tools|Productivity Tools for Teachers/i.test(looks)) p12.push('looks.html says the site\'s name; Claude would call the teacher\'s look by it');
check('12', `the look picker has a rule and a style for every option (${options} options)`, p12);

// 13 — the classroom tools wear the Paper look (Jonathan, 2026-12-06: Paper text and color, Round shapes,
// from the look picker). One shared PAPER LOOK block, so a fix to the look reaches all four pages.
const PAPER_PAGES = ['classroom-timer.html', 'name-picker.html', 'group-maker.html', 'noise-meter.html'];
const p13 = [];
{
  const start = '/* ── PAPER LOOK:', end = '/* ── PAPER LOOK end ── */';
  let first = null, firstPg = null;
  pages.forEach(f => {
    const src = readFileSync(join(ROOT, f), 'utf8');
    const a = src.indexOf(start), b = src.indexOf(end);
    if (!PAPER_PAGES.includes(f)) { if (a >= 0) p13.push(`${f}: holds the PAPER LOOK block but is not in PAPER_PAGES`); return; }
    if (a < 0 || b < a) { p13.push(`${f}: is a classroom tool but has no PAPER LOOK block`); return; }
    if (src.indexOf(start, a + 1) >= 0) { p13.push(`${f}: holds the PAPER LOOK block twice`); return; }
    if (/fonts\.googleapis\.com/.test(src)) p13.push(`${f}: loads Google Fonts; the Paper look uses system fonts`);
    const block = src.slice(a, b + end.length);
    if (first === null) { first = block; firstPg = f; return; }
    if (block !== first) {
      const x = block.split('\n'), y = first.split('\n');
      let i = 0; while (i < x.length && x[i] === y[i]) i++;
      p13.push(`${f}: PAPER LOOK differs from ${firstPg} at block line ${i + 1}: ${JSON.stringify((x[i] || '').trim().slice(0, 70))}`);
    }
  });
}
check('13', `classroom tools share one Paper look (${PAPER_PAGES.length} pages)`, p13);

// 14 — the top bar (Jonathan, 2026-12-06: Home, the site name and the quick links on every page).
// looks.html is a page Claude reads as a sample for a teacher's own app: a bar with the site name there
// would be copied into it (check 12), so it keeps a plain Home link.
const p14 = [];
// The site's name, Jonathan's wording (2026-12-06), as written in the HTML.
const SITE_NAME = 'Claude Prompts &amp; Productivity Tools for Teachers';
const NO_TOP_BAR = ['app-template.html', 'looks.html'];
const barPages = pages.filter(f => !NO_TOP_BAR.includes(f));
let firstBar = null, firstBarPg = '';
for (const f of barPages) {
  const src = readFileSync(join(ROOT, f), 'utf8');
  const a = src.indexOf('/* ── TOP BAR start'), b = src.indexOf('/* ── TOP BAR end ── */');
  if (a < 0 || b < a) { p14.push(`${f}: has no TOP BAR CSS block`); continue; }
  if (src.indexOf('/* ── TOP BAR start', a + 1) >= 0) { p14.push(`${f}: holds the TOP BAR block twice`); continue; }
  const block = src.slice(a, b);
  // A <style> with an id is one a page's script rewrites (the poster's @page size): the bar would lose its look.
  const styleTag = src.slice(0, a).match(/<style[^>]*>(?![\s\S]*<style)/);
  if (styleTag && /\sid=/.test(styleTag[0])) p14.push(`${f}: the TOP BAR block sits in ${styleTag[0]}, which the page's script rewrites`);
  if (firstBar === null) { firstBar = block; firstBarPg = f; }
  else if (block !== firstBar) {
    const x = block.split('\n'), y = firstBar.split('\n');
    let i = 0; while (x[i] === y[i]) i++;
    p14.push(`${f}: TOP BAR differs from ${firstBarPg} at block line ${i + 1}: ${JSON.stringify((x[i] || '').trim().slice(0, 70))}`);
  }
  const bar = (src.match(/<(nav|header) class="topbar"[^>]*>([\s\S]*?)<\/\1>/) || [])[2];
  if (!bar) { p14.push(`${f}: no <nav class="topbar"> (or <header class="topbar">)`); continue; }
  // The shelf is home, so its bar has no Home link (Jonathan, 2026-12-06); every other page has exactly one.
  if (f === 'index.html') { if (/class="home"/.test(src)) p14.push('index.html: the shelf shows a Home link; it is the home page'); }
  else if (!/<a class="home" href="index\.html"/.test(bar)) p14.push(`${f}: the top bar has no Home link (a.home to index.html)`);
  if (!bar.includes('class="site">' + SITE_NAME + '<')) p14.push(`${f}: the top bar does not name the site ("${SITE_NAME}")`);
  const bot = (src.match(/<nav class="botbar"[^>]*>([\s\S]*?)<\/nav>/) || [])[1];
  if (!bot || !/<ul class="tb-links"/.test(bot)) p14.push(`${f}: no bottom bar with the quick-links list (nav.botbar > ul.tb-links)`);
  else if (src.indexOf('class="botbar"') < src.lastIndexOf('<div class="wrap"')) p14.push(`${f}: the bottom bar comes before the page's content`);
  const tb = src.indexOf('class="topbar"'), wrapAt = src.indexOf('<div class="wrap"');
  if (/<h1[\s>]/.test(src.slice(0, tb)) || (wrapAt >= 0 && wrapAt < tb))
    p14.push(`${f}: the top bar is not the first thing on the page`);
  if (f !== 'index.html' && (src.match(/<a class="home"/g) || []).length !== 1) p14.push(`${f}: has more than one Home link; the top bar holds it`);
  if (!/<script src="topbar\.js" defer><\/script>/.test(src)) p14.push(`${f}: does not load topbar.js (date, clock and quick links)`);
}
if (!existsSync(join(ROOT, 'topbar.js'))) p14.push('topbar.js is missing');
check('14', `every page has the same top bar (Home, site name, date, clock) and bottom bar (quick links) (${barPages.length} pages)`, p14);

// 15 — every page has a meta description; a tool page's is its tools.js blurb
const p15 = [];
const unesc = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
let described = 0;
for (const f of pages) {
  const src = readFileSync(join(ROOT, f), 'utf8');
  const head = src.slice(0, src.indexOf('</head>') > 0 ? src.indexOf('</head>') : 4000);
  const found = head.match(/<meta\s+name="description"\s+content="([^"]*)"/g) || [];
  if (found.length !== 1) { p15.push(`${f}: has ${found.length} <meta name="description"> tags (needs exactly one)`); continue; }
  const text = unesc(found[0].match(/content="([^"]*)"/)[1]).trim();
  if (!text) { p15.push(`${f}: the meta description is empty`); continue; }
  described++;
  const entry = Array.isArray(tools) ? tools.find(t => t && t.file === f) : null;
  if (entry && text !== String(entry.blurb || '').trim())
    p15.push(`${f}: the meta description is not its tools.js blurb (${JSON.stringify(text.slice(0, 50))} vs ${JSON.stringify(String(entry.blurb || '').slice(0, 50))})`);
}
check('15', `every page has a meta description, and each tool page's is its tools.js blurb (${described} of ${pages.length} pages)`, p15);

if (fails.length) {
  console.log('\nFAILED:\n' + fails.map(l => '  ' + l).join('\n'));
  process.exit(1);
}
console.log(`\nAll ${passed} checks passed.`);
