// Balance pass for the adventure map (round 8: one run from 1-1 to 6-8, HP and deck carry over).
// Round 9 multiplies every stage by DEPTH on top of this table and adds permanent upgrades; see tools/meta-tune.js.
// Finds each stage's strength factor and star goal with the test bot, then prints the STAGE_TUNE table
// to paste into src/engine.js. Run after `node tools/build.js`.
//   node tools/stage-tune.js [runs=400]
// How: a population of bot runs (all four heroes, no start bonus) walks the map stage by stage. For each stage
// the strength factor is set so the runs that reached it get through it at the target rate; the survivors go on.
// Target: each fight is about as risky as the others in its chapter (so a one-fight stage is not a slog):
// about 0.6% of runs fall per fight in chapter 1, a little more in each chapter, and 6% more at each chapter
// boss, so the bot clears the whole map about one run in ten with no start bonus. The first three stages stay
// gentle (strength at most 1.6) while a new player learns the dice.
// The goal value is set so the bot meets it on roughly a third of its clears (people aim for it, the bot does not).
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const ctx = { Math, console }; vm.createContext(ctx); vm.runInContext(html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1], ctx);
const DD = ctx.DD, { botTurn, botReward, botRoom } = require('../tests/bot.js');
const N = +process.argv[2] || 400;
const HEROES = ['wanderer', 'guardian', 'gambler', 'alchemist'];
const target = d => Math.pow(1 - (0.0057 + 0.0069 * (d.ch - 1)), d.fights.length) * (d.n === 8 ? 0.94 : 1);
const KMAX = d => d.ch === 1 && d.n <= 3 ? 1.6 : 40;
const setK = (d, k) => { const C = DD.CHAPTERS[d.ch - 1], step = 1 + 0.025 * (d.n - 1); d.hp = C.hp * step * Math.pow(k, DD.K_HP); d.dmg = C.dmg * step * Math.pow(k, DD.K_DMG); };
const mix = (a, i) => (Math.imul(a ^ (i * 2654435761), 1597334677) >>> 0) || 1;
// plays one stage from a saved state (or a fresh run for 1-1); returns { won, json, st }
function playStage(start) {
  const s = typeof start === 'string' ? DD.restore(start) : DD.newChain(start), n0 = DD.chainCleared(s);
  let g = 6000, st = null;
  while (s.phase !== 'won' && s.phase !== 'lost' && g-- && DD.chainCleared(s) === n0) {
    if (s.phase === 'turn') botTurn(DD, s); else if (s.phase === 'reward') botReward(DD, s); else botRoom(DD, s);
    for (const e of DD.drain(s)) if (e.type === 'stageClear') st = e;
  }
  const won = DD.chainCleared(s) > n0;
  return { won, json: won && s.phase !== 'won' ? DD.serialize(s) : null, st };
}
let pop = []; for (let k = 0; k < N; k++) pop.push({ hero: HEROES[k % 4], seed: k * 7919 + 13 });
const sim = () => pop.map(playStage);
const rows = []; let alive = 1;
for (const d of DD.STAGES) {
  let lo = Math.log(0.3), hi = Math.log(KMAX(d)), res;
  for (let it = 0; it < 13; it++) { const m = (lo + hi) / 2; setK(d, Math.exp(m)); res = sim(); if (res.filter(r => r.won).length / N > target(d)) lo = m; else hi = m; }
  const k = Math.min(KMAX(d), Math.round(Math.exp((lo + hi) / 2) * 1000) / 1000); setK(d, k); res = sim();
  const wins = res.filter(r => r.won), rate = wins.length / N; alive *= rate;
  const q = (arr, p) => arr.slice().sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))];
  const W = wins.map(r => r.st), R = f => W.filter(f).length / W.length;
  const kinds = d.fights.length === 1 && d.n === 8 ? ['big', 'turns'] : ['chain', 'big', 'turns', 'flawless'];
  let goal = null, near = null;
  for (let j = 0; j < kinds.length && !goal; j++) {
    const kd = kinds[(d.n + d.ch + j) % kinds.length]; let v, r;
    if (kd === 'chain') { v = 3; r = R(x => x.chain >= 3); while (r > 0.6 && v < 6 && R(x => x.chain >= v + 1) >= 0.1) { v++; r = R(x => x.chain >= v); } }
    else if (kd === 'big') { v = Math.max(8, q(W.map(x => x.big), 0.66)); r = R(x => x.big >= v); while (r > 0.6 && R(x => x.big >= v + 1) >= 0.1) { v++; r = R(x => x.big >= v); } }
    else if (kd === 'turns') { v = q(W.map(x => x.turns), 0.33); r = R(x => x.turns <= v); while (r > 0.6 && v > 2) { v--; r = R(x => x.turns <= v); } if (r < 0.12) { v++; r = R(x => x.turns <= v); } }
    else { v = 1; r = R(x => x.flawless >= 1); }
    if (!near || Math.abs(r - 0.35) < Math.abs(near[2] - 0.35)) near = [kd, v, r];
    if (r >= 0.1 && r <= 0.75) goal = [kd, v, r];
  }
  goal = goal || near;
  rows.push(`'${k}:${goal[0]}:${goal[1]}'`);
  const heroes = {}; wins.forEach(r => { const h = JSON.parse(r.json || '{"hero":"-"}').hero; heroes[h] = (heroes[h] || 0) + 1; });
  console.error(`${d.id} k ${k} through ${(rate * 100).toFixed(0)}% (target ${(target(d) * 100).toFixed(0)}) still going ${(alive * 100).toFixed(1)}% turns/fight ${(W.reduce((x, y) => x + y.turns, 0) / W.length / d.fights.length).toFixed(1)} goal ${goal[0]} ${goal[1]} bot ${(goal[2] * 100).toFixed(0)}% heroes ${JSON.stringify(heroes)}`);
  // the survivors go on; fill the population back up with copies that roll different dice from here
  const next = wins.map(r => r.json).filter(Boolean);
  if (!next.length) break;
  pop = []; for (let i = 0; i < N; i++) { const o = JSON.parse(next[i % next.length]); if (i >= next.length) o.rngState = mix(o.rngState, i); pop.push(JSON.stringify(o)); }
}
console.log('  const STAGE_TUNE = [ // tools/stage-tune.js: strength factor : goal : value, stages 1-1 .. 6-8 in order\n    ' + rows.map((r, i) => r + (i % 8 === 7 ? ',\n    ' : ', ')).join('').trim() + '\n  ];');
