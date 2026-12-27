'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{const f=path.resolve(root,new URL(q.url,'http://local').pathname.replace(/^\/dice-dungeon\//,'')||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.writeHead(404).end();r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
// a phone on its side: the weekly Start button and all three blessings are in the window at once (round 8 of fresh eyes)
async function sideways(b,url){
 for(const locale of ['ko-KR','en-US']){
  const ctx=await b.newContext({viewport:{width:844,height:340},locale,timezoneId:'UTC',serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage();p.setDefaultTimeout(10000);await p.goto(url);
  const inside=s=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>{const r=e.getBoundingClientRect(),h=e.closest('.sheet').getBoundingClientRect();return r.height>0&&r.top>=h.top-1&&r.bottom<=h.bottom+1&&r.bottom<=innerHeight+1;}).length,s);
  await p.locator('#weekBtn').click();await p.waitForTimeout(400);A.equal(await inside('#weekPlay,#weekClose'),2,'weekly start button in view, '+locale);A.equal(await inside('.sheet.week .mut'),1,'weekly rule in view, '+locale);
  await p.locator('#weekPlay').click();await p.locator('[data-boon]').first().waitFor();await p.waitForTimeout(400);A.equal(await inside('[data-boon]'),3,'three blessings in view, '+locale);await ctx.close();
 }
 console.log('PASS',b.browserType().name(),'sideways: weekly start and three blessings in one window');
}
// a die in hand: the cards it can go to keep their upper line, and both health bars stand on one line beside a badge (round 14)
async function dieInHand(b,url){
 for(const [width,height] of [[844,340],[390,664],[375,553],[907,510],[1440,800]]){
  const ctx=await b.newContext({viewport:{width,height},locale:'en-US',timezoneId:'UTC',serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage(),at=width+'x'+height;p.setDefaultTimeout(10000);await p.goto(url);
  await p.evaluate(()=>localStorage.setItem('diceDungeon.v1',JSON.stringify({schema:7,runs:6,stages:{'1-1':7},hero:'wanderer',muted:true,tut:true})));await p.reload();await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S&&!DDUI.state().busy);await p.waitForTimeout(600);
  await p.evaluate(()=>{const S=DDUI.state().S;DDUI.selectDie(DD.suggest(S).di);});await p.locator('.cards .card.ok').first().waitFor();await p.waitForTimeout(300);
  A.deepEqual(await p.evaluate(()=>{const box=document.querySelector('#app>.cards'),b=box.getBoundingClientRect(),clip=/auto|scroll|hidden/.test(getComputedStyle(box).overflowY);return clip?[...box.querySelectorAll('.card.ok')].filter(e=>e.getBoundingClientRect().top<b.top-.5).map(e=>e.innerText.split('\n')[0]):[];}),[],'upper line of the cards, '+at);
  A.ok(await p.evaluate(()=>{const n=document.getElementById('ename');n.innerHTML='<span class="tier">Elite</span>'+n.textContent;return Math.abs(document.getElementById('php').getBoundingClientRect().top-document.getElementById('ehp').getBoundingClientRect().top)<.6;}),'health bars on one line, '+at);
  await ctx.close();
 }
 console.log('PASS',b.browserType().name(),'a die in hand: whole cards, level health bars');
}
// the way in for somebody coming back, and the first lesson: nothing is pushed out of the window or lies on what it speaks of (round 9)
async function wayIn(b,url){
 const cut=p=>p.evaluate(()=>[...document.querySelectorAll('#playBtn,.tgrid button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.bottom>innerHeight+1||r.top<-1);}).map(e=>e.id));
 // these sizes are for the title alone, one language each: the lesson is looked at in the others
 const titleOnly={'390x844':['ko-KR'],'375x553':['en-US'],'360x560':['ko-KR'],'412x730':['en-US'],'500x640':['ko-KR'],'690x760':['ko-KR'],'820x1106':['en-US'],'907x510':['ko-KR']};
 for(const [width,height] of [[844,340],[390,664],[390,844],[375,553],[360,560],[412,730],[500,640],[690,760],[820,1106],[907,510],[1366,650],[1280,720],[1440,800],[1920,950]])for(const locale of titleOnly[width+'x'+height]||['ko-KR','en-US']){
  const ctx=await b.newContext({viewport:{width,height},locale,timezoneId:'UTC',serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage(),at=width+'x'+height+' '+locale;p.setDefaultTimeout(10000);await p.goto(url);await p.waitForTimeout(400);
  A.deepEqual(await cut(p),[],'first visit: every door of the menu, '+at);
  await p.evaluate(()=>localStorage.setItem('diceDungeon.v1',JSON.stringify({schema:7,best:4,wins:1,runs:6,stages:{'1-1':7,'1-2':3},chainBest:14,chainRuns:6,runes:220,upg:{atk:3},heroXp:{wanderer:300},hero:'wanderer',muted:true,tut:true})));await p.reload();
  await p.locator('.gbgift button').waitFor();await p.waitForTimeout(400);A.deepEqual(await cut(p),[],'a present waits: every door of the menu, '+at);
  // a run to go on with as well, and the way back to the game box as on the site
  {await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S);await p.waitForTimeout(600);await p.reload();await p.locator('.checkpoint').waitFor({state:'attached'});await p.locator('.gbgift button').waitFor();
   await p.evaluate(()=>{if(!document.querySelector('.gamebox-back-row'))document.querySelector('.title').insertAdjacentHTML('afterbegin','<div class="gamebox-back-row"><a class="gamebox-back" href="#"><span>Game Box</span></a></div>');});await p.waitForTimeout(400);A.deepEqual(await cut(p),[],'a run and a present: every door of the menu, '+at);
   A.equal(await p.evaluate(()=>{const g=document.createRange();g.selectNodeContents(document.querySelector('.logo h1'));const a=document.querySelector('.gamebox-back').getBoundingClientRect(),c=g.getBoundingClientRect();return a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1;}),false,'the way back lies beside the name, '+at);
   // the name never lies on the hero's face: the upper half of the figure stays clear of the letters (round 13)
   A.equal(await p.evaluate(()=>{const g=document.createRange();g.selectNodeContents(document.querySelector('.logo h1'));const a=g.getBoundingClientRect(),h=document.querySelector('.heroT').getBoundingClientRect();return a.left<h.right-h.width*.25&&h.left+h.width*.25<a.right&&a.bottom>h.top+h.height*.22;}),false,"the name stays clear of the hero's face, "+at);}
  await p.locator('.gbgift button').click();await p.waitForTimeout(400);A.deepEqual(await cut(p),[],'the present is taken: every door of the menu, '+at);
  if(titleOnly[width+'x'+height]){await ctx.close();continue;}
  await p.evaluate(()=>localStorage.clear());await p.reload();await p.locator('#playBtn').click();await p.locator('#coach').waitFor();await p.waitForTimeout(500);
  if(height===340)A.equal(await p.evaluate(()=>{const a=document.getElementById('coach').getBoundingClientRect(),c=document.getElementById('intent').getBoundingClientRect();return a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1;}),false,"the first lesson lies beside the foe's plan, "+at);
  await ctx.close();
 }
 console.log('PASS',b.browserType().name(),'the menu and the first lesson stand in one window');
}
// the map says what a stage asks for and lets you start, upgrade and leave without scrolling; the first lesson never lies on the foe's plan; the title's die covers no words (round 10)
async function mapAndLesson(b,url){
 const meet=`(a,b)=>{a=document.querySelector(a).getBoundingClientRect();b=document.querySelector(b).getBoundingClientRect();return a.width>0&&b.width>0&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;}`;
 const whole=()=>{const h=document.querySelector('.sheet.smap').getBoundingClientRect();return ['#stPlay','#mapClose','.snode.sel'].filter(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),at=y=>{const x=document.elementFromPoint(r.left+r.width/2,y);return !!x&&e.contains(x);};return !r.height||r.bottom>h.bottom+1||r.bottom>innerHeight+1||!at(r.top+r.height/2)||s==='#stPlay'&&!at(r.bottom-4);});};
 // every place on the map stands in its frame with its three stars, and none lies on another (round 11)
 const places=()=>{const f=document.querySelector('.sfield').getBoundingClientRect(),n=[...document.querySelectorAll('.snode')].map(e=>({id:e.dataset.stage,c:e.getBoundingClientRect(),s:(e.querySelector('.stars')||e).getBoundingClientRect()})),out=[];for(const a of n){if(a.c.top<f.top-1||Math.max(a.c.bottom,a.s.bottom)>f.bottom+1||a.c.left<f.left-1||a.c.right>f.right+1)out.push('cut '+a.id);for(const b of n)if(a.id<b.id){const d=Math.hypot(a.c.x+a.c.width/2-b.c.x-b.c.width/2,a.c.y+a.c.height/2-b.c.y-b.c.height/2);if(d<(a.c.width+b.c.width)/2-2)out.push(a.id+' on '+b.id);}}return out;};
 for(const [width,height] of [[375,553],[390,664],[390,844],[844,340],[907,510],[820,1106],[1440,800]])for(const locale of ['ko-KR','en-US']){
  const ctx=await b.newContext({viewport:{width,height},locale,timezoneId:'UTC',serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage(),at=width+'x'+height+' '+locale;p.setDefaultTimeout(10000);await p.goto(url);await p.waitForTimeout(400);
  A.equal(await p.evaluate(`(${meet})('.bigdie','.logo h1')`),false,'the die lies beside the name, '+at);
  await p.locator('#mapBtn').click();await p.waitForTimeout(500);
  A.deepEqual(await p.evaluate(whole),[],'start and close stand whole on the map, '+at);A.deepEqual(await p.evaluate(places),[],'every place on the map stands apart, '+at);
  await p.locator('#mapClose').click();await p.locator('#playBtn').click();await p.locator('#coach').waitFor();await p.waitForTimeout(500);
  if(width>600)A.equal(await p.evaluate(`(${meet})('#coach','#intent')`),false,"the first lesson lies beside the foe's plan, "+at);
  // somebody well on the way: a longer chapter name, three fights and a chosen stage high on the map
  const late=await b.newContext({viewport:{width,height},locale,timezoneId:'UTC',serviceWorkers:'block',reducedMotion:'reduce'}),q=await late.newPage();q.setDefaultTimeout(10000);
  await q.addInitScript(()=>localStorage.setItem('diceDungeon.v1',JSON.stringify({schema:7,runs:6,chainBest:14,chainRuns:6,runes:220,upg:{atk:3},heroXp:{wanderer:300},stages:{'1-1':7,'1-2':3,'1-3':1},hero:'wanderer',muted:true,tut:true})));
  await q.goto(url);await q.waitForTimeout(400);await q.locator('#mapBtn').click();await q.waitForTimeout(500);A.deepEqual(await q.evaluate(whole),[],'start and close stand whole on a later map, '+at);A.deepEqual(await q.evaluate(places),[],'every place on a later map stands apart, '+at);await late.close();
  await ctx.close();
 }
 console.log('PASS',b.browserType().name(),'the map, the first lesson and the title die');
}
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+server.address().port+'/dice-dungeon/?flat';
 for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{await sideways(b,url);await dieInHand(b,url);await wayIn(b,url);await mapAndLesson(b,url);}finally{await b.close();}}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
