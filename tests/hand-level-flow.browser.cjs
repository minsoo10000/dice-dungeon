'use strict';
// Synthetic save only. Level markers must reserve space in five-card hands as well as six-card hands.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_MODULE||process.env.PLAYWRIGHT_PATH||'playwright-core');
const server=http.createServer((q,r)=>{r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(__dirname,'../index.html')));});
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));try{
for(const name of ['chromium','webkit']){const b=await pw[name].launch();try{
for(const [width,height] of [[320,568],[360,560],[390,664],[844,340],[1440,800]])for(const locale of ['ko-KR','en-US']){
 const c=await b.newContext({viewport:{width,height},locale,reducedMotion:'reduce',serviceWorkers:'block'});try{const p=await c.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/?flat');await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S?.phase==='turn'&&!DDUI.state().busy);
 const result=await p.evaluate(()=>{const out=[],s=DDUI.state().S,ids=['hammer','strike','shield','heal','leech','focus'].filter(id=>DD.CARDS[id]);while(ids.length<6)ids.push(Object.keys(DD.CARDS)[ids.length]);for(const count of [3,5,6]){s.cards=ids.slice(0,count).map((id,i)=>({id,lv:i%2?4:3,used:false}));DDUI.render();for(const e of document.querySelectorAll('#cards>.card')){const level=e.querySelector('.nm .lv'),r=level.getBoundingClientRect();const levelStyle=getComputedStyle(level);if(!r.width||!r.height||levelStyle.visibility==='hidden'||levelStyle.display==='none')out.push(count+' missing level');for(const line of e.querySelectorAll('.cd,.ds,.vd')){const walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT),range=document.createRange();let n;while((n=walker.nextNode())){if(!n.nodeValue.trim())continue;range.selectNodeContents(n);for(const t of range.getClientRects())if(Math.min(t.right,r.right)-Math.max(t.left,r.left)>1&&Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top)>2)out.push(count+' level covers words');}for(const die of line.querySelectorAll('.mini')){const t=die.getBoundingClientRect();if(Math.min(t.right,r.right)-Math.max(t.left,r.left)>1&&Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top)>2)out.push(count+' level covers die');}}
 const box=e.getBoundingClientRect();if(r.top<box.top-1||r.bottom>box.bottom+1)out.push(count+' level outside card');}}return out;});A.deepEqual(result,[],name+' '+width+'x'+height+' '+locale);console.log('PASS',name,width,height,locale,'3/5/6-card visible levels');
 }finally{await c.close();}}
}finally{await b.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
