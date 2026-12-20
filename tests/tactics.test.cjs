'use strict';
const A=require('node:assert/strict'),D=(()=>{require('../src/engine');return global.DD})(),B=require('./bot');
function step(s){if(s.phase==='turn')B.botTurn(D,s);else if(s.phase==='reward')B.botReward(D,s);else B.botRoom(D,s);D.drain(s)}
let arrived=0;
for(let seed=1;seed<=24;seed++){
 const s=D.newChain({seed,first:true,balance:2,tactics:1});const spec=D.mapSpecOf(s);
 A.ok(spec.endsWith('.t1')); A.equal(D.mapSpecOf(D.fromMapSpec(spec)),spec);
 A.equal(D.restore(D.serialize(s)).stage.tactics,1);
 A.equal(D.fromMapSpec(spec+'.t1'),null); A.equal(D.fromMapSpec(spec.replace('.t1','.t2')),null);
 const bad=JSON.parse(D.serialize(s));bad.stage.tactics=2;A.equal(D.restore(bad),null);
 let n=0;while(s.phase!=='lost'&&!(s.stage.id==='1-8'&&s.phase==='turn')&&n++<2000)step(s);A.ok(n<2000);
 if(s.phase==='turn'){
  arrived++;A.equal(s.e.id,'guard');A.equal(s.e.intent.tactic,'shield');A.equal(s.e.block,12);
  const a=D.restore(D.serialize(s));a.p.hp=a.p.maxHp=1000;D.endTurn(a);A.equal(a.e.intent.tactic,'open');D.endTurn(a);A.equal(a.e.intent.tactic,'shield');A.ok(a.e.block>=12);
  const legacy=D.restore(D.serialize(s)); delete legacy.stage.tactics; legacy.e.intent.tactic='open';
  const open=D.restore(D.serialize(s));open.e.intent.tactic='open';
  for(const x of [legacy,open]){x.e.hp=x.e.maxHp=10000;x.e.block=0;x.cards=[{id:'blade',lv:1,used:false}];x.dice=[2,2,3,5,6].map(v=>({v,used:false,seal:false}));}
  D.place(legacy,0,0);D.place(open,0,0);A.equal(10000-open.e.hp,Math.round((10000-legacy.e.hp)*1.3));
  A.deepEqual(open.hand.values,[2,2,3,5,6]);const locked=D.handNow(open);D.reroll(open);A.equal(D.handNow(open),locked);A.deepEqual(open.hand.values,[2,2,3,5,6]);
 }
 const replay=D.newChain({seed,balance:2,tactics:1,first:true});n=0;while(replay.phase!=='lost'&&replay.phase!=='won'&&n++<20000)step(replay);A.ok(n<20000);const code=D.shareCode(replay),v=D.verifyCode(code);A.ok(v.ok);A.equal(v.score,D.mapScore(replay));
}
A.ok(arrived>=15);console.log('PASS tactical first boss across 24 seeds, arrivals '+arrived+', stance/save/replay/legacy/hand-lock');
