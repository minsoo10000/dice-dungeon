'use strict';
const assert = require('node:assert/strict');
require('../src/engine'); const D = global.DD, B = require('./bot');
let checked = 0;
function verify(s) {
  const before = D.serialize(s), events = JSON.stringify(s.events), predicted = D.previewEndTurn(s);
  assert.ok(predicted); assert.equal(D.serialize(s), before); assert.equal(JSON.stringify(s.events), events);
  assert.deepEqual(D.previewEndTurn(s), predicted, 'repeat reads are deterministic');
  const actual = D.restore(before); D.endTurn(actual);
  assert.deepEqual(predicted, { hp: actual.p.hp, maxHp: actual.p.maxHp, lost: actual.phase === 'lost', defeated: actual.e.hp <= 0, revived: !s.p.revived && !!actual.p.revived });
  checked++;
}
for (const mode of ['legacy', 'map', 'daily', 'weekly']) for (let seed = 1; seed <= 12; seed++) {
  const s = mode === 'map' ? D.newChain({seed,first:true,balance:2,tactics:1}) : mode === 'daily' ? D.newDaily(20261220-seed,2) : mode === 'weekly' ? D.newWeekly(D.weekOf(20261220-seed)) : D.newRun(seed);
  for (let i = 0; i < 100 && !['lost','won'].includes(s.phase); i++) {
    if (s.phase === 'turn') { verify(s); B.botTurn(D,s); }
    else if(s.phase === 'reward') B.botReward(D,s); else B.botRoom(D,s);
    D.drain(s);
  }
}
for (const intent of [{t:'atk',v:11},{t:'multi',v:7,n:3},{t:'atkblock',v:10,b:8},{t:'buff',v:3},{t:'poison',v:5}]) {
  for (const relics of [[],['glass'],['plate'],['phoenix'],['lens'],['seed']]) {
    const s = D.newChain({seed:42,first:true,balance:2,tactics:1}); s.e.intent = intent; s.p.hp = 4; s.p.block = 9; s.p.poison = 2; s.relics = relics; verify(s);
    s.e.poison = s.e.hp + 100; verify(s);
  }
}
assert.equal(D.previewEndTurn(null),null); const done=D.newRun(1); done.phase='reward'; assert.equal(D.previewEndTurn(done),null);
console.log(`PASS ${checked} exact turn forecasts incl legacy/map/daily/weekly, multihit, poison, block, revive, lethal, RNG/input/event immutability`);
