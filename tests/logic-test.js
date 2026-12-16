// Headless rules test: runs the engine script from index.html in Node (no browser, no deps).
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const ctx = { Math, console }; vm.createContext(ctx); vm.runInContext(src, ctx);
const DD = ctx.DD;
const { playRun } = require('./bot.js');
const N = +(process.env.RUNS || 3000);

let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };

// 1. data integrity
{
  const cards = Object.keys(DD.CARDS), relics = Object.keys(DD.RELICS), enemies = Object.keys(DD.ENEMIES);
  check(cards.length >= 24, `cards: ${cards.length}`);
  check(relics.length >= 12, `relics: ${relics.length}`);
  check(enemies.filter(e => !DD.ENEMIES[e].boss).length >= 15 && enemies.filter(e => DD.ENEMIES[e].boss).length >= 2, `enemies: ${enemies.length} (incl. 2 bosses)`);
  check(cards.every(id => DD.COND[DD.CARDS[id].cond] && [1, 2, 3].every(lv => typeof DD.CARDS[id].desc(lv) === 'string')), 'every card has a valid condition and descriptions for Lv.1-3');
  for (let f = 1; f <= DD.FLOORS; f++) check(DD.FLOOR_POOL[f].every(id => DD.ENEMIES[id]), `floor ${f} pool valid`);
}

// 2. determinism: same seed + same bot = same result
{
  const a = playRun(DD, 12345), b = playRun(DD, 12345);
  check(a.floor === b.floor && a.phase === b.phase && a.stats.dmg === b.stats.dmg && a.p.hp === b.p.hp, 'same seed reproduces the same run');
  check(DD.dailySeed(new Date(2026, 11, 16)) === DD.dailySeed(new Date(2026, 11, 16, 23)), 'daily seed is fixed for the day');
  check(DD.dailySeed(new Date(2026, 11, 16)) !== DD.dailySeed(new Date(2026, 11, 17)), 'daily seed changes the next day');
}

// 3. turn rules
{
  const s = DD.newRun(7); DD.drain(s);
  check(s.phase === 'turn' && s.dice.length === 5 && s.rerolls === 2 && s.p.hp === 50, 'run starts: 5 dice, 2 rerolls, 50 HP');
  check(s.dice.every(d => d.v >= 1 && d.v <= 6), 'dice values 1-6');
  s.dice[0].lock = true; const keep = s.dice[0].v;
  DD.reroll(s); DD.reroll(s);
  check(s.dice[0].v === keep && s.rerolls === 0 && !DD.reroll(s), 'locked die kept; only 2 rerolls');
  // herb needs even
  const herbIdx = s.cards.findIndex(c => c.id === 'herb');
  s.dice[1].v = 3; check(!DD.canPlace(s, 1, herbIdx), 'odd die rejected by even-only card');
  s.dice[1].v = 4; check(DD.canPlace(s, 1, herbIdx), 'even die accepted');
  const bladeIdx = s.cards.findIndex(c => c.id === 'blade');
  const hp0 = s.e.hp; s.e.block = 0; s.dice[2].v = 5; DD.place(s, 2, bladeIdx);
  check(s.e.hp === hp0 - 5, 'blade deals die value');
  check(!DD.canPlace(s, 3, bladeIdx), 'card can be used once per turn');
  check(!DD.canPlace(s, 2, herbIdx), 'die can be used once');
  const shieldIdx = s.cards.findIndex(c => c.id === 'shield');
  s.dice[3].v = 6; DD.place(s, 3, shieldIdx);
  check(s.p.block === 6, 'shield adds block');
  const turn = s.turn; DD.endTurn(s);
  check(s.turn === turn + 1 && s.dice.every(d => !d.used) && s.cards.every(c => !c.used), 'end turn resets dice and cards');
}

// 4. block, poison, rewards
{
  const s = DD.newRun(99); DD.drain(s);
  s.e.intent = { t: 'atk', v: 10 }; s.p.block = 4; const hp = s.p.hp; DD.endTurn(s);
  check(s.p.hp === hp - 6 || s.phase !== 'turn', 'enemy attack is reduced by block');
  const t = DD.newRun(5); DD.drain(t);
  t.e.hp = 3; t.e.poison = 5; DD.endTurn(t);
  check(t.phase === 'reward' && t.rewards.length >= 2, 'poison can finish an enemy and opens rewards');
  const f = t.floor; DD.pickReward(t, t.rewards.findIndex(o => o.kind !== 'card') >= 0 ? t.rewards.findIndex(o => o.kind !== 'card') : 0);
  check(t.floor === f + 1 && t.phase === 'turn', 'picking a reward moves to the next floor');
}

// 5. balance sim
{
  const res = {};
  for (const asc of [0, 1]) {
    let w = 0, turns = 0, fights = 0, maxTurns = 0; const deaths = Array(11).fill(0);
    for (let i = 0; i < N; i++) { const s = playRun(DD, i * 7919 + 1, { asc }); if (s.phase === 'won') w++; else deaths[s.floor]++; turns += s.stats.turns; fights += s.stats.kills + (s.phase === 'lost' ? 1 : 0); }
    res[asc] = { win: w / N, tpf: turns / fights, deaths };
    console.log(`  asc ${asc}: bot win ${(w / N * 100).toFixed(1)}%  turns/fight ${(turns / fights).toFixed(2)}  deaths by floor ${deaths.slice(1).join(',')}`);
  }
  check(res[0].win >= 0.25 && res[0].win <= 0.45, `asc 0 bot win rate in 25-45% (${(res[0].win * 100).toFixed(1)}%)`);
  check(res[1].win < res[0].win, 'ascension 1 is harder than 0');
  check(res[0].tpf >= 3 && res[0].tpf <= 7, `fights last 3-7 turns on average (${res[0].tpf.toFixed(2)})`);
  const all = [];
  for (let i = 0; i < 200; i++) { const s = playRun(DD, 900000 + i); all.push(s.phase); }
  check(all.every(p => p === 'won' || p === 'lost'), 'every bot run ends (no soft-lock)');
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
process.exit(failures ? 1 : 0);
