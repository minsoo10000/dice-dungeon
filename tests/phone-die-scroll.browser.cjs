'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const PW=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const server=http.createServer((q,r)=>{if(q.url!=='/')return r.writeHead(404).end();r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(__dirname,'../index.html')));});
(async()=>{try{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));let n=0;
for(const engine of ['chromium','webkit']){const b=await PW[engine].launch({headless:true});try{
for(const locale of ['ko-KR','en-US'])for(const [width,height] of [[320,568],[390,650],[390,844],[1280,720]]){
const c=await b.newContext({viewport:{width,height},hasTouch:width<500,locale,reducedMotion:'reduce'});try{
const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.goto('http://127.0.0.1:'+server.address().port+'/');
await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S?.phase==='turn'&&!DDUI.state().busy);await p.waitForTimeout(1400);
if(await p.locator('#coachSkip').isVisible())await p.locator('#coachSkip').click();
const die=p.locator('[data-die="0"]');await die.scrollIntoViewIfNeeded();
const dims=()=>p.evaluate(()=>{const d=document.scrollingElement;return [d.scrollHeight,d.scrollTop,...['.stage','.cards','.hint'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().height))];});
const before=await dims(), state=await p.evaluate(()=>DD.serialize(DDUI.state().S));
if(width<500)await die.tap();else await p.keyboard.press('1');
await p.waitForFunction(()=>DDUI.state().sel===0);
const preview=p.locator('.placement-preview').first();await preview.waitFor();const id=await preview.getAttribute('id');
A.equal(await p.locator('[aria-describedby="'+id+'"]').count(),1);A.ok((await preview.textContent()).trim());
if(width<500)A.deepEqual(await dims(),before,'selecting does not resize the scene or document');
A.equal(await p.evaluate(()=>DD.serialize(DDUI.state().S)),state);
await p.keyboard.press('Escape');await p.waitForFunction(()=>DDUI.state().sel===-1);
if(width<500)A.deepEqual(await dims(),before,'deselecting preserves viewport geometry');
if(width===320){await p.locator('#endBtn').scrollIntoViewIfNeeded();A.ok(await p.locator('#endBtn').isVisible());}
A.deepEqual(errs,[]);console.log('PASS',engine,locale,width,height);n++;
}finally{await c.close();}
}}finally{await b.close();}}console.log('PASS',n+'/16');
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
