'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),root=path.resolve(__dirname,'..');
require('../src/engine');const D=global.DD;
function fixture(){
  const s=D.newChain({seed:117777,hero:'gambler',routes:1,balance:2,tactics:1});
  s.stage.id='3-3';s.stage.i=0;s.stage.b.turns=s.stats.turns-1;s.floor=7;
  Object.assign(s.e,{id:'golem',name:D.ENEMIES.golem.name,hp:229,maxHp:229,block:10,intent:{t:'atk',v:32},elite:false,boss:false,step:1});
  s.relics=['sixth','loaded','chalice','shell','plate'];s.syn=['pact'];
  s.dice=[6,3,2,5,1,1].map(v=>({v,lock:false,used:false,seal:false}));
  s.cards=[['gamble',2],['blade',1],['aegis',1],['rewind',2,'sturdy'],['leech',2],['hammer',2,'keen']].map(([id,lv,vt])=>({id,lv,used:false,...(vt?{vt}:{})}));
  Object.assign(s.p,{hp:50,maxHp:50,block:0});s.fightHp0=50;s.events=[];
  return D.serialize(s);
}
const saved=fixture(), server=http.createServer((q,r)=>{
  const n=new URL(q.url,'http://local').pathname,f=path.resolve(root,n.replace(/^\/dice-dungeon\//,'')||'index.html');
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.writeHead(404).end();
  r.setHeader('content-type',f.endsWith('.html')?'text/html;charset=utf-8':f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'application/octet-stream');r.end(fs.readFileSync(f));
});
const cases=[
  {w:375,h:812,visible:620,chrome:685},
  {w:390,h:660,visible:660,chrome:620},
  {w:393,h:852,visible:640,chrome:725},
  {w:414,h:896,visible:730,chrome:660},
  {w:568,h:320,visible:320},
  {w:1280,h:800,visible:800},
];
// WebKit can expose the updated custom property before it paints the grid.
async function waitBattleLayout(p,target,layout,top=0,bottom=0){
  await p.waitForFunction(({target,layout,top,bottom})=>{
    const a=document.querySelector('#app'),c=getComputedStyle(a);
    return parseInt(document.documentElement.style.getPropertyValue('--battle-visible-height'),10)===target
      && Math.abs(a.getBoundingClientRect().height-Math.min(target,layout))<=1
      && Math.abs(parseFloat(c.paddingTop)-top-4)<=1
      && Math.abs(parseFloat(c.paddingBottom)-bottom-5)<=1;
  },{target,layout,top,bottom});
}
async function check(p,c,visible,selected=false,allowCardScroll=false,safeBottom=0){
  const m=await p.evaluate(({visible,selected,phone,safeBottom})=>{
    const r=e=>e.getBoundingClientRect(), rect=e=>[Math.round(r(e).top),Math.round(r(e).bottom),Math.round(r(e).width),Math.round(r(e).height)];
    const app=document.querySelector('#app'), cards=document.querySelector('#cards'), a=document.querySelector('.actions'), stage=document.querySelector('#stage'), rd=document.querySelector('.battle-readout');
    const selector='#menuBtn,#muteBtn,#endBtn,#rerollBtn,#dice [data-die]:not(.used):not(.seal)'+(selected?',#lockSelected,#clearSelected':'');
    const off=[...document.querySelectorAll(selector)].filter(e=>!e.hidden&&!e.disabled).flatMap(e=>{const b=r(e),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return b.top<0||b.bottom>visible-safeBottom+1||b.x<0||b.right>innerWidth+1||!e.contains(hit)||((e.matches('#rerollBtn,#endBtn,[data-die]')||phone&&e.matches('#lockSelected,#clearSelected'))&&Math.min(b.width,b.height)<43)?[[e.id||e.dataset.die,rect(e),hit?.id||hit?.className]]:[];});
    const units=[...stage.querySelectorAll('.unit')], sceneOk=units.length===2&&units.every(e=>{const b=r(e),a=r(stage);return b.width>20&&b.height>20&&b.top>=a.top-1&&b.bottom<=a.bottom+1;});
    return {viewport:[innerWidth,innerHeight],size:[scrollX,scrollY,document.documentElement.scrollWidth],app:rect(app),cards:rect(cards),scroller:[cards.scrollHeight,cards.clientHeight],readout:rect(rd),actions:rect(a),off,sceneOk,cardsIn:[...cards.children].filter(e=>r(e).top>=r(cards).top-1&&r(e).bottom<=r(cards).bottom+1).length}
  },{visible,selected,safeBottom,phone:c.w<601&&c.h>c.w});
  A.deepEqual(m.off,[],JSON.stringify(m));A.ok(m.sceneOk,JSON.stringify(m));A.equal(m.size[0],0);A.equal(m.size[1],0);A.ok(m.size[2]<=c.w+1,JSON.stringify(m));
  if(c.w<601&&c.h>c.w){
    A.ok(m.app[1]<=visible+1,JSON.stringify(m));
    A.ok(m.cards[0]-m.readout[1]<12,JSON.stringify(m));
    if(!allowCardScroll)A.ok(m.cardsIn===6,JSON.stringify(m));
    A.ok(m.actions[0]>=m.cards[1]-1,JSON.stringify(m));
  }
}
(async()=>{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  try{for(const e of (process.env.DD_TEST_ENGINES||'chromium,webkit').split(',')){
    const b=await pw[e].launch();try{for(const [i,c] of cases.entries()){
      if(process.env.DD_IPHONE_CASE&&Number(process.env.DD_IPHONE_CASE)!==i+1)continue;
      const en=i%2===1,phone=c.w<601&&c.h>c.w;
      const cx=await b.newContext({viewport:{width:c.w,height:c.h},locale:en?'en-US':'ko-KR',hasTouch:c.w<800,isMobile:c.w<800,reducedMotion:'reduce',serviceWorkers:'block'});
      const p=await cx.newPage(),errs=[];p.on('pageerror',err=>errs.push(String(err)));p.setDefaultTimeout(15000);
      await p.addInitScript(({saved,initial})=>{
        if(!sessionStorage.getItem('fixture-seeded')){localStorage.setItem('diceDungeon.map',saved);sessionStorage.setItem('fixture-seeded','1');}
        if(initial!=null){const v=new EventTarget();Object.assign(v,{height:initial,scale:1,offsetTop:0});Object.defineProperty(window,'visualViewport',{configurable:true,value:v});}
      },{saved,initial:c.chrome?c.visible:null});
      const url='http://127.0.0.1:'+server.address().port+'/dice-dungeon/';
      await p.goto(url);await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);
      A.equal(await p.evaluate(()=>DDUI.state().S.stage.id),'3-3');A.equal(await p.locator('#dice [data-die]').count(),6);A.equal(await p.locator('#cards>[data-card]').count(),6);
      A.match(await p.locator('#turnForecast').innerText(),/50\s*→\s*18\s*\/\s*50/);
      if(c.chrome)await waitBattleLayout(p,c.visible,c.h);
      await check(p,c,c.visible);
      if(phone){
        const relics=p.locator('#relicToggle');A.equal(await relics.getAttribute('aria-expanded'),'false');await relics.click();
        A.equal(await p.locator('#relics [data-relic]:visible').count(),5);A.equal(await p.locator('#relics [data-syn]:visible').count(),1);
        await p.locator('#relics [data-relic]').first().click();A.equal(await relics.getAttribute('aria-expanded'),'false');A.equal(await p.evaluate(()=>document.activeElement.id),'relicToggle');
      }
      if(c.chrome){
        await p.locator('[data-die="1"]').click();await p.locator('#lockSelected').focus();
        await p.evaluate(h=>{visualViewport.height=h;visualViewport.dispatchEvent(new Event('resize'))},c.chrome);await waitBattleLayout(p,c.chrome,c.h);
        await check(p,c,Math.min(c.chrome,c.h),true);
        A.deepEqual(await p.evaluate(()=>[document.activeElement.id,DDUI.state().sel]),['lockSelected',1]);
        // Pinch changes visible height, not battle composition or touch reach on return.
        await p.evaluate(()=>{visualViewport.scale=1.5;visualViewport.height=300;visualViewport.dispatchEvent(new Event('resize'))});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        A.equal(await p.evaluate(()=>parseInt(document.documentElement.style.getPropertyValue('--battle-visible-height'),10)),c.chrome);
        await p.evaluate(h=>{visualViewport.scale=1;visualViewport.height=h;visualViewport.dispatchEvent(new Event('resize'))},c.visible);await waitBattleLayout(p,c.visible,c.h);
        A.deepEqual(await p.evaluate(()=>[document.activeElement.id,DDUI.state().sel]),['lockSelected',1]);
        // Explicit native safe-area padding proxy; headless engines do not supply phone insets.
        const safe=await p.addStyleTag({content:'#app{--battle-safe-top:12px!important;--battle-safe-bottom:34px!important}'});
        await waitBattleLayout(p,c.visible,c.h,12,34);
        await check(p,c,c.visible,true,true,34);
        await p.locator('[data-die="0"]').click();await p.locator('[data-card="5"]').click({trial:true});
        A.equal(await p.evaluate(()=>scrollY),0);
        await safe.evaluate(el=>el.remove());
        await waitBattleLayout(p,c.visible,c.h);
        await p.locator('#clearSelected').click();
      }
      await p.locator('[data-die="1"]').click();
      const text=await p.locator('[data-card="3"] .preview-compact').textContent();
      A.match(text,en?/Block \+7.*Variant included/:/방어 \+7.*특성 포함/);
      A.doesNotMatch(text,en?/Block \+3/:/방어 \+3/);
      await check(p,c,c.visible,true);
      await p.locator('#lockSelected').click();A.ok(await p.evaluate(()=>DDUI.state().S.dice[1].lock));
      await p.locator('#lockSelected').click();A.ok(!(await p.evaluate(()=>DDUI.state().S.dice[1].lock)));
      await p.locator('[data-card="3"]').click();
      await p.waitForFunction(()=>!DDUI.state().busy);
      A.equal(await p.evaluate(()=>DDUI.state().S.p.block),7);
      const rolls=await p.evaluate(()=>DDUI.state().S.rerolls);
      await p.locator('#rerollBtn').click();await p.waitForFunction(n=>DDUI.state().S.rerolls===n-1&&!DDUI.state().busy,rolls);
      await p.locator('#endBtn').click();await p.waitForFunction(()=>DDUI.state().S.turn===2&&!DDUI.state().busy);
      await check(p,c,c.visible);
      await p.reload();await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);
      A.equal(await p.evaluate(()=>DDUI.state().S.turn),2);A.equal(await p.evaluate(()=>DDUI.state().S.stage.id),'3-3');A.deepEqual(errs,[]);
      console.log('PASS later iPhone battle',e,en?'EN':'KO',c.w+'×'+c.h,'visible',c.visible,'chrome',c.chrome||'native');await cx.close();
    }}finally{await b.close()}
  }}finally{server.close()}
})().catch(err=>{console.error(err);process.exitCode=1;server.close()});
