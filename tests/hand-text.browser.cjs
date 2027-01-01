'use strict';
// Every card with every trait says its whole effect in a hand of six, the buttons under the hand stand whole, and a fresh sheet opens at its first line.
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const PW=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const server=http.createServer((q,r)=>{if(!/^\/(\?|$)/.test(q.url))return r.writeHead(404).end();r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(__dirname,'../index.html')));});
const late=[];
(async()=>{try{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
for(const engine of ['chromium','webkit']){const b=await PW[engine].launch({headless:true});try{
for(const [w,h,locale] of [[390,664,'ko-KR'],[390,664,'en-US'],[375,553,'ko-KR'],[360,560,'en-US'],[844,340,'ko-KR'],[844,340,'en-US'],[844,390,'ko-KR'],[844,390,'en-US'],[1440,800,'ko-KR'],[1280,640,'en-US'],[907,510,'en-US'],[690,760,'ko-KR'],[810,1010,'ko-KR'],[820,1106,'en-US']]){const c=await b.newContext({viewport:{width:w,height:h},locale,reducedMotion:'reduce'});try{
const p=await c.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/?flat');
for(const [open,close] of [['#helpBtn','#closeHelp'],['#codexBtn','#closeCodex'],['#achBtn','#closeAch']]){await p.locator(open).click();await p.waitForTimeout(80);A.equal(await p.locator('#ov .sheet').evaluate(e=>e.scrollTop),0,open+' opens at its title');A.ok((await p.locator('#ov .sheet h2').first().boundingBox()).y>=0,open+' title on the screen');await p.locator(close).click();}
await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S?.phase==='turn'&&!DDUI.state().busy);
if(w>=600)A.deepEqual(await p.evaluate(()=>{const b=document.querySelector('#cards').getBoundingClientRect().bottom+1.5;return [...document.querySelectorAll('#cards>.card')].map(e=>Math.round(e.getBoundingClientRect().bottom-b)).filter(d=>d>0);}),[],engine+' '+w+'x'+h+' '+locale+': the opening hand stands whole');
const cut=await p.evaluate(()=>{const s=DDUI.state().S,all=[],bad=[],V=Object.keys(DD.VARIANTS);
// where the letters and the little dice of a line really are: its box runs on to the edge of the card, where the level may stand
const drawn=x=>{const out=[...x.querySelectorAll('.mini')].flatMap(m=>[...m.getClientRects()]),w=document.createTreeWalker(x,NodeFilter.SHOW_TEXT),g=document.createRange();for(let t;(t=w.nextNode());){if(!t.nodeValue.trim())continue;g.selectNodeContents(t);out.push(...g.getClientRects());}return out.filter(r=>r.width>2);};
for(const id in DD.CARDS){all.push({id,lv:3},{id,lv:4});for(const vt of V)all.push({id,lv:2,vt});}
while(all.length%6)all.push(all[0]);
for(let i=0;i<all.length;i+=6){s.cards=all.slice(i,i+6).map(c=>({...c,used:false}));DDUI.render();const box=document.querySelector('#cards').getBoundingClientRect();
document.querySelectorAll('#cards>.card').forEach((e,k)=>{let m=0;const L=e.querySelector('.nm .lv')?.getBoundingClientRect();if(L?.width)for(const x of e.querySelectorAll('.cd,.ds,.vd'))for(const r of drawn(x))if(Math.min(r.right,L.right)-Math.max(r.left,L.left)>1&&Math.min(r.bottom,L.bottom)-Math.max(r.top,L.top)>2)bad.push(s.cards[k].id+' level dots over its words');e.querySelectorAll('.nm,.cd,.ds,.vd').forEach(x=>{m=Math.max(m,x.getBoundingClientRect().bottom);});const over=m-Math.min(e.getBoundingClientRect().bottom,box.bottom);if(over>2.5)bad.push(s.cards[k].id+'/'+(s.cards[k].vt||'-')+' '+Math.round(over));});}
if(innerWidth>=600&&document.documentElement.scrollHeight>innerHeight+2)bad.push('the table is '+(document.documentElement.scrollHeight-innerHeight)+'px taller than the window');scrollTo(0,0);for(const id of ['rerollBtn','endBtn']){const r=document.getElementById(id).getBoundingClientRect();if(!r.height||r.bottom>innerHeight+1)bad.push(id+' hangs below the window by '+Math.round(r.bottom-innerHeight));}   // half of End turn was cut on an upright tablet (round 12)
return bad;});
const at=engine+' '+w+'x'+h+' '+locale;if(cut.length)late.push(at+': '+cut.join(', '));console.log((cut.length?'FAIL ':'PASS ')+at);
}finally{await c.close();}}
}finally{await b.close();}}
A.deepEqual(late,[],'words under the edge of a card, or a button below the window');
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
