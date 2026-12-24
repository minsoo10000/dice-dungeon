'use strict';
// TEMPORARY diagnostics (not merged): gamepad polling in WebKit
const fs=require('fs'),path=require('path'),http=require('http'),pw=require('playwright-core');
const root=path.resolve(__dirname,'..');
const server=http.createServer((q,r)=>{const f=path.resolve(root,new URL(q.url,'http://x').pathname.slice(1));if(f.startsWith(root+path.sep)&&/\.(js|png)$/.test(f)&&fs.existsSync(f)){r.setHeader('content-type','text/javascript');return r.end(fs.readFileSync(f))}r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(root,'index.html')))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));
for(const en of ['webkit']){const b=await pw[en].launch();try{const c=await b.newContext({viewport:{width:320,height:568},locale:'ko-KR',reducedMotion:'reduce'}),p=await c.newPage();p.on('console',m=>console.log(en,'console',m.text().slice(0,150)));
 await p.addInitScript(()=>{localStorage.setItem('diceDungeon.v1',JSON.stringify({schema:7,tut:true,muted:true,hero:'wanderer'}));window.pad={connected:true,mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false}))};window.calls=0;Object.defineProperty(navigator,'getGamepads',{value:()=>{window.calls++;return [window.pad]}});window.log=[];const note=w=>log.push(w+':'+document.hasFocus()+':'+document.visibilityState);note('init');addEventListener('DOMContentLoaded',()=>note('dcl'));addEventListener('load',()=>note('load'));addEventListener('focus',()=>note('focus'));addEventListener('blur',()=>note('blur'));const raf=requestAnimationFrame;window.rafs=0;window.rafRun=0;window.rafLog=[];window.requestAnimationFrame=f=>{window.rafs++;return raf(t=>{window.rafRun++;if(rafLog.length<20)rafLog.push([Math.round(t),document.hasFocus(),document.hidden,(f.name||'anon')].join(':'));f(t)})};});
 await p.goto('http://127.0.0.1:'+server.address().port+'/');await p.waitForTimeout(500);
 console.log(en,JSON.stringify(await p.evaluate(()=>({log,calls,rafs,rafRun,rafLog,own:Object.getOwnPropertyDescriptor(navigator,'getGamepads')?'own':'none',type:typeof navigator.getGamepads,focus:document.hasFocus()}))));
 await p.evaluate(()=>pad.buttons[0].pressed=true);await p.waitForTimeout(300);await p.evaluate(()=>pad.buttons[0].pressed=false);await p.waitForTimeout(500);
 console.log(en,'after tap',JSON.stringify(await p.evaluate(()=>({rafs,rafRun,rafLog,calls,mode:DDUI.state().mode,phase:DDUI.state().S&&DDUI.state().S.phase,log}))));
 await p.evaluate(()=>dispatchEvent(new Event('gamepadconnected')));await p.waitForTimeout(200);await p.evaluate(()=>pad.buttons[0].pressed=true);await p.waitForTimeout(300);await p.evaluate(()=>pad.buttons[0].pressed=false);await p.waitForTimeout(500);
 console.log(en,'after connected+tap',JSON.stringify(await p.evaluate(()=>({calls,mode:DDUI.state().mode,phase:DDUI.state().S&&DDUI.state().S.phase}))));
 await c.close();}finally{await b.close()}}server.close();})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
