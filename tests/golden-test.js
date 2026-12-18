// Round 11: the same share code must give the same result in every browser, today and in 2040.
// Checks: the engine uses no Math function whose last bit can differ between browsers; the golden numbers in
// tests/fixtures/golden-math.json; every DD3 (adventure map) code in tests/fixtures/dd3-codes.json replays to its result.
// tests/browser-offline.js runs the same checks in a real browser.
'use strict';
const fs = require('fs'), path = require('path');
require('../src/engine.js');
const DD = globalThis.DD;
const { goldenMath, goldenCodes } = require('./golden-lib.js');
let fails = 0;
const check = (ok, name) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fails++; };
const fx = f => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));

// 1. no Math call in the engine whose rounding is left to the browser
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8').replace(/\/\/[^\n]*/g, '');
const bad = src.match(/Math\.(pow|exp|expm1|log|log1p|log2|log10|sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|hypot|cbrt)\b/g);
check(!bad, 'the engine uses only + - * / sqrt round floor (' + (bad ? 'found ' + bad.join(', ') : 'no pow, exp, log or trig') + ')');

// 2. golden numbers
const miss = goldenMath(DD, fx('golden-math.json'));
check(!miss.length, 'every golden number matches to the last digit' + (miss.length ? ': ' + miss.slice(0, 3).join('; ') : ''));
check(Math.abs(DD.dpow(7, 2.6) / Math.pow(7, 2.6) - 1) < 1e-13 && Math.abs(DD.ipow(1.15, 100) / Math.pow(1.15, 100) - 1) < 1e-13 && DD.dexp(0) === 1 && DD.dlog(1) === 0, 'our own pow, exp and log agree with Math to 13 digits');
check(DD.ipow(1.5, 1e300) === Infinity && DD.ipow(0.5, 1e300) === 0 && DD.ipow(3, 0) === 1 && DD.dexp(800) === Infinity && DD.dexp(-800) === 0, 'they stay sane at the edges (no top level anywhere)');

// 3. DD3 codes replay to the same result
const F = fx('dd3-codes.json'), bc = goldenCodes(DD, F);
check(!bc.length, `all ${F.codes.length} DD3 fixture codes replay to their scores` + (bc.length ? ': ' + bc.join('; ') : ''));
check(new Set(F.codes.map(f => f.expect.season)).size === 5, 'the fixtures cover every season and no season');
// the fixtures play variants and legendary hands, so those rules are pinned too
{
  const evs = [];
  F.codes.forEach(f => {
    const m = /^DD3-([^-]+)-\d+-([^-]*)-/.exec(f.code), r = DD.fromMapSpec(m[1]);
    (m[2].match(/[A-Z][0-9a-z_]*/g) || []).forEach(a => { DD.act(r, a[0], a.slice(1).split('').map(c => c === '_' ? undefined : parseInt(c, 36))); evs.push(...DD.drain(r)); });
  });
  check(evs.some(e => e.type === 'variant') && evs.some(e => e.type === 'legend'), `the fixture runs find variants (${evs.filter(e => e.type === 'variant').length}) and legendary hands (${evs.filter(e => e.type === 'legend').length})`);
}
// 4. a changed score, input or spec never checks out
{
  const c = F.codes[0].code, p = c.split('-');
  check(DD.verifyCode(c.replace(/-(\d+)-/, (m, n) => '-' + (+n + 5) + '-')).err === 'check', 'a changed score breaks the check letters');
  const body = ['DD3', p[1], +p[2] + 5, p[3]].join('-'), forged = body + '-' + (DD.hashStr(body) % 1679616).toString(36).padStart(4, '0');
  check(DD.verifyCode(forged).err === 'score', 'a forged score with good check letters fails the replay');
  check(DD.verifyCode(c.replace('DD3-m', 'DD2-m')).ok === false && DD.verifyCode(c.replace('DD3-m', 'DD3-s')).ok === false, 'a map spec only works as DD3');
}
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
