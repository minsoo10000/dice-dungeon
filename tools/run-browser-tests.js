/* Runs every tests/*.browser.cjs file (real Chromium and WebKit through Playwright) one after another and prints a summary.
 *   npm install --no-save playwright-core@1.63.0 && npx playwright-core install chromium webkit   (once)
 *   node tools/run-browser-tests.js                  every browser test
 *   node tools/run-browser-tests.js --shard 2/4      the second quarter (CI runs four in parallel)
 *   node tools/run-browser-tests.js tap-zoom pc-flow only files whose name contains one of these words
 * Each file gets its own Node process and up to 12 minutes. The exit code is 1 if any file fails. */
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), TESTS = path.join(ROOT, 'tests');
const args = process.argv.slice(2);
let shard = null, words = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--shard') { const m = /^(\d+)\/(\d+)$/.exec(args[++i] || ''); if (!m || +m[1] < 1 || +m[1] > +m[2]) throw new Error('--shard needs i/n, like 2/4'); shard = [+m[1], +m[2]]; }
  else words.push(args[i]);
}
let files = fs.readdirSync(TESTS).filter(f => f.endsWith('.browser.cjs')).sort();
if (words.length) files = files.filter(f => words.some(w => f.includes(w)));
if (shard) files = files.filter((f, i) => i % shard[1] === shard[0] - 1);
if (!files.length) { console.error('no browser tests matched'); process.exit(1); }
// the tests take the Playwright package name from any of these; point them all at playwright-core unless set
const env = Object.assign({}, process.env);
for (const k of ['PLAYWRIGHT_MODULE', 'PLAYWRIGHT_PATH']) if (!env[k]) env[k] = 'playwright-core';
const results = [];
for (const f of files) {
  const t0 = Date.now();
  console.log(`\n===== ${f}`);
  const r = spawnSync(process.execPath, [path.join(TESTS, f)], { cwd: ROOT, env, stdio: 'inherit', timeout: 12 * 60 * 1000 });
  const ok = r.status === 0 && !r.error, s = ((Date.now() - t0) / 1000).toFixed(0) + 's';
  results.push({ f, ok, s, why: r.error ? r.error.code || String(r.error) : r.signal ? 'signal ' + r.signal : r.status ? 'exit ' + r.status : '' });
}
console.log('\n===== browser tests' + (shard ? ` (shard ${shard[0]}/${shard[1]})` : ''));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.f} ${r.s}${r.ok ? '' : ' (' + r.why + ')'}`);
const bad = results.filter(r => !r.ok).length;
console.log(bad ? `${bad} of ${results.length} failed` : `all ${results.length} passed`);
process.exitCode = bad ? 1 : 0;
