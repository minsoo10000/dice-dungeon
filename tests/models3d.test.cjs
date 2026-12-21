'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'src/models3d.js'),'utf8'),c=vm.createContext({});vm.runInContext(source+';globalThis.M=DICE_MODELS3D;',c);const M=c.M;
A.equal(M.names.length,22);const enemies=['slime','rat','bat','archer','knight','toad','shroom','bandit','wolf','golem','wisp','spider','guard','snake','crystal','mimic','lord','witch'];A.ok(enemies.every(k=>M.names.includes(k)));
const unique=new Set();let maxFaces=0;
const heroes=['hero','guardian','gambler','alchemist'];
const detailed=['gambler','golem','hero','witch','lord'];
for(const id of M.names){const model=M.build(id);A.ok(model.faces.length>20&&model.faces.length<3700,id+' bounded model');maxFaces=Math.max(maxFaces,model.faces.length);const all=model.faces.flatMap(f=>f.v);for(const v of all)A.ok(v.length===3&&v.every(Number.isFinite),id+' xyz vertices');A.ok(Math.max(...all.map(v=>v[2]))-Math.min(...all.map(v=>v[2]))>10,id+' real volumetric depth');const svg=M.render(id);A.match(svg,/data-model3d=/);A.match(svg,/<polygon /);A.match(svg,new RegExp('data-model-forward="'+(heroes.includes(id)?1:-1)+'"'),id+' faces across the duel');A.ok(svg.length<220000,id+' compact cached SVG budget');if(detailed.includes(id))A.ok(model.faces.length>= (id==='golem'?1300:2800),id+' modeled surface detail');A.doesNotMatch(svg,/NaN|Infinity|<image|<foreignObject|<script|href=/);A.equal(M.render(id),svg,id+' cached deterministic output');A.notEqual(M.render(id,-.8),M.render(id,.8),id+' camera projection changes real faces');unique.add(svg);const points=[...svg.matchAll(/points="([^"]+)"/g)].flatMap(q=>q[1].split(' ').map(t=>t.split(',').map(Number)));for(const[x,y]of points)A.ok(x>=-1&&x<=121&&y>=-1&&y<=121,id+' mesh fits viewbox: '+x+','+y);}
A.equal(unique.size,22);A.equal(M.render('bad'),M.render('slime'));A.doesNotMatch(source,/Math\.random|Date\.|localStorage|sessionStorage|requestAnimationFrame|fetch\(/,'pure presentation, no simulation/RNG/storage/network');
const art=fs.readFileSync(path.join(root,'src/art.js'),'utf8');A.ok(art.includes('DICE_MODELS3D.render(id)'));A.ok(!art.includes('hr-c'),'old drawn characters replaced, not shaded');
console.log('PASS original 22 closed xyz character meshes, alternate-camera projection, bounded faces '+maxFaces+', deterministic cached presentation');
for(const id of ['sconce','portal','plinth']){
  const p=M.propMesh(id,1);
  const vertices=p.faces.flatMap(f=>f.v);
  A.ok(p.faces.length>=20&&p.faces.length<250,id+' bounded scene mesh');
  A.ok(vertices.every(v=>v.length===3&&v.every(Number.isFinite)));
  A.ok(Math.max(...vertices.map(v=>v[2]))-Math.min(...vertices.map(v=>v[2]))>=15,id+' genuine depth');
  A.match(M.roomProp(id),new RegExp('data-room-model="'+id+'"'));
  A.notEqual(M.roomProp(id,1,1),M.roomProp(id,1,-1));
}
A.notEqual(M.roomProp('portal',1),M.roomProp('portal',4));
A.notEqual(M.roomProp('plinth',1),M.roomProp('plinth',4));
console.log('PASS original door, sconce and plinth xyz meshes, bounds, chapter stone palette and perspective');
