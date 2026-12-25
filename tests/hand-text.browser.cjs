'use strict';
// Every card with every trait says its whole effect in a hand of six, and a fresh sheet opens at its first line.
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const PW=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const server=http.createServer((q,r)=>{if(!/^\/(\?|$)/.test(q.url))return r.writeHead(404).end();r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(__dirname,'../index.html')));});
(async()=>{try{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
for(const engine of ['chromium','webkit']){const b=await PW[engine].launch({headless:true});try{
for(const [w,h,locale] of [[390,664,'ko-KR'],[390,664,'en-US'],[375,553,'ko-KR'],[844,340,'ko-KR'],[844,340,'en-US'],[1440,800,'ko-KR']]){const c=await b.newContext({viewport:{width:w,height:h},locale,reducedMotion:'reduce'});try{
const p=await c.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/?flat');
for(const [open,close] of [['#helpBtn','#closeHelp'],['#codexBtn','#closeCodex'],['#achBtn','#closeAch']]){await p.locator(open).click();await p.waitForTimeout(80);A.equal(await p.locator('#ov .sheet').evaluate(e=>e.scrollTop),0,open+' opens at its title');A.ok((await p.locator('#ov .sheet h2').first().boundingBox()).y>=0,open+' title on the screen');await p.locator(close).click();}
await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S?.phase==='turn'&&!DDUI.state().busy);
const cut=await p.evaluate(()=>{const s=DDUI.state().S,all=[],bad=[],V=Object.keys(DD.VARIANTS);
for(const id in DD.CARDS){all.push({id,lv:3});for(const vt of V)all.push({id,lv:2,vt});}
while(all.length%6)all.push(all[0]);
for(let i=0;i<all.length;i+=6){s.cards=all.slice(i,i+6).map(c=>({...c,used:false}));DDUI.render();const box=document.querySelector('#cards').getBoundingClientRect();
document.querySelectorAll('#cards>.card').forEach((e,k)=>{let m=0;e.querySelectorAll('.nm,.cd,.ds,.vd').forEach(x=>{m=Math.max(m,x.getBoundingClientRect().bottom);});const over=m-Math.min(e.getBoundingClientRect().bottom,box.bottom);if(over>6)bad.push(s.cards[k].id+'/'+(s.cards[k].vt||'-')+' '+Math.round(over));});}
return bad;});
A.deepEqual(cut,[],engine+' '+w+'x'+h+' '+locale+': words under the edge of a card');
console.log('PASS '+engine+' '+w+'x'+h+' '+locale);
}finally{await c.close();}}
}finally{await b.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
