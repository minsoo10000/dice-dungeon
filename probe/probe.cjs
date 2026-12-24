'use strict';
// TEMPORARY diagnostics (not merged)
const fs=require('fs'),path=require('path'),http=require('http'),pw=require('playwright-core');
const root=path.resolve(__dirname,'..');require('../src/engine');const D=global.DD;const OUT=process.env.EVIDENCE_DIR||'/tmp/probe';fs.mkdirSync(OUT,{recursive:true});
const origin='https://minsoo10000.github.io',base='/dice-dungeon/';
const route=ctx=>ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin||!u.pathname.startsWith(base))return r.abort();const f=path.resolve(root,u.pathname.slice(base.length)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});return r.fulfill({path:f})});
const coachInfo=p=>p.evaluate(()=>{const c=[...document.querySelectorAll('#coach')];return JSON.stringify({n:c.length,vis:c.map(x=>getComputedStyle(x).visibility),body:document.body.className,ov:document.getElementById('ov').className,menu:DDUI.state().menu,coach:DDUI.state().coach,busy:DDUI.state().busy,close:document.querySelectorAll('#closeMenu').length,parents:c.map(x=>x.parentElement&&x.parentElement.id)})});
(async()=>{
for(const en of ['webkit']){const b=await pw[en].launch();try{
 // A. pc-flow replica
 for(const [w,h,l] of [[1280,720,'ko'],[1920,1080,'en']]){const c=await b.newContext({viewport:{width:w,height:h},locale:l,reducedMotion:'reduce',serviceWorkers:'block'});await route(c);const p=await c.newPage();p.setDefaultTimeout(30000);
  const t0=Date.now();await p.goto(origin+base);console.log('A',en,'goto ms',Date.now()-t0);await p.locator('#playBtn').click();await p.waitForSelector('#coach');await p.waitForFunction(()=>DDUI.state().coach===0&&!DDUI.state().busy);
  console.log('A',en,w,'before',await coachInfo(p));await p.keyboard.press('Escape');await p.waitForSelector('#closeMenu');console.log('A',en,w,'after0',await coachInfo(p),'isVisible',await p.isVisible('#coach'));await p.waitForTimeout(500);console.log('A',en,w,'after500',await coachInfo(p),'isVisible',await p.isVisible('#coach'));await p.screenshot({path:path.join(OUT,'A-'+en+'-'+w+'.png')});await c.close();}
 // B. focus/visibility in headless
 {const c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage();await p.goto('about:blank');console.log('B',en,JSON.stringify(await p.evaluate(()=>({focus:document.hasFocus(),vis:document.visibilityState}))));await p.bringToFront();console.log('B',en,'afterFront',JSON.stringify(await p.evaluate(()=>({focus:document.hasFocus(),vis:document.visibilityState}))));await c.close();}
}finally{await b.close()}}
// C. webkit stage-container flat sequence
{const s=D.newChain({seed:117777,hero:'gambler',routes:1,balance:2,tactics:1});s.stage.id='3-3';s.stage.i=0;s.floor=7;Object.assign(s.e,{id:'golem',name:D.ENEMIES.golem.name,hp:229,maxHp:229,block:10,intent:{t:'atk',v:32},elite:false,boss:false,step:1});s.events=[];const saved=D.serialize(s);
 for(const en of ['webkit','chromium']){const b=await pw[en].launch();try{const c=await b.newContext({viewport:{width:375,height:812},hasTouch:true,isMobile:true,locale:'en-US',reducedMotion:'reduce',serviceWorkers:'block'});await route(c);const p=await c.newPage();
 await p.addInitScript(saved=>{localStorage.setItem('diceDungeon.map',saved);const v=new EventTarget();Object.assign(v,{height:620,scale:1,offsetTop:0});Object.defineProperty(window,'visualViewport',{configurable:true,value:v})},saved);
 await p.goto(origin+base+'?flat');await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);
 for(const height of [620,780,620]){await p.evaluate(h=>{visualViewport.height=h;visualViewport.dispatchEvent(new Event('resize'))},height);await p.waitForFunction(h=>parseInt(document.documentElement.style.getPropertyValue('--battle-visible-height'),10)===h,height);await p.waitForTimeout(400);
  const m=await p.evaluate(()=>{const R=q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)};const f=document.getElementById('foe'),cs=getComputedStyle(f);return JSON.stringify({sh:document.getElementById('stage').style.getPropertyValue('--sh'),stage:R('#stage'),foe:R('#foe'),cssW:cs.width,cssH:cs.height,ar:cs.aspectRatio,mesh:R('#foe .model-mesh'),svg:R('#foe svg.model3d'),intent:R('#intent')})});
  console.log('C',en,height,m);await p.screenshot({path:path.join(OUT,'C-'+en+'-'+height+'.png')});}
 // force a reflow trick: toggle display
 await p.evaluate(()=>{const f=document.getElementById('foe');f.style.display='none';void f.offsetHeight;f.style.display='';});console.log('C',en,'reflowed',await p.evaluate(()=>{const r=document.getElementById('foe').getBoundingClientRect();return [r.width,r.height].join('x')}));
 await c.close();}finally{await b.close()}}}
})().catch(e=>{console.error(e);process.exitCode=1});
