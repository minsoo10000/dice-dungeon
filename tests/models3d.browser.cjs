// Projected XYZ mesh envelopes use the documented flat fallback; the asynchronous WebGL renderer hides these SVGs. Real WebGL is covered by dungeon3d.browser.cjs.
'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),vm=require('node:vm');
const PW=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),ROOT=path.resolve(__dirname,'..'),OUT=process.env.EVIDENCE_DIR||'/tmp/dice-model-evidence';fs.mkdirSync(OUT,{recursive:true});
const artContext=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(ROOT,'src/models3d.js'),'utf8')+';globalThis.models=DICE_MODELS3D;',artContext);const artHtml=Object.fromEntries(artContext.models.names.map(id=>[id,artContext.models.render(id)]));
const server=http.createServer((q,r)=>{const n=new URL(q.url,'http://local').pathname,f=path.resolve(ROOT,n==='/'?'index.html':n.replace(/^\//,''));if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f))return r.writeHead(404).end();r.setHeader('content-type',f.endsWith('.html')?'text/html;charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream');r.end(fs.readFileSync(f))});
// The motion-on cases (390 wide, reducedMotion no-preference) run in Chromium only. In Playwright's WebKit on the Linux CI runner
// (software rendering) the page itself crashes ('Target crashed') about 1-7 s after End turn brings up the animated witch boss, in
// flat and in WebGL mode alike, while the same scene with reduced motion runs fine; WebKit still checks every reduced-motion case.
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));let count=0;try{for(const engine of(process.env.DD_TEST_ENGINES||'chromium,webkit').split(',')){const b=await PW[engine].launch(engine==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});try{for(const[width,height,motion]of[[320,568,'reduce'],[360,620,'reduce'],[568,320,'reduce'],[844,390,'reduce'],[390,655,'no-preference'],[390,740,'no-preference'],[390,780,'no-preference'],[1280,800,'reduce']]){if(engine==='webkit'&&motion!=='reduce'){console.log('SKIP webkit '+width+'x'+height+' motion on (Chromium covers it): Playwright WebKit on Linux crashes the page a few seconds into the animated boss scene');continue;}const c=await b.newContext({viewport:{width,height},locale:'en-US',reducedMotion:motion,serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto('http://127.0.0.1:'+server.address().port+'/?flat');await p.evaluate(()=>{const start=DD.newRun,chain=DD.newChain;DD.newRun=(_seed,options)=>start(0x12345678,options);DD.newChain=options=>chain({...options,seed:0x12345678})});await p.locator('#playBtn').click();await p.waitForSelector('#coachSkip');await p.locator('#coachSkip').click();await p.waitForFunction(()=>!DDUI.state().busy);await p.waitForTimeout(300);
A.equal(await p.locator('#hero [data-model3d="hero"]').count(),1);A.equal(await p.locator('#foe [data-model3d]').count(),1);
A.equal(await p.locator('#stage .bg [data-room-model="portal"]').count(),1);
A.equal(await p.locator('#stage .bg [data-room-model="sconce"]').count(),2);
A.equal(await p.locator('#stage .bg [data-room-model="plinth"]').count(),2);
A.ok(await p.locator('#stage .bg [data-room-model="portal"] polygon').count()>10);
A.equal(await p.locator('#stage .bg .flame').count(),4,'animated flame kept over modeled holders');
if(width===320||width===568){
  const scene=await p.evaluate(()=>{
    const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();
    return {stage:r('#stage'),hero:r('#hero .model-mesh'),foe:r('#foe .model-mesh'),
      intent:r('#intent'),hp:r('#php'),ehp:r('#ehp'),title:r('#menuBtn'),end:r('#endBtn')};
  });
  for(const name of ['hero','foe']){
    const mesh=scene[name],{stage,hp,ehp}=scene;
    A.ok(mesh.height>12&&mesh.width>10,name+' has discernible geometry');
    A.ok(mesh.top>=stage.top-1&&mesh.bottom<=Math.min(hp.top,ehp.top)+1,name+' visible above HP '+JSON.stringify(scene));
  }
  A.ok(scene.foe.right<=scene.intent.left+4||scene.foe.top>=scene.intent.bottom-1,'foe stays out of incoming-intent badge '+JSON.stringify(scene));
  A.ok(scene.end.bottom<=height+1,'stage styling cannot move End Turn outside viewport');
}


const initial=await p.evaluate(()=>DD.serialize(DDUI.state().S));await p.evaluate(()=>DDUI.render());A.equal(await p.evaluate(()=>DD.serialize(DDUI.state().S)),initial,'render is read-only');await p.screenshot({path:path.join(OUT,engine+'-'+width+'-initial.png')});
const attack=await p.evaluate(()=>{const s=DDUI.state().S;for(let d=0;d<s.dice.length;d++)for(let ci=0;ci<s.cards.length;ci++){const v=DD.previewPlacement(s,d,ci);if(v?.damage>0)return[d,ci]}return null});A.ok(attack,'natural initial attack');await p.locator('[data-die="'+attack[0]+'"]').click();await p.locator('[data-card="'+attack[1]+'"]').click();await p.waitForFunction(()=>!DDUI.state().busy);A.ok(await p.locator('#hero [data-model3d]').count(),'existing battle acting retains model');await p.waitForTimeout(700);
// Presentation fixtures cover every enemy family, not claims of natural late-game play.
for(const id of await p.evaluate(()=>Object.keys(DD.ENEMIES))){await p.evaluate(({id,svg})=>{const foe=document.getElementById('foe');foe.classList.toggle('boss',!!DD.ENEMIES[id].boss);foe.classList.toggle('elite',!!DD.ENEMIES[id].elite);document.getElementById('foeSpr').innerHTML=svg;},{id,svg:artHtml[id]});const check=await p.evaluate(()=>{const u=document.querySelector('#foeSpr .model3d'),stage=document.querySelector('#stage').getBoundingClientRect(),r=u.getBoundingClientRect();return{id:u.dataset.model3d,faces:+u.dataset.modelFaces,visible:+u.dataset.renderedFaces,points:[...u.querySelectorAll('polygon')].every(x=>!/NaN|Infinity/.test(x.getAttribute('points'))),inside:r.x>=stage.x-1&&r.right<=stage.right+1,overflow:document.documentElement.scrollWidth>innerWidth+1,svg:u.outerHTML.length};});A.equal(check.id,id);
if(width<=390){
  const layout=await p.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect().toJSON(),actor=rect('#foe .model-mesh');
    return {actor,intent:rect('#intent'),name:rect('#ename'),hp:rect('#ehp'),stage:rect('#stage')};
  });
  const {actor,intent,name,hp,stage}=layout,overlaps=(a,b)=>a.right>b.left+1&&a.left<b.right-1&&a.bottom>b.top+1&&a.top<b.bottom-1;
  A.ok(!overlaps(actor,intent)&&!overlaps(actor,name)&&!overlaps(actor,hp),id+' model polygon envelope stays separate from labels '+JSON.stringify(layout));
  A.ok(actor.top>=stage.top-1&&actor.bottom<=stage.bottom+1,id+' actual sprite mesh fits the stage '+JSON.stringify(layout));
  if(id==='spider'&&motion==='no-preference'){
    for(let frame=0;frame<9;frame++){
      await p.waitForTimeout(280);
      const gap=await p.evaluate(()=>document.getElementById('ename').getBoundingClientRect().top-document.querySelector('#foe .model-mesh').getBoundingClientRect().bottom);
      A.ok(gap>=1,'animated spider keeps a visible gap above its name at frame '+frame+': '+gap);
    }
  }
}
A.ok(check.faces>20&&check.visible>10&&check.points&&check.inside&&!check.overflow,JSON.stringify(check));const before=await p.evaluate(()=>DD.serialize(DDUI.state().S));await p.evaluate(()=>document.getElementById('foe').classList.toggle('warded',false));A.equal(await p.evaluate(()=>DD.serialize(DDUI.state().S)),before);if(['slime','golem','snake','lord','witch'].includes(id))await p.screenshot({path:path.join(OUT,engine+'-'+width+'-'+id+'.png')});}

if([320,390,568,844].includes(width)){
  // Load a valid late opponent, then use the real End Turn control so the
  // engine resolves its long attack-and-block pattern (not a fake DOM label).
  await p.evaluate(()=>{const s=DDUI.state().S,d=DD.ENEMIES.witch;
    s.p.hp=s.p.maxHp=1000;
    s.e={...s.e,id:'witch',name:d.name,hp:d.hp,maxHp:d.hp,boss:true,elite:false,block:0,str:0,poison:0,weak:0,step:5,enraged:false,intent:{t:'atk',v:1}};
  });
  await p.locator('#endBtn').click();
  await p.waitForFunction(()=>!DDUI.state().busy&&DDUI.state().S.e.intent.t==='atkblock').catch(async e=>{throw new Error(e.message+' '+JSON.stringify(await p.evaluate(()=>{const z=DDUI.state();return {mode:z.mode,busy:z.busy,phase:z.S&&z.S.phase,intent:z.S&&z.S.e&&z.S.e.intent,step:z.S&&z.S.e&&z.S.e.step,turn:z.S&&z.S.turn,hp:z.S&&z.S.e&&z.S.e.hp,ov:document.getElementById('ov').className}})))});
  const separation=await p.evaluate(()=>{
    const rect=q=>document.querySelector(q).getBoundingClientRect().toJSON(),label=document.querySelector('#intent small');
    return {intent:rect('#intent'),text:rect('#intent small'),hero:rect('#hero .model-mesh'),tag:document.querySelector('#ename .tier').scrollWidth-document.querySelector('#ename .tier').offsetWidth,foe:rect('#foe .model-mesh'),name:rect('#ename'),hp:rect('#ehp'),stage:rect('#stage'),end:rect('#endBtn'),caption:label.textContent};
  });
  A.match(separation.caption,/Attack.*Block/);
  A.ok(separation.text.bottom<=separation.name.top+1&&separation.text.right<=separation.stage.right+1,'complete boss intent text above the nameplate '+JSON.stringify(separation));
  A.ok((separation.foe.right<=separation.intent.left+3||separation.foe.top>=separation.intent.bottom+1)&&separation.foe.top>=separation.stage.top-1&&separation.foe.bottom<=separation.hp.top+1,'boss silhouette stays clear '+JSON.stringify(separation));
  A.ok(separation.foe.right<=separation.name.left+1||separation.foe.bottom<=separation.name.top+1,'no boss pixels over its name');
  A.ok(separation.hero.right<=separation.foe.left+1,'the boss stands across from the hero, not on top '+JSON.stringify(separation));
  A.ok(separation.tag<=0,'the whole word Boss inside its tag, off the name');
  A.ok(separation.end.bottom<=height+1,'actual boss state leaves End Turn available');
  await p.screenshot({path:path.join(OUT,engine+'-'+width+'-witch-atkblock.png')});
}
// An in-engine 3-3 fixture using the real adventure entry and the actual
// Gambler asset. Only the stage/opponent fixture is established by the harness.
await p.evaluate(()=>localStorage.clear());
await p.reload();
await p.evaluate(()=>{const {store}=DDUI.state();store.hero='gambler';store.tut=true;});
await p.evaluate(()=>{const start=DD.newRun,chain=DD.newChain;DD.newRun=(_seed,options)=>start(0x12345678,options);DD.newChain=options=>chain({...options,seed:0x12345678})});await p.locator('#playBtn').click();
if(await p.locator('[data-boon="0"]').count())await p.locator('[data-boon="0"]').click();
await p.waitForFunction(()=>!DDUI.state().busy && DDUI.state().mode==='play');
A.equal(await p.locator('#hero [data-model3d="gambler"]').count(),1);
await p.evaluate(()=>{const s=DDUI.state().S;s.stage.id='3-3';s.stage.i=0;s.p.hp=s.p.maxHp=150;
  const d=DD.ENEMIES.golem;s.e={...s.e,id:'golem',name:d.name,hp:d.hp,maxHp:d.hp,boss:false,elite:false,block:0,poison:0,step:0,intent:{t:'block',v:12}};
});
await p.locator('#endBtn').click();
await p.waitForFunction(()=>!DDUI.state().busy && document.querySelector('#foe [data-model3d="golem"]'));
const pair=await p.evaluate(()=>{
  const a=document.querySelector('#hero .model3d'),b=document.querySelector('#foe .model3d'),f=document.querySelector('.floorlbl');
  return {stage:f.innerText,ids:[a.dataset.model3d,b.dataset.model3d],forward:[+a.dataset.modelForward,+b.dataset.modelForward],
    x:[a.getBoundingClientRect().left,b.getBoundingClientRect().left],triangles:[+a.dataset.modelFaces,+b.dataset.modelFaces]};
});
A.match(pair.stage,/3-3/);A.deepEqual(pair.ids,['gambler','golem']);A.deepEqual(pair.forward,[1,-1]);A.ok(pair.x[0]<pair.x[1]&&pair.triangles[0]>2800&&pair.triangles[1]>1300);
await p.waitForFunction(()=>{const t=document.querySelector('#toast');return !t||Number(getComputedStyle(t).opacity)<.02;});
await p.screenshot({path:path.join(OUT,engine+'-'+width+'-gambler-golem-3-3.png')});
A.deepEqual(errors,[]);console.log('PASS original model native attack +18 enemy fixtures '+engine+' '+width+' '+motion);count++;await c.close();}}finally{await b.close()}}console.log('PASS '+count+' model browser cases');}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
