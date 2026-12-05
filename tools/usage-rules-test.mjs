#!/usr/bin/env node
/* Usage counts: tools/usage.rules against the REAL Firestore emulator. Not part of checks.mjs (it needs Java and npm
   packages this repo does not carry). It sends exactly the request count.js sends (REST commit, no sign-in) and tries
   each wrong shape, then every read, update and delete as signed out, another account, an unverified copy of the
   owner's address, and the owner (jhoffman@seq.org). 2026-12-05: 25 of 25 passed, and each of four broken copies of
   the rules (no server time, no hasOnly, any signed-in reader, no tool pattern) turned at least one case red.

   In an empty scratch folder (NOT inside the repo), with Java 11+:
     npm init -y && npm i --legacy-peer-deps firebase-tools @firebase/rules-unit-testing firebase@10.12.2
     cp <repo>/tools/usage-rules-test.mjs <repo>/tools/usage.rules .
     echo '{ "firestore": { "rules": "usage.rules" }, "emulators": { "firestore": { "port": 8091 }, "ui": { "enabled": false } } }' > firebase.json
     npx firebase emulators:exec --only firestore --project demo-tt "node usage-rules-test.mjs usage.rules"
   Exit 0 = every case passed. */
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
const rules = readFileSync(process.argv[2] || 'firestore.rules', 'utf8');
const P = 'demo-tt';
const env = await initializeTestEnvironment({ projectId: P, firestore: { rules, host: '127.0.0.1', port: 8091 } });
let pass = 0, fail = 0;
const ok = (name, c) => { if (c) pass++; else { fail++; console.log('FAIL', name); } };
const base = `projects/${P}/databases/(default)/documents`;
const rid = n => [...Array(n)].map(() => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.random()*36|0]).join('');
// exactly what count.js sends
async function rest(fields, { id = rid(20), transform = true } = {}) {
  const body = { writes: [{ update: { name: `${base}/ttUsage/${id}`, fields }, ...(transform ? { updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] } : {}), currentDocument: { exists: false } }] };
  const r = await fetch(`http://127.0.0.1:8091/v1/${base}:commit?key=x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.status;
}
const good = () => ({ tool: { stringValue: 'seating-chart' }, kind: { stringValue: 'open' }, visitor: { stringValue: rid(16) } });
ok('count.js open lands', await rest(good()) === 200);
for (const k of ['copy','print','download']) { const f = good(); f.kind.stringValue = k; ok('kind '+k, await rest(f) === 200); }
let f;
f = good(); f.kind.stringValue = 'paste'; ok('unknown kind refused', await rest(f) !== 200);
f = good(); f.extra = { stringValue: 'Reyes, Maria' }; ok('extra field refused', await rest(f) !== 200);
f = good(); delete f.visitor; ok('no visitor refused', await rest(f) !== 200);
f = good(); f.visitor.stringValue = 'ABC'; ok('bad visitor refused', await rest(f) !== 200);
f = good(); f.tool.stringValue = 'Reyes, Maria'; ok('free text tool refused', await rest(f) !== 200);
f = good(); f.tool.stringValue = 'x'.repeat(41); ok('long tool refused', await rest(f) !== 200);
ok('no server time refused', await rest(good(), { transform: false }) !== 200);
f = good(); f.at = { timestampValue: '2026-01-01T00:00:00Z' }; ok('client time refused', await rest(f, { transform: false }) !== 200);
ok('bad id refused', await rest(good(), { id: 'abc' }) !== 200);
// reads
await env.withSecurityRulesDisabled(async c => { await c.firestore().doc('ttUsage/aaaaaaaaaaaaaaaaaaaa').set({ tool: 'x', kind: 'open', visitor: 'b'.repeat(16), at: new Date() }); });
const anon = env.unauthenticatedContext().firestore();
await assertFails(anon.collection('ttUsage').get()).then(() => ok('anon list refused', 1), () => ok('anon list refused', 0));
await assertFails(anon.doc('ttUsage/aaaaaaaaaaaaaaaaaaaa').get()).then(() => ok('anon get refused', 1), () => ok('anon get refused', 0));
await assertFails(anon.doc('ttUsage/aaaaaaaaaaaaaaaaaaaa').update({ kind: 'copy' })).then(() => ok('anon update refused', 1), () => ok('x', 0));
await assertFails(anon.doc('ttUsage/aaaaaaaaaaaaaaaaaaaa').delete()).then(() => ok('anon delete refused', 1), () => ok('x', 0));
const other = env.authenticatedContext('u2', { email: 'someone@gmail.com', email_verified: true }).firestore();
await assertFails(other.collection('ttUsage').get()).then(() => ok('other account list refused', 1), () => ok('other list', 0));
const unver = env.authenticatedContext('u3', { email: 'jhoffman@seq.org', email_verified: false }).firestore();
await assertFails(unver.collection('ttUsage').get()).then(() => ok('unverified refused', 1), () => ok('unverified', 0));
const me = env.authenticatedContext('u1', { email: 'jhoffman@seq.org', email_verified: true }).firestore();
await assertSucceeds(me.collection('ttUsage').where('at', '>=', new Date(Date.now() - 7*864e5)).get()).then(() => ok('owner 7-day query', 1), () => ok('owner query', 0));
await assertSucceeds(me.collection('ttUsage').get()).then(() => ok('owner list', 1), () => ok('owner list', 0));
await assertFails(me.doc('ttUsage/aaaaaaaaaaaaaaaaaaaa').update({ kind: 'copy' })).then(() => ok('owner update refused', 1), () => ok('owner update', 0));
await assertFails(me.doc('other/x').get()).then(() => ok('other path refused', 1), () => ok('other path', 0));
await assertFails(anon.doc('other/x').set({a:1})).then(() => ok('other path write refused', 1), () => ok('other path w', 0));
await assertSucceeds(me.doc('ttUsage/aaaaaaaaaaaaaaaaaaaa').delete()).then(() => ok('owner delete', 1), () => ok('owner delete', 0));
await env.cleanup();
console.log(`${pass} of ${pass + fail} cases passed`);
process.exit(fail ? 1 : 0);
