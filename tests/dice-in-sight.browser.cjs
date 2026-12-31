'use strict';
// No button and no label ever lies on a die: "place the rest for me" used to cover the last two dice on a phone held sideways.
// Also: the title shows hero and foe whole there, and the boss's banner never names a number of its own.
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const PW=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const server=http.createServer((q,r)=>{if(!/^\/(\?|$)/.test(q.url))return r.writeHead(404).end();r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(__dirname,'../index.html')));});
(async()=>{try{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
for(const engine of (process.env.BROWSERS||'chromium,webkit').split(',')){const b=await PW[engine].launch({headless:true});try{
for(const [w,h,locale] of [[844,340,'ko-KR'],[844,340,'en-US'],[740,360,'en-US'],[390,664,'ko-KR'],[390,664,'en-US'],[375,553,'ko-KR'],[1440,800,'ko-KR']]){const at=engine+' '+w+'x'+h+' '+locale,c=await b.newContext({viewport:{width:w,height:h},locale,reducedMotion:'reduce'});try{
const p=await c.newPage();// on the site itself the title also carries the way back to the game box: same page, asked for under the site's own name
if(h<430){const q=await c.newPage();await q.route('**/*',r=>r.request().url().includes('/dice-dungeon/?')?r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')}):r.abort());await q.goto('http://minsoo10000.github.io/dice-dungeon/?flat');
const m=await q.evaluate(()=>{const R=(e,text)=>{let o=document.querySelector(e);if(text){const g=document.createRange();g.selectNodeContents(o);o=g;}const r=o.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round);};return {back:R('.gamebox-back'),scene:R('.title .scene'),words:R('.title .logo h1',true),tag:R('.title .logo>*',true),last:R('#setBtn'),play:R('#playBtn'),page:document.documentElement.scrollHeight};}),at2=at+' on the site '+JSON.stringify(m),apart=(a,b)=>a[2]<=b[0]||b[2]<=a[0]||a[3]<=b[1]||b[3]<=a[1];
A.ok(m.back[2]-m.back[0]>=43&&m.back[3]-m.back[1]>=43,at2);A.ok(m.scene[1]>=0&&m.scene[3]<=h+1,at2);A.ok(m.last[3]<=h+1,at2);A.ok(m.page<=h+1,at2+' the page itself does not scroll');for(const k of ['words','tag','play'])A.ok(apart(m.back,m[k]),at2+' '+k);await q.close();}
await p.goto('http://127.0.0.1:'+server.address().port+'/?flat');
if(h<430){const s=await p.locator('.title .scene').boundingBox();A.ok(s.y>=0&&s.y+s.height<=h+1,at+': the title picture is whole '+JSON.stringify(s));const f=await p.locator('.title .foot a').boundingBox(),g=await p.locator('#setBtn').boundingBox();A.ok(f.y+f.height<=h+1&&f.x>=g.x+g.width-1,at+': the privacy line is whole, beside the last door '+JSON.stringify([f,g]));}
for(const [door,what,most] of [['#mapBtn','.chsel b',56],['#achBtn','#closeAch',90]]){await p.locator(door).click();const r=await p.locator(what).boundingBox();A.ok(r.height<=most&&r.y+r.height<=h+1,at+': '+what+' '+JSON.stringify(r));await p.reload();}
await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S?.phase==='turn'&&!DDUI.state().busy);
await p.waitForTimeout(1200);if(await p.locator('#coachSkip').isVisible())await p.locator('#coachSkip').click();
for(const [what,relics,sel] of [['fresh',0,-1],['a die in hand',0,2],['five relics',5,-1],['five relics, a die in hand',5,2]]){
await p.evaluate(([n,k])=>{const s=DDUI.state().S;s.relics=Object.keys(DD.RELICS).slice(0,n);DDUI.render();if(k>=0)DDUI.selectDie(k);},[relics,sel]);await p.waitForTimeout(350);
const bad=await p.evaluate(()=>{const R=e=>e.getBoundingClientRect(),vis=e=>e.getClientRects().length&&R(e).width>2,dice=[...document.querySelectorAll('#dice .die')].map(R),tray=R(document.querySelector('.tray')),out=[];
for(const e of document.querySelectorAll('.die-controls button,.handb.on')){if(!vis(e))continue;const r=R(e);if(r.right>tray.right+1||r.bottom>tray.bottom+1)out.push(e.id+' leaves the felt');dice.forEach((d,i)=>{const x=Math.min(r.right,d.right)-Math.max(r.left,d.left),y=Math.min(r.bottom,d.bottom)-Math.max(r.top,d.top);if(x>1&&y>3)out.push((e.id||e.className)+' lies on die '+(i+1)+' by '+Math.round(x)+'x'+Math.round(y));});}
dice.forEach((d,i)=>{if(d.right>tray.right+1||d.bottom>tray.bottom+1)out.push('die '+(i+1)+' leaves the felt');});return out;});
A.deepEqual(bad,[],at+', '+what);}
// round 15: in a hand of six the die a card asks for never lies on the card's words, the arena's line runs behind the health bars, and two words over one fighter stand apart
const lap=await p.evaluate(()=>{const s=DDUI.state().S,keep=JSON.stringify(s.cards),ids=['order','blade','shield','herb','mirror','rewind'].filter(k=>DD.CARDS[k]);for(const k of Object.keys(DD.CARDS))if(ids.length<6&&!ids.includes(k))ids.push(k);s.cards=ids.map(id=>({id,lv:1,used:false}));s.relics=[];DDUI.render();
const box=o=>{const g=document.createRange();g.selectNodeContents(o);return [...g.getClientRects()].filter(r=>r.width>1&&r.height>1);},hit=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>a.height*.35,out=[];
for(const c of document.querySelectorAll('#app>.cards>.card')){const cd=c.querySelector('.cd'),q=[...cd.querySelectorAll('.mini')].map(e=>e.getBoundingClientRect()).concat([...cd.querySelectorAll('em')].flatMap(box));for(const k of ['.nm','.ds']){const e=c.querySelector(k);if(e&&e.getClientRects().length)for(const r of box(e))if(q.some(d=>hit(r,d))){out.push(c.innerText.replace(/\s+/g,' ').slice(0,40)+' '+k);break;}}}
const z=e=>+getComputedStyle(document.querySelector(e)).zIndex;if(z('.stage .table-frame')>=z('.stage .plates'))out.push('the line of the arena lies on the health bars');
s.cards=JSON.parse(keep);DDUI.render();return out;});
A.deepEqual(lap,[],at+': a hand of six');
const say=await p.evaluate(()=>{const s=DDUI.state().S;s.e.intent={t:'block',v:32,tactic:'shield'};DDUI.render();const e=document.querySelector('.boss-tactic');return e?e.textContent:null;});
if(say!=null)A.doesNotMatch(say,/\d/,at+': the banner leaves the number to the badge');
console.log('PASS '+at);
}finally{await c.close();}}
// the windows between a phone and a desk: the way in, the whole first hand and the way on stand in one window without scrolling
for(const [w,h,locale] of [[640,300,'ko-KR'],[640,300,'en-US'],[667,331,'ko-KR'],[690,760,'ko-KR'],[690,760,'en-US'],[768,954,'ko-KR'],[768,954,'en-US'],[820,1106,'ko-KR'],[1180,746,'en-US'],[1920,1080,'en-US']]){const at=engine+' '+w+'x'+h+' '+locale,c=await b.newContext({viewport:{width:w,height:h},locale,reducedMotion:'reduce'});try{
const p=await c.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/?flat');const whole=async(...q)=>p.evaluate(q=>q.flatMap(s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length).map(e=>[s,e.getBoundingClientRect()])).filter(([,r])=>r.top<-1||r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1).map(([s,r])=>s+' '+[r.left,r.top,r.right,r.bottom].map(Math.round)),q);
A.deepEqual(await whole('#playBtn','.title .scene'),[],at+' title');const sc=await p.locator('.title .scene').boundingBox();A.ok(sc.height>=Math.min(200,h*.6)&&sc.width>=200,at+' the title picture is a picture '+JSON.stringify(sc));await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S?.phase==='turn'&&!DDUI.state().busy);await p.waitForTimeout(1200);if(await p.locator('#coachSkip').isVisible())await p.locator('#coachSkip').click();await p.waitForTimeout(300);
A.deepEqual(await whole('#dice .die','#app>.cards>.card','#app>.actions button'),[],at+' first hand');
// Safari and Chrome disagree about dvh inside a zoomed element: an iPad once had a quarter of its window empty under a squashed fight
const gap=await p.evaluate(()=>[innerHeight-document.querySelector('#app>.actions').getBoundingClientRect().bottom,document.getElementById('stage').getBoundingClientRect().height]);A.ok(gap[0]<=40,at+' no empty floor under the way on '+gap);A.ok(gap[1]>=100,at+' the fight is a picture, not a strip '+gap);
const d=await p.evaluate(()=>{const s=document.getElementById('stage').getBoundingClientRect(),f=document.getElementById('foe').getBoundingClientRect();return {stage:[s.left,s.right,s.top,s.bottom],foe:[f.left,f.right,f.top,f.bottom]};});A.ok(d.foe[0]>=d.stage[0]-1&&d.foe[1]<=d.stage[1]+1&&d.foe[3]<=d.stage[3]+1,at+' the foe stands in the room '+JSON.stringify(d));// round 18: six cards and a die in hand on an upright tablet left the fight a thin strip and pushed "end turn" under the edge
if(w>=760&&h>w){await p.evaluate(()=>{const s=DDUI.state().S,ids=Object.keys(DD.CARDS).slice(0,6);s.cards=ids.map(id=>({id,lv:1,used:false}));DDUI.render();DDUI.selectDie(0);});await p.waitForTimeout(350);
A.deepEqual(await whole('#dice .die','#app>.actions button'),[],at+' six cards and a die in hand');const st=await p.locator('#stage').boundingBox();A.ok(st.height>=170,at+' six cards leave the fighters their room '+JSON.stringify(st));}
console.log('PASS '+at);
}finally{await c.close();}}
}finally{await b.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
