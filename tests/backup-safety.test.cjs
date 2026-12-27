'use strict';
const A=require('node:assert/strict'),S=require('../src/save'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const context={Math,console};vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/engine.js'),'utf8'),context);
const D=context.DD,pack=data=>JSON.stringify({app:'dice-dungeon',format:1,data}),C=require('../src/checkpoint')(D,S),read=text=>S.readBackup(text,C.validateCheckpoint);
A.deepEqual([...S.HERO_IDS].sort(),Object.keys(D.HEROES).sort(),'profile enum matches actual engine hero table');
for(const raw of ['{','null','[]','7','{}','{"schema":7}','{"best":"18"}','{"best":-99}','{"best":1e999}','{"schema":99,"best":18}','{"best":18,"stages":[]}','{"stages":{"1-1":-1}}','{"hero":"not-a-hero"}','{"hero":"__proto__"}']) A.equal(read(pack({[S.KEY]:raw})).ok,false,raw);
const record=JSON.stringify({...S.defaults(),best:18,chainBest:18,futureField:{kept:true}}),run=D.serialize(D.newChain({seed:42,hero:'wanderer'}));
let r=read(pack({[S.KEY]:record,[S.MAP_KEY]:run}));A.equal(r.ok,true);A.equal(JSON.parse(r.entries[S.KEY]).best,18);A.deepEqual(JSON.parse(r.entries[S.KEY]).futureField,{kept:true});
for(const raw of ['{}','{"v":3}','{"v":99}','{"p":{}}','broken'])A.equal(read(pack({[S.KEY]:record,[S.MAP_KEY]:raw})).ok,false,'invalid checkpoint '+raw);
for(const [key,raw,change] of [
 [S.MAP_KEY,run,x=>{x.stage.routes=99}],
 [S.MAP_KEY,run,x=>{x.stage.tactics=99}],
 [S.MAP_KEY,run,x=>{x.stage.vigor=99}],
 [S.MAP_KEY,run,x=>{x.stage.wall=99}],
 [S.MAP_KEY,run,x=>{x.stage.balance=99}],
 [S.SLOTS.daily,D.serialize(D.newDaily(20261220,2)),x=>{x.dayKey=123}],
 [S.SLOTS.daily,D.serialize(D.newDaily(20261220,2)),x=>{x.seed=123}],
 [S.SLOTS.weekly,D.serialize(D.newWeekly(20261221)),x=>{x.seed=123}],
 [S.SLOTS.weekly,D.serialize(D.newWeekly(20261221)),x=>{x.mut='unknown'}],
 [S.SLOTS.challenge,D.serialize(D.newRun(37)),x=>{x.challenge={ver:'DD99',spec:'s1.0.0.0',score:10}}]
]) {
 A.equal(C.validateCheckpoint(raw,key),key!==S.SLOTS.challenge);
 const invalid=JSON.parse(raw);change(invalid);
 A.equal(read(pack({[key]:JSON.stringify(invalid)})).ok,false,key);
}
A.equal(S.readBackup(pack({[S.MAP_KEY]:run})).ok,false,'no native validator means no import');
A.equal(S.readBackup(pack({[S.MAP_KEY]:run}),()=>{throw Error('bad')}).ok,false);
r=read(pack({[S.MAP_KEY]:run}));A.equal(r.ok,true);A.equal(Object.hasOwn(r.entries,S.KEY),false,'checkpoint-only does not manufacture profile');
const partial=read(pack({[S.KEY]:'{"muted":false}'}));A.equal(partial.ok,true);const merged=S.mergeProfile(record,partial.entries[S.KEY]);A.equal(merged.best,18);A.equal(merged.chainBest,18);A.equal(merged.muted,false);A.deepEqual(merged.futureField,{kept:true});
A.equal(S.mergeProfile('{"schema":99,"best":19}',record),null,'unknown existing schema remains untouched');A.equal(S.mergeProfile(null,'{"muted":false}'),null,'do not invent missing profile');
const legacy=fs.readFileSync(path.join(__dirname,'fixtures/save-v1-round4.json'),'utf8');
const oldKnight=read(pack({[S.KEY]:legacy}));
A.equal(oldKnight.ok,true,'explicit round-4 historical fixture supported');
const oldMerged=S.mergeProfile(null,oldKnight.entries[S.KEY]);
A.equal(oldMerged.hero,'wanderer');A.equal(oldMerged.heroBest.knight,6);A.equal(oldMerged.best,10);A.equal(oldMerged.played.knight,true);
A.equal(read(pack({[S.KEY]:'{"hero":"knight"}'})).ok,false,'unknown selection-only import refused');
const prototype=S.mergeProfile(record,'{"muted":false,"__proto__":{"polluted":true}}');A.equal(Object.getPrototypeOf(prototype),Object.prototype);A.equal(Object.hasOwn(prototype,'__proto__'),true);A.equal(prototype.polluted,undefined);
const memory=(seed,failAt=0)=>{const m=new Map(Object.entries(seed));let n=0;return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{if(++n===failAt)throw Error('quota');m.set(k,v)},removeItem:k=>m.delete(k),m}};
const oldRun=D.serialize(D.newRun(2,{hero:'wanderer'})),oldDaily=D.serialize(D.newDaily(20261220,2));
let d=memory({[S.KEY]:record,[S.RUN_KEY]:oldRun,[S.SLOTS.daily]:oldDaily});A.equal(S.applyBackupEntries(d,r.entries),true);A.equal(d.getItem(S.KEY),record);A.equal(d.getItem(S.RUN_KEY),oldRun);A.equal(d.getItem(S.SLOTS.daily),oldDaily);A.equal(d.getItem(S.MAP_KEY),run);
for(const failAt of [1,2]) {d=memory({[S.KEY]:record,[S.RUN_KEY]:oldRun},failAt);A.equal(S.applyBackupEntries(d,{[S.KEY]:JSON.stringify({...S.defaults(),best:3}),[S.MAP_KEY]:run}),false);A.equal(d.getItem(S.KEY),record);A.equal(d.getItem(S.MAP_KEY),null);A.equal(d.getItem(S.RUN_KEY),oldRun);}
d=memory({[S.KEY]:record});d.setItem=()=>{};A.equal(S.applyBackupEntries(d,{[S.KEY]:run}),false);A.equal(d.getItem(S.KEY),record);
d=memory({[S.KEY]:record});A.equal(S.applyBackupEntries(d,{[S.MAP_KEY]:run},{[S.KEY]:'changed'}),false);A.equal(d.getItem(S.MAP_KEY),null);
A.equal(S.applyBackupEntries(null,{[S.KEY]:record}),false);
console.log('PASS semantic import checks, native checkpoints, partial-field overlay, exact omitted data, preview races and failed-write rollback');
