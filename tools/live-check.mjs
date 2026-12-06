#!/usr/bin/env node
// Teacher Tools: post-deploy check of the LIVE site (.github/workflows/live.yml runs it
// after GitHub Pages deploys). tools/checks.mjs looks at the repo; this looks at what
// the public actually gets, so a failed deploy or a stale CDN copy shows up.
//
//   node tools/live-check.mjs                    check the live site against HEAD
//   node tools/live-check.mjs --sha <commit>     ... against another commit
//   node tools/live-check.mjs --base <url>       ... another site (default LIVE_BASE)
//   node tools/live-check.mjs --wait <seconds>   keep retrying failures (default 660)
//   node tools/live-check.mjs --self-test        no network: prove the check can fail
//
// For index.html, tools.js, every tool page, and the site root "/", the live copy must
// answer 200 and be byte-identical to the file in git (Pages serves files verbatim).
// Repo notes (README.md, CLAUDE.md, tools/checks.mjs) must NOT be served (_config.yml
// excludes them). Pages' CDN can keep an old copy for about 10 minutes, so a failure is
// retried every 30 s until --wait runs out. Read-only; exit 1 on any failure.
// Nothing here blocks a push or deploy: red means look at the last push.

import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIVE_BASE = 'https://jhoffmanteacher.github.io/teachertools/';
const NOT_PUBLIC = ['README.md', 'CLAUDE.md', 'tools/checks.mjs'];
const RETRY_EVERY = 30; // seconds

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28 });
const sha256 = b => createHash('sha256').update(b).digest('hex');
const sleep = s => new Promise(r => setTimeout(r, s * 1000));

// Read a file as committed (git show), the way the deploy would publish it.
const committed = (sha, path) => git('show', `${sha}:${path}`);

function toolFiles(sha) {
  const ctx = {};
  vm.runInNewContext(committed(sha, 'tools.js').toString('utf8') + '\n;this.__t = TEACHER_TOOLS;', ctx);
  return ctx.__t.map(t => t.file);
}

// What to fetch: [{ url path ('' = site root), repo file to compare with | null = must not be served }]
function planChecks(sha) {
  // Not on the shelf, but the Build an App prompts link them, so they must be live: app-template.html,
  // the look gallery and every look page.
  const looks = git('ls-tree', '--name-only', sha).toString('utf8').split('\n').filter(f => /^look-[a-z0-9-]+\.html$/.test(f));
  const pages = ['index.html', 'tools.js', 'app-template.html', 'looks.html', ...looks, ...toolFiles(sha)];
  return [
    ...pages.map(f => ({ path: f, file: f })),
    { path: '', file: 'index.html', label: '/ (site root)' },
    ...NOT_PUBLIC.map(f => ({ path: f, file: null })),
  ];
}

async function fetchLive(base, path) {
  const url = new URL(path, base);
  url.searchParams.set('cb', randomBytes(6).toString('hex')); // skip any cached copy
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { 'cache-control': 'no-cache' } });
    return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
  } catch (e) { return { status: 0, error: e.cause?.code || e.message }; }
}

function firstDiffLine(a, b) {
  const x = a.toString('utf8').split('\n'), y = b.toString('utf8').split('\n');
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) return i + 1;
  return 0;
}

// null = passes, otherwise the reason it fails.
async function judge(base, sha, c) {
  const live = await fetchLive(base, c.path);
  if (live.error) return `could not load (${live.error})`; // an unreachable site proves nothing
  if (c.file === null) return live.status === 200 ? 'is public (200) but should not be' : null;
  if (live.status === 404) return 'missing (404)';
  if (live.status !== 200) return `status ${live.status}`;
  const want = committed(sha, c.file);
  if (sha256(want) === sha256(live.body)) return null;
  return `differs from ${sha.slice(0, 7)} (first difference at line ${firstDiffLine(want, live.body)})`;
}

// Runs every check, retrying failures until `wait` seconds are used. Returns the failures.
async function run(base, sha, wait, log = console.log) {
  const checks = planChecks(sha);
  let pending = checks, final = new Map(), waited = 0;
  for (;;) {
    const next = [];
    for (const c of pending) {
      const why = await judge(base, sha, c);
      final.set(c, why);
      if (why) next.push(c);
    }
    pending = next;
    if (!pending.length || waited >= wait) break;
    const nap = Math.min(RETRY_EVERY, wait - waited);
    log(`  ${pending.length} not right yet; retrying in ${nap}s (${waited}s of ${wait}s used)`);
    await sleep(nap); waited += nap;
  }
  const failed = [];
  for (const c of checks) {
    const name = c.label || c.path, why = final.get(c);
    if (why) { failed.push(`${name}: ${why}`); log(`  FAIL ${name}: ${why}`); }
    else log(`  ok  ${name}`);
  }
  return { total: checks.length, failed };
}

// --self-test: a local server standing in for Pages, with faults we can switch on.
async function selfTest() {
  const sha = git('rev-parse', 'HEAD').toString().trim();
  const files = toolFiles(sha);
  const fault = { missing: null, changed: null, notes: false };
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/teachertools\//, '');
    if (p === '') p = 'index.html';
    const hidden = /\.md$/.test(p) || p.startsWith('tools/');
    const send = (code, body = 'not found') => { res.writeHead(code); res.end(body); };
    if (p === fault.missing) return send(404);
    if (hidden && !(fault.notes && p === 'README.md')) return send(404);
    try {
      let body = committed(sha, p);
      if (p === fault.changed) body = Buffer.concat([body, Buffer.from('\n<!-- planted -->')]);
      send(200, body);
    } catch { send(404); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/teachertools/`;
  const quiet = () => {};
  const problems = [];
  const clean = await run(base, sha, 0, quiet);
  console.log(`  clean copy of ${sha.slice(0, 7)}: ${clean.total - clean.failed.length} of ${clean.total} checks passed`);
  if (clean.failed.length) problems.push(`clean copy failed: ${clean.failed.join('; ')}`);
  const plants = [
    ['a tool page answering 404', { missing: files[0] }, `${files[0]}: missing`],
    ['a tool page with changed bytes', { changed: files[files.length - 1] }, 'differs from'],
    ['README.md served 200', { notes: true }, 'README.md: is public'],
  ];
  for (const [what, f, expect] of plants) {
    Object.assign(fault, { missing: null, changed: null, notes: false }, f);
    const r = await run(base, sha, 0, quiet);
    const caught = r.failed.some(x => x.includes(expect));
    console.log(`  planted ${what}: ${caught ? 'caught' : 'NOT CAUGHT'} (${r.failed.length} failing)`);
    if (!caught) problems.push(`planted fault not caught: ${what}`);
  }
  server.close();
  if (problems.length) { console.log('\nSELF-TEST FAILED:'); problems.forEach(p => console.log(`  - ${p}`)); process.exit(1); }
  console.log(`\nSelf-test passed: the clean site passes and all ${plants.length} planted faults fail the check.`);
}

if (args.includes('--self-test')) await selfTest();
else {
  const sha = opt('--sha', 'HEAD');
  const base = opt('--base', LIVE_BASE).replace(/\/?$/, '/');
  const wait = Number(opt('--wait', 660));
  console.log(`Live check: ${base} against ${git('rev-parse', '--short', sha).toString().trim()}`);
  const { total, failed } = await run(base, sha, wait);
  if (failed.length) {
    console.log(`\nFAILED ${failed.length} of ${total} live checks:`);
    failed.forEach(f => console.log(`  - ${f}`));
    process.exit(1);
  }
  console.log(`\nAll ${total} live checks passed.`);
}
