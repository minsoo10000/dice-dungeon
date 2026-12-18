// Balance pass for the stage map: finds each stage's strength factor and star goal with the test bot,
// then prints the STAGE_TUNE table to paste into src/engine.js. Run after `node tools/build.js`.
//   node tools/stage-tune.js [tries=300]
// Target: the bot, playing all four heroes in turn, clears 1-1 about 97% of the time (early stages may be easier: strength is capped at 2), falling to about 55% at 6-8; boss stages a bit lower.
// The goal value is set so the bot meets it on roughly a third of its clears (people aim for it, the bot does not).
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const ctx = { Math, console }; vm.createContext(ctx); vm.runInContext(html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1], ctx);
const DD = ctx.DD, { botTurn, botReward, botRoom } = require('../tests/bot.js');
const N = +process.argv[2] || 400;
const target = d => 0.97 - (d.ch - 1) * 0.065 - (d.n - 1) * 0.008 - (d.n === 8 ? 0.08 : 0);
const HEROES = ['wanderer', 'guardian', 'gambler', 'alchemist'];
function sim(d) {
  const out = [];
  for (let k = 0; k < N; k++) {
    const hero = HEROES[k % 4], s = DD.newStage(d.id, { hero, seed: k * 7919 + 13 }); let g = 4000;
    while (s.phase !== 'won' && s.phase !== 'lost' && g--) { if (s.phase === 'turn') botTurn(DD, s); else if (s.phase === 'reward') botReward(DD, s); else botRoom(DD, s); DD.drain(s); }
    out.push({ hero, won: s.phase === 'won', chain: s.stats.bestChain, big: s.stats.bigHit, turns: s.stats.turns, flawless: s.stats.flawless });
  }
  return out;
}
// all four heroes count: the mean clear rate, but no hero more than 30 points under the target
const rate = res => { const by = HEROES.map(h => { const r = res.filter(x => x.hero === h); return r.filter(x => x.won).length / r.length; }); return Math.min(by.reduce((a, b) => a + b) / by.length, Math.min(...by) + 0.3); };
const rows = [];
for (const d of DD.STAGES) {
  const C = DD.CHAPTERS[d.ch - 1], step = 1 + 0.025 * (d.n - 1);
  let lo = 0.3, hi = 2, k = 1, res; // capped at 2 so early fights stay short
  for (let it = 0; it < 14; it++) {
    k = (lo + hi) / 2; d.hp = C.hp * step * k; d.dmg = C.dmg * step * Math.sqrt(k);
    res = sim(d);
    if (rate(res) > target(d)) lo = k; else hi = k;
  }
  k = Math.round((lo + hi) / 2 * 1000) / 1000; d.hp = C.hp * step * k; d.dmg = C.dmg * step * Math.sqrt(k); res = sim(d);
  const wins = res.filter(x => x.won), q = (arr, p) => arr.slice().sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))];
  const kinds = d.fights.length === 1 && d.n === 8 ? ['big', 'turns'] : ['chain', 'big', 'turns', 'flawless'];
  let goal = null, near = null;
  for (let j = 0; j < kinds.length && !goal; j++) {
    const kd = kinds[(d.n + d.ch + j) % kinds.length];
    let v, rate;
    const R = f => wins.filter(f).length / wins.length;
    if (kd === 'chain') { v = 3; rate = R(x => x.chain >= 3); if (rate > 0.7) { const r4 = R(x => x.chain >= 4); if (r4 >= 0.1) { v = 4; rate = r4; } } }
    else if (kd === 'big') { v = Math.max(8, q(wins.map(x => x.big), 0.66)); rate = R(x => x.big >= v); while (rate > 0.6 && R(x => x.big >= v + 1) >= 0.1) { v++; rate = R(x => x.big >= v); } }
    else if (kd === 'turns') { v = q(wins.map(x => x.turns), 0.33); rate = R(x => x.turns <= v); while (rate > 0.6 && v > 2) { v--; rate = R(x => x.turns <= v); } if (rate < 0.12) { v++; rate = R(x => x.turns <= v); } }
    else { v = 1; rate = R(x => x.flawless >= 1); }
    if (!near || Math.abs(rate - 0.35) < Math.abs(near[2] - 0.35)) near = [kd, v, rate];
    if (rate >= 0.1 && rate <= 0.75) goal = [kd, v, rate];
  }
  goal = goal || near;
  rows.push(`'${k}:${goal[0]}:${goal[1]}'`);
  console.error(`${d.id} k ${k} clear ${(wins.length / N * 100).toFixed(0)}% by hero ${HEROES.map(h => { const r = res.filter(x => x.hero === h); return Math.round(r.filter(x => x.won).length / r.length * 100); }).join('/')} (target ${(target(d) * 100).toFixed(0)}) goal ${goal[0]} ${goal[1]} bot ${(goal[2] * 100).toFixed(0)}%`);
}
console.log('  const STAGE_TUNE = [ // tools/stage-tune.js: strength factor : goal : value, stages 1-1 .. 6-8 in order\n    ' + rows.map((r, i) => r + (i % 8 === 7 ? ',\n    ' : ', ')).join('').trim() + '\n  ];');
