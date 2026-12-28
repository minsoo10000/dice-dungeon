'use strict';
// An in-progress placement must never be committed against a reflowed board.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const flatPicture=require('./webkit-flat.cjs');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core'),root=path.resolve(__dirname,'..'),baseline=process.env.TEST_BASELINE;
const old=baseline?cp.execFileSync('git',['show',baseline+':index.html'],{cwd:root,maxBuffer:5e6}):null;
const server=http.createServer((q,r)=>{try{let n=new URL(q.url,'http://fixture').pathname;let base=root,rel=n.replace(/^\/dice-dungeon\//,'');if(n.startsWith('/games/')&&process.env.HUB_ROOT){base=path.resolve(process.env.HUB_ROOT);rel=n.slice(1);}if(!rel||rel.endsWith('/'))rel+='index.html';const f=path.resolve(base,rel);if(!f.startsWith(base+path.sep))return r.writeHead(404).end();r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');r.end(old&&base===root&&rel==='index.html'?old:fs.readFileSync(f));}catch{r.writeHead(404).end();}});
const state=p=>p.evaluate(()=>({sel:DDUI.state().sel,raw:DD.serialize(DDUI.state().S),inp:DDUI.state().S.inp}));
const saves=p=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
// The resize redraws the cards, on WebKit sometimes a while later, so a card can be replaced between finding and measuring it: measure again.
const box=async(p,sel)=>{for(let i=0;;i++){const r=await p.locator(sel).boundingBox();if(r||i>=50)return r;await p.waitForTimeout(100);}};
async function lane(b,en,w,h){const c=await b.newContext({viewport:{width:w,height:h},serviceWorkers:'block',...(en==='webkit'?{reducedMotion:'reduce'}:{})/* WebKit: see webkit-flat.cjs on crashes with motion on */});if(en==='webkit')await flatPicture(c); // see webkit-flat.cjs
const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 const local='http://127.0.0.1:'+server.address().port,origin=process.env.HUB_ROOT?'https://minsoo10000.github.io':local;
 // Optional local staging at the real origin exercises the unchanged Game Box link.
 if(process.env.HUB_ROOT)await p.route('https://minsoo10000.github.io/**',async route=>{const u=new URL(route.request().url());await route.fulfill({response:await route.fetch({url:local+u.pathname+u.search})});});
 if(process.env.HUB_ROOT){await p.goto(origin+'/games/');const link=p.locator('a[href="/dice-dungeon/"]:visible').first();await link.click();}else await p.goto(origin+'/dice-dungeon/');
 await p.waitForFunction(()=>window.DDUI&&document.querySelector('#playBtn'));await p.locator('#playBtn').click();if(await p.locator('[data-boon="0"]').count())await p.locator('[data-boon="0"]').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);if(await p.locator('#coachSkip').isVisible())await p.locator('#coachSkip').click();
 // The run's seed is random: about 1 in 100 first placements defeats the foe, and the run would resume at the reward, not in the fight. Take one that leaves it standing.
 const pair=await p.evaluate(()=>{const s=DDUI.state().S;for(let i=0;i<s.dice.length;i++)for(let k=0;k<s.cards.length;k++)if(DD.canPlace(s,i,k)){const t=DD.restore(DD.serialize(s));DD.place(t,i,k);if(t.phase==='turn')return[i,k];}});A.ok(pair);
 const die='#dice [data-die="'+pair[0]+'"]',card='#cards [data-card="'+pair[1]+'"]';
 // A real trusted primary mouse gesture is held across an actual viewport change.
 const before=await state(p),raw=await saves(p),d=await p.locator(die).boundingBox(),k=await p.locator(card).boundingBox();
 await p.mouse.move(d.x+d.width/2,d.y+d.height/2);await p.mouse.down();await p.mouse.move(k.x+k.width/2,k.y+k.height/2,{steps:5});A.equal(await p.locator('.die.ghost').count(),1);
 await p.setViewportSize({width:h,height:w});await p.waitForTimeout(200);
 const next=await box(p,card);await p.mouse.move(next.x+next.width/2,next.y+next.height/2);await p.mouse.up();await p.waitForFunction(()=>!DDUI.state().busy);
 const after=await state(p);if(baseline){A.notEqual(after.inp,before.inp,'baseline must reproduce a placement without a new gesture');console.log('REPRO',en,w,before.inp,after.inp);return;}
 A.deepEqual(after,before,'resizing cancels the old drag, including selection');A.deepEqual(await saves(p),raw,'cancelled reflow cannot write a checkpoint');A.equal(await p.locator('.die.ghost,.card.hover').count(),0);
 // A fresh drag still spends exactly the intended die/card once.
 await p.locator(die).waitFor();await p.locator(card).waitFor();const a=await box(p,die),z=await box(p,card);A.ok(a&&z,'die and card visible after the resize '+JSON.stringify({a,z}));await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(z.x+z.width/2,z.y+z.height/2,{steps:5});await p.mouse.up();await p.waitForFunction(()=>!DDUI.state().busy);
 const placed=await state(p);A.equal((placed.inp.slice(before.inp.length).match(/P/g)||[]).length,1);A.equal(await p.locator('.die.ghost,.card.hover').count(),0);await p.reload();await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);A.deepEqual(JSON.parse((await state(p)).raw),JSON.parse(placed.raw),'same battle resumes');A.deepEqual(errors,[]);console.log('PASS',en,w,'resize cancel, fresh placement, checkpoint');
}finally{await c.close();}}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const en of ['chromium','webkit']){const b=await pw[en].launch({headless:true});try{for(const[w,h]of[[390,844],[1280,800]])await lane(b,en,w,h);}finally{await b.close();}}}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
