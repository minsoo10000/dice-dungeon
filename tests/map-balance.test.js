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
  const bad = JSON.parse(D.serialize(fresh)); bad.stage.balance = 4; assert.strictEqual(D.restore(JSON.stringify(bad)), null);
  assert.strictEqual(D.fromMapSpec(spec.replace(/\.b1$/, '.b4')), null);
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
for (const balance of [undefined, 1, 2, 3]) {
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
assert(fs.readFileSync(path.join(ROOT, 'src/ui.js'), 'utf8').includes('first: !store.chainRuns && !store.runs, balance: 3'));
console.log('PASS map balance revision and legacy deterministic/save/share/first-chapter regression ' + JSON.stringify({ old, fresh }));

// Version 2 moderates only frequent hands for new runs; prior rule tags remain exact replay inputs.
{
 const old=D.newChain({seed:741,first:true,balance:1,season:'wi'}), fresh=D.newChain({seed:741,first:true,balance:2,season:'wi'});
 const plain=D.newChain({seed:741,first:true,season:'wi'});
 assert.strictEqual(fresh.stage.balance,2); assert.strictEqual(D.mapSpecOf(fresh).slice(-5),'.1.b2');
 assert.strictEqual(D.mapSpecOf(D.fromMapSpec(D.mapSpecOf(fresh))),D.mapSpecOf(fresh));
 assert.strictEqual(D.mapSpecOf(D.restore(D.serialize(fresh))),D.mapSpecOf(fresh));
 sameWithoutBalance(old,fresh);
 assert.strictEqual(D.restore(JSON.stringify({...JSON.parse(D.serialize(fresh)),stage:{...JSON.parse(D.serialize(fresh)).stage,balance:'2'}})),null);
 assert.strictEqual(D.fromMapSpec(D.mapSpecOf(fresh)+'.b2'),null);
 const stats=(s,id,lv)=>JSON.parse(JSON.stringify(D.handVal(s,id,lv)));
 assert.deepStrictEqual(stats(old,'pair',3),{b:3,m:1.4,lv:3});
 assert.deepStrictEqual(stats(fresh,'pair',3),{b:3,m:1.2000000000000002,lv:3});
 assert.deepStrictEqual(stats(fresh,'two',3),{b:4,m:1.38,lv:3});
 for(const id of D.HAND_ORDER.filter(id=>!['pair','two'].includes(id)))for(const n of [1,3,5,80])assert.deepStrictEqual(stats(old,id,n),stats(fresh,id,n));
 for(const id of D.HAND_ORDER)for(const n of [1,3,5]) assert.deepStrictEqual(stats(old,id,n),stats(plain,id,n));
 fresh.stage.hl.pair=2; assert.deepStrictEqual(stats(fresh,'pair'),stats(fresh,'pair',2));
 const projected=stats(fresh,'pair',3); fresh.phase='reward';fresh.rewards=[{kind:'hand',id:'pair'}];D.pickReward(fresh,0);
 assert.deepStrictEqual(stats(fresh,'pair'),projected);
 const forced=values=>{
  const a=D.newChain({seed:41,first:true,balance:1,season:'wi'}),b=D.newChain({seed:41,first:true,balance:2,season:'wi'});
  for(const x of [a,b]){
   x.dice.forEach((d,i)=>{d.v=values[i];d.used=false;d.seal=false;d.golden=false;});
   x.cards=[{id:'blade',lv:1,used:false}]; x.e.hp=x.e.maxHp=1000; x.e.block=20;
   assert(D.place(x,0,0)); assert.strictEqual(D.handNow(x),D.handOf(values));
  }
  return [a,b];
 };
 const [a,b]=forced([6,6,3,3,1]); assert.ok(a.e.block<b.e.block,'common rank consumes less defense');
 const [ra,rb]=forced([6,6,6,6,1]); assert.strictEqual(ra.e.hp,rb.e.hp); assert.strictEqual(rb.e.block,20,'rare four-of-a-kind still pierces');
 const ui=fs.readFileSync(path.join(ROOT,'src/ui.js'),'utf8');
 assert(ui.includes('n = DD.handVal(S, o.id, L + 1)'),'book preview uses same exact rules as damage');
}

{
 const state=(balance=2,ids=[['leech',2]],seed=13)=>{
  const s=D.newChain({seed,first:true,balance,season:'wi'});
  s.cards=ids.map(([id,lv])=>({id,lv,used:false}));s.gold=100;s.p.hp=50;return s;
 };
 const event=(s,id)=>{s.phase='event';s.event={id,done:false};return s};
 const snapshots=s=>D.serialize(s);
 let s=state();
 assert.strictEqual(D.canMeaningfullyUpgrade(s,s.cards[0]),false);
 s.phase='shop';s.shop={items:[{kind:'upgrade',price:45}]};
 let before=snapshots(s);
 assert.strictEqual(D.canBuy(s,0),false);assert.strictEqual(D.buy(s,0,0),false);assert.strictEqual(snapshots(s),before);
 s.cards.push({id:'blade',lv:2,used:false});before=snapshots(s);
 assert.strictEqual(D.canBuy(s,0),true);assert.strictEqual(D.buy(s,0,0),false);assert.strictEqual(snapshots(s),before);
 assert.strictEqual(D.buy(s,0,1),true);assert.strictEqual(s.gold,55);assert.strictEqual(s.cards[1].lv,3);
 s=state(2,[['leech',1]]);s.phase='shop';s.shop={items:[{kind:'upgrade',price:45}]};
 assert.strictEqual(D.buy(s,0,0),true);assert.strictEqual(s.cards[0].lv,2);
 s=state();s.phase='rest';before=snapshots(s);assert.strictEqual(D.rest(s,'upgrade',0),false);assert.strictEqual(snapshots(s),before);
 s=state(2,[['leech',1]]);s.phase='rest';assert.strictEqual(D.rest(s,'upgrade',0),true);assert.strictEqual(s.cards[0].lv,2);
 s=state();s.phase='reward';s.rewards=[{kind:'upgrade',ci:0}];before=snapshots(s);assert.strictEqual(D.pickReward(s,0),false);assert.strictEqual(snapshots(s),before);
 s=state(2,[['leech',1]]);s.phase='reward';s.rewards=[{kind:'upgrade',ci:0}];assert.strictEqual(D.pickReward(s,0),true);assert.strictEqual(s.cards[0].lv,2);
 s=event(state(2,[['leech',1]]),'smith');before=snapshots(s);
 assert.strictEqual(D.eventOptions(s)[0].ok,false);assert.strictEqual(D.eventChoose(s,0),false);assert.strictEqual(snapshots(s),before);
 assert.strictEqual(D.eventOptions(s)[1].ok,true);assert.strictEqual(D.eventChoose(s,1),true);assert.strictEqual(s.cards[0].lv,2);assert.strictEqual(s.p.hp,46);
 s=event(state(2,[['leech',1],['blade',2]]),'smith');
 assert.strictEqual(D.eventChoose(s,0),true);assert.strictEqual(s.cards[0].lv,1);assert.strictEqual(s.cards[1].lv,4);assert.strictEqual(s.gold,65);
 s=event(state(2,[['leech',1]]),'altar');before=snapshots(s);assert.strictEqual(D.eventOptions(s)[0].ok,false);assert.strictEqual(D.eventChoose(s,0),false);assert.strictEqual(snapshots(s),before);
 s=event(state(2,[['leech',1],['leech',1]]),'altar');assert.strictEqual(D.eventChoose(s,0),true);
 assert.strictEqual(s.cards.map(x=>x.lv).join(','),'2,2');
 s=event(state(2,Array.from({length:D.MAX_SLOTS},()=>['leech',2])),'armory');before=snapshots(s);
 assert.strictEqual(D.eventOptions(s)[0].ok,false);assert.strictEqual(D.eventChoose(s,0),false);assert.strictEqual(snapshots(s),before);
 assert.strictEqual(D.eventChoose(s,1),true);assert.strictEqual(s.gold,145);
 s=event(state(2,[['blade',2],...Array.from({length:D.MAX_SLOTS-1},()=>['leech',2])]),'armory');
 assert.strictEqual(D.eventChoose(s,0),true);assert.strictEqual(s.cards[0].lv,3);assert(s.cards.slice(1).every(c=>c.lv===2));
 // Exercise reward generation after a real fight, not only the direct stale-choice guard.
 for(let k=1;k<=16;k++){
  s=state(2,[['leech',2]],k);s.e.hp=1;s.e.block=0;s.dice[0].v=6;s.dice[0].seal=false;s.dice[0].golden=false;
  assert(D.place(s,0,0));assert.strictEqual(s.phase,'reward');
  assert(!s.rewards.some(o=>o.kind==='upgrade'&&o.ci===0));
 }
 // Old valid rules and stored level are unchanged. Existing b2 test fixtures with
 // old levels don't lose those levels on restore; only future no-effect upgrades stop.
 s=state(1);s.phase='shop';s.shop={items:[{kind:'upgrade',price:45}]};
 assert(D.buy(s,0,0));assert.strictEqual(s.cards[0].lv,3);assert.strictEqual(s.gold,55);
 s=state(2,[['leech',7]]);const r=D.restore(D.serialize(s));assert.strictEqual(r.cards[0].lv,7);
 assert(!D.canMeaningfullyUpgrade(r,r.cards[0]));
}

// ---------- balance 3 (Dec 22): one smooth line of enemy strength, relics worth taking, no old rule touched ----------
{
  const mk = (seed, o) => D.newChain(Object.assign({ seed, first: true, balance: 3, tactics: 1, routes: 1, season: 'wi' }, o));
  const s = mk(5); assert(D.b3(s)); assert(D.mapSpecOf(s).includes('.b3')); assert.strictEqual(D.mapSpecOf(D.fromMapSpec(D.mapSpecOf(s))), D.mapSpecOf(s)); assert(D.restore(D.serialize(s)));
  // strength of the first ordinary fight of each stage never jumps: at most 25% from one stage to the next, bosses aside
  const power = id => { const t = mk(9); t.stage.id = id; const d = D.stageAt(id), f = d.fights[0]; t.floor = f.f; t.stage.i = 0; t.e = { id: f.id }; const M = D._stageMul(t, f.id), p = D.ENEMIES[f.id].pat; return [D.ENEMIES[f.id].hp * M.hp, M.dmg * p.reduce((a, i) => a + (i[0] === 'atk' || i[0] === 'atkblock' ? i[1] : i[0] === 'multi' ? i[1] * i[2] : 0), 0) / p.length]; };
  let last = null; for (const d of D.STAGES) { if (d.n === 8) continue; const p = power(d.id); if (last) p.forEach((x, i) => assert(x / last[i] < 1.7 && x / last[i] > 0.6, d.id + ' jumps ' + x / last[i])); last = p; }
  for (let ch = 1; ch <= 6; ch++) assert(power(ch + '-8')[0] > power(ch + '-7')[0] * 1.5, 'the boss of chapter ' + ch + ' is its hardest fight');
  // relics count in shares now
  const w = (id, f) => { const t = mk(11); if (id) t.relics.push(id); return f(t); };
  const blade = t => { t.dice[0] = { v: 4, lock: false, used: false, seal: false }; const h = t.e.hp = t.e.maxHp = 1e6; t.e.block = 0; D.place(t, 0, 0); return h - t.e.hp; };
  assert(w('whet', blade) >= w(null, blade) * 1.25);
  // every changed text exists and the old rules keep their own words
  for (const id in D.CARDS) if (D.CARDS[id].d3) for (const lv of [1, 2, 7]) { assert(D.CARDS[id].d3(lv)); assert.strictEqual(D.cardDesc({ stage: { balance: 2 } }, D.CARDS[id], lv), D.CARDS[id].desc(lv)); assert.strictEqual(D.cardDesc(null, D.CARDS[id], lv), D.CARDS[id].d3(lv)); }
  // first runs end after the first chapter and well before the last, for every hero
  for (const hero of Object.keys(D.HEROES)) { const n = []; for (let k = 0; k < 24; k++) { const t = mk(k * 7919 + 3, { hero }); let g = 0; while (t.phase !== 'lost' && g++ < 20000) { if (t.phase === 'map') D.chooseDoor(t, 0); else advance(t); } n.push(D.chainCleared(t)); } n.sort((a, b) => a - b); assert(n[12] >= 6 && n[12] <= 22, hero + ' ' + n); }
}
console.log('PASS balance 3: smooth strength, bosses on top, relics in shares, four heroes in reach of each other');
