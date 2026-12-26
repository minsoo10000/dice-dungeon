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
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+server.address().port+'/dice-dungeon/?flat';
 for(const engine of ['chromium','webkit']){const b=await pw[engine].launch();try{await sideways(b,url);}finally{await b.close();}}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
