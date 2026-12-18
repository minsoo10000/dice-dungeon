'use strict';
// Fresh-map-only balance regression. Historical DD1/DD2/DD3 fixtures still run in golden-test.js.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..'), ctx = { Math, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/engine.js'), 'utf8'), ctx);
const D = ctx.DD, B = require('./bot.js');
const advance = s => { if (s.phase === 'turn') B.botTurn(D, s); else if (s.phase === 'reward') B.botReward(D, s); else B.botRoom(D, s); D.drain(s); };
function sameWithoutBalance(a, b) {
  const x = JSON.parse(D.serialize(a)), y = JSON.parse(D.serialize(b)); delete x.stage.balance; delete y.stage.balance;
  assert.deepStrictEqual(x, y);
}
for (const first of [false, true]) {
  const old = D.newChain({ seed: 741, first }), fresh = D.newChain({ seed: 741, first, balance: 1, season: 'wi' });
  assert.strictEqual(old.stage.balance, undefined); assert.strictEqual(fresh.stage.balance, 1);
  const spec = D.mapSpecOf(fresh); assert(spec.endsWith(first ? '.1.b1' : '.b1'));
  assert.strictEqual(D.mapSpecOf(D.fromMapSpec(spec)), spec);
  const back = D.restore(D.serialize(fresh)); assert(back); assert.strictEqual(back.stage.balance, 1); sameWithoutBalance(back, fresh);
  const bad = JSON.parse(D.serialize(fresh)); bad.stage.balance = 2; assert.strictEqual(D.restore(JSON.stringify(bad)), null);
  assert.strictEqual(D.fromMapSpec(spec.replace(/\.b1$/, '.b2')), null);
  assert.strictEqual(D.fromMapSpec(spec + '.b1'), null);
  assert.strictEqual(D.fromMapSpec(spec + '.1'), null);
}
// No legacy save is opted into the new formula. Untuned stages retain identical inputs, rolls, economy and HP.
for (let seed = 1; seed <= 30; seed++) {
  const old = D.newChain({ seed, first: true }), fresh = D.newChain({ seed, first: true, balance: 1 });
  let n = 0;
  while (old.phase !== 'lost' && old.phase !== 'won' && old.stage.id !== '2-8' && n++ < 10000) {
    sameWithoutBalance(old, fresh); advance(old); advance(fresh);
  }
  assert(n < 10000);
  if (old.phase === 'turn' && old.stage.id === '2-8') {
    assert.strictEqual(old.rng.state(), fresh.rng.state());
    assert(fresh.e.maxHp < old.e.maxHp && fresh.e.maxHp === Math.round(old.e.maxHp * 0.85));
    assert.strictEqual(fresh.p.hp, old.p.hp); // no hidden heal or reward injection
    assert(D.intentTotal(fresh, fresh.e.intent) < D.intentTotal(old, old.e.intent));
  }
}
// Complete current and legacy runs, then replay exactly under each version's own start spec.
for (const balance of [undefined, 1]) {
  const s = D.newChain({ seed: 8794, first: true, balance }); let g = 0;
  while (s.phase !== 'lost' && s.phase !== 'won' && g++ < 20000) advance(s);
  assert(g < 20000); const code = D.shareCode(s), verified = D.verifyCode(code);
  assert(code && verified.ok); assert.strictEqual(verified.score, D.mapScore(s));
  assert.strictEqual(verified.cleared, D.chainCleared(s));
}
// Reproducible skilled-bot population: the local second-boss wall eases, but remains consequential.
function population(balance) {
  const out = { arrivals: 0, clears: 0, firstChapter: 0, nextEntry: 0, max: 0 };
  for (let k = 0; k < 320; k++) {
    const s = D.newChain({ seed: k * 7919 + 13, hero: 'wanderer', first: true, balance }); let g = 0, saw = false;
    while (s.phase !== 'lost' && s.phase !== 'won' && D.chainCleared(s) < 24 && g++ < 12000) {
      if (!saw && s.stage.id === '2-8' && s.phase === 'turn') { saw = true; out.arrivals++; }
      advance(s);
    }
    assert(g < 12000); const n = D.chainCleared(s); if (n >= 8) out.firstChapter++; if (n >= 16) out.clears++; if (n >= 17) out.nextEntry++; out.max = Math.max(out.max, n);
  }
  return out;
}
const old = population(), fresh = population(1);
assert.strictEqual(old.firstChapter, fresh.firstChapter); assert.strictEqual(old.arrivals, fresh.arrivals);
assert.strictEqual(old.arrivals, 163); assert.strictEqual(old.clears, 84);
assert(fresh.clears >= old.clears + 30 && fresh.clears <= 140); assert(fresh.clears < fresh.arrivals);
assert(fresh.nextEntry > old.nextEntry && fresh.nextEntry < fresh.clears);
assert(fresh.max < 24); // first run still has a progression wall, not a free campaign clear
assert(fs.readFileSync(path.join(ROOT, 'src/ui.js'), 'utf8').includes('first: !store.chainRuns && !store.runs, balance: 1'));
console.log('PASS map balance revision and legacy deterministic/save/share/first-chapter regression ' + JSON.stringify({ old, fresh }));
