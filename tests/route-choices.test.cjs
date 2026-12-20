'use strict';
const A=require('node:assert/strict');require('../src/engine');const D=global.DD,B=require('./bot');
function step(s){if(s.phase==='turn')B.botTurn(D,s);else if(s.phase==='reward')B.botReward(D,s);else B.botRoom(D,s);D.drain(s)}
let forks=0;for(let seed=1;seed<=16;seed++){const s=D.newChain({seed,first:true,balance:2,tactics:1,routes:1});const sp=D.mapSpecOf(s);A.ok(sp.endsWith('.r1'));A.equal(D.mapSpecOf(D.fromMapSpec(sp)),sp);let n=0;
while(s.phase!=='lost'&&s.stage.done.length<8&&n++<5000){if(s.phase==='map'){forks++;const save=D.serialize(s),r=D.restore(save);A.ok(r);A.equal(r.phase,'map');A.deepEqual(r.doors,s.doors);A.equal(D.chooseDoor(s,2),false);A.equal(D.serialize(s),save);
const a=D.restore(save),b=D.restore(save);A.equal(D.chooseDoor(a,0),true);A.equal(D.chooseDoor(b,1),true);A.equal(a.e.maxHp,b.e.maxHp);A.notEqual(a.e.id,b.e.id);A.equal(a.e.block>=6,true);A.equal(b.e.block,0);A.deepEqual(JSON.parse(D.serialize(D.replay(D.fromMapSpec(sp),a.inp))),JSON.parse(D.serialize(a)));
}step(s)}A.ok(n<5000);A.deepEqual(JSON.parse(D.serialize(D.replay(D.fromMapSpec(sp),s.inp))),JSON.parse(D.serialize(s)))}
A.ok(forks>10);A.equal(D.fromMapSpec(D.mapSpecOf(D.newChain({routes:1})).replace('.r1','.r2')),null);
const stats=[];for(const cards of [['blade','great','bomb','rage','focus','hammer'],['blade','shield','rampart','thorn','tonic','bastion']])for(const door of [0,1]){let hp=0,kills=0,turns=0;for(let seed=1;seed<=48;seed++){const s=D.newChain({seed,balance:2,tactics:1,routes:1});let n=0;while(s.phase!=='map'&&s.phase!=='lost'&&n++<1000)step(s);if(s.phase!=='map')continue;s.cards=cards.map(id=>({id,lv:1,used:false}));s.p.hp=s.p.maxHp=60;D.chooseDoor(s,door);let k=0;while(s.phase==='turn'&&k++<30)B.botTurn(D,s);hp+=s.p.hp;turns+=k;kills+=s.phase==='reward'}stats.push({cards:cards[1],door,hp,kills,turns})}
A.notEqual(stats[0].hp-stats[1].hp,stats[2].hp-stats[3].hp);
console.log('PASS route decisions/replay/serialization',forks,JSON.stringify(stats));
