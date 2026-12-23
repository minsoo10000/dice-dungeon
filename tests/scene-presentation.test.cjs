'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/dungeon3d.js'),'utf8');
const body=src.slice(src.indexOf('  function presentScene(bg) {'),src.indexOf('  function step(now) {'));
let count=0;
for(const dpr of [1,2,3]){
 const calls=[],S={canvas:{width:390*dpr,height:330*dpr}},ctx={clearRect(...a){calls.push(['clear',...a]);},drawImage(...a){calls.push(['copy',...a]);}},picture={style:{},attrs:{},getContext(k){A.equal(k,'2d');return ctx;},setAttribute(k,v){this.attrs[k]=v;}};
 let creates=0;const doc={createElement(k){A.equal(k,'canvas');creates++;return picture;}};
 const run=Function('doc','S', 'var scenePicture=null,sceneContext=null;'+body+';return presentScene;')(doc,S);
 const bg={appendChild(c){c.parentNode=this;}};
 const saved=JSON.stringify(S);run(bg);A.equal(creates,1);A.equal(picture.width,390*dpr);A.equal(picture.height,330*dpr);A.equal(picture.attrs['aria-hidden'],'true');A.match(picture.style.cssText,/pointer-events:none/);A.deepEqual(calls.map(c=>c[0]),['clear','copy']);A.equal(calls[1][1],S.canvas);A.equal(JSON.stringify(S),saved);count++;
 const old=picture;calls.length=0;run(bg);A.equal(creates,1);A.equal(picture,old);A.deepEqual(calls.map(c=>c[0]),['clear','copy']);count++;
 const title={appendChild(c){c.parentNode=this;}};S.canvas.width=1280*dpr;S.canvas.height=300*dpr;run(title);A.equal(picture.parentNode,title);A.equal(picture.width,1280*dpr);A.equal(picture.height,300*dpr);count++;
 A.equal(JSON.stringify(S),JSON.stringify({canvas:{width:1280*dpr,height:300*dpr}}));A.ok(!/DDUI|localStorage|\.time\s*=|serialize|setItem/.test(body));count++;
}
A.match(src,/S\.end\(dt\);\s*if \(D3\.on\) presentScene\(bg\);/);A.match(src,/if \(scenePicture\) scenePicture\.remove\(\)/);count+=2;
console.log('PASS scene presentation',count,'DPR, reuse, reparent, exact backing size, ordered copy, input transparency, rendering-only and loss cleanup');

const tail=src.slice(src.indexOf('    S.end(dt);'),src.indexOf('  // ------------------------------------------------------------ the dice on the tray'));
for(const active of [false,true]){const D3={on:true};let copies=0;const S={end(){D3.on=active;}};Function('S','D3','presentScene','dt','bg',tail.slice(0,tail.lastIndexOf('  }')))(S,D3,()=>copies++,0,{});A.equal(copies,active?1:0,'synchronous pace/off cannot reattach picture');}
console.log('PASS synchronous end()->off() fallback never presents stale GPU frame');
