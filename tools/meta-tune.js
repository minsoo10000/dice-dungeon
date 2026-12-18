// Balance check for the adventure map's long game (round 9): bot players play run after run, keep their runes,
// buy permanent upgrades between runs (always the cheapest one) and level their hero, like a player would.
// Prints how far each run gets and after how many runs the 48 stages fall. Run after `node tools/build.js`.
//   node tools/meta-tune.js [players=48] [runs=14] [cap=90]
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const ctx = { Math, console }; vm.createContext(ctx); vm.runInContext(html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1], ctx);
const DD = ctx.DD, { botTurn, botReward, botRoom } = require('../tests/bot.js');
const P = +process.argv[2] || 48, J = +process.argv[3] || 14, CAP = +process.argv[4] || 90;
const HEROES = ['wanderer', 'guardian', 'gambler', 'alchemist'];
const starN = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
function journey(pl, j) {
  const stars = Object.values(pl.stars).reduce((a, b) => a + starN(b), 0), bosses = [1, 2, 3, 4, 5, 6].filter(c => pl.stars[c + '-8']).length;
  const bonus = { hp: Math.floor(stars / 4), ups: Math.ceil(bosses / 2), relics: Math.floor(bosses / 2) };
  const s = DD.newChain({ hero: pl.hero, seed: pl.seed * 131 + j, unlocked: [], bonus, up: pl.up, lv: DD.heroLevel(pl.xp).lv });
  let g = 200000;
  while (s.phase !== 'lost' && g-- && DD.chainCleared(s) < CAP) {
    if (s.phase === 'turn') botTurn(DD, s); else if (s.phase === 'reward') botReward(DD, s); else botRoom(DD, s);
    for (const e of DD.drain(s)) if (e.type === 'stageClear') { pl.stars[e.id] = (pl.stars[e.id] || 0) | e.v; pl.runes += e.runes; pl.xp += e.xp; }
  }
  // spend: the cheapest upgrade first, as long as there are runes
  for (;;) { const c = DD.UPG_ORDER.map(id => [id, DD.upgCost(id, pl.up[id] || 0)]).sort((a, b) => a[1] - b[1])[0]; if (c[1] > pl.runes) break; pl.runes -= c[1]; pl.up[c[0]] = (pl.up[c[0]] || 0) + 1; }
  return DD.chainCleared(s);
}
const table = [], clearAt = [];
for (let p = 0; p < P; p++) {
  const pl = { hero: HEROES[p % 4], seed: p * 7919 + 5, stars: {}, runes: 0, xp: 0, up: {} }, row = [];
  for (let j = 0; j < J; j++) row.push(journey(pl, j));
  table.push(row); const c = row.findIndex(n => n >= 48); clearAt.push(c < 0 ? 99 : c + 1);
  if (p === 0) console.error('player 0 upgrades', JSON.stringify(pl.up), 'level', DD.heroLevel(pl.xp).lv);
}
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], q = (a, f) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * f)];
for (let j = 0; j < J; j++) { const col = table.map(r => r[j]); console.log(`run ${j + 1}: median ${med(col)} stages, 25% ${q(col, 0.25)}, 75% ${q(col, 0.75)}, cleared 48: ${Math.round(col.filter(n => n >= 48).length / P * 100)}%`); }
console.log('first full clear at run: median', med(clearAt), '25%', q(clearAt, 0.25), '75%', q(clearAt, 0.75));
