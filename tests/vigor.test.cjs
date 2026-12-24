// An unhurt hero is offered a little more max HP where the reward used to be a rest that healed nothing.
'use strict';
const A = require('node:assert/strict'); require('../src/engine.js'); const D = global.DD, B = require('./bot.js');
function walk(opts, take) {
  const s = D.newChain(Object.assign({ first: true, balance: 3, tactics: 1, routes: 1 }, opts)), seen = { vigor: 0, dead: 0, heal: 0 }; let n = 0;
  while (s.phase !== 'lost' && s.phase !== 'won' && n++ < 4000) {
    if (s.phase === 'turn') B.botTurn(D, s);
    else if (s.phase === 'reward') {
      const v = s.rewards.findIndex(o => o.kind === 'vigor'), full = s.p.hp >= s.p.maxHp;
      A.equal(s.rewards.length, 3); if (s.rewards.some(o => o.kind === 'heal')) { seen.heal++; if (full) seen.dead++; }
      if (v >= 0) {
        seen.vigor++; A.ok(full); const max = s.p.maxHp, add = s.rewards[v].v; A.ok(add >= 1);
        const back = D.restore(D.serialize(s)); A.deepEqual(back.rewards, s.rewards, 'the offer survives a reload');
        if (take) { A.ok(D.pickReward(s, v)); A.equal(s.p.maxHp, max + add); continue; }
      }
      B.botReward(D, s);
    } else B.botRoom(D, s);
  }
  return { s, seen };
}
let vigor = 0, heal = 0, dead = 0;
for (let seed = 1; seed <= 12; seed++) {
  const now = walk({ seed, vigor: 1 }, true), old = walk({ seed }, false);
  vigor += now.seen.vigor; heal += now.seen.heal; dead += old.seen.dead; A.equal(now.seen.dead, 0, 'never a rest that heals nothing'); A.equal(old.seen.vigor, 0, 'runs and codes from before keep their rewards');
  const spec = D.mapSpecOf(now.s); A.ok(spec.endsWith('.v1')); A.equal(D.mapSpecOf(D.fromMapSpec(spec)), spec); A.ok(!/\.v1/.test(D.mapSpecOf(old.s)));
  for (const run of [now.s, old.s]) { const code = D.shareCode(run); A.ok(code); A.equal(D.verifyCode(code).ok, true); }
}
A.ok(vigor > 0 && heal > 0 && dead > 0);
const bad = JSON.parse(D.serialize(D.newChain({ seed: 3, vigor: 1 }))); bad.stage.vigor = 2; A.equal(D.restore(JSON.stringify(bad)), null);
A.equal(D.fromMapSpec(D.mapSpecOf(D.newChain({ seed: 3, vigor: 1 })) + '.v1'), null);
console.log('vigor reward ok');
