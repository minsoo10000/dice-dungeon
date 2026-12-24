'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),root=path.resolve(__dirname,'..');
const flatPicture=require('./webkit-flat.cjs');
const OUT=process.env.EVIDENCE_DIR||path.join(root,'evidence-full-audit');
fs.mkdirSync(OUT,{recursive:true});
const origin='https://minsoo10000.github.io',base='/dice-dungeon/';
async function run(browser,width,height,lang){
 const c=await browser.newContext({viewport:{width,height},locale:lang,reducedMotion:'reduce',serviceWorkers:'block',hasTouch:width<500});
 if(browser.browserType().name()==='webkit')await flatPicture(c); // see webkit-flat.cjs
 await c.route('**/*',r=>{const u=new URL(r.request().url()),rel=u.pathname.startsWith(base)?u.pathname.slice(base.length)||'index.html':null,f=rel&&path.resolve(root,rel);
 return u.origin===origin&&f&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.abort()});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));p.setDefaultTimeout(browser.browserType().name()==='webkit'?20000:6000);p.setDefaultNavigationTimeout(30000); // WebKit on the CI runner answers the first click on a fresh page slowly
 await p.goto(origin+base);const label=browser.browserType().name()+'-'+width+'-'+lang;
 await p.screenshot({path:path.join(OUT,label+'-title.png')});
 if(width>=1000){for(const sel of ['#playBtn','#setBtn']){const b=await p.locator(sel).boundingBox();assert.ok(b.y>=0&&b.y+b.height<=height,JSON.stringify({sel,b,height}))}}
 await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().coach===0&&!DDUI.state().busy);
 const fresh=()=>p.evaluate(()=>{const s=DDUI.state().S;s.e.hp=s.e.maxHp=9999;s.p.hp=s.p.maxHp=999;s.dice.forEach(d=>{d.used=false;d.seal=false;d.lock=false});s.rerolls=99;DDUI.render()});
 for(const action of ['l','Space','Escape','same']){
  await fresh();
  await p.waitForFunction(()=>!DDUI.state().busy);
  await p.keyboard.press('1');assert.equal(await p.evaluate(()=>DDUI.state().coach),1);
  await p.keyboard.press(action==='same'?'1':action);
  await p.waitForFunction(()=>!DDUI.state().busy);
  assert.equal(await p.evaluate(()=>DDUI.state().sel),-1,action);assert.equal(await p.evaluate(()=>DDUI.state().coach),0,action);
 }
 // Enter is the End turn key even with a die picked up: the pick is dropped, the turn really ends, and the first-run guide
 // moves on to its hand/chain step (step 4 of 5), as ending a turn always does while the guide is on its first steps.
 await fresh();await p.waitForFunction(()=>!DDUI.state().busy);const turn=await p.evaluate(()=>DDUI.state().S.turn);
 await p.keyboard.press('1');assert.equal(await p.evaluate(()=>DDUI.state().coach),1);
 await p.keyboard.press('Enter');await p.waitForFunction(t=>DDUI.state().S.turn===t+1&&!DDUI.state().busy,turn);
 assert.equal(await p.evaluate(()=>DDUI.state().sel),-1,'Enter');assert.equal(await p.evaluate(()=>DDUI.state().coach),3,'Enter');
 await p.keyboard.press('Escape');await p.waitForSelector('#closeMenu');
 const f=await p.locator('#closeMenu').boundingBox();assert.ok(f.y>=0&&f.y+f.height<=height);
 assert.equal(await p.locator('#coach').isVisible(),false);
 await p.screenshot({path:path.join(OUT,label+'-pause.png')});
 await p.locator('#closeMenu').click();assert.equal(await p.evaluate(()=>DDUI.state().coach),3);
 await p.locator('#coachSkip').click();
 await p.locator('#menuBtn').click();await p.locator('#saveLobby').click();await p.waitForSelector('.checkpoint');
 if(width>=1000){for(const sel of ['#playBtn','#setBtn']){const b=await p.locator(sel).boundingBox();assert.ok(b.y>=0&&b.y+b.height<=height,'saved title '+JSON.stringify({sel,b,height}))}}
 await p.screenshot({path:path.join(OUT,label+'-saved-title.png')});await p.locator('#playBtn').click();await p.waitForFunction(()=>!DDUI.state().busy);
 // Every card remains a real hit target even at short / zoom-equivalent viewports.
 await p.evaluate(()=>{let s=DDUI.state().S;while(s.cards.length<6)s.cards.push({...s.cards[0],used:false});DDUI.render()});
 for(let i=0;i<6;i++){
   const card=p.locator('[data-card="'+i+'"]');await card.focus();
   await card.scrollIntoViewIfNeeded();
   const b=await card.boundingBox(), a=await p.locator('.actions').boundingBox();
   assert.ok(b.y+b.height<=a.y+1||b.y>=a.y+a.height,'card/action overlap '+i);
   const top=await card.evaluate(el=>{const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=Math.min(innerHeight-2,b.y+b.height-4);return el.contains(document.elementFromPoint(x,y))});
   assert.ok(top,'card bottom pointer coverage '+i);
 }
 await p.screenshot({path:path.join(OUT,label+'-cards.png'),fullPage:true});
 // Actual HP delta, no zero-effect reward consumption.
 for(const missing of [0,4]){await p.evaluate(n=>{const s=DDUI.state().S;s.p.hp=s.p.maxHp-n;s.phase='reward';s.rewards=[{kind:'heal',v:15}];DDUI._sync();DDUI.render()},missing);
 const heal=p.locator('[data-rew="0"]');assert.equal(await heal.isDisabled(),missing===0);assert.ok((await heal.innerText()).includes(String(missing)));}
 // Shop potions cannot consume gold at full health; displayed healing is the actual delta.
 for(const missing of [0,4]){await p.evaluate(n=>{const s=DDUI.state().S;s.p.hp=s.p.maxHp-n;s.gold=100;s.phase='shop';s.shop={items:[{kind:'heal',v:15,price:28}]};DDUI._sync();DDUI.render()},missing);
 const heal=p.locator('[data-buy="0"]');assert.equal(await heal.isDisabled(),missing===0);assert.ok((await heal.innerText()).includes(String(missing)));
 if(!missing){const gold=await p.evaluate(()=>DDUI.state().S.gold);await heal.evaluate(el=>el.click());assert.equal(await p.evaluate(()=>DDUI.state().S.gold),gold);}
 }
 // Incoming card condition/value survives alongside all six replacement candidates.
 await p.evaluate(()=>{const s=DDUI.state().S;s.phase='reward';s.rewards=[{kind:'card',id:'herb',vt:null}];DDUI._sync();DDUI.render()});
 await p.locator('[data-rew="0"]').click();assert.equal(await p.locator('.incoming-card').count(),1);assert.equal(await p.locator('[data-rep]').count(),6);
 const incoming=await p.locator('.incoming-card').innerText();assert.ok(incoming.includes('Lv.1'));assert.ok(incoming.length>30);
 await p.screenshot({path:path.join(OUT,label+'-replace.png'),fullPage:true});
 assert.deepEqual(errs,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 console.log('PASS',label,'D01-06 + coach alternate paths');await c.close();
}
(async()=>{for(const e of ['chromium','webkit']){const b=await pw[e].launch();try{for(const [w,h,l] of [[1280,720,'ko'],[1920,1080,'en'],[1024,576,'ko'],[390,844,'en']])await run(b,w,h,l)}finally{await b.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
