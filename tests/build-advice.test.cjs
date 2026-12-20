'use strict';
const fs=require('node:fs'),vm=require('node:vm'),A=require('node:assert/strict'),path=require('node:path');
const c={};vm.createContext(c);
for(const f of ['engine.js','build-advice.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),c);
const D=c.DD,B=c.DDBuildAdvice;let n=0;
for(const id of Object.keys(D.CARDS))for(const old of Object.keys(D.CARDS)) {
  const s=D.newRun(19081,{boon:false});s.cards=[{id:old,lv:2},{id:'shield',lv:1},{id:'herb',lv:1}];
  const before=D.serialize(s),rng=s.rng.state(), events=JSON.stringify(s.events);
  for(const slot of [undefined,0,1,2]) {
    const x=B.card(s.cards,{id,lv:1},slot),cards=s.cards.slice();
    if(slot==null)cards.push({id,lv:1});else cards[slot]={id,lv:1};
    A.deepEqual(Array.from(x.faces),Array.from(D.COND[D.CARDS[id].cond].faces));
    for(let v=1;v<=6;v++)A.equal(x.after.faces[v-1],cards.filter(a=>D.COND[D.CARDS[a.id].cond].ok(v)).length);
    for(const role of ['atk','def','heal','util'])A.equal(x.after.roles[role],cards.filter(a=>D.CARDS[a.id].kind===role).length);
    A.deepEqual(Array.from(x.lost),[1,2,3,4,5,6].filter(v=>x.before.faces[v-1]>0&&!x.after.faces[v-1]));n++;
  }
  A.equal(D.serialize(s),before);A.equal(s.rng.state(),rng);A.equal(JSON.stringify(s.events),events);
}
const risk=B.card([{id:'blade',lv:1},{id:'bomb',lv:1}],{id:'bomb',lv:1},0);
A.deepEqual(Array.from(risk.lost),[1,2,3,4,5]);
A.equal(risk.before.roles.atk,risk.after.roles.atk);
const safer=B.card([{id:'bomb',lv:1}],{id:'blade',lv:1},0);
A.deepEqual(Array.from(safer.newlyCovered),[1,2,3,4,5]);
A.equal(B.card([],null),null);
console.log('PASS build advice '+n+' pure card/slot comparisons; broad-vs-six tradeoff explicit');
