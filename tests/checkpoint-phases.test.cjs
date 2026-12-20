'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_PATH||'jsdom');
const B=require('./bot'),SV=require('../src/save');require('../src/engine');const D=global.DD;
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8'),samples=new Map();
for(const kind of ['free','stage','daily','weekly'])for(let seed=1;seed<=12;seed++){
 const s=kind==='stage'?D.newChain({seed,balance:2,first:true,tactics:1}):kind==='daily'?D.newDaily(20261220-seed,2):kind==='weekly'?D.newWeekly(D.weekOf(20261220-seed)):D.newRun(seed);
 for(let step=0;step<130&&!['lost','won'].includes(s.phase);step++){
  const key=kind+'/'+s.phase;
  if(s.phase==='turn'){
   const intent='intent/'+s.e.intent.t;
   if(!samples.has(intent)) samples.set(intent,{kind,phase:s.phase,raw:D.serialize(s)});
   if(kind==='stage'&&!samples.has('lockedHand')) {
    const staged=D.restore(D.serialize(s));
    for(let di=0;di<staged.dice.length&&!staged.hand;di++)for(let ci=0;ci<staged.cards.length&&!staged.hand;ci++) D.place(staged,di,ci);
    if(staged.phase==='turn'&&staged.hand) samples.set('lockedHand',{kind,phase:'turn',raw:D.serialize(staged)});
   }
  }
  if(!samples.has(key))samples.set(key,{kind,phase:s.phase,raw:D.serialize(s)});
  if(s.phase==='turn')B.botTurn(D,s);else if(s.phase==='reward')B.botReward(D,s);else B.botRoom(D,s);D.drain(s);
 }
}
for(const {kind,phase,raw} of samples.values()){
 const buf=[],vc=new VirtualConsole();vc.on('jsdomError',e=>buf.push(String(e)));vc.on('error',e=>buf.push(String(e)));
 const dom=new JSDOM(html,{url:'http://fixture.invalid/',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.localStorage.setItem(SV.SLOTS[kind],raw);}});
 const w=dom.window;
 try {w.DDUI.resumeRun(kind);A.equal(w.DDUI.state().S?.phase,phase,kind+' '+phase+' rejected');A.deepEqual(buf,[],kind+' '+phase+' failed to render');}
 finally{w.close();}
}
for(const phase of ['turn','reward','map','shop','rest','event','boon'])A.ok([...samples.values()].some(s=>s.phase===phase),phase);
for(const intent of ['atk','multi','atkblock','block','buff','heal','poison','seal']) A.ok(samples.has('intent/'+intent),intent);
A.ok(samples.has('lockedHand'));
console.log('PASS '+samples.size+' legitimate serialized phase/mode combinations load through the actual app');
