/* Checks src/i18n-data.js (English game data) against src/engine.js (Korean game data).
 *   node tools/i18n-data-check.js
 * - every id / key of each engine table has an English entry, and English has no key the engine lacks
 * - every English string and function output is non-empty and holds no Hangul
 *   (card desc for Lv.1-6, traits for n 1-20, upgrade text for L 0-50, goals for v 1-30, ...)
 * - each English text carries the same numbers as the Korean text it replaces (order may differ)
 * - src/i18n.js, given the Korean text, comes out with those numbers as well
 * - every event option list has as many entries as the engine's, and every event result the engine
 *   can produce (played on many seeds and states) reads back into English through misc.eventResult
 * - every non-ASCII character is already in the font subset (fonts/bhs-chars.txt)
 * Exits 1 on any problem. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..');
const ctx = { Math, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/engine.js'), 'utf8'), ctx, { filename: 'engine.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/i18n-data.js'), 'utf8'), ctx, { filename: 'i18n-data.js' });
const DD = ctx.DD, EN = ctx.DD_EN;
// the words a player really gets go through the translator, so its numbers are held against the intended English too ("+2 rerolls" once came out as "+1 reroll")
for (const f of ['i18n-ui.js', 'i18n.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), ctx, { filename: f });
ctx.I18N.lang = 'en';

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
const FONT = new Set([...fs.readFileSync(path.join(ROOT, 'fonts/bhs-chars.txt'), 'utf8')]);
const problems = [];
let checked = 0;
const bad = msg => problems.push(msg);
// cond.low / cond.high read as ranges ('1–3', '4–6'): the font subset has no ≤ / ≥, and a range says the same thing
const NUM_EXEMPT = new Set(['cond.low', 'cond.high']);
const nums = s => (String(s).match(/\d+(?:\.\d+)?/g) || []).sort().join(',');
// one English text: non-empty, no Hangul, glyphs in the font, and (when the Korean is given) the same numbers
function text(where, en, ko) {
  checked++;
  if (typeof en !== 'string' || !en.trim()) return bad(`${where}: empty or not a string (${JSON.stringify(en)})`);
  if (HANGUL.test(en)) bad(`${where}: Hangul left in "${en}"`);
  const miss = [...en].filter(c => c.codePointAt(0) > 127 && !FONT.has(c));
  if (miss.length) bad(`${where}: characters not in the font subset: ${[...new Set(miss)].join('')} in "${en}"`);
  if (ko !== undefined && !NUM_EXEMPT.has(where) && nums(ko) !== nums(en)) bad(`${where}: numbers differ, ko "${ko}" [${nums(ko)}] vs en "${en}" [${nums(en)}]`);
  if (ko !== undefined && HANGUL.test(ko)) { const t = ctx.I18N.t(ko); if (HANGUL.test(t) || nums(t) !== nums(en)) bad(`${where}: the player reads "${t}" for "${en}"`); }
}
function sameKeys(where, ko, en) {
  if (!en || typeof en !== 'object') return bad(`${where}: missing`);
  const k = Object.keys(ko), e = Object.keys(en);
  k.filter(x => !e.includes(x)).forEach(x => bad(`${where}.${x}: no English entry`));
  e.filter(x => !k.includes(x)).forEach(x => bad(`${where}.${x}: English key the engine does not have`));
  return k.filter(x => e.includes(x));
}
const call = (where, f, ...a) => { try { return typeof f === 'function' ? f(...a) : bad(`${where}: not a function`); } catch (e) { bad(`${where}: threw ${e.message}`); } };

// tables
const TOP = ['cond', 'cards', 'cardsw', 'heroes', 'relics', 'enemies', 'traits', 'zones', 'rooms', 'syn', 'hands', 'muts', 'events', 'boons', 'chapters', 'goals', 'tower', 'upg', 'misc', 'vars', 'shine', 'seasons', 'cards3', 'relics3', 'syn3', 'perks3'];
Object.keys(EN).filter(k => !TOP.includes(k)).forEach(k => bad(`DD_EN.${k}: unknown table`));
TOP.filter(k => !(k in EN)).forEach(k => bad(`DD_EN.${k}: missing table`));

sameKeys('hands', DD.HANDS, EN.hands).forEach(id => text(`hands.${id}`, EN.hands[id], DD.HANDS[id].name.replace(/\d/g, '')));
sameKeys('vars', DD.VARIANTS, EN.vars).forEach(id => { sameKeys(`vars.${id}`, { name: 1, d: 1 }, EN.vars[id]); text(`vars.${id}.name`, EN.vars[id].name, DD.VARIANTS[id].name); text(`vars.${id}.d`, EN.vars[id].d, DD.VARIANTS[id].d); });
if (sameKeys('shine', { name: 1, d: 1 }, EN.shine).length === 2) { text('shine.name', EN.shine.name, DD.SHINE.name); text('shine.d', EN.shine.d, DD.SHINE.d); }
sameKeys('seasons', DD.SEASONS, EN.seasons).forEach(id => { sameKeys(`seasons.${id}`, { name: 1, d: 1 }, EN.seasons[id]); text(`seasons.${id}.name`, EN.seasons[id].name, DD.SEASONS[id].name); text(`seasons.${id}.d`, EN.seasons[id].d, DD.SEASONS[id].d); });
sameKeys('cond', DD.COND, EN.cond).forEach(id => text(`cond.${id}`, EN.cond[id], DD.COND[id].label));

sameKeys('cards', DD.CARDS, EN.cards).forEach(id => {
  const E = EN.cards[id], K = DD.CARDS[id];
  sameKeys(`cards.${id}`, { name: 1, desc: 1 }, E);
  text(`cards.${id}.name`, E.name, K.name);
  for (let lv = 1; lv <= 6; lv++) text(`cards.${id}.desc(${lv})`, call(`cards.${id}.desc`, E.desc, lv), K.desc(lv));
});

sameKeys('heroes', DD.HEROES, EN.heroes).forEach(id => {
  const E = EN.heroes[id], K = DD.HEROES[id];
  sameKeys(`heroes.${id}`, { name: 1, perk: 1, unlock: 1 }, E);
  text(`heroes.${id}.name`, E.name, K.name); text(`heroes.${id}.perk`, E.perk, K.perk);
  if (K.unlock === null) { if (E.unlock !== null) bad(`heroes.${id}.unlock: should be null`); }
  else text(`heroes.${id}.unlock`, E.unlock, K.unlock.text);
});

// the map's balance 3 words
const only = (o, k) => Object.fromEntries(Object.keys(o).filter(id => o[id][k]).map(id => [id, 1]));
sameKeys('cardsw', only(DD.CARDS, 'dw'), EN.cardsw).forEach(id => { for (const lv of [1, 2, 3, 9]) text(`cardsw.${id}(${lv})`, EN.cardsw[id](lv), DD.CARDS[id].dw(lv)); });
sameKeys('cards3', only(DD.CARDS, 'd3'), EN.cards3).forEach(id => { for (const lv of [1, 2, 3, 9]) text(`cards3.${id}(${lv})`, EN.cards3[id](lv), DD.CARDS[id].d3(lv)); });
sameKeys('relics3', only(DD.RELICS, 'd3'), EN.relics3).forEach(id => text(`relics3.${id}`, EN.relics3[id], DD.RELICS[id].d3));
sameKeys('syn3', only(DD.SYN, 'd3'), EN.syn3).forEach(id => text(`syn3.${id}`, EN.syn3[id], DD.SYN[id].d3));
sameKeys('perks3', only(DD.HEROES, 'p3'), EN.perks3).forEach(id => text(`perks3.${id}`, EN.perks3[id], DD.HEROES[id].p3));
sameKeys('relics', DD.RELICS, EN.relics).forEach(id => {
  sameKeys(`relics.${id}`, { name: 1, desc: 1 }, EN.relics[id]);
  text(`relics.${id}.name`, EN.relics[id].name, DD.RELICS[id].name); text(`relics.${id}.desc`, EN.relics[id].desc, DD.RELICS[id].desc);
});

sameKeys('enemies', DD.ENEMIES, EN.enemies).forEach(id => text(`enemies.${id}`, EN.enemies[id], DD.ENEMIES[id].name));

sameKeys('traits', DD.TRAITS, EN.traits).forEach(id => { for (let n = 1; n <= 20; n++) text(`traits.${id}(${n})`, call(`traits.${id}`, EN.traits[id], n), DD.TRAITS[id](n)); });

if (!Array.isArray(EN.zones) || EN.zones.length !== DD.ZONES.length) bad(`zones: length ${EN.zones && EN.zones.length} vs ${DD.ZONES.length}`);
else DD.ZONES.forEach((z, i) => { if (z === null) { if (EN.zones[i] !== null) bad(`zones[${i}]: should be null`); } else text(`zones[${i}]`, EN.zones[i], z); });

sameKeys('rooms', DD.ROOM_NAMES, EN.rooms).forEach(id => text(`rooms.${id}`, EN.rooms[id], DD.ROOM_NAMES[id]));

sameKeys('syn', DD.SYN, EN.syn).forEach(id => {
  sameKeys(`syn.${id}`, { name: 1, desc: 1 }, EN.syn[id]);
  text(`syn.${id}.name`, EN.syn[id].name, DD.SYN[id].name); text(`syn.${id}.desc`, EN.syn[id].desc, DD.SYN[id].desc);
});

sameKeys('muts', DD.MUTS, EN.muts).forEach(id => {
  sameKeys(`muts.${id}`, { name: 1, desc: 1 }, EN.muts[id]);
  text(`muts.${id}.name`, EN.muts[id].name, DD.MUTS[id].name); text(`muts.${id}.desc`, EN.muts[id].desc, DD.MUTS[id].desc);
});

sameKeys('boons', DD.BOONS, EN.boons).forEach(id => { sameKeys(`boons.${id}`, { t: 1 }, EN.boons[id]); text(`boons.${id}.t`, EN.boons[id].t, DD.BOONS[id].t); });

if (!Array.isArray(EN.chapters) || EN.chapters.length !== DD.CHAPTERS.length) bad(`chapters: length ${EN.chapters && EN.chapters.length} vs ${DD.CHAPTERS.length}`);
else DD.CHAPTERS.forEach((c, i) => { sameKeys(`chapters[${i}]`, { name: 1 }, EN.chapters[i]); text(`chapters[${i}].name`, EN.chapters[i].name, c.name); });

sameKeys('goals', DD.GOALS, EN.goals).forEach(id => {
  sameKeys(`goals.${id}`, { t: 1 }, EN.goals[id]);
  for (let v = 1; v <= 30; v++) text(`goals.${id}.t(${v})`, call(`goals.${id}.t`, EN.goals[id].t, v), DD.GOALS[id].t(v));
});

const TOWER = DD.chapterAt(DD.CHAPTERS.length + 1);
sameKeys('tower', { name: 1 }, EN.tower); text('tower.name', EN.tower && EN.tower.name, TOWER.name);

sameKeys('upg', DD.UPG, EN.upg).forEach(id => {
  const E = EN.upg[id], K = DD.UPG[id];
  sameKeys(`upg.${id}`, { name: 1, d: 1, t: 1 }, E);
  text(`upg.${id}.name`, E.name, K.name); text(`upg.${id}.d`, E.d, K.d);
  for (let L = 0; L <= 50; L++) text(`upg.${id}.t(${L})`, call(`upg.${id}.t`, E.t, L), K.t(L));
});

// misc: functions that stand in for text built inside engine functions
const MISC = ['stageName', 'towerFloor', 'stageGoalText', 'eventResult'];
sameKeys('misc', Object.fromEntries(MISC.map(k => [k, 1])), EN.misc);
['1-1', '3-5', '6-8', 'T1', 'T12', 0, 47, 48, 60, 'nope'].forEach(x => {
  const ko = DD.stageName(x), en = call('misc.stageName', EN.misc.stageName, x);
  if (ko === '') { if (en !== '') bad(`misc.stageName(${x}): should be ''`); } else text(`misc.stageName(${x})`, en, ko);
});
for (let n = 1; n <= 20; n++) text(`misc.towerFloor(${n})`, call('misc.towerFloor', EN.misc.towerFloor, n), DD.stageName('T' + n));
for (let i = 0; i < 60; i++) {
  const g = DD.stageAt(i).goal, ko = DD.stageGoalText(g), en = call('misc.stageGoalText', EN.misc.stageGoalText, g);
  if (ko === '') { if (en !== '') bad(`misc.stageGoalText(stage ${i}): should be ''`); } else text(`misc.stageGoalText(stage ${i})`, en, ko);
}

// events: static text, option lists, and every result the engine can produce
const evIds = sameKeys('events', DD.EVENTS, EN.events);
evIds.forEach(id => {
  const E = EN.events[id], K = DD.EVENTS[id];
  sameKeys(`events.${id}`, { name: 1, text: 1, opts: 1, results: 1 }, E);
  text(`events.${id}.name`, E.name, K.name); text(`events.${id}.text`, E.text, K.text);
  if (E.results) Object.keys(E.results).forEach(r => { if (typeof E.results[r] === 'string') text(`events.${id}.results.${r}`, E.results[r]); });
});
// states to play each event in: plain start, full deck, full deck at max level, rich, poor, low HP, every relic owned
function states(seed) {
  const out = [];
  const base = () => DD.newRun(seed, { boon: false, unlocked: DD.LOCKED_CARDS });
  out.push(base());
  { const s = base(); s.gold = 500; out.push(s); }
  { const s = base(); s.gold = 0; s.p.hp = 3; out.push(s); }
  { const s = base(); while (s.cards.length < DD.MAX_SLOTS) s.cards.push({ id: 'great', lv: 1, used: false }); s.gold = 500; out.push(s); }
  { const s = base(); while (s.cards.length < DD.MAX_SLOTS) s.cards.push({ id: 'blade', lv: 1, used: false }); s.cards.forEach(c => c.lv = DD.MAX_LV); s.gold = 500; out.push(s); }
  { const s = base(); s.relics = Object.keys(DD.RELICS); s.gold = 500; out.push(s); }
  { const s = DD.newChain({ seed }); s.gold = 500; s.cards.forEach(c => c.lv = 7); out.push(s); } // the adventure map: no level cap
  return out;
}
const seen = {};
evIds.forEach(id => { seen[id] = new Set(); });
for (let seed = 1; seed <= 120; seed++) {
  evIds.forEach(id => {
    const n = states(seed)[0] && DD.EVENTS[id].opts(states(seed)[0]).length;
    for (let i = 0; i < n; i++) {
      states(seed).forEach((s, si) => {
        s.phase = 'event'; s.event = { id, done: false, result: null, roll: null };
        const ko = DD.EVENTS[id].opts(s), en = call(`events.${id}.opts`, EN.events[id].opts, s);
        if (!Array.isArray(en) || en.length !== ko.length) { bad(`events.${id}.opts: ${en && en.length} entries vs ${ko.length}`); return; }
        if (seed === 1) ko.forEach((o, j) => text(`events.${id}.opts[${j}] (state ${si})`, en[j] && en[j].t, o.t));
        if (!ko[i].ok) return;
        const res = DD.EVENTS[id].pick(s, i);
        const out = call('misc.eventResult', EN.misc.eventResult, id, res);
        if (out == null) { bad(`events.${id}: result not understood by misc.eventResult: "${res}"`); return; }
        const key = res.replace(/\d+/g, '#').replace(/「[^」]*」/g, '«»');
        if (!seen[id].has(key)) { seen[id].add(key); text(`events.${id} result "${res}"`, out, res); }
      });
    }
  });
}
if (EN.misc.eventResult('fate', 'nonsense') !== null) bad('misc.eventResult: should return null for an unknown text');
const kinds = evIds.reduce((n, id) => n + seen[id].size, 0);

// report
console.log(`i18n data check: ${checked} English texts checked, ${kinds} kinds of event result read back`);
console.log(`tables: ${Object.keys(EN.cards).length} cards, ${Object.keys(EN.relics).length} relics, ${Object.keys(EN.enemies).length} enemies, ${Object.keys(EN.heroes).length} heroes, ${Object.keys(EN.events).length} events, ${Object.keys(EN.syn).length} combos, ${Object.keys(EN.muts).length} weekly twists`);
if (problems.length) { console.log(`FAIL: ${problems.length} problem(s)`); problems.forEach(p => console.log('  ' + p)); process.exit(1); }
console.log('PASS: every engine text has an English version');
