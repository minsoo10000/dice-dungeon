'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'..'),out=process.env.EVIDENCE_DIR||path.join(root,'evidence-cg');fs.mkdirSync(out,{recursive:true});
async function run(browser,width,height,lang){
 const ctx=await browser.newContext({viewport:{width,height},locale:lang,hasTouch:width<500,serviceWorkers:'block'}),p=await ctx.newPage();
 await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.resolve(root,u.pathname.replace(/^\/dice-dungeon\//,'')||'index.html');return u.hostname==='minsoo10000.github.io'&&f.startsWith(root+path.sep)&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
 const errs=[];p.on('pageerror',e=>errs.push(String(e)));const start=Date.now();await p.goto('https://minsoo10000.github.io/dice-dungeon/');
 const title=await p.locator('#playBtn').innerText();assert.ok(title.includes(lang==='ko'?'연계':'Chain'),title);
 await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);await p.locator('#coachSkip').click();
 await p.waitForFunction(()=>!document.getElementById('endBtn').disabled);const ready=Date.now()-start;
 const forecast=p.locator('#turnForecast');assert.equal(await forecast.isVisible(),true);const before=await p.evaluate(()=>DD.serialize(DDUI.state().S));
 const text=await forecast.innerText();assert.ok(text.includes('HP'));assert.equal(await p.evaluate(()=>DD.serialize(DDUI.state().S)),before);
 const pick=await p.evaluate(()=>{const s=DDUI.state().S;for(let di=0;di<s.dice.length;di++)for(let ci=0;ci<s.cards.length;ci++)if(DD.canPlace(s,di,ci))return {di,ci};});
 assert.ok(pick);await p.locator(`[data-die="${pick.di}"]`).click();await p.locator(`[data-card="${pick.ci}"]`).click();
 await p.waitForFunction(()=>!DDUI.state().busy);const acted=Date.now()-start;
 if(await p.evaluate(()=>DDUI.state().S.phase==='turn')){
  assert.equal(await forecast.isVisible(),true);const s=await p.evaluate(()=>{const s=DDUI.state().S;return {p:DD.previewEndTurn(s),hp:s.p.hp}});assert.ok((await forecast.innerText()).includes(String(s.p.hp)));
 }
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 const label=browser.browserType().name()+'-'+width+'-'+lang;await p.screenshot({path:path.join(out,label+'-first-action.png'),fullPage:true});
 console.log('PASS',JSON.stringify({label,scriptedReadyMs:ready,scriptedFirstEffectMs:acted,initialForecast:text,errors:errs}));assert.deepEqual(errs,[]);await ctx.close();
}
async function iframeRun(browser){
 const ctx=await browser.newContext({viewport:{width:1366,height:900},locale:'en',serviceWorkers:'block'}),outer=await ctx.newPage();
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='preview.invalid')return r.fulfill({contentType:'text/html',body:'<iframe title="Game" style="width:1216px;height:684px;border:0" src="https://minsoo10000.github.io/dice-dungeon/"></iframe>'});const f=path.resolve(root,u.pathname.replace(/^\/dice-dungeon\//,'')||'index.html');return u.hostname==='minsoo10000.github.io'&&f.startsWith(root+path.sep)&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
 await outer.goto('https://preview.invalid/');await outer.frameLocator('iframe').locator('#playBtn').waitFor();const p=outer.frames().find(f=>f.url().includes('/dice-dungeon/'));
 assert.equal(await p.locator('#hubLink').count(),0,'portal has no portfolio outbound navigation');await p.locator('#playBtn').click();await p.waitForFunction(()=>!DDUI.state().busy);await p.locator('#coachSkip').click();
 assert.equal(await p.locator('#turnForecast').isVisible(),true);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await outer.screenshot({path:path.join(out,browser.browserType().name()+'-iframe.png')});console.log('PASS',browser.browserType().name(),'real cross-origin 1216x684 iframe, no outbound link, forecast visible');await ctx.close();
}
(async()=>{for(const e of ['chromium','webkit']){const b=await pw[e].launch();try{for(const [w,h,l] of [[1216,684,'en'],[390,844,'ko'],[320,568,'en']])await run(b,w,h,l);await iframeRun(b)}finally{await b.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
