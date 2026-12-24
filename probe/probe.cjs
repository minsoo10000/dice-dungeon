'use strict';
// TEMPORARY diagnostics (not merged): which part of motion crashes WebKit?
const fs=require('fs'),path=require('path'),http=require('http'),pw=require('playwright-core');
const root=path.resolve(__dirname,'..');
const server=http.createServer((q,r)=>{const n=new URL(q.url,'http://x').pathname,f=path.resolve(root,n==='/'?'index.html':n.slice(1));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.writeHead(404).end();r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html;charset=utf-8':'application/octet-stream');r.end(fs.readFileSync(f))});
const variants={
 plain:()=>{},
 nofx:()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(t==='2d'&&this.id==='fx')return null;return g.call(this,t,...a)}},
 nocssanim:()=>{addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{animation:none!important}';document.head.appendChild(s)})},
 nolighter:()=>{const d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'globalCompositeOperation');Object.defineProperty(CanvasRenderingContext2D.prototype,'globalCompositeOperation',{get(){return d.get.call(this)},set(v){d.set.call(this,v==='lighter'?'source-over':v)}})},
};
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/?flat';
for(const [name,fn] of Object.entries(variants))for(let rep=0;rep<2;rep++){const b=await pw.webkit.launch();try{const c=await b.newContext({viewport:{width:390,height:655},locale:'en-US',serviceWorkers:'block'});await c.addInitScript(fn);const p=await c.newPage();let crashed=false;p.on('crash',()=>{crashed=true});
 await p.goto(base);await p.evaluate(()=>{const {store}=DDUI.state();store.tut=true;});await p.locator('#playBtn').click();if(await p.locator('[data-boon="0"]').count())await p.locator('[data-boon="0"]').click();await p.waitForFunction(()=>!DDUI.state().busy&&DDUI.state().mode==='play');
 await p.evaluate(()=>{const s=DDUI.state().S,d=DD.ENEMIES.witch;s.p.hp=s.p.maxHp=1000;s.e={...s.e,id:'witch',name:d.name,hp:d.hp,maxHp:d.hp,boss:true,elite:false,block:0,str:0,poison:0,weak:0,step:5,enraged:false,intent:{t:'atk',v:1}};});
 await p.locator('#endBtn').click();const t0=Date.now();while(Date.now()-t0<20000&&!crashed){await new Promise(r=>setTimeout(r,500));}
 console.log('V',name,rep,crashed?'CRASH after '+(Date.now()-t0)+'ms':'ok 20s');await c.close().catch(()=>{});}catch(e){console.log('V',name,rep,'ERR',e.message.slice(0,100))}finally{await b.close().catch(()=>{})}}
server.close();})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
