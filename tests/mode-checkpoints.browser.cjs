'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const flatPicture=require('./webkit-flat.cjs');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),root=path.resolve(__dirname,'..'),previous='116e3a139901843d9aebf85e200570b46763abda';
const keys={free:'diceDungeon.run',stage:'diceDungeon.map',daily:'diceDungeon.dailyRun',weekly:'diceDungeon.weeklyRun',challenge:'diceDungeon.challengeRun'};
const oldFiles=Object.fromEntries(['index.html','sw.js'].map(k=>[k,cp.execFileSync('git',['show',previous+':'+k],{cwd:root,maxBuffer:2e6})]));
const finalVersion=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const VERSION = '([^']+)'/)[1];
const game=fs.readFileSync(path.join(root,'index.html')),newFiles={'index.html':game,'sw.js':fs.readFileSync(path.join(root,'sw.js'))},friend=require('./fixtures/dd2-codes.json').codes;
let old=false;
// Offline = the test server stops answering (every request's connection is dropped), which is exactly what the service worker sees with no network.
// Playwright's own offline switch (context.setOffline) is not used: in WebKit on Linux any page.goto then fails with 'WebKit encountered an internal error' before the service worker can answer.
let down=false;const server=http.createServer((req,res)=>{if(down)return req.socket.destroy();const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith('/dice-dungeon/'))return res.writeHead(404).end();const rel=u.pathname.slice(14)||'index.html',f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'application/javascript':'application/octet-stream','Cache-Control':'no-store'});res.end((old?oldFiles:newFiles)[rel]||fs.readFileSync(f));});
const play=async(p,sel)=>{await p.locator(sel).click();if(await p.locator('[data-boon="0"]').count())await p.locator('[data-boon="0"]').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);if(await p.locator('#coachSkip').count())await p.locator('#coachSkip').click();};
const backup=async p=>{await p.locator('#menuBtn').click();await p.locator('#saveLobby').click();await p.locator('#playBtn').waitFor();};
const data=p=>p.evaluate(keys=>Object.fromEntries(Object.entries(keys).map(([name,key])=>[name,localStorage.getItem(key)])),keys);
const type=(p,kind)=>p.evaluate(kind=>{const s=DDUI.state().S;return kind==='stage'?!!s.stage:kind==='daily'?!!s.daily&&!s.challenge:kind==='weekly'?!!s.weekly&&!s.challenge:kind==='challenge'?!!s.challenge:!s.stage&&!s.daily&&!s.weekly&&!s.challenge},kind);
async function realModes(b,url){
 const ctx=await b.newContext({viewport:{width:390,height:844},locale:'en-US',timezoneId:'UTC',serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));p.setDefaultTimeout(10000);
 await p.clock.install({time:new Date('2026-12-20T12:00:00Z')});await p.goto(url);const retired=await p.evaluate(()=>{const s=DD.newRun(175,{hero:'wanderer'});DD.chooseBoon(s,0);const raw=DD.serialize(s);localStorage.setItem('diceDungeon.run',raw);return raw;});await p.reload();A.equal(await p.locator('#newBtn,#contBtn,#ascDn,#ascUp').count(),0);A.equal(await p.locator('#retiredRunNotice').count(),1);await play(p,'#playBtn');await backup(p);const a=await data(p);A.equal(a.free,retired);
 await play(p,'#dailyBtn');await backup(p);const d=await data(p);A.equal(d.free,a.free);A.equal(d.stage,a.stage);A.ok(d.daily);
 await p.locator('#weekBtn').click();await play(p,'#weekPlay');await backup(p);const w=await data(p);A.equal(w.free,a.free);A.equal(w.stage,a.stage);A.equal(w.daily,d.daily);A.ok(w.weekly);
 await p.evaluate(code=>location.hash='#v='+code,friend[0].code);await p.locator('#vPlay').waitFor();await play(p,'#vPlay');await backup(p);const f=await data(p);A.ok(f.challenge);for(const k of ['free','stage','daily','weekly'])A.equal(f[k],w[k]);
 await p.clock.setSystemTime(new Date('2026-12-28T12:00:00Z'));await p.reload();
 for(const [mode,sel] of [['stage','#playBtn'],['daily','#dailyBtn'],['weekly','#weekPlay'],['challenge','#challengeContinue']]){
  if(mode==='weekly'){await p.locator('#weekBtn').click();A.match(await p.locator('#ov').innerText(),/Saved Weekly Challenge/);}
  await play(p,sel);A.equal(await type(p,mode),true);A.deepEqual(JSON.parse(await p.evaluate(()=>DD.serialize(DDUI.state().S))),JSON.parse(f[mode]),mode+' exact restored');
  await backup(p);
 }
 const after=await data(p);for(const k of Object.keys(keys))A.deepEqual(JSON.parse(after[k]),JSON.parse(f[k]),k+' still present and exact state');
 A.deepEqual(errs,[]);await ctx.close();console.log('PASS',b.browserType().name(),'four current modes cold next-period resume exact; retired free raw stays inert');
}
async function upgrade(b,url){
 const ctx=await b.newContext({viewport:{width:390,height:844},locale:'en-US',timezoneId:'UTC',reducedMotion:'reduce'});
 // see webkit-flat.cjs; with the software 3D layer the WebKit page once never fired load after the service-worker update
 if(b.browserType().name()==='webkit')await flatPicture(ctx);const p=await ctx.newPage();p.setDefaultTimeout(15000);
 old=true;down=false;await p.clock.install({time:new Date('2026-12-20T12:00:00Z')});await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller);await p.waitForFunction(async()=> (await caches.keys()).includes('dice-dungeon-2026-12-20.14'));
 await play(p,'#playBtn');await backup(p);await play(p,'#dailyBtn');await backup(p);const legacy=await data(p);A.ok(JSON.parse(legacy.free).daily);A.equal(legacy.daily,null);
 old=false;await p.evaluate(async()=>{window.priorController=navigator.serviceWorker.controller;await(await navigator.serviceWorker.getRegistration()).update()});
 await p.waitForFunction(async expected=>{const k=await caches.keys();return navigator.serviceWorker.controller&&navigator.serviceWorker.controller!==window.priorController&&k.includes('dice-dungeon-'+expected)&&!k.includes('dice-dungeon-2026-12-20.14')},finalVersion);
 await p.reload();await p.waitForFunction(()=>DDSAVE.SLOTS?.daily==='diceDungeon.dailyRun');down=true;
 const res=await p.goto(url);A.equal(res.fromServiceWorker(),true);const bytes=await res.body();A.equal(bytes.length,game.length);A.equal(bytes.equals(game),true,'served the exact new cached bytes');
 await play(p,'#dailyBtn');A.deepEqual(JSON.parse(await p.evaluate(()=>DD.serialize(DDUI.state().S))),JSON.parse(legacy.free));await backup(p);const beforeMigration=await data(p);
 await play(p,'#playBtn');await backup(p);const moved=await data(p);A.equal(moved.free,beforeMigration.free,'legacy Daily raw lane is never overwritten by a retired free start');A.deepEqual(JSON.parse(moved.stage),JSON.parse(legacy.stage));A.equal(moved.daily,beforeMigration.daily);
 await p.reload();await play(p,'#dailyBtn');A.deepEqual(JSON.parse(await p.evaluate(()=>DD.serialize(DDUI.state().S))),JSON.parse(legacy.free));await backup(p);
 await play(p,'#playBtn');A.deepEqual(JSON.parse(await p.evaluate(()=>DD.serialize(DDUI.state().S))),JSON.parse(legacy.stage));await finishOneTurn(p);await ctx.close();console.log('PASS',b.browserType().name(),'public .14 to current offline; old Daily resumes lazily and its raw lane remains without exposing retired free');
}
async function finishOneTurn(p){
 const before=await p.evaluate(()=>DDUI.state().S.turn);
 await p.locator('#endBtn').click();
 await p.waitForFunction(before=>{const u=DDUI.state(),s=u.S;return !!s&&!u.busy&&(s.turn>before||s.phase!=='turn');},before);
}
async function malformed(b,url){
 const ctx=await b.newContext({viewport:{width:320,height:568},locale:'en-US',serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));
 await p.goto(url);
 const options=['enemy','intent','unknownIntent','multi','atkblock','step','card','hand','playerStatus','enemyStatus','path','enemyText'];
 for(const shape of options){
  const original=await p.evaluate(({keys,shape})=>{
   const s=DD.newChain({seed:11,balance:2,tactics:1,first:true}),o=JSON.parse(DD.serialize(s));
   ({
    enemy:()=>o.e=null,intent:()=>o.e.intent=null,unknownIntent:()=>o.e.intent.t='unknown',
    multi:()=>o.e.intent={t:'multi',v:5,n:1000000},atkblock:()=>o.e.intent={t:'atkblock',v:5},
    step:()=>o.e.step='0',card:()=>o.cards[0].id='unknownCard',
    hand:()=>o.hand={id:'unknownHand',values:[1,2]},playerStatus:()=>o.p.poison='5',
    enemyStatus:()=>o.e.weak=null,path:()=>o.path='fight',enemyText:()=>o.e.name=[]
   })[shape]();
   localStorage.setItem(keys.stage,JSON.stringify(o));return localStorage.getItem(keys.stage);
  },{keys,shape});
  await p.reload();A.equal(await p.locator('#playBtn.resume').count(),0,shape);
  await p.locator('#playBtn').click();const notice=p.locator('#checkpointNotice');
  A.match(await notice.innerText(),/restore a backup in Settings/,shape);
  A.equal(await notice.evaluate(x=>document.activeElement===x),true,shape);
  A.equal((await data(p)).stage,original,shape+' raw bytes unchanged');
 }
 const badDaily=await p.evaluate(keys=>{const s=DD.newDaily(DD.dayKey(),2);DD.chooseBoon(s,0);s.cards[0].id='unknownCard';const raw=DD.serialize(s);localStorage.setItem(keys.daily,raw);return raw;},keys);
 await p.reload();A.equal((await p.locator('#dailyBtn').innerText()).includes('Resume'),false);
 await p.locator('#dailyBtn').click();A.match(await p.locator('#checkpointNotice').innerText(),/restore a backup in Settings/);A.equal((await data(p)).daily,badDaily);
 await p.evaluate(keys=>localStorage.removeItem(keys.stage),keys);await p.reload();await play(p,'#playBtn');await backup(p);const a=await data(p);A.ok(a.stage);A.equal(a.daily,badDaily);
 await p.reload();await play(p,'#playBtn');await finishOneTurn(p);
 A.deepEqual(errs,[]);await ctx.close();console.log('PASS',b.browserType().name(),'13 corrupt turn shapes do not resume, report and preserve raw bytes; valid resume can end a turn');
}
// a phone on its side: the weekly Start button and all three blessings are in the window at once (round 8 of fresh eyes)
async function sideways(b,url){
 for(const locale of ['ko-KR','en-US']){
  const ctx=await b.newContext({viewport:{width:844,height:340},locale,timezoneId:'UTC',serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage();p.setDefaultTimeout(10000);await p.goto(url);
  const inside=s=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>{const r=e.getBoundingClientRect(),h=e.closest('.sheet').getBoundingClientRect();return r.height>0&&r.top>=h.top-1&&r.bottom<=h.bottom+1&&r.bottom<=innerHeight+1;}).length,s);
  await p.locator('#weekBtn').click();await p.waitForTimeout(400);A.equal(await inside('#weekPlay,#weekClose'),2,'weekly start button in view, '+locale);A.equal(await inside('.sheet.week .mut'),1,'weekly rule in view, '+locale);
  await p.locator('#weekPlay').click();await p.locator('[data-boon]').first().waitFor();await p.waitForTimeout(400);A.equal(await inside('[data-boon]'),3,'three blessings in view, '+locale);await ctx.close();
 }
 console.log('PASS',b.browserType().name(),'sideways: weekly start and three blessings in one window');
}
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+server.address().port+'/dice-dungeon/';for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{old=false;down=false;await realModes(b,url);await malformed(b,url);await sideways(b,url);await upgrade(b,url);}finally{await b.close();}}})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
