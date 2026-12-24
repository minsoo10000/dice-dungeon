'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process'),A=require('node:assert/strict');
const flatPicture=require('./webkit-flat.cjs');
const PW=require(process.env.PLAYWRIGHT_PATH||'playwright-core'),ROOT=path.join(__dirname,'..'),OLD='63aab86e67a4d67f171bead967ea2e7630c9a242';
const NEW=cp.execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
const expectedHTML=cp.execFileSync('git',['show',NEW+':index.html'],{cwd:ROOT,maxBuffer:2000000});
// the cache the upgrade must settle at: the VERSION in this commit's sw.js (it was pinned to one release before)
const NEW_CACHE='dice-dungeon-'+/const VERSION = '([^']+)'/.exec(cp.execFileSync('git',['show',NEW+':sw.js'],{cwd:ROOT,encoding:'utf8'}))[1];
let upgraded=false,current=null; // current: the open browser, closed on failure so the process can exit
async function ready(p,version){
 const end=Date.now()+20000;
 while(Date.now()<end){
  if(await p.evaluate(async v=>{
   const ctrl=navigator.serviceWorker.controller,reg=await navigator.serviceWorker.getRegistration();
   const keys=(await caches.keys()).filter(k=>k.startsWith('dice-dungeon-'));
   return !!ctrl&&ctrl===reg?.active&&ctrl.state==='activated'&&keys.length===1&&keys[0]===v;
  },version)===true)return;
  await new Promise(r=>setTimeout(r,40));
 }
 throw Error('Active SW/cache did not settle at '+version);
}
// Offline = the test server stops answering (every request's connection is dropped), which is exactly what the service worker sees with no network.
// Playwright's own offline switch (context.setOffline) is not used: in WebKit on Linux any page.goto then fails with 'WebKit encountered an internal error' before the service worker can answer.
let down=false;const server=http.createServer((req,res)=>{if(down)return req.socket.destroy();const u=new URL(req.url,'http://local');if(!u.pathname.startsWith('/dice-dungeon/'))return res.writeHead(404).end();const name=u.pathname.slice(14)||'index.html',f=path.resolve(ROOT,name);if(!f.startsWith(ROOT+path.sep))return res.writeHead(403).end();try{const bytes=cp.execFileSync('git',['show',(upgraded?NEW:OLD)+':'+name],{cwd:ROOT,maxBuffer:2000000});res.setHeader('cache-control','no-store');res.setHeader('content-type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(bytes);}catch{res.writeHead(404).end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/dice-dungeon/';
for(const engine of ['chromium','webkit']){upgraded=false;down=false;const b=current=await PW[engine].launch({headless:true,...(engine==='webkit'&&process.env.WEBKIT_EXECUTABLE?{executablePath:process.env.WEBKIT_EXECUTABLE}:{})}),c=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});if(engine==='webkit')await flatPicture(c);/* see webkit-flat.cjs */const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
await p.goto(base);await p.evaluate(async()=>navigator.serviceWorker.ready);await p.reload();await ready(p,'dice-dungeon-2026-12-19.10');const oldController=await p.evaluateHandle(()=>navigator.serviceWorker.controller);await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S&&DDUI.state().S.phase==='turn');await p.waitForTimeout(1600);if(await p.locator('#coachSkip').count())await p.locator('#coachSkip').click();await p.waitForFunction(()=>!DDUI.state().busy);await p.locator('#menuBtn').click();await p.locator('#saveLobby').click();await p.locator('.checkpoint').waitFor();
const saved=await p.evaluate(()=>({run:localStorage.getItem(DDSAVE.MAP_KEY),meta:localStorage.getItem(DDSAVE.KEY)}));A.ok(saved.run);
A.ok((await p.evaluate(()=>caches.keys())).includes('dice-dungeon-2026-12-19.10'));
upgraded=true;await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update();});await ready(p,NEW_CACHE);A.ok(await p.evaluate(old=>navigator.serviceWorker.controller!==old,oldController));await oldController.dispose();
await p.reload();A.ok(await p.locator('style').textContent().then(s=>s.includes('Tabletop feedback:')));
A.deepEqual(await p.evaluate(()=>({run:localStorage.getItem(DDSAVE.MAP_KEY),meta:localStorage.getItem(DDSAVE.KEY)})),saved);
down=true;const offline=await p.goto(base);A.ok(offline?.ok(),'offline game navigation succeeded');const cachedHTML=await offline.body();A.ok(cachedHTML.equals(expectedHTML),'offline HTML exactly matches immutable git bytes (actual '+cachedHTML.length+', expected '+expectedHTML.length+')');await p.locator('#playBtn').waitFor();A.ok(await p.locator('style').textContent().then(s=>s.includes('Tabletop feedback:')));
A.deepEqual(await p.evaluate(()=>({run:localStorage.getItem(DDSAVE.MAP_KEY),meta:localStorage.getItem(DDSAVE.KEY)})),saved);
A.deepEqual((await p.evaluate(()=>caches.keys())).filter(k=>k.startsWith('dice-dungeon-')),[NEW_CACHE]);A.equal(errors.length,0);
console.log('PASS '+engine+' old .10 to '+NEW_CACHE+' then offline: exact HTML and save+meta preserved');await c.close();await b.close();}
server.close();})().catch(e=>{console.error(e);server.close();if(current)current.close().catch(()=>{});process.exitCode=1});
