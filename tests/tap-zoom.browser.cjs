'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_ROOT||process.env.PLAYWRIGHT_MODULE||'playwright-core');
const dice=path.resolve(__dirname,'..');
const selected=['dice-dungeon'];
const engines=(process.env.ZOOM_ENGINES||'chromium,webkit').split(',');
const [width,height]=(process.env.ZOOM_VIEW||'390x844').split('x').map(Number);
const configs={
 'dice-dungeon':{start:'#playBtn',controls:['#muteBtn'],surface:'.dice',pause:'#menuBtn',fixed:['#muteBtn','#rerollBtn','#endBtn'],ordinary:['.cards']}
};
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
let server;
async function makeOrigin(){if(process.env.GAME_BASE)return process.env.GAME_BASE;server=http.createServer((q,r)=>{try{const u=new URL(q.url,'http://local');const root=dice;let name=u.pathname.replace(/^\/dice-dungeon(?=\/|$)/,'');if(!name)name='/';let f=path.resolve(root,'.'+name);if(f!==root&&!f.startsWith(root+path.sep))throw Error('path');if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');r.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');r.setHeader('Cache-Control','no-store');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+server.address().port;}
async function tap(page,cd,x,y){if(cd){await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else await page.touchscreen.tap(x,y);}
async function state(page){return page.evaluate(()=>({scale:visualViewport.scale,x:scrollX,y:scrollY,vw:visualViewport.width,vh:visualViewport.height,w:innerWidth,h:innerHeight,doc:document.documentElement.scrollWidth,mode:matchMedia('(display-mode: standalone)').matches}));}
function safePolicy(s){return s==='manipulation'||s==='none'||s!=='auto'&&/pan-|pinch-zoom/.test(s);}
function assertPolicy(chain,expected,label){A.ok(chain.length,label+' chain');if(expected==='none') A.equal(chain[0].action,'none',label+' actual hit policy');else if(expected==='manipulation')A.equal(chain[0].action,'manipulation',label+' actual hit policy');else A.ok(safePolicy(chain[0].action),label+' actual hit policy '+chain[0].action);}
async function inspectTarget(locator,scroll=false){await locator.waitFor({state:'visible'});if(scroll)await locator.scrollIntoViewIfNeeded();return locator.evaluate(e=>{
 const b=e.getBoundingClientRect();
 const choices=[];for(const yy of [.5,.25,.75])for(const xx of [.5,.25,.75])choices.push({x:b.x+b.width*xx,y:b.y+b.height*yy});
 const pt=choices.find(p=>p.x>1&&p.x<innerWidth-1&&p.y>1&&p.y<innerHeight-1&&e.contains(document.elementFromPoint(p.x,p.y)));
 if(!pt)throw Error('No actual hit point '+e.tagName+'#'+e.id+' rect '+JSON.stringify(b));
 const hit=document.elementFromPoint(pt.x,pt.y), chain=[];
 for(let n=hit;n;n=n.parentElement){const c=getComputedStyle(n);chain.push({tag:n.tagName,id:n.id||'',action:c.touchAction,overflow:[c.overflowX,c.overflowY].join('/'),scrollable:((['auto','scroll'].includes(c.overflowY)&&n.scrollHeight>n.clientHeight+2)||(['auto','scroll'].includes(c.overflowX)&&n.scrollWidth>n.clientWidth+2))});}
 return {...pt,chain,fullRect:{x:b.x,y:b.y,w:b.width,h:b.height},disabled:!!e.disabled,tag:e.tagName,id:e.id,coarse:matchMedia('(any-pointer: coarse)').matches};});
}
async function inspectFixed(page,selectors){const out={};for(const selector of selectors||[]){const loc=page.locator(selector);if(!await loc.count())continue;const arr=[];for(const l of await loc.all()){if(!await l.isVisible())continue;try{arr.push(await inspectTarget(l));}catch(e){arr.push({error:String(e)});}}out[selector]=arr;}return out;}
async function rapid(page,cd,locator,label,{expect='none',clicks=true,scroll=false,n=4,selector=null}={}){
 const point=await inspectTarget(locator,scroll);A.ok(!point.disabled,label+' not disabled');
 assertPolicy(point.chain,expect,label);
 await locator.evaluate((e,selector)=>{if(window.__zoomProbeOff)window.__zoomProbeOff();const counts={down:0,up:0,click:0,untrusted:0},types={pointerdown:'down',pointerup:'up',click:'click'};const f=ev=>{if(selector?!ev.target.closest?.(selector):!e.contains(ev.target))return;if(!ev.isTrusted){counts.untrusted++;return;}counts[types[ev.type]]++;};for(const v of Object.keys(types))document.addEventListener(v,f,true);window.__zoomProbe=counts;window.__zoomProbeOff=()=>{for(const v of Object.keys(types))document.removeEventListener(v,f,true);};},selector);
 const start=await state(page),steps=[];
 for(let i=0;i<n;i++){const hit=await locator.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),point);if(!hit)break;await tap(page,cd,point.x,point.y);await page.waitForTimeout(65);steps.push(await state(page));}
 await page.waitForTimeout(350);
 const counts=await page.evaluate(()=>{window.__zoomProbeOff?.();return window.__zoomProbe;}),end=await state(page),peak=Math.max(start.scale,end.scale,...steps.map(v=>v.scale));
 console.log(JSON.stringify({kind:'rapid',label,point,counts,steps:steps.length,start,end,peak}));
 {A.equal(steps.length,n,label+' all taps on same target');A.equal(counts.down,n,label+' no lost pointer press');A.equal(counts.untrusted,0,label+' no generated duplicate click');if(clicks)A.equal(counts.click,n,label+' no duplicate or dropped native click');A.ok(Math.abs(peak-start.scale)<.02,label+' no synthetic viewport scale change');A.equal(end.x,start.x,label+' no unexpected horizontal scroll');A.equal(end.y,start.y,label+' no unexpected vertical scroll');}
 return {point,counts,start,end,peak};
}
async function pinch(page,cd,label,sel='h1,h2,p,.logo,.tag'){
 if(!cd)return;
 const p=await page.evaluate(selector=>{for(const e of document.querySelectorAll(selector)){const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
 if(b.width>55&&b.height>8&&x>86&&x<innerWidth-86&&y>80&&y<innerHeight-90&&e.contains(document.elementFromPoint(x,y))&&['manipulation','auto'].includes(getComputedStyle(e).touchAction))return{x,y,action:getComputedStyle(e).touchAction};}return null;},sel);
 if(!p)throw Error(label+' no visible pinch-safe area');
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x-25,y:p.y,id:1},{x:p.x+25,y:p.y,id:2}]});
 for(let i=1;i<=12;i++){await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x-25-i*4,y:p.y,id:1},{x:p.x+25+i*4,y:p.y,id:2}]});await page.waitForTimeout(16);}
 await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(130);const zoomed=(await state(page)).scale;console.log(JSON.stringify({kind:'pinch',label,point:p,scale:zoomed}));A.ok(zoomed>1.1,label+' deliberate pinch remains available');await cd.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});await page.waitForTimeout(80);A.ok(Math.abs((await state(page)).scale-1)<.02,label+' reset test zoom');
}
async function visibleHeading(page){const list=page.locator('h1,h2,h3');for(const loc of await list.all()){if(!await loc.isVisible())continue;try{const x=await inspectTarget(loc);if(x.fullRect.w>10&&x.fullRect.h>5)return loc;}catch(e){}}throw Error('No visible hit-tested heading');}
async function stableHeading(page){const heading=await visibleHeading(page);await heading.evaluate(async e=>{let old=null,stable=0;for(let i=0;i<40;i++){await new Promise(requestAnimationFrame);const b=e.getBoundingClientRect(),v=[b.x,b.y,b.width,b.height];const hit=e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));stable=hit&&old&&v.every((n,j)=>Math.abs(n-old[j])<.5)?stable+1:0;if(stable>=3)return;old=v;}throw Error('modal heading did not settle to a visible hit target');});return heading;}
async function panelScroll(page,cd,label,extra=''){
 if(!cd)return;
 const q=await page.evaluate(extra=>{for(const e of document.querySelectorAll('dialog,[role="dialog"],.sheet,.panel,.cards,#panelBody'+extra)){const c=getComputedStyle(e),b=e.getBoundingClientRect();
 if(!['auto','scroll'].includes(c.overflowY)||e.scrollHeight-e.clientHeight<80||b.height<130)continue;
 const x=b.x+b.width*.5,y=Math.min(b.bottom-48,innerHeight-48);
 const n=document.elementFromPoint(x,y);if(!e.contains(n)||getComputedStyle(n).touchAction==='none'||y<70)continue;
 return{x,y,scroll:e.scrollTop,max:e.scrollHeight-e.clientHeight,id:e.id,tag:e.tagName,cls:e.className};}return null;},extra);
 if(!q){console.log(JSON.stringify({kind:'panel-scroll',label,available:false}));return;}
 // Avoid ambiguous CSS targets: identify the actual ancestor from the gesture origin.
 const start=await page.evaluate(({x,y})=>{let n=document.elementFromPoint(x,y);while(n){const c=getComputedStyle(n);if(['auto','scroll'].includes(c.overflowY)&&n.scrollHeight-n.clientHeight>=80){window.__scrollProbe=n;return n.scrollTop;}n=n.parentElement;}return null;},q);
 if(start===null)return;
 const up=start<q.max-45,sign=up?-1:1;
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:q.x,y:q.y,id:1}]});
 for(let i=1;i<=8;i++){await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:q.x,y:q.y+sign*i*8,id:1}]});await page.waitForTimeout(20);}
 await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(160);
 const end=await page.evaluate(()=>window.__scrollProbe?.scrollTop);console.log(JSON.stringify({kind:'panel-scroll',label,available:true,from:start,to:end,q}));A.ok(Math.abs(end-start)>5,label+' native modal scroll');
}
async function checkViewport(page,label){const v=await page.locator('meta[name="viewport"]').getAttribute('content');A.doesNotMatch(v,/user-scalable\s*=\s*(no|0)|maximum-scale/i,label+' pinch accessible viewport');const htmlAction=await page.evaluate(()=>getComputedStyle(document.documentElement).touchAction);console.log(JSON.stringify({kind:'viewport',label,viewport:v,htmlAction,state:await state(page)}));A.equal(htmlAction,'manipulation',label+' root policy');}
async function gameCheck(page,cd,base,id,name){const g=configs[id];await page.goto(base+'/dice-dungeon/');
 await page.locator(g.start).waitFor({state:'visible'});await checkViewport(page,name);await pinch(page,cd,name+' title','h1,h2,p,.logo,.tag');
  await page.locator(g.start).tap();
  await page.locator(g.surface).first().waitFor({state:'visible'});
 await page.waitForTimeout(150);
 for(const selector of g.controls||[])await rapid(page,cd,page.locator(selector),name+' '+selector,{selector,expect:'none'});
 const fixed=await inspectFixed(page,g.fixed);console.log(JSON.stringify({kind:'fixed-policy',name,fixed}));for(const [selector,arr] of Object.entries(fixed))for(const x of arr){A.ok(!x.error,name+' visible fixed target: '+selector+' '+(x.error||''));A.ok(!x.chain.some(a=>a.scrollable),name+' '+selector+' not in a scrollable region');assertPolicy(x.chain,'none',name+' '+selector);}
 A.equal(await page.locator('.cards').evaluate(e=>getComputedStyle(e).touchAction),'pan-y pinch-zoom',name+' card scroll and deliberate pinch');
 const ordinary=await inspectFixed(page,g.ordinary);console.log(JSON.stringify({kind:'ordinary-policy',name,ordinary}));for(const arr of Object.values(ordinary))for(const x of arr){if(x.error)continue;A.ok(x.chain[0].action!=='none',name+' ordinary controls/scroll preserved');}
 // Native rapid taps at real gameplay surface; do not require synthetic clicks from original pointer-down based games.
 const surf=page.locator(g.surface).first();await rapid(page,cd,surf,name+' surface',{expect:'safe',clicks:false,selector:g.surface});
 await page.locator(g.pause).tap();await page.waitForTimeout(350);const heading=await stableHeading(page);await rapid(page,cd,heading,name+' modal heading',{expect:'manipulation',clicks:false});await panelScroll(page,cd,name+' modal');
}
async function main(){const base=await makeOrigin(),out=[],bad=[];try{for(const engine of engines){const launch={headless:true};if(process.env[engine==='chromium'?'CHROME_PATH':'WEBKIT_PATH'])launch.executablePath=process.env[engine==='chromium'?'CHROME_PATH':'WEBKIT_PATH'];const b=await pw[engine].launch(launch);
 try{for(const id of selected){const ctx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:3,locale:'en-US',reducedMotion:'reduce',serviceWorkers:'block'}),name=engine+'/'+id;
 try{const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(14000);const cd=engine==='chromium'?await ctx.newCDPSession(page):null;
 await gameCheck(page,cd,base,id,name);
 A.deepEqual(errors,[],name+' page errors');out.push(name);console.log('PASS '+name);}
 catch(e){bad.push({name,error:e.stack||String(e)});console.error('FAIL '+name+' '+e.stack);}
 finally{await ctx.close();}}}
 finally{await b.close();}}}
 finally{if(server)await new Promise(r=>server.close(r));console.log(JSON.stringify({pass:out,fail:bad}));}
 if(bad.length)process.exitCode=1;}
main().catch(e=>{console.error(e);process.exitCode=1});