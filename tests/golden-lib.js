// The golden checks of round 11, shared by tests/golden-test.js (Node) and tests/browser-offline.js (a real browser).
// Each function takes the engine (window.DD or globalThis.DD) and a fixture, and returns a list of what did not match.
'use strict';
function goldenMath(D, G) {
  const miss = [];
  const eq = (a, b, what) => { if (String(a) !== String(b)) miss.push(what + ': ' + a + ' != ' + b); };
  G.ipow.forEach(([x, n, v]) => eq(D.ipow(x, n), v, `ipow(${x},${n})`));
  G.dpow.forEach(([x, y, v]) => eq(D.dpow(x, y), v, `dpow(${x},${y})`));
  G.stages.forEach(o => { const d = D.stageAt(o.i); eq(d.hp, o.hp, 'stage hp ' + o.i); eq(d.dmg, o.dmg, 'stage dmg ' + o.i); });
  G.upgCost.forEach(([id, vs]) => [0, 1, 10, 77, 400].forEach((L, i) => eq(D.upgCost(id, L), vs[i], `upgCost ${id} ${L}`)));
  [0, 1, 5, 50, 500].forEach((L, i) => eq(D.healAt(L), G.healAt[i], 'healAt ' + L));
  [0, 10, 47, 300].forEach((x, i) => eq(D.stageRunes(x), G.stageRunes[i], 'stageRunes ' + x));
  G.heroLevel.forEach(([x, lv, into]) => { const h = D.heroLevel(x); eq(h.lv, lv, 'heroLevel ' + x); eq(h.into, into, 'heroLevel into ' + x); });
  return miss;
}
function goldenCodes(D, F) {
  return F.codes.map((f, i) => { const r = D.verifyCode(f.code), e = f.expect;
    return r.ok && r.kind === 'map' && ['score', 'cleared', 'at', 'stars', 'kills', 'hero', 'season'].every(k => r[k] === e[k]) ? null : 'code ' + i + ': ' + JSON.stringify(r).slice(0, 160); }).filter(Boolean);
}
module.exports = { goldenMath, goldenCodes };
