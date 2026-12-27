// Incomplete runs must stay untouched, not resume with a new RNG or crash later.
'use strict';
const A=require('node:assert/strict'),S=require('../src/save');require('../src/engine');
const D=global.DD,C=require('../src/checkpoint')(D,S),fresh=()=>D.newChain({seed:123,balance:3,first:true,tactics:1});
const good=D.serialize(fresh()),base=JSON.parse(good);
A.equal(C.validateCheckpoint(good,S.MAP_KEY),true);
for(const mutate of [x=>delete x.rngState,x=>x.rngState=-1,x=>x.rngState=0x100000000,x=>x.rngState=1.5,x=>x.rngState='1',x=>x.rngState=null,x=>x.stage.i=9999,x=>x.stage.i=-1,x=>x.stage.i=0.5,x=>delete x.stage.i,x=>delete x.pw,x=>x.pw.atk=null]){
 const x=JSON.parse(good);mutate(x);const raw=JSON.stringify(x);
 A.equal(D.restore(raw),null);A.equal(C.validateCheckpoint(raw,S.MAP_KEY),false);
 const map=new Map([[S.MAP_KEY,raw]]),storage={getItem:k=>map.get(k)??null};
 A.equal(S.checkpoints(storage,D.restore,C.runKind).find('stage'),null);
 A.equal(map.get(S.MAP_KEY),raw,'a rejected run stays available for recovery, byte for byte');
}
for(const value of [0,0xffffffff]){const x={...base,rngState:value};const s=D.restore(JSON.stringify(x));A.ok(s);A.equal(s.rng.state(),value);}
const s=D.restore(good);A.equal(s.rng.state(),base.rngState);A.equal(s.rng(),fresh().rng(),'resume preserves the next random value');
const record=JSON.stringify({...S.defaults(),unknown:'x'.repeat(S.MAX_SAVE_CHARS)});
A.throws(()=>S.makeBackup(k=>k===S.KEY?record:null),RangeError);
A.equal(record.length>S.MAX_SAVE_CHARS,true);
const fitting=JSON.stringify({...S.defaults(),unknown:'x'.repeat(S.MAX_SAVE_CHARS-2000)});
A.equal(S.readBackup(S.makeBackup(k=>k===S.KEY?fitting:null),C.validateCheckpoint).ok,true);
const unicode=JSON.stringify({...S.defaults(),unknown:'가'.repeat(1500000)});
A.ok(unicode.length<S.MAX_SAVE_CHARS);
A.throws(()=>S.makeBackup(k=>k===S.KEY?unicode:null),RangeError,'file picker byte cap also applies to export');
A.equal(S.readBackup(' '.repeat(S.MAX_BACKUP_BYTES+1)).ok,false);
A.throws(()=>S.makeBackup(()=>{throw Error('denied')}),/denied/,'unreadable slots cannot silently export incomplete data');
// This is deliberately NOT changed without a new replay rules version. All DD1/2/3
// share codes currently include both strikes, including overkill and both spike events.
const legacy=fresh();legacy.e.id='crystal';legacy.e.hp=1;legacy.e.block=0;legacy.p.hp=legacy.p.maxHp;legacy.events=[];legacy.stats.dmg=0;
D.CARDS.twin.fx(legacy,6,1);A.equal(legacy.stats.dmg,12);A.equal(legacy.events.filter(e=>e.type==='spikes').length,2);
console.log('PASS incomplete RNG/stage/power rejection, exact saved bytes, backup limits and unchanged historical twin replay semantics');
