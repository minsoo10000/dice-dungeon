'use strict';
// Exercise the shipped DOM handlers, with controlled interleavings, not a duplicate input implementation.
const A = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const src = fs.readFileSync(require('node:path').join(__dirname, '../src/ui.js'), 'utf8');
const code = src.slice(src.indexOf('  let drag = null;'), src.indexOf("  document.addEventListener('click', ev => {", src.indexOf('  let drag = null;')));
A.ok(code.includes('ownsDicePointer') && /function renderOverlay\(\)\s*{\s*cancelDiceDrag\(\)/.test(src));
let count = 0;
function fixture() {
  const dh = {}, wh = {}, hovers = [], dice = [];
  function die(i) { return dice[i] || (dice[i] = { dataset: { die: String(i) }, closest: q => q === '[data-die]' ? die(i) : null,
    cloneNode() { return { classList: { add() {}, remove() {} }, style: {}, remove() { c.ghostRemoved++; } }; } }); }
  const card = { dataset: { card: '1' }, closest: q => q === '[data-card]' ? card : null, classList: { add() { hovers.push(card); }, remove() { c.hoverRemoved++; } } };
  const c = { S: { dice: [{ used: false }, { used: false }], inp: '', turn: 1 }, sel: -1, mode: 'play', isBusy: false, overlay: false,
    chosen: [], placed: [], ghostRemoved: 0, hoverRemoved: 0, under: card, document: { hidden: false,
      body: { appendChild() {} }, addEventListener(n, f) { dh[n] = f; }, querySelectorAll() { return hovers; }, elementFromPoint() { return c.under; } },
    window: { addEventListener(n, f) { wh[n] = f; } }, busy() { return c.isBusy; }, ov: { classList: { contains() { return c.overlay; } } },
    selectDie(i) { c.chosen.push(i); c.sel = i; }, placeOn(i) { c.placed.push(i); c.S.inp += 'P'; },
    updateDice() {}, updateCards() {}, updateHint() {}, Math };
  vm.createContext(c); vm.runInContext(code, c);
  const ev = (props = {}) => ({ pointerId: 7, isPrimary: true, button: 0, buttons: 1, pointerType: 'touch', clientX: 20, clientY: 20, target: die(0), ...props });
  return { c, die, ev, down(p) { dh.pointerdown(ev(p)); }, move(p) { wh.pointermove(ev({ clientX: 60, ...p })); }, up(p) { wh.pointerup(ev(p)); },
    cancel(p) { wh.pointercancel(ev(p)); }, blur() { wh.blur(); }, hidden() { c.document.hidden = true; dh.visibilitychange(); },
    active() { return vm.runInContext('!!drag', c); } };
}
function check(name, f) { f(); count++; }
for (const button of [1, 2, 3, 4, 5]) check('ignore button ' + button, () => { const x = fixture(); x.down({ button }); x.up({ button }); A.deepEqual(x.c.chosen, []); A.equal(x.active(), false); });
check('non-primary cannot start', () => { const x = fixture(); x.down({ isPrimary: false }); x.up(); A.equal(x.active(), false); A.deepEqual(x.c.chosen, []); });
check('primary tap remains', () => { const x = fixture(); x.down(); x.up(); A.deepEqual(x.c.chosen, [0]); A.equal(x.active(), false); });
check('secondary down cannot replace ownership', () => { const x = fixture(); x.down(); x.down({ pointerId: 8, isPrimary: false, target: x.die(1) }); x.up({ pointerId: 8, isPrimary: false }); A.deepEqual(x.c.chosen, []); A.equal(x.active(), true); x.up(); A.deepEqual(x.c.chosen, [0]); });
check('unrelated primary id cannot finish', () => { const x = fixture(); x.down(); x.up({ pointerId: 9 }); A.equal(x.active(), true); x.up(); A.deepEqual(x.c.chosen, [0]); });
check('secondary move cannot begin drag', () => { const x = fixture(); x.down(); x.move({ pointerId: 8, isPrimary: false }); A.equal(x.c.sel, -1); x.up(); A.deepEqual(x.c.chosen, [0]); });
check('secondary cancel cannot cancel owner', () => { const x = fixture(); x.down(); x.cancel({ pointerId: 8 }); A.equal(x.active(), true); x.up(); A.deepEqual(x.c.chosen, [0]); });
check('owner drag commits exactly once', () => { const x = fixture(); x.down(); x.move(); x.up({ clientX: 60 }); x.up({ clientX: 60 }); A.deepEqual(x.c.placed, [1]); A.equal(x.c.ghostRemoved, 1); A.ok(x.c.hoverRemoved > 0); });
for (const moved of [false, true]) check('newer selection cancels stale pointer ' + moved, () => { const x = fixture(); x.down(); if (moved) x.move(); x.c.sel = 1; x.up(); A.equal(x.active(), false); A.equal(x.c.sel, 1); A.deepEqual(x.c.placed, []); A.deepEqual(x.c.chosen, []); A.equal(x.c.S.inp, ''); });
for (const action of ['cancel', 'blur', 'hidden']) check('cancel cleanup ' + action, () => { const x = fixture(); x.c.sel = 1; x.down(); x.move(); A.equal(x.c.sel, 0); x[action](); x.up(); A.equal(x.active(), false); A.equal(x.c.sel, 1); A.equal(x.c.ghostRemoved, 1); A.ok(x.c.hoverRemoved > 0); A.deepEqual(x.c.placed, []); A.equal(x.c.S.inp, ''); });
for (const change of [c => { c.overlay = true; }, c => { c.isBusy = true; }, c => { c.mode = 'reward'; }, c => { c.S = { ...c.S }; }, c => { c.S.inp = 'R'; }]) check('invalidated drag cannot act', () => { const x = fixture(); x.down(); x.move(); change(x.c); x.up(); A.equal(x.active(), false); A.deepEqual(x.c.placed, []); A.equal(x.c.ghostRemoved, 1); });
check('released mouse detected on return', () => { const x = fixture(); x.down({ pointerType: 'mouse' }); x.move({ pointerType: 'mouse', buttons: 0 }); x.up(); A.equal(x.active(), false); A.deepEqual(x.c.chosen, []); });
check('wrong-button release cancels owner', () => { const x = fixture(); x.down(); x.move(); x.up({ button: 2 }); A.deepEqual(x.c.placed, []); A.equal(x.c.ghostRemoved, 1); });
for (const p of ['overlay', 'isBusy']) check('cannot start while ' + p, () => { const x = fixture(); x.c[p] = true; x.down(); A.equal(x.active(), false); });
check('used die cannot start', () => { const x = fixture(); x.c.S.dice[0].used = true; x.down(); A.equal(x.active(), false); });
console.log('PASS ' + count + ' shipped pointer ownership, button, cancellation, state and modal guards');
