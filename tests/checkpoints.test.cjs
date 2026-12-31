'use strict';
const A=require('node:assert/strict'),S=require('../src/save');
const memory=(seed={})=>{const m=new Map(Object.entries(seed));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const restore=raw=>{try{return JSON.parse(raw)}catch{return null}};
const get=s=>S.checkpoints(s,restore,state=>state?.kind||'');
const make=(kind,n)=>JSON.stringify({kind,n});
const floor=make('free',1),map=make('stage',2),daily=make('daily',3),weekly=make('weekly',4),friend=make('challenge',5);
const d=memory({[S.RUN_KEY]:floor,[S.MAP_KEY]:map}),C=get(d);
for(const [kind,raw] of [['daily',daily],['weekly',weekly],['challenge',friend]]) {let token=C.start(kind);A.ok(token);A.ok(C.write(token,raw));A.equal(C.find(kind).raw,raw);}
A.equal(d.getItem(S.RUN_KEY),floor);A.equal(d.getItem(S.MAP_KEY),map);
const dailyOwner=C.find('daily');d.setItem(S.SLOTS.daily,make('daily',6));
A.equal(C.write(dailyOwner,daily),false);A.equal(C.clear(dailyOwner),false);
const weeklyOwner=C.find('weekly');A.equal(C.clear(weeklyOwner),true);A.equal(d.getItem(S.SLOTS.weekly),null);
const packed=S.makeBackup(k=>d.getItem(k));const entries=S.readBackup(packed,raw=>!!restore(raw)?.kind).entries;A.equal(entries[S.RUN_KEY],floor);A.equal(entries[S.SLOTS.daily],make('daily',6));A.equal(entries[S.SLOTS.challenge],friend);
const legacy=memory({[S.RUN_KEY]:daily});const L=get(legacy);A.equal(L.find('daily').key,S.RUN_KEY);A.equal(L.find('free'),null);
const normal=L.start('free');A.equal(legacy.getItem(S.RUN_KEY),null);A.equal(legacy.getItem(S.SLOTS.daily),daily);A.ok(L.write(normal,floor));
const oldMapChallenge=JSON.stringify({kind:'challenge',stage:true,n:5}),mapLegacy=memory({[S.MAP_KEY]:oldMapChallenge});const M=get(mapLegacy);A.equal(M.find('challenge').key,S.MAP_KEY);A.ok(M.start('stage'));A.equal(mapLegacy.getItem(S.SLOTS.challenge),oldMapChallenge);
for(const [seed,which,saved] of [
 [{[S.RUN_KEY]:'broken'},'free','broken'],[{[S.RUN_KEY]:daily,[S.SLOTS.daily]:'broken'},'free',daily],
 [{[S.MAP_KEY]:map},'stage',map],[{[S.MAP_KEY]:daily},'stage',daily],[{[S.SLOTS.daily]:weekly},'daily',weekly]
]) {const m=memory(seed);A.equal(get(m).start(which),null);A.equal(m.getItem(S.SLOTS[which]),saved);}
const denied=memory({[S.RUN_KEY]:daily});denied.setItem=()=>{throw Error('quota')};A.equal(get(denied).start('free'),null);A.equal(denied.getItem(S.RUN_KEY),daily);
const notPersisted=memory({[S.RUN_KEY]:daily});notPersisted.setItem=()=>{};A.equal(get(notPersisted).start('free'),null);A.equal(notPersisted.getItem(S.RUN_KEY),daily);
A.ok(get(null).start('daily'));A.equal(get(null).write({key:S.SLOTS.daily,raw:null},daily),false);
console.log('PASS scoped saves, dual legacy routing/migration, independent retire, backed up new keys, invalid/foreign/quota/concurrent state preserved');
