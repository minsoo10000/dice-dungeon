'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://local'),rel=u.pathname.replace(/^\/dice-dungeon\//,'')||'index.html',f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/dice-dungeon/?flat';try{
for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{for(const mobile of [false,true]){
 const c=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,locale:'en-US',serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());await p.goto(url);await p.waitForFunction(()=>window.DDUI);
 await p.evaluate(()=>{localStorage.clear();const d={...DDSAVE.defaults(),best:18,chainBest:18,runes:11,futureField:{keep:true},lang:'en'};localStorage.setItem(DDSAVE.KEY,JSON.stringify(d));const run=DD.serialize(DD.newChain({hero:'wanderer',seed:42}));localStorage.setItem(DDSAVE.RUN_KEY,run);localStorage.setItem(DDSAVE.SLOTS.daily,run);});await p.reload();await p.waitForFunction(()=>DDUI.state().store.chainBest===18);
 const before=await p.evaluate(()=>Object.fromEntries(DDSAVE.SAVE_KEYS.map(k=>[k,localStorage.getItem(k)])));
 const checkpoint=await p.evaluate(()=>DDSAVE.makeBackup(k=>k===DDSAVE.MAP_KEY?DD.serialize(DD.newChain({hero:'wanderer',seed:84})):null));
 const open=async()=>{await p.locator('#setBtn').click();await p.locator('#bkBtn').click();await p.locator('#bkPaste').click();};
 await open();await p.locator('#bkText').fill(checkpoint);await p.locator('#bkRead').click();await p.locator('#bkApply').waitFor();A.ok((await p.locator('.bk-scope').innerText()).includes('Existing records'));A.equal((await p.evaluate(()=>DDUI.state().backup.preview.chainBest)),18);await p.locator('#bkApply').click();await p.waitForFunction(()=>!DDUI.state().backup);
 const after=await p.evaluate(()=>({values:Object.fromEntries(DDSAVE.SAVE_KEYS.map(k=>[k,localStorage.getItem(k)])),best:DDUI.state().store.chainBest}));A.equal(after.best,18);for(const k of ['diceDungeon.v1','diceDungeon.run','diceDungeon.dailyRun'])A.equal(after.values[k],before[k],k+' exact bytes');A.equal(after.values['diceDungeon.map'],JSON.parse(checkpoint).data['diceDungeon.map']);
 await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play');A.deepEqual(JSON.parse(await p.evaluate(()=>DD.serialize(DDUI.state().S))),JSON.parse(JSON.parse(checkpoint).data['diceDungeon.map']));await p.locator('#menuBtn').click();await p.locator('#saveLobby').click();
 await open();
 for(const raw of ['broken','{}','{"bogus":1}','{"best":-99}','{"best":1e999}','{"best":"bad"}','{"hero":"not-a-hero"}','{"hero":"__proto__"}']){
  await p.locator('#bkText').fill(JSON.stringify({data:{'diceDungeon.v1':raw}}));await p.locator('#bkRead').click();A.equal(await p.locator('#bkApply').count(),0);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.KEY)),before['diceDungeon.v1']);
 }
 const healthyMap=await p.evaluate(()=>localStorage.getItem(DDSAVE.MAP_KEY));
 const damaged=JSON.parse(healthyMap);damaged.stage.routes=99;
 for(const raw of ['{}','{"v":3}',JSON.stringify(damaged)]){
  await p.locator('#bkText').fill(JSON.stringify({data:{'diceDungeon.map':raw}}));await p.locator('#bkRead').click();A.equal(await p.locator('#bkApply').count(),0);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.KEY)),before['diceDungeon.v1']);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.MAP_KEY)),healthyMap);
 }
 await p.reload();await p.waitForFunction(()=>DDUI.state().store.chainBest===18);await open();
 await p.locator('#bkText').fill(JSON.stringify({data:{'diceDungeon.v1':'{"muted":false}'}}));await p.locator('#bkRead').click();A.equal(await p.evaluate(()=>DDUI.state().backup.preview.chainBest),18);await p.locator('#bkApply').click();A.equal(await p.evaluate(()=>DDUI.state().store.chainBest),18);A.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(DDSAVE.KEY)).futureField.keep),true);
 await open();
 // A quota error after a profile write rolls the profile and checkpoint back.
 const replacement=await p.evaluate(raw=>JSON.stringify({data:{[DDSAVE.KEY]:JSON.stringify({...DDSAVE.defaults(),chainBest:2}),[DDSAVE.MAP_KEY]:raw}}),JSON.parse(checkpoint).data['diceDungeon.map']);
 await p.locator('#bkText').fill(replacement);await p.locator('#bkRead').click();
 const snapshot=await p.evaluate(()=>Object.fromEntries(DDSAVE.SAVE_KEYS.map(k=>[k,localStorage.getItem(k)])));
 await p.evaluate(()=>{const set=Storage.prototype.setItem;let fail=true;Storage.prototype.setItem=function(k,v){if(k===DDSAVE.MAP_KEY&&fail){fail=false;throw new DOMException('full','QuotaExceededError')}return set.call(this,k,v)};window.resetQuota=()=>Storage.prototype.setItem=set;});
 await p.locator('#bkApply').click();A.equal(await p.locator('#bkApply').count(),0);A.equal(await p.evaluate(()=>DDUI.state().store.chainBest),18);A.deepEqual(await p.evaluate(()=>Object.fromEntries(DDSAVE.SAVE_KEYS.map(k=>[k,localStorage.getItem(k)]))),snapshot);await p.evaluate(()=>resetQuota());
 // Preview must not overwrite a different tab's later schema/record.
 await p.locator('#bkPaste').click();await p.locator('#bkText').fill(checkpoint);await p.locator('#bkRead').click();
 const concurrent=await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem(DDSAVE.KEY));d.schema=99;d.best=19;const raw=JSON.stringify(d);localStorage.setItem(DDSAVE.KEY,raw);return raw;});
 await p.locator('#bkApply').click();A.equal(await p.locator('#bkApply').count(),0);A.equal(await p.evaluate(()=>localStorage.getItem(DDSAVE.KEY)),concurrent);
 A.deepEqual(errors,[]);await c.close();console.log('PASS Dice checkpoint-only UI preserves profile and omitted runs; invalid import refused '+engine+' '+(mobile?'phone':'PC'));
}}finally{await b.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
