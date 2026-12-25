// Every card level has to do something. Bulwark Charge stopped at level 3; new map runs keep growing it, older saves and codes do not change.
'use strict';
const A = require('node:assert/strict'); require('../src/engine.js'); require('../src/i18n-data.js'); const D = global.DD, E = global.DD_EN, B = require('./bot.js');
const mk = o => D.newChain(Object.assign({ seed: 7, first: true, balance: 3, tactics: 1, routes: 1, vigor: 1 }, o));
function blow(o, id, lv, die = 5) {
  const s = mk(o); s.cards = [{ id, lv, used: false }]; s.traits = []; s.relics = []; s.syn = []; s.p.block = 20; s.p.str = 0; s.p.charge = 0; s.e.block = 0; s.e.hp = s.e.maxHp = 1e6; s.e.traits = [];
  s.dice = [{ v: die, used: false }]; const hp = s.e.hp, bl = s.p.block; A.ok(D.place(s, 0, 0), id); return [hp - s.e.hp, s.p.block - bl];
}
const grow = o => [1, 2, 3, 4, 5, 6].map(lv => blow(o, 'bastion', lv)[0]);
const now = grow({ wall: 1 }), old = grow({});
for (let i = 1; i < 6; i++) A.ok(now[i] > now[i - 1], 'level ' + (i + 1) + ' hits harder: ' + now);
A.equal(old[3], old[2], 'older runs stay as they were');
const C = D.CARDS, bonus = t => { const m = /(?:눈|die)\+(\d+)/.exec(t); return m ? +m[1] : 0; }, base = blow({}, 'hammer', 1)[0];
for (const lv of [2, 3, 5]) {
  A.equal(bonus(C.hammer.desc(lv)), (lv - 1) * 2); A.equal(bonus(E.cards.hammer.desc(lv)), (lv - 1) * 2); A.ok(blow({}, 'hammer', lv)[0] > base);
  A.equal(bonus(C.aegis.desc(lv)), lv - 1); A.equal(bonus(E.cards.aegis.desc(lv)), lv - 1); A.ok(blow({}, 'aegis', lv)[1] > blow({}, 'aegis', lv - 1)[1]);
  A.notEqual(D.cardDesc(mk({ wall: 1 }), C.bastion, lv), D.cardDesc(mk({ wall: 1 }), C.bastion, lv + 1));
}
for (let seed = 1; seed <= 4; seed++) for (const wall of [1, undefined]) {
  const s = mk({ seed, wall }); let n = 0; while (s.phase !== 'lost' && s.phase !== 'won' && n++ < 4000) { if (s.phase === 'turn') B.botTurn(D, s); else if (s.phase === 'reward') B.botReward(D, s); else B.botRoom(D, s); }
  const spec = D.mapSpecOf(s); A.equal(spec.endsWith('.w1'), !!wall); A.equal(D.mapSpecOf(D.fromMapSpec(spec)), spec); A.equal(D.verifyCode(D.shareCode(s)).ok, true);
}
const live = mk({ wall: 1 }); A.equal(D.restore(D.serialize(live)).stage.wall, 1); const bad = JSON.parse(D.serialize(live)); bad.stage.wall = 2; A.equal(D.restore(JSON.stringify(bad)), null);
console.log('every level grows: bulwark now', now.join(' '), 'before', old.join(' '));
