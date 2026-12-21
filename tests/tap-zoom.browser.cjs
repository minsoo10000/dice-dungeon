'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_ROOT||process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'..');
const configs=[{id:'dice-dungeon',pause:'#menuBtn',start:'#playBtn',control:'#muteBtn',surface:'.dice'}];
let server;
async function tap(page,cd,x,y){
 if(cd){await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else await page.touchscreen.tap(x,y);
}
async function pinch(page,cd,point){
 const x=point.x,y=point.y;
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-25,y,id:1},{x:x+25,y,id:2}]});
 for(let n=1;n<=12;n++){await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-25-n*4,y,id:1},{x:x+25+n*4,y,id:2}]});await page.waitForTimeout(16)}
 await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(100);
}
async function run(){
 let base=process.env.GAME_BASE;
 if(!base){server=http.createServer((q,r)=>{try{const u=new URL(q.url,'http://local'),f0=path.resolve(root,'.'+u.pathname.replace(/^\/dice-dungeon/,''));if(f0!==root&&!f0.startsWith(root+path.sep))throw 0;let f=f0;if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json'}[path.extname(f)]||'application/octet-stream'));r.end(fs.readFileSync(f))}catch{r.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;}
 let count=0;
 for(const engine of ['chromium','webkit']){const browser=await pw[engine].launch();try{for(const game of configs){const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-US',reducedMotion:'reduce',serviceWorkers:'block'});try{const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 await page.goto(base+'/dice-dungeon/');await page.locator(game.start).waitFor();
 A.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).touchAction),'manipulation',game.id);
 A.doesNotMatch(await page.locator('meta[name="viewport"]').getAttribute('content'),/user-scalable\s*=\s*(no|0)|maximum-scale/i);
 const cd=engine==='chromium'?await ctx.newCDPSession(page):null;
 if(cd){const point=await page.evaluate(()=>{for(const e of document.querySelectorAll('h1,h2,p,.logo,.tag')){const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;if(b.width>40&&b.height>8&&x>80&&x<innerWidth-80&&y>80&&y<innerHeight-100&&e.contains(document.elementFromPoint(x,y)))return{x,y}}return null});A.ok(point,game.id+': visible non-canvas text for pinch');await pinch(page,cd,point);A.ok(await page.evaluate(()=>visualViewport.scale)>1.1,game.id+': intentional pinch zoom remains available');await cd.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});await page.waitForTimeout(50);}
 await page.locator(game.start).click();await page.locator(game.control).waitFor();await page.waitForTimeout(150);
 const size=await page.locator(game.control).boundingBox();A.ok(size&&size.width>0,game.id);const at={x:size.x+size.width/2,y:size.y+size.height/2};
 await page.evaluate(selector=>{window.__tapCount=0;document.addEventListener('click',e=>{if(e.target.closest(selector))window.__tapCount++},{capture:true});},game.control);
 await tap(page,cd,at.x,at.y);await page.waitForTimeout(75);await tap(page,cd,at.x,at.y);await page.waitForTimeout(250);
 A.equal(await page.evaluate(()=>window.__tapCount),2,game.id+': both taps reach the control, no debounce');A.equal(await page.evaluate(()=>visualViewport.scale),1,game.id+': double tap does not zoom');
 const surface=await page.locator(game.surface).boundingBox();A.ok(surface);const sx=surface.x+surface.width*.5,sy=surface.y+surface.height*.4;await tap(page,cd,sx,sy);await page.waitForTimeout(75);await tap(page,cd,sx,sy);await page.waitForTimeout(120);A.equal(await page.evaluate(()=>visualViewport.scale),1,game.id+': active playfield double tap');
 await page.locator(game.pause).click();
 const heading=await page.evaluate(()=>{for(const e of document.querySelectorAll('h1,h2,h3')){const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;if(b.width>10&&b.height>5&&x>0&&x<innerWidth&&y>0&&y<innerHeight&&e.contains(document.elementFromPoint(x,y)))return{x,y,action:getComputedStyle(e).touchAction}}return null});A.ok(heading,game.id+': open panel heading');A.equal(heading.action,'manipulation',game.id+': nested panel text policy');await tap(page,cd,heading.x,heading.y);await page.waitForTimeout(75);await tap(page,cd,heading.x,heading.y);await page.waitForTimeout(100);A.equal(await page.evaluate(()=>visualViewport.scale),1,game.id+': nested panel double tap');
 A.deepEqual(errors,[],game.id);count++;console.log('PASS '+engine+' '+game.id+' doubletap, both clicks, playfield'+(cd?', deliberate pinch':''));
 }finally{await ctx.close()}}}finally{await browser.close()}}
 console.log('PASS tap zoom browser total '+count);
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server?.close());
