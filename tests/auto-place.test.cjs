'use strict';
// DD.suggest: the order behind "place the rest for me". Legal, read-only, ends fights it can end, never peeks at the real dice to come.
const A = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../src/engine.js'), 'utf8'), ctx = { Math, console }; vm.createContext(ctx); vm.runInContext(src, ctx); const DD = ctx.DD;
const { botTurn, botReward, botRoom } = require('./bot.js');
const fight = (cards, dice, foe = {}) => { const s = DD.newChain({ hero: 'wanderer', seed: 5 }); s.cards = cards.map(id => ({ id, lv: 1 })); s.dice = dice.map(v => ({ v, used: false, lock: false })); Object.assign(s.e, { hp: 500, maxHp: 500, block: 0 }, foe); return s; };
const finish = s => { let g = 12, a; while (s.phase === 'turn' && g-- && (a = DD.suggest(s))) A.ok(DD.place(s, a.di, a.ci)); return s; };
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok', name); };
ok('reading changes nothing', () => { const s = fight(['blade', 'blade', 'shield', 'herb'], [3, 4, 4, 5, 1]), before = DD.serialize(s); A.ok(DD.suggest(s)); A.equal(DD.serialize(s), before); });
ok('uses the chain: 3 4 4 5 goes down in rising order', () => { const s = fight(['blade', 'blade', 'blade', 'blade'], [5, 3, 4, 4]); finish(s); A.ok(s.stats.bestChain >= 3, 'chain ' + s.stats.bestChain); });
ok('takes a kill that is on the table', () => { const s = fight(['shield', 'blade', 'herb'], [2, 6, 4], { hp: 5, maxHp: 30 }); const a = DD.suggest(s); DD.place(s, a.di, a.ci); if (s.phase === 'turn') finish(s); A.notEqual(s.phase, 'turn'); });
ok('blocks instead of falling', () => { const s = fight(['blade', 'shield'], [6]); s.p.hp = 5; s.p.block = 0; s.e.str = 0; s.e.intent = { t: 'atk', v: 8 }; const a = DD.suggest(s); A.equal(s.cards[a.ci].id, 'shield'); });
ok('nothing to gain, nothing suggested', () => { const s = fight(['herb'], [2, 4]); s.p.hp = s.p.maxHp; A.equal(DD.suggest(s), null); s.phase = 'reward'; A.equal(DD.suggest(s), null); A.equal(DD.suggest(null), null); });
ok('the coming dice do not change the advice', () => { const a = fight(['coin', 'blade', 'rewind'], [1, 2, 5]), b = fight(['coin', 'blade', 'rewind'], [1, 2, 5]); b.rng = DD.rng(999); A.deepEqual(DD.suggest(a), DD.suggest(b)); });
ok('over whole runs it goes at least as far as the greedy test bot', () => {
  const play = smart => { let sum = 0; for (let k = 0; k < 8; k++) { const s = DD.newChain({ hero: 'wanderer', seed: k * 7919 + 13 }); let g = 6000; while (s.phase !== 'won' && s.phase !== 'lost' && g--) { if (s.phase === 'reward') botReward(DD, s); else if (s.phase !== 'turn') botRoom(DD, s); else if (!smart) botTurn(DD, s); else { const own = Object.create(DD); own.place = own.endTurn = () => { throw own; }; try { botTurn(own, s); } catch (e) { if (e !== own) throw e; } finish(s); if (s.phase === 'turn') DD.endTurn(s); } DD.drain(s); } sum += DD.chainCleared(s); } return sum / 8; };
  const bot = play(false), smart = play(true); console.log('   stages per run: greedy bot', bot, '· suggest', smart); A.ok(smart >= bot);
});
console.log(n + ' auto-place checks passed');
