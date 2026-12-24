'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_PATH||'jsdom');
const B=require('./bot'),SV=require('../src/save');require('../src/engine');const D=global.DD;
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8'),samples=new Map();
// The free 10-floor mode was retired in 68e1f47: its saves are kept but no longer resumed (checked at the end).
for(const kind of ['stage','daily','weekly'])for(let seed=1;seed<=12;seed++){
 const s=kind==='stage'?D.newChain({seed,balance:2,first:true,tactics:1}):kind==='daily'?D.newDaily(20261220-seed,2):D.newWeekly(D.weekOf(20261220-seed));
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
const boot=(slot,raw)=>{
 const buf=[],vc=new VirtualConsole();vc.on('jsdomError',e=>buf.push(String(e)));vc.on('error',e=>buf.push(String(e)));
 const dom=new JSDOM(html,{url:'http://fixture.invalid/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.localStorage.setItem(slot,raw);}});
 A.ok(dom.window.DDUI,'the app started: '+buf.join(' | '));
 return {w:dom.window,buf};
};
for(const {kind,phase,raw} of samples.values()){
 const {w,buf}=boot(SV.SLOTS[kind],raw);
 try {w.DDUI.resumeRun(kind);A.equal(w.DDUI.state().S?.phase,phase,kind+' '+phase+' rejected');A.deepEqual(buf,[],kind+' '+phase+' failed to render');}
 finally{w.close();}
}
for(const phase of ['turn','reward','map','shop','rest','event','boon'])A.ok([...samples.values()].some(s=>s.phase===phase),phase);
for(const intent of ['atk','multi','atkblock','block','buff','heal','poison','seal']) A.ok(samples.has('intent/'+intent),intent);
A.ok(samples.has('lockedHand'));
{ // a retired free 10-floor save: the title explains it, resuming opens the current adventure instead, and the save stays
 const old=D.newRun(7),raw=D.serialize(old),{w,buf}=boot(SV.SLOTS.free,raw);
 try{A.ok(w.document.getElementById('retiredRunNotice'),'retired 10-floor notice on the title');w.DDUI.resumeRun('free');const now=w.DDUI.state().S;A.ok(!now||!!now.stage,'the retired run is not resumed (title or the current adventure)');A.equal(w.localStorage.getItem(SV.SLOTS.free),raw,'the retired save is kept');A.deepEqual(buf,[]);}
 finally{w.close();}
}
{ // continuing a fight: the tower keeps its name, and a golden die that is due still comes
 const base=[...samples.values()].find(x=>x.kind==='stage'&&x.phase==='turn').raw;
 for(const [id,name] of [['1-1','1-1 스테이지'],['T3','탑 3층']]){
  const s=D.restore(base);s.stage.id=id;s.stage.i=0;s.stage.gold=1;
  const raw=D.serialize(s),slow=[],{w,buf}=boot(SV.SLOTS.stage,raw),real=w.setTimeout;
  w.setTimeout=(f,ms,...a)=>{if(ms>=900)slow.push(f);return real(f,ms,...a);};
  try{w.DDUI.resumeRun('stage');A.equal(w.DDUI.state().S.stage.id,id);A.ok(w.document.body.textContent.includes(name+' · '),name+' in the banner');A.ok(slow.some(f=>f.name==='goldSpawn'),'the golden die is on its way');A.deepEqual(buf,[]);}
  finally{w.close();}
 }
}
{ // the ascension badge is listed only for those who earned it: nobody can any more
 for(const [ach,n] of [[{},18],[{asc:'2026-01-01'},19]]){
  const {w}=boot(SV.KEY,JSON.stringify(Object.assign(SV.defaults(),{ach})));
  try{w.document.getElementById('achBtn').click();A.equal(w.document.querySelectorAll('.achr').length,n);A.ok(w.document.querySelector('.sheet h2').textContent.includes('/ '+n));}
  finally{w.close();}
 }
}
console.log('PASS '+samples.size+' legitimate serialized phase/mode combinations load through the actual app');
