// Writes tests/fixtures/dd3-codes.json and tests/fixtures/golden-math.json (round 11).
// These are the golden values that every browser must match: tests/golden-test.js checks them in Node and
// tests/browser-offline.js checks them again in a real browser. Never write over an existing fixture: old share codes
// must keep replaying to the same score forever. Run with --force only when you add a new code version on purpose.
'use strict';
const fs = require('fs'), path = require('path');
require('../src/engine.js');
const DD = globalThis.DD, B = require('../tests/bot.js');
const dir = path.join(__dirname, '..', 'tests', 'fixtures');
const out = (f, o) => { const p = path.join(dir, f); if (fs.existsSync(p) && !process.argv.includes('--force')) { console.log('kept ' + f); return; } fs.writeFileSync(p, JSON.stringify(o, null, 1) + '\n'); console.log('wrote ' + f); };

function mapRun(o) {
  const s = DD.newChain(o); let n = 0;
  while (s.phase !== 'lost' && n++ < 60000) {
    if (s.phase === 'turn') B.botTurn(DD, s); else if (s.phase === 'reward') B.botReward(DD, s); else B.botRoom(DD, s);
    DD.drain(s);
    if (DD.chainCleared(s) >= o.stop) { while (s.phase !== 'lost' && n++ < 60000) { if (s.phase === 'turn') DD.endTurn(s); else if (s.phase === 'reward') DD.skipReward(s); DD.drain(s); } }
  }
  return s;
}
const runs = [
  { seed: 101, hero: 'wanderer', stop: 99 },
  { seed: 202, hero: 'guardian', season: 'sp', unlocked: ['link', 'pierce'], bonus: { hp: 6, ups: 2, relics: 1 }, up: { atk: 3, hp: 2, def: 1, heal: 1, rune: 1, slot: 0 }, lv: 4, stop: 99 },
  { seed: 303, hero: 'gambler', season: 'su', unlocked: ['quake', 'venom', 'link', 'pierce', 'blood'], up: { atk: 12, hp: 10, def: 5, heal: 4, rune: 3, slot: 1 }, lv: 12, stop: 14 },
  { seed: 404, hero: 'alchemist', season: 'au', up: { atk: 6, hp: 6 }, lv: 6, stop: 99 },
  { seed: 505, hero: 'wanderer', season: 'wi', bonus: { hp: 20, ups: 5, relics: 2 }, up: { atk: 8, hp: 8, def: 8, heal: 2, rune: 2, slot: 2 }, lv: 9, stop: 12 },
];
const codes = runs.map(o => {
  const s = mapRun(o), code = DD.shareCode(s), v = DD.verifyCode(code);
  if (!v.ok) throw new Error('fixture run does not verify: ' + JSON.stringify(v));
  return { code, expect: { score: v.score, cleared: v.cleared, at: v.at, stars: v.stars, kills: v.kills, hero: v.hero, season: v.season } };
});
out('dd3-codes.json', { note: 'Adventure-map share codes (DD3, round 11). They must replay to these results in every browser, forever.', codes });

const num = x => x.toString(); // full precision; the same digits in every engine
const stages = [0, 7, 23, 47, 48, 120, 999].map(i => { const d = DD.stageAt(i); return { i, hp: num(d.hp), dmg: num(d.dmg) }; });
const math = {
  note: 'Numbers that decide map results. Written with Node; every browser must give the very same digits (round 11).',
  ipow: [[1.15, 100], [1.032, 47], [0.96, 250], [2.2, 30], [1.045, 999]].map(([x, n]) => [x, n, num(DD.ipow(x, n))]),
  dpow: [[7, 2.6], [3.237, 0.5], [3.237, 0.75], [1234567, 1 / 2.6], [0.5, 2.6]].map(([x, y]) => [x, y, num(DD.dpow(x, y))]),
  stages,
  upgCost: DD.UPG_ORDER.map(id => [id, [0, 1, 10, 77, 400].map(L => num(DD.upgCost(id, L)))]),
  healAt: [0, 1, 5, 50, 500].map(L => num(DD.healAt(L))),
  stageRunes: [0, 10, 47, 300].map(i => num(DD.stageRunes(i))),
  heroLevel: [0, 13, 14, 1000, 123456, 1e9, 1e15].map(x => [x, DD.heroLevel(x).lv, DD.heroLevel(x).into]),
};
out('golden-math.json', math);
