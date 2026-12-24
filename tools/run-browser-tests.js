/* Runs every tests/*.browser.cjs file (real Chromium and WebKit through Playwright) one after another and prints a summary.
 *   npm install --no-save playwright-core@1.63.0 && npx playwright-core install chromium webkit   (once)
 *   node tools/run-browser-tests.js                  every browser test
 *   node tools/run-browser-tests.js --shard 2/4      the second quarter (CI runs four in parallel)
 *   node tools/run-browser-tests.js tap-zoom pc-flow only files whose name contains one of these words
 *   node tools/run-browser-tests.js --quarantined    also the files listed in tests/browser-quarantine.json (known to fail)
 *   node tools/run-browser-tests.js --retries 1      run a failing file once more; a pass on the retry is reported as FLAKY
 * Each file gets its own Node process and up to 8 minutes. The exit code is 1 if any file that is not quarantined fails. */
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), TESTS = path.join(ROOT, 'tests');
const args = process.argv.slice(2);
let shard = null, words = [], withQuarantined = false, retries = 0;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--shard') { const m = /^(\d+)\/(\d+)$/.exec(args[++i] || ''); if (!m || +m[1] < 1 || +m[1] > +m[2]) throw new Error('--shard needs i/n, like 2/4'); shard = [+m[1], +m[2]]; }
  else if (args[i] === '--quarantined') withQuarantined = true;
  else if (args[i] === '--retries') { retries = Number(args[++i]); if (!(retries >= 0 && retries <= 3)) throw new Error('--retries needs 0 to 3'); }
  else words.push(args[i]);
}
let files = fs.readdirSync(TESTS).filter(f => f.endsWith('.browser.cjs')).sort();
const quarantine = JSON.parse(fs.readFileSync(path.join(TESTS, 'browser-quarantine.json'), 'utf8'));
for (const f of Object.keys(quarantine)) if (f[0] !== '_' && !files.includes(f)) throw new Error('browser-quarantine.json names a missing file: ' + f);
if (words.length) files = files.filter(f => words.some(w => f.includes(w)));
const skipped = withQuarantined ? [] : files.filter(f => quarantine[f]);
const listSkipped = !shard || shard[0] === 1; // list the skipped files once, not in every shard
files = files.filter(f => !skipped.includes(f));
if (shard) files = files.filter((f, i) => i % shard[1] === shard[0] - 1);
if (!files.length && !skipped.length) { console.error('no browser tests matched'); process.exit(1); }
// the tests take the Playwright package name from any of these; point them all at playwright-core unless set
const env = Object.assign({}, process.env);
for (const k of ['PLAYWRIGHT_MODULE', 'PLAYWRIGHT_PATH']) if (!env[k]) env[k] = 'playwright-core';
const results = [];
function once(f) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(TESTS, f)], { cwd: ROOT, env, stdio: 'inherit', timeout: 8 * 60 * 1000 });
  return { ok: r.status === 0 && !r.error, s: ((Date.now() - t0) / 1000).toFixed(0) + 's', why: r.error ? r.error.code || String(r.error) : r.signal ? 'signal ' + r.signal : r.status ? 'exit ' + r.status : '' };
}
for (const f of files) {
  console.log(`\n===== ${f}`);
  let r = once(f), tries = 1;
  while (!r.ok && tries <= retries) { console.log(`\n===== ${f} (retry ${tries}, after ${r.why})`); r = once(f); tries++; }
  results.push(Object.assign(r, { f, known: !!quarantine[f], flaky: r.ok && tries > 1 }));
}
console.log('\n===== browser tests' + (shard ? ` (shard ${shard[0]}/${shard[1]})` : ''));
for (const r of results) console.log(`${r.ok ? (r.known ? 'PASS (quarantined: remove it from tests/browser-quarantine.json)' : r.flaky ? 'FLAKY (passed on a retry)' : 'PASS') : r.known ? 'KNOWN FAIL' : 'FAIL'} ${r.f} ${r.s}${r.ok ? '' : ' (' + r.why + ')'}`);
if (listSkipped) for (const f of skipped) console.log(`SKIP ${f} (quarantined: ${quarantine[f]})`);
const bad = results.filter(r => !r.ok && !r.known).length;
console.log(bad ? `${bad} of ${results.length} failed` : `all ${results.length - results.filter(r => r.known && !r.ok).length} required passed` + (skipped.length && listSkipped ? `, ${skipped.length} quarantined skipped` : ''));
process.exitCode = bad ? 1 : 0;
