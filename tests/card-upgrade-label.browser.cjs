'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const PW=require(process.env.PLAYWRIGHT_PATH||'playwright-core');
const server=http.createServer((q,r)=>{if(q.url!=='/')return r.writeHead(404).end();r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(__dirname,'../index.html')));});
(async()=>{try{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
for(const engine of ['chromium','webkit']){const b=await PW[engine].launch({headless:true});try{
for(const locale of ['ko-KR','en-US']){const c=await b.newContext({viewport:{width:390,height:844},locale,reducedMotion:'reduce'});try{
const p=await c.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/');
await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().S?.phase==='turn'&&!DDUI.state().busy);
const unchanged=locale==='en-US'?/base effect unchanged/:/카드 자체 효과 그대로/;
const prepare=async(balance,onlyLeech=false)=>p.evaluate(({balance,onlyLeech})=>{const s=DDUI.state().S;s.stage.balance=balance;s.cards=(onlyLeech?['leech']:['coin','gamble','blade','order','leech','shield']).map(id=>({id,lv:2,used:false}));s.phase='rest';DDUI._sync();},{balance,onlyLeech});
A.equal(await p.evaluate(()=>DDUI.state().S.stage.balance),2);
for(const balance of [1,2]){
await prepare(balance);await p.locator('[data-rest="1"]').click();const cards=p.locator('[data-rep]');A.equal(await cards.count(),balance===1?6:5);
A.match(await cards.nth(1).innerText(),/\+3/);
const leech=p.locator(balance===1?'[data-rep="4"]':'[data-x="4"]');
A.match(await leech.innerText(),unchanged);A.equal(await leech.isEnabled(),balance===1);
A.doesNotMatch(await cards.nth(0).innerText(),unchanged);
if(process.env.EVIDENCE_DIR)await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,engine+'-'+locale+'-b'+balance+'.png')});
await cards.nth(1).click();A.equal(await p.evaluate(()=>DDUI.state().S.cards[1].lv),3);
}
await prepare(2,true);A.ok(await p.locator('[data-rest="1"]').isDisabled());A.ok(await p.locator('[data-rest="0"]').isEnabled());
console.log('PASS '+engine+' '+locale+' legacy six eligible cards, b2 Leech disabled with explanation, High Roller bonus and level gain, no-alternative rest disabled');
}finally{await c.close();}}
}finally{await b.close();}}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
