// Only synthetic storage is used; no real browser profile or saved player data.
'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://local'),rel=u.pathname.replace(/^\/dice-dungeon\//,'')||'index.html',f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/dice-dungeon/?flat';try{
for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{for(const width of [1280,390,320]){
 const mobile=width<600;const c=await b.newContext({viewport:{width,height:width===320?568:mobile?844:800},hasTouch:mobile,locale:'en-US',serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());await p.goto(url);await p.waitForFunction(()=>window.DDUI);
 const good=await p.evaluate(()=>{localStorage.setItem(DDSAVE.KEY,JSON.stringify({...DDSAVE.defaults(),lang:'en',muted:true}));return DD.serialize(DD.newChain({seed:123,balance:3,first:true,tactics:1}));});
 for(const defect of ['rng','index','power']){
  const raw=await p.evaluate(({good,defect})=>{const x=JSON.parse(good);if(defect==='rng')delete x.rngState;if(defect==='index'){x.stage.i=9999;x.phase='reward';x.rewards=[];}if(defect==='power')delete x.pw;const raw=JSON.stringify(x);localStorage.setItem(DDSAVE.MAP_KEY,raw);return raw;},{good,defect});
  await p.reload();await p.waitForFunction(()=>window.DDUI);A.equal(await p.evaluate(()=>DDUI.savedMap()),null);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.MAP_KEY)),raw);
 }
 await p.evaluate(good=>localStorage.setItem(DDSAVE.MAP_KEY,good),good);await p.reload();await p.waitForFunction(()=>DDUI.savedMap());
 const profile=await p.evaluate(()=>localStorage.getItem(DDSAVE.KEY));
 await p.evaluate(()=>{const real=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===DDSAVE.KEY)throw new DOMException('full','QuotaExceededError');return real.call(this,k,v)};window.restoreWrites=()=>Storage.prototype.setItem=real;});
 await p.locator('#setBtn').click();await p.locator('#tgVib').click();await p.locator('#storageSaveNotice').waitFor();A.match(await p.locator('#storageSaveNotice').innerText(),/Could not save/);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.KEY)),profile);
 await p.evaluate(()=>restoreWrites());await p.locator('#tgVib').click();A.equal(await p.locator('#storageSaveNotice').count(),0);await p.locator('#closeMenu').click();
 await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play');
 const before=await p.evaluate(()=>localStorage.getItem(DDSAVE.MAP_KEY));
 await p.evaluate(()=>{const real=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===DDSAVE.MAP_KEY)throw new DOMException('full','QuotaExceededError');return real.call(this,k,v)};window.restoreWrites=()=>Storage.prototype.setItem=real;DDUI._sync();});
 await p.locator('#storageSaveNotice').waitFor();const geometry=await p.evaluate(()=>{const n=document.querySelector('#storageSaveNotice').getBoundingClientRect();return {notice:{top:n.top,bottom:n.bottom},buttons:['rerollBtn','endBtn'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height}}),height:innerHeight};});A.ok(geometry.notice.top>=0,JSON.stringify(geometry));for(const r of geometry.buttons){A.ok(geometry.notice.bottom<=r.top+1,JSON.stringify(geometry));A.ok(r.height>=40&&r.bottom<=geometry.height+1,JSON.stringify(geometry));}if(process.env.EVIDENCE_DIR)await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,`save-warning-${engine}-${width}.png`)});A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.MAP_KEY)),before);A.ok(await p.evaluate(()=>DDUI.state().S));
 await p.waitForFunction(()=>!DDUI.state().busy);if(await p.locator('#coachSkip').count())await p.locator('#coachSkip').click();await p.locator('#menuBtn').click();A.match(await p.locator('#ov').innerText(),/Autosave failed/);await p.locator('#saveLobby').click();A.equal(await p.evaluate(()=>DDUI.state().mode),'play');A.ok(await p.evaluate(()=>DDUI.state().S));
 await p.evaluate(()=>restoreWrites());await p.locator('#saveLobby').click();await p.locator('#playBtn').waitFor();A.equal(await p.locator('#storageSaveNotice').count(),0);
 const oversized=await p.evaluate(()=>{const raw=JSON.stringify({...DDSAVE.defaults(),lang:'en',unknown:'x'.repeat(DDSAVE.MAX_SAVE_CHARS)});localStorage.setItem(DDSAVE.KEY,raw);return raw;});
 await p.reload();await p.waitForFunction(()=>window.DDUI);await p.evaluate(()=>{window.copyCalls=0;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{window.copyCalls++}}});});
 await p.locator('#setBtn').click();await p.locator('#bkBtn').click();await p.locator('#bkCopy').click();A.match(await p.locator('.bkmsg').innerText(),/restorable backup/);A.equal(await p.evaluate(()=>window.copyCalls),0);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.KEY)),oversized);
 await p.locator('#bkSave').click();A.match(await p.locator('.bkmsg').innerText(),/restorable backup/);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.KEY)),oversized);
 A.deepEqual(errors,[]);await c.close();console.log('PASS storage integrity exact malformed saves, visible quota failures/recovery, safe oversized export '+engine+' '+(mobile?'phone':'PC'));
}}finally{await b.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
