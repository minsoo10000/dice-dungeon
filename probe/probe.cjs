'use strict';
// TEMPORARY diagnostics (not merged): WebKit frame rate on the title page, 3D vs flat, with and without the keep-alive
const fs=require('fs'),path=require('path'),pw=require('playwright-core'),keepFrames=require('../tests/webkit-frames.cjs');
const root=path.resolve(__dirname,'..'),origin='https://minsoo10000.github.io',base='/dice-dungeon/';
const route=ctx=>ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin||!u.pathname.startsWith(base))return r.abort();const f=path.resolve(root,u.pathname.slice(base.length)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});return r.fulfill({path:f})});
(async()=>{const b=await pw.webkit.launch();try{
for(const [q,keep,motion] of [['',false,'reduce'],['',true,'reduce'],['?flat',false,'reduce'],['?flat',true,'reduce'],['',false,'no-preference']])for(const [w,h] of [[1280,720],[390,844]]){
 const c=await b.newContext({viewport:{width:w,height:h},locale:'ko',reducedMotion:motion,serviceWorkers:'block'});await route(c);if(keep)await keepFrames(c);
 await c.addInitScript(()=>{window.__f=[];const tick=t=>{__f.push(t);requestAnimationFrame(tick)};requestAnimationFrame(tick);});
 const p=await c.newPage();const t0=Date.now();await p.goto(origin+base+q,{timeout:60000});const tl=Date.now()-t0;await p.waitForTimeout(3000);
 const r=await p.evaluate(()=>{const f=__f,n=f.length,gaps=f.slice(1).map((t,i)=>t-f[i]);return {frames:n,maxGap:Math.round(Math.max(0,...gaps)),d3:!!(window.DD3&&DD3.on),ms:window.DD3&&DD3.stage&&DD3.stage.ms}});
 const t1=Date.now();let click='ok';try{await p.locator('#playBtn').click({timeout:20000})}catch(e){click='TIMEOUT'}const tc=Date.now()-t1;
 console.log('W',w,q||'3d',keep?'keep':'nokeep',motion,'load',tl,'ms',JSON.stringify(r),'click',click,tc,'ms');await c.close();}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
