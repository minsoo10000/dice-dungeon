// Synthetic retained 3-3 checkpoint, real page controls and rendered geometry. This is not a physical-iPhone or natural late-game play claim.
'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'..');require('../src/engine');const D=global.DD;
const s=D.newChain({seed:117777,hero:'gambler',routes:1,balance:2,tactics:1});s.stage.id='3-3';s.stage.i=0;s.floor=7;
Object.assign(s.e,{id:'golem',name:D.ENEMIES.golem.name,hp:229,maxHp:229,block:10,intent:{t:'atk',v:32},elite:false,boss:false,step:1});
s.relics=['sixth','loaded','chalice','shell','plate'];s.dice=[6,3,2,5,1,1].map(v=>({v,lock:false,used:false,seal:false}));
s.cards=[['gamble',2],['blade',1],['aegis',1],['rewind',2,'sturdy'],['leech',2],['hammer',2,'keen']].map(([id,lv,vt])=>({id,lv,used:false,...(vt?{vt}:{})}));
Object.assign(s.p,{hp:50,maxHp:50,block:0});s.events=[];const saved=D.serialize(s);
const server=http.createServer((q,r)=>{const f=path.resolve(root,new URL(q.url,'http://x').pathname.replace(/^\//,'')||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return r.writeHead(404).end();r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html;charset=utf-8':'application/octet-stream');r.end(fs.readFileSync(f))});
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));try{
for(const [engine,mode] of [['chromium','flat'],['webkit','flat'],['chromium','webgl']]){
const b=await pw[engine].launch(engine==='chromium'?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}:{});
try{const c=await b.newContext({viewport:{width:375,height:812},hasTouch:true,isMobile:true,locale:'en-US',reducedMotion:'reduce',serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(saved=>{localStorage.setItem('diceDungeon.map',saved);const v=new EventTarget();Object.assign(v,{height:620,scale:1,offsetTop:0});Object.defineProperty(window,'visualViewport',{configurable:true,value:v})},saved);
await p.goto('http://127.0.0.1:'+server.address().port+'/index.html?'+(mode==='flat'?'flat':'3d=1'));
if(mode==='webgl')await p.waitForFunction(()=>window.DD3?.on,null,{timeout:60000});await p.locator('#playBtn').click();await p.waitForFunction(()=>DDUI.state().mode==='play'&&!DDUI.state().busy);
const unchanged=await p.evaluate(()=>DD.serialize(DDUI.state().S));
for(const height of [620,685,730,767,770,768,765,780,620]){
const frames0=mode==='webgl'?await p.evaluate(()=>DD3.stage.frames):0;
await p.evaluate(h=>{visualViewport.height=h;visualViewport.dispatchEvent(new Event('resize'))},height);
await p.waitForFunction(h=>parseInt(document.documentElement.style.getPropertyValue('--battle-visible-height'),10)===h,height);await p.waitForTimeout(400);
// the 3D camera is refitted in the next animation frame after a size change; measure only after two new frames were drawn
if(mode==='webgl')await p.waitForFunction(f=>DD3.stage.frames>=f+2,frames0+1,{timeout:20000});
const m=await p.evaluate(mode=>{
 const rect=q=>document.querySelector(q).getBoundingClientRect().toJSON(),stage=rect('#stage'),name=rect('#ename'),hp=rect('#ehp'),intent=rect('#intent');let actor;
 if(mode==='flat')actor=rect('#foe .model-mesh');
 else{
  if(!DD3.on)throw new Error('WebGL unexpectedly off');
  const st=DD3.stage,cv=st.canvas.getBoundingClientRect(),T=G3D.T,mat=new T.Matrix4(),point=new T.Vector3(),body=[];
  st.scene.updateMatrixWorld(true);st.camera.updateMatrixWorld(true);
  // fighter() places the actual foe body at z=.05. Project its rendered vertices, not a hidden DOM placeholder.
  st.scene.traverse(n=>{if(!n.isInstancedMesh)return;const pos=n.geometry.getAttribute('position');for(let i=0;i<n.count;i++){n.getMatrixAt(i,mat);if(Math.abs(mat.elements[14]-.05)>.0001)continue;let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(let j=0;j<pos.count;j++){point.fromBufferAttribute(pos,j).applyMatrix4(mat).applyMatrix4(n.matrixWorld).project(st.camera);const x=cv.x+(point.x+1)*cv.width/2,y=cv.y+(1-point.y)*cv.height/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
   body.push({left,right,top,bottom,width:right-left,height:bottom-top});
  }});if(body.length!==1)throw new Error('Expected one rendered foe body, got '+body.length);actor=body[0];
 }
 const end=rect('#endBtn'),reroll=rect('#rerollBtn');return{stage,name,hp,intent,actor,end,reroll,overflow:document.documentElement.scrollWidth>innerWidth};
},mode);
if(process.env.EVIDENCE_DIR){fs.mkdirSync(process.env.EVIDENCE_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,'container-'+engine+'-'+mode+'-'+height+'.png')});}
const overlap=(a,b)=>a.right>b.left+1&&a.left<b.right-1&&a.bottom>b.top+1&&a.top<b.bottom-1;
A.ok(m.actor.width>10&&m.actor.height>10,JSON.stringify(m));A.ok(!overlap(m.actor,m.name)&&!overlap(m.actor,m.hp)&&!overlap(m.actor,m.intent),'rendered foe must not cover labels '+engine+' '+mode+' '+height+' '+JSON.stringify(m));
A.ok(m.actor.top>=m.stage.top-1&&m.actor.bottom<=m.stage.bottom+1,'mesh inside actual stage');
A.ok(m.end.bottom<=height+1&&m.reroll.bottom<=height+1&&!m.overflow,'controls fit visible viewport');
A.equal(await p.evaluate(()=>DD.serialize(DDUI.state().S)),unchanged,'viewport changes are read-only');
console.log('PASS actual-stage '+engine+' '+mode+' visual '+height+' stage '+m.stage.height);
}A.deepEqual(errors,[]);await c.close();
}finally{await b.close()}
}}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});

