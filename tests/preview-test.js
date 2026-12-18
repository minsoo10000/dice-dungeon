'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ctx = { console, Math }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '../src/engine.js'), 'utf8'), ctx);
const D = ctx.DD;
let checked = 0;
for (const card of Object.keys(D.CARDS)) for (let face = 1; face <= 6; face++) for (const last of [null, face, face - 1, 6]) {
  const s = D.newRun(8101 + face, { boon: false });
  s.cards = [{ id: card, lv: 2, used: false }]; s.dice = [{v: face, used:false, seal:false, lock:true}]; s.lastV = last;
  s.e.hp = s.e.maxHp = 100000; s.e.block = 7; s.p.hp -= 10; s.p.charge = 3;
  const before = D.serialize(s), events = JSON.stringify(s.events), rng = s.rng.state();
  const preview = D.previewPlacement(s, 0, 0);
  assert.equal(D.serialize(s), before); assert.equal(JSON.stringify(s.events), events); assert.equal(s.rng.state(), rng);
  if (!D.canPlace(s, 0, 0)) { assert.equal(preview, null); continue; }
  assert(preview && !preview.conditional, card);
  const clone = D.restore(before); assert(D.place(clone, 0, 0));
  assert.equal(preview.damage, s.e.hp - clone.e.hp, card + ' damage');
  assert.equal(preview.block, clone.p.block - s.p.block, card + ' block');
  assert.equal(preview.chain, clone.chain, card + ' chain');
  assert.equal(preview.lethal, false); checked++;
}
{
  const s = D.newRun(99, { boon:false }); s.dice[0].v=6; s.cards[0]={id:'bomb',lv:3,used:false}; s.e.hp=1;
  const before=D.serialize(s), p=D.previewPlacement(s,0,0); assert(p.lethal && p.damage===1 && !p.conditional); assert.equal(D.serialize(s),before);
  for(const change of [()=>s.dice[0].used=true,()=>{s.dice[0].used=false;s.dice[0].seal=true;},()=>{s.dice[0].seal=false;s.cards[0].used=true;}]){change();assert.equal(D.previewPlacement(s,0,0),null);}
  assert.equal(D.previewPlacement(s,-1,0),null);assert.equal(D.previewPlacement(s,0,99),null);
}
// First-placement adventure hand and relic/variant power use the same mechanics as a real placement.
{
  const s=D.newChain({seed:190,hero:'wanderer',first:true,season:'wi'});
  s.e.hp=s.e.maxHp=100000; s.cards[0].vt='keen'; s.relics.push('comet','whet');
  const before=D.serialize(s);const p=D.previewPlacement(s,0,0);const clone=D.restore(before);
  assert(p && !p.conditional);assert(D.place(clone,0,0));
  assert.equal(p.damage,s.e.hp-clone.e.hp);assert.equal(D.serialize(s),before);
  assert.equal(s.firstPlaced,false);assert.equal(s.rng.state(),D.restore(before).rng.state());
}
console.log('PASS preview matrix '+checked+' legal placements, illegal/used/sealed and lethal no-loot checks');
