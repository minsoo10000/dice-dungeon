// Headless rules test: runs the engine script from index.html in Node (no browser, no deps).
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const ctx = { Math, console }; vm.createContext(ctx); vm.runInContext(src, ctx);
const DD = ctx.DD;
// rule tests start straight in the first fight; the balance sim plays the start blessing like a player
const newRunRaw = DD.newRun; DD.newRun = (seed, o) => newRunRaw(seed, Object.assign({ boon: false }, o));
const { playRun } = require('./bot.js');
const N = +(process.env.RUNS || 3000);

let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };

// 1. data integrity
{
  const cards = Object.keys(DD.CARDS), relics = Object.keys(DD.RELICS), enemies = Object.keys(DD.ENEMIES);
  check(cards.length >= 29, `cards: ${cards.length}`);
  check(relics.length >= 18, `relics: ${relics.length}`);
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
  s.dice[3].v = 2; DD.place(s, 3, shieldIdx);
  check(s.p.block === 2, 'shield adds block (2 after 5 is no chain)');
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
  check(t.floor === f + 1 && (t.phase === 'turn' || t.phase === 'map'), 'picking a reward moves to the next floor');
}


// 5b. new mechanics: chain, seal, forks, shop, rest, events, gold, relics, traits
{
  const fresh = seed => { const s = DD.newRun(seed); DD.drain(s); s.e.block = 0; s.e.hp = s.e.maxHp = 999; return s; };
  const idx = (s, id) => s.cards.findIndex(c => c.id === id);
  // chain: same or +1 face
  let s = fresh(11);
  s.cards = [{ id: 'blade', lv: 1, used: false }, { id: 'blade', lv: 1, used: false }, { id: 'shield', lv: 1, used: false }, { id: 'blade', lv: 1, used: false }];
  s.dice.forEach(d => { d.seal = false; d.lock = false; });
  s.dice[0].v = 3; s.dice[1].v = 4; s.dice[2].v = 4; s.dice[3].v = 1;
  let hp = s.e.hp; DD.place(s, 0, 0); check(s.e.hp === hp - 3 && s.chain === 0, 'first die has no chain');
  hp = s.e.hp; DD.place(s, 1, 1); check(s.e.hp === hp - 5 && s.chain === 1, 'die one higher chains (+1)');
  DD.place(s, 2, 2); check(s.p.block === 6 && s.chain === 2, 'same face keeps the chain (+2)');
  hp = s.e.hp; DD.place(s, 3, 3); check(s.e.hp === hp - 1 && s.chain === 0, 'lower face breaks the chain');
  DD.endTurn(s); check(s.chain === 0 && s.lastV === null, 'chain resets each turn');
  // seal intent
  s = fresh(12); s.e.intent = { t: 'seal', v: 2 }; DD.endTurn(s);
  check(s.dice.filter(d => d.seal).length === 2, 'seal intent seals 2 dice next turn');
  const si = s.dice.findIndex(d => d.seal);
  check(!DD.canPlace(s, si, 0) && !DD.toggleLock(s, si), 'sealed die cannot be placed or locked');
  const sv = s.dice[si].v; s.rerolls = 5; DD.reroll(s); check(s.dice[si].v === sv, 'reroll skips sealed dice');
  s = fresh(13); s.relics.push('charm'); s.e.intent = { t: 'seal', v: 2 }; DD.endTurn(s);
  check(s.dice.every(d => !d.seal), 'seal charm blocks seals');
  // forks
  check([2, 4, 5, 7, 8].every(DD.isFork) && ![1, 3, 6, 9, 10].some(DD.isFork), 'forks on floors 2,4,5,7,8');
  s = DD.newRun(14); DD.drain(s); s.e.hp = 1; s.e.block = 0;
  const bi = idx(s, 'blade'); s.dice[0].v = 6; s.dice[0].seal = false; DD.place(s, 0, bi);
  check(s.phase === 'reward' && s.gold > 0, 'a win pays gold');
  DD.skipReward(s);
  check(s.phase === 'map' && s.floor === 2 && s.doors.length === 2 && s.doors[0].t !== s.doors[1].t, 'floor 2 shows two different doors');
  // shop
  const shopRun = () => { const r = DD.newRun(15); DD.drain(r); r.phase = 'map'; r.floor = 2; r.doors = [{ t: 'shop' }, { t: 'rest' }]; DD.chooseDoor(r, 0); return r; };
  s = shopRun();
  check(s.phase === 'shop' && s.shop.items.length >= 6, 'shop door opens a shop');
  s.gold = 0; check(!DD.canBuy(s, 0), 'cannot buy without gold');
  s.gold = 500; const n0 = s.cards.length, g0 = s.gold, price = s.shop.items[0].price;
  check(DD.buy(s, 0) && s.cards.length === n0 + 1 && s.gold === g0 - price && s.shop.items[0].sold, 'buying a card adds it and costs gold');
  check(!DD.buy(s, 0), 'sold items cannot be bought twice');
  const up = s.shop.items.findIndex(x => x.kind === 'upgrade'); const lv0 = s.cards[0].lv;
  DD.buy(s, up, 0); check(s.cards[0].lv === lv0 + 1, 'shop upgrade raises a card level');
  const rm = s.shop.items.findIndex(x => x.kind === 'remove'); const n1 = s.cards.length;
  DD.buy(s, rm, 0); check(s.cards.length === n1 - 1, 'shop removes a card');
  s = shopRun(); s.relics.push('coupon'); s.shop = null; s.phase = 'map'; s.doors = [{ t: 'shop' }, { t: 'rest' }]; DD.chooseDoor(s, 0);
  check(s.shop.items.find(x => x.kind === 'remove').price < 30, 'coupon discounts the shop');
  DD.leaveRoom(s); check(s.floor === 3 && s.phase === 'turn', 'leaving the shop goes to the next floor');
  // rest
  s = DD.newRun(16); DD.drain(s); s.phase = 'map'; s.floor = 4; s.doors = [{ t: 'rest' }, { t: 'shop' }]; DD.chooseDoor(s, 0);
  s.p.hp = 10; DD.rest(s, 'heal'); check(s.p.hp === 10 + Math.round(s.p.maxHp * 0.35) && s.floor === 5, 'campfire heals 35% and moves on');
  // events
  for (const id of Object.keys(DD.EVENTS)) {
    for (const choice of [0, 1]) {
      const r = DD.newRun(17 + choice); DD.drain(r); r.gold = 100; r.phase = 'event'; r.floor = 4; r.event = { id, done: false, result: null, roll: null };
      const ok = DD.eventChoose(r, choice);
      const fought = id === 'chest' && r.event.fight === 'mimic';
      check(ok && r.event.done && typeof r.event.result === 'string' && r.p.hp > 0 && DD.leaveRoom(r) && (fought ? r.floor === 4 && r.phase === 'turn' && r.e.id === 'mimic' : r.floor === 5), `event ${id} option ${choice + 1} resolves`);
    }
  }
  // traits
  s = DD.newRun(18); DD.drain(s); s.e = Object.assign(s.e, { id: 'crystal', hp: 60, maxHp: 64, block: 0 }); s.dice[0].v = 6; s.dice[0].seal = false;
  const php = s.p.hp; DD.place(s, 0, idx(s, 'blade')); check(s.p.hp === php - 1, 'spiked enemy hurts the attacker');
  s = DD.newRun(19); DD.drain(s); s.e = Object.assign(s.e, { id: 'lord', hp: 40, maxHp: 100, block: 0, str: 0, enraged: false }); s.dice[0].v = 6; s.dice[0].seal = false;
  DD.place(s, 0, idx(s, 'blade')); check(s.e.enraged && s.e.str === DD.ENEMIES.lord.enrage, 'boss enrages below half HP');
  // relics
  s = DD.newRun(20); DD.drain(s); s.relics.push('phoenix'); s.p.hp = 3; s.p.block = 0; s.e.intent = { t: 'atk', v: 30 }; DD.endTurn(s);
  check(s.phase === 'turn' && s.p.hp > 0, 'phoenix feather revives once');
  s = DD.newRun(21); DD.drain(s); s.relics.push('glass'); s.e.intent = { t: 'buff', v: 1 }; s.dice.forEach(d => d.seal = false); DD.endTurn(s);
  check(DD.drain(s).some(e => e.type === 'block' && e.v === 15), 'hourglass blocks 3 per unused die');
}

// 5c. heroes, save/restore, score
{
  check(Object.keys(DD.HEROES).length >= 4, '4+ starting heroes');
  for (const id of Object.keys(DD.HEROES)) {
    const H = DD.HEROES[id], r = DD.newRun(31, { hero: id }); DD.drain(r);
    check(r.hero === id && r.p.maxHp === H.hp && r.cards.map(c => c.id).join() === H.cards.join() && H.cards.every(c => DD.CARDS[c]), `hero ${id} starts with its HP and cards`);
  }
  check(DD.newRun(31, { hero: 'nobody' }).hero === 'wanderer', 'unknown hero falls back to the wanderer');
  const g = DD.newRun(32, { hero: 'guardian' }); DD.drain(g); check(g.p.block === 5, 'guardian starts each fight with 5 block');
  const gb = DD.newRun(33, { hero: 'gambler', rv: 1 }); DD.drain(gb); check(gb.rerolls === DD.newRun(33, { rv: 1 }).rerolls + 1, 'gambler gets an extra reroll');
  const gb2 = DD.newRun(33, { hero: 'gambler' }); check(gb2.syn.includes('lucky') && gb2.rerolls === gb.rerolls + 2, 'rv 2: the gambler starts with the lucky-hand combo (+2 rerolls on the first turn of a fight)');
  // save/restore mid-run reproduces the exact same future
  const B = require('./bot.js');
  const a1 = DD.newRun(4242); DD.drain(a1);
  for (let i = 0; i < 25 && a1.phase !== 'lost'; i++) { if (a1.phase === 'turn') B.botTurn(DD, a1); else if (a1.phase === 'reward') B.botReward(DD, a1); else B.botRoom(DD, a1); DD.drain(a1); }
  const json = DD.serialize(a1), a2 = DD.restore(json);
  check(!!a2 && a2.floor === a1.floor && a2.phase === a1.phase && a2.p.hp === a1.p.hp, 'restore brings back the saved run');
  const fin = r => { let k = 0; while (r.phase !== 'won' && r.phase !== 'lost' && k++ < 3000) { if (r.phase === 'turn') B.botTurn(DD, r); else if (r.phase === 'reward') B.botReward(DD, r); else B.botRoom(DD, r); DD.drain(r); } return r.phase + r.floor + ':' + r.p.hp + ':' + r.stats.turns; };
  check(fin(a1) === fin(a2), 'a restored run plays out exactly like the original');
  check(DD.restore('{"v":1}') === null && DD.restore('garbage') === null && DD.restore(null) === null, 'bad or old saves are ignored');
  const lostRun = JSON.parse(json); lostRun.phase = 'lost'; check(DD.restore(lostRun) === null, 'a finished run is not restored');
  const sc = DD.newRun(5); DD.drain(sc); sc.floor = 4; sc.stats.kills = 3; const s4 = DD.score(sc); sc.floor = 6; check(DD.score(sc) > s4 && s4 > 0, 'score grows with depth');
  check(Array.isArray(a1.path) && a1.path.length >= 1 && a1.path.every(t => ['fight', 'elite', 'boss', 'shop', 'rest', 'event'].includes(t)), 'the run records its path');
  // second wind (offered after a rewarded ad): once per run, half HP, the fight goes on
  const rv = DD.newRun(77); DD.drain(rv);
  check(!DD.canRevive(rv) && !DD.revive(rv), 'no second wind while alive');
  rv.p.hp = 0; rv.p.poison = 3; rv.phase = 'lost';
  check(DD.canRevive(rv) && DD.revive(rv) && rv.phase === 'turn' && rv.p.hp === Math.round(rv.p.maxHp / 2) && rv.p.poison === 0 && rv.dice.length >= 5, 'second wind brings you back at half HP with fresh dice');
  check(DD.drain(rv).some(e => e.type === 'revive' && e.second), 'second wind reports itself');
  rv.p.hp = 0; rv.phase = 'lost';
  check(!DD.canRevive(rv) && !DD.revive(rv) && rv.phase === 'lost', 'second wind works only once per run');
  const rv2 = DD.restore(DD.serialize(Object.assign(DD.newRun(78), { secondWind: true })));
  check(rv2 && rv2.secondWind === true, 'a used second wind survives save and restore');
}

// 5d. v4: start blessing, locked cards, new relics, events and stats
{
  const b = newRunRaw(41, {}); DD.drain(b);
  check(b.phase === 'boon' && b.boons.length === 3 && new Set(b.boons).size === 3 && b.boons.every(k => DD.BOONS[k]), 'a new run starts with three different blessings');
  check(DD.restore(DD.serialize(b)).phase === 'boon', 'a run saved at the blessing comes back there');
  for (const k of Object.keys(DD.BOONS)) {
    const r = newRunRaw(42, {}); DD.drain(r); r.boons = [k]; const hp = r.p.maxHp, cards = r.cards.length, lv = r.cards.reduce((t, c) => t + c.lv, 0);
    const ok = DD.chooseBoon(r, 0);
    const eff = { relic: r.relics.length === 1, gold: r.gold === 60, maxhp: r.p.maxHp === hp + 8, forge: r.cards.reduce((t, c) => t + c.lv, 0) === lv + 1, card: r.cards.length === cards + 1, pact: r.p.maxHp === hp - 10 && r.relics.length === 2, dice: r.rerolls === 3 }[k];
    check(ok && r.phase === 'turn' && r.boon === k && eff && !r.relics.includes('phoenix'), `blessing ${k} does what it says, then the first fight starts`);
  }
  check(!DD.chooseBoon(newRunRaw(43, { boon: false }), 0), 'no blessing once the run has started');
  const locked = DD.LOCKED_CARDS;
  check(locked.length === 5 && locked.every(id => DD.CARDS[id]), '5 cards are locked behind achievements');
  const seenIn = unlocked => { const seen = new Set(); for (let i = 0; i < 400; i++) { const r = DD.newRun(5000 + i, { unlocked }); DD.drain(r); r.phase = 'map'; r.floor = 2; r.doors = [{ t: 'shop' }, { t: 'rest' }]; DD.chooseDoor(r, 0); r.shop.items.forEach(it => it.kind === 'card' && seen.add(it.id)); } return seen; };
  const s0 = seenIn([]), s1 = seenIn(['pierce']);
  check(!locked.some(id => s0.has(id)), 'locked cards never show up before they are unlocked');
  check(s1.has('pierce') && !locked.filter(id => id !== 'pierce').some(id => s1.has(id)), 'an unlocked card joins the shop and reward pool');
  // new cards
  const fresh = seed => { const r = DD.newRun(seed, { unlocked: locked }); DD.drain(r); r.e.block = 0; r.e.hp = r.e.maxHp = 999; return r; };
  const put = (r, id, v, lv) => { r.cards = [{ id, lv: lv || 1, used: false }]; r.dice[0].v = v; r.dice[0].seal = false; r.chain = 0; r.lastV = null; return DD.place(r, 0, 0); };
  let r = fresh(61); put(r, 'quake', 5); check(r.e.hp === 994 && r.e.weak === 1, 'quake hits and weakens');
  r = fresh(62); r.e.poison = 4; put(r, 'venom', 2); check(r.e.poison === 8, 'venom doubles the poison on the enemy');
  r = fresh(63); r.e.poison = 0; put(r, 'venom', 2); check(r.e.poison === 3, 'venom adds a minimum when the enemy has none');
  r = fresh(64); r.cards = [{ id: 'blade', lv: 1, used: false }, { id: 'link', lv: 1, used: false }]; r.dice[0].v = 3; r.dice[1].v = 4; r.dice.forEach(d => d.seal = false); r.p.block = 0; DD.place(r, 0, 0); DD.place(r, 1, 1); check(r.p.block === 5 + 2, 'chain mail adds block per chain (on top of the chain bonus)');
  r = fresh(65); r.e.block = 20; put(r, 'pierce', 4); check(r.e.hp === 999 - 8 && r.e.block === 20, 'pierce ignores block');
  r = fresh(66); const h0 = r.p.hp; put(r, 'blood', 5); check(r.p.hp === h0 - 3 && r.e.hp === 989, 'blood blade costs 3 HP for double damage');
  // relics
  r = fresh(67); r.relics.push('loaded'); r.e.intent = { t: 'buff', v: 1 }; DD.endTurn(r); check(r.dice[0].v === 6, 'loaded die: the first die each turn is a 6');
  r = fresh(68); r.relics.push('fang'); r.p.hp = 20; r.cards = [{ id: 'great', lv: 1, used: false }]; r.dice[0].v = 6; r.dice[0].seal = false; DD.place(r, 0, 0); check(r.p.hp === 22, 'fang heals 2 on a 12+ hit');
  // stats used by achievements
  r = fresh(69); r.e.hp = 5; r.e.poison = 6; r.e.intent = { t: 'buff', v: 1 }; r.e.elite = true; DD.endTurn(r);
  check(r.phase === 'reward' && r.stats.poisonDmg === 6 && r.stats.elites === 1 && r.stats.flawless === 1, 'the run counts poison damage, elites and fights won without losing HP');
  r = fresh(70); put(r, 'blade', 6); check(r.stats.bigHit === 6, 'the run remembers its biggest hit');
}

// 4b. round 6 (rules v2): combos and weekly twists
{
  const fresh = (seed, o) => { const r = DD.newRun(seed, o); DD.drain(r); r.e.block = 0; r.e.hp = r.e.maxHp = 999; return r; };
  // poison edge: blade hits a poisoned enemy for +2
  let r = fresh(80); r.cards = [{ id: 'blade', lv: 1, used: false }]; r.syn = ['poison']; r.e.poison = 3; r.dice[0].v = 4; r.dice[0].seal = false; r.chain = 0; r.lastV = null; DD.place(r, 0, 0);
  check(r.e.hp === 999 - 6, 'poison edge combo: +2 damage to a poisoned enemy');
  r = fresh(81, { rv: 1 }); r.cards = [{ id: 'blade', lv: 1, used: false }]; r.syn = ['poison']; r.e.poison = 3; r.dice[0].v = 4; r.dice[0].seal = false; r.chain = 0; r.lastV = null; DD.place(r, 0, 0);
  check(r.e.hp === 999 - 4, 'rules v1 ignore combos (old codes replay the same)');
  // combos turn on from the deck and relics, and send one event when they do
  r = DD.newRun(82, { hero: 'wanderer', boon: false }); DD.drain(r);
  check(r.syn.length === 0, 'the starting wanderer deck has no combo');
  const s2 = DD.newRun(83, { boon: false }); DD.drain(s2); s2.phase = 'reward'; s2.rewards = [{ kind: 'card', id: 'rampart' }];
  DD.pickReward(s2, 0, 3); const evs = DD.drain(s2);
  check(s2.syn.includes('iron') && evs.some(e => e.type === 'syn' && e.id === 'iron'), 'taking a rampart next to a shield turns on the iron wall combo, with one event');
  const b0 = s2.p.block; s2.phase = 'turn'; s2.cards.forEach(c => c.used = false); const si = s2.cards.findIndex(c => c.id === 'shield'); s2.dice[0].v = 3; s2.dice[0].used = false; s2.dice[0].seal = false; s2.chain = 0; s2.lastV = null; DD.place(s2, 0, si);
  check(s2.p.block === b0 + 4, 'iron wall: every block gain +1');
  const alc = DD.newRun(84, { hero: 'alchemist', boon: false }); check(alc.syn.includes('poison'), 'the alchemist starts with the poison edge combo');
  // weekly twists
  const W = id => DD.newRun(90, { mut: id, boon: false });
  check(W('glass').p.maxHp === Math.round(50 * 0.6) && DD.newRun(90, { mut: 'glass', rv: 1, boon: false }).p.maxHp === 50, 'glass cannon: 60% max HP (and only under rules v2)');
  check(W('rich').gold === 120, 'rich start: 120 gold');
  check(W('relic').relics.length === 2 && W('relic').p.maxHp === 35, 'relic hunt: two relics, 15 less max HP');
  check(W('swift').rerolls === DD.newRun(90, { boon: false }).rerolls + 1, 'swift hands: one more reroll');
  const hv = W('heavy'); let low = 0; for (let i = 0; i < 200; i++) { hv.rerolls = 1; hv.dice.forEach(d => { d.used = false; d.lock = false; d.seal = false; }); DD.reroll(hv); hv.dice.forEach(d => { if (d.v <= 2) low++; }); }
  check(low === 0, 'heavy dice: no 1 or 2 is ever rolled');
  const ch = W('chain'); ch.cards = [{ id: 'blade', lv: 1, used: false }, { id: 'blade', lv: 1, used: false }]; ch.e.block = 0; ch.dice[0].v = 3; ch.dice[1].v = 3; ch.dice.forEach(d => d.seal = false); DD.place(ch, 0, 0); const h1 = ch.e.hp; DD.place(ch, 1, 1);
  check(h1 - ch.e.hp === 3 + 1 + 1, 'chain festival: chain bonus +1');
  for (const m of DD.MUT_ORDER) {
    let w = 0, end = 0; const n = 300;
    for (let i = 0; i < n; i++) { const s = playRun(Object.assign({}, DD, { newRun: (seed, o) => newRunRaw(seed, Object.assign({}, o, { mut: m })) }), 500000 + i * 31, {}); if (s.phase === 'won') w++; if (s.phase === 'won' || s.phase === 'lost') end++; }
    check(end === n && w / n >= 0.2 && w / n <= 0.6, `weekly twist ${m}: every run ends, bot wins ${(w / n * 100).toFixed(0)}% (20-60%)`);
  }
}

// 5. balance sim
{
  const res = {};
  for (const asc of [0, 1]) {
    let w = 0, turns = 0, fights = 0, maxTurns = 0; const deaths = Array(11).fill(0);
    for (let i = 0; i < N; i++) { const s = playRun(DD, i * 7919 + 1, { asc, boon: true }); if (s.phase === 'won') w++; else deaths[s.floor]++; turns += s.stats.turns; fights += s.stats.kills + (s.phase === 'lost' ? 1 : 0); }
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

// 6. the adventure map: round 7 stages, played as one run from 1-1 since round 8, growth with no top level since round 9
{
  const B = require('./bot.js');
  const step = r => { if (r.phase === 'turn') B.botTurn(DD, r); else if (r.phase === 'reward') B.botReward(DD, r); else B.botRoom(DD, r); return DD.drain(r); };
  const play = (r, evs) => { let k = 0; while (r.phase !== 'won' && r.phase !== 'lost' && k++ < 20000) { const e = step(r); if (evs) evs.push(...e); } return r; };
  check(DD.CHAPTERS.length === 6 && DD.STAGES.length === 48, `6 chapters, 48 stages (${DD.STAGES.length})`);
  check(DD.STAGES.every((d, i) => d.id === `${Math.floor(i / 8) + 1}-${i % 8 + 1}` && DD.STAGE_BY_ID[d.id] === d), 'stage ids run 1-1 .. 6-8 in order');
  check(DD.STAGES.every(d => d.fights.length >= 1 && d.fights.length <= 3 && d.fights.every(f => DD.ENEMIES[f.id] && f.f >= 1 && f.f <= 10)), 'every stage has 1 to 3 fights against real enemies');
  check(DD.CHAPTERS.every((C, i) => { const d = DD.STAGE_BY_ID[`${i + 1}-8`]; return d.fights[d.fights.length - 1].id === C.boss; }), 'each chapter ends with its boss at stage 8');
  check(DD.STAGES.every(d => DD.GOALS[d.goal.k] && d.goal.v > 0 && DD.stageGoalText(d.goal).length > 3 && d.k > 0 && d.k <= 12), 'every stage has a strength factor and a star goal with a text');
  check(DD.STAGES.slice(0, 3).every(d => d.k <= 1.6), 'the first three stages stay gentle');
  const a = DD.newChain({ hero: 'wanderer', seed: 5 });
  check(a.phase === 'turn' && a.stage.id === '1-1' && a.stage.i === 0 && a.stage.done.length === 0 && a.e.id === DD.STAGE_BY_ID['1-1'].fights[0].id, 'a map run starts at 1-1');
  check(DD.newChain({ hero: 'nobody' }).hero === 'wanderer' && DD.newChain({ hero: 'alchemist' }).p.maxHp >= 50, 'unknown heroes fall back to the wanderer; every hero starts with at least 50 HP');
  { const mc = DD.shareCode(play(DD.newChain({ seed: 3 }))), mv = DD.verifyCode(mc);
    check(/^m/.test(DD.specOf(a)) && /^DD3-m/.test(mc) && mv.ok && mv.kind === 'map', 'map runs make a DD3 share code that checks out (round 11)'); }
  // the start bonus: more max HP, upgraded cards, relics; capped
  const p0 = DD.newChain({ hero: 'guardian', seed: 9 }), p1 = DD.newChain({ hero: 'guardian', seed: 9, bonus: { hp: 7, ups: 3, relics: 2 } }), p2 = DD.newChain({ hero: 'guardian', seed: 9, bonus: { hp: 999, ups: 99, relics: 99 } });
  const lv = s => s.cards.reduce((x, c) => x + c.lv, 0);
  check(p1.p.maxHp === p0.p.maxHp + 7 + (p1.relics.includes('heart') ? 12 : 0) && p1.p.hp === p1.p.maxHp && lv(p1) === lv(p0) + 3 && p1.relics.length === 2 && !p1.relics.includes('phoenix'), 'the start bonus adds max HP, card upgrades and relics');
  check(p2.stage.bonus.hp === 999 && p2.p.maxHp >= p0.p.maxHp + 999 && lv(p2) === lv(p0) + 99 && p2.relics.length >= 3 && new Set(p2.relics).size === p2.relics.length && !p2.relics.includes('phoenix'), 'the start bonus has no top: every point of HP and every upgrade lands, relics stop only when there are none left');
  const p3 = DD.newChain({ hero: 'guardian', seed: 9, bonus: { hp: 1e300, ups: 1e12, relics: 1e9 } });
  check(isFinite(p3.p.maxHp) && p3.cards.every(c => isFinite(c.lv)) && lv(p3) >= lv(p0) + 1e12 - p3.cards.length && p3.relics.length === DD.relicSlots(p3), 'a huge start bonus stays finite, is spread over every card, and fills the relic slots');
  // within a stage: a reward between fights, no gold, no forks
  let two = null; for (let i = 0; i < 60 && !two; i++) { const s = DD.newChain({ seed: i }); DD.drain(s); let k = 0; while (s.stage.done.length < 2 && s.phase !== 'lost' && k++ < 400) step(s); if (s.phase === 'reward') step(s); if (s.phase === 'turn' && s.stage.id === '1-3') { while (s.phase === 'turn' && k++ < 600) step(s); if (s.phase === 'reward' && s.stage.i === 1) two = s; } }
  check(!!two && two.rewards.length >= 2 && two.lastGold === 0, 'after the first fight of a stage comes a reward, with no gold');
  if (two) { DD.skipReward(two); DD.drain(two); check(two.phase === 'turn' && two.e.id === DD.STAGE_BY_ID['1-3'].fights[1].id, 'skipping the reward goes straight to the next fight (no forks, no shop)'); }
  // carry-over: after a stage the run goes on with the same HP (plus a little), cards and relics
  let carryOk = 0, carryBad = 0, bossHeal = 0, bossRelic = 0;
  for (let i = 0; i < 30; i++) {
    const s = DD.newChain({ hero: 'wanderer', seed: 300 + i }); DD.drain(s); let k = 0;
    while (s.phase !== 'won' && s.phase !== 'lost' && k++ < 20000) {
      const n0 = s.stage.done.length, max0 = s.p.maxHp, cards0 = JSON.stringify(s.cards.map(c => c.id + c.lv)), rel0 = s.relics.join(), wasBoss = DD.STAGE_BY_ID[s.stage.id].n === 8;
      const evs = step(s);
      if (s.stage.done.length > n0 && s.phase === 'reward') {
        const cl = evs.find(e => e.type === 'stageClear'), hl = evs.filter(e => e.type === 'heal').pop();
        const sameDeck = JSON.stringify(s.cards.map(c => c.id + c.lv)) === cards0 && s.relics.join() === rel0;
        if (cl && sameDeck && s.p.maxHp === max0 && s.stage.i === 0 && s.stage.id === DD.STAGES[n0 + 1].id) carryOk++; else carryBad++;
        if (wasBoss && hl) bossHeal++;
        if (wasBoss && (s.rewards.some(o => o.kind === 'relic') || s.relics.length >= Object.keys(DD.RELICS).length)) bossRelic++; // unless every relic is owned
      }
    }
  }
  check(carryOk > 100 && carryBad === 0, `HP, cards and relics carry from stage to stage (${carryOk} stage changes)`);
  check(bossHeal > 5 && bossRelic === bossHeal, 'after a chapter boss the hero heals and the reward holds a relic');
  // stars are reported at each stage clear, and they match the rule
  let starOk = true, seenBits = 0, clears = 0, ends = { won: 0, lost: 0 };
  for (let i = 0; i < 24; i++) {
    const evs = [], r = play(DD.newChain({ hero: ['wanderer', 'guardian', 'gambler', 'alchemist'][i % 4], seed: 700 + i }), evs);
    const cl = evs.filter(e => e.type === 'stageClear');
    starOk = starOk && cl.length === r.stage.done.length && cl.every((e, j) => e.id === DD.STAGES[j].id && r.stage.done[j][0] === e.id && r.stage.done[j][1] === e.v && (e.v & 1) && e.v <= 7);
    cl.forEach(e => { seenBits |= e.v; clears++; }); ends[r.phase]++;
    starOk = starOk && r.phase === 'lost' && r.stage.id === DD.stageAt(DD.chainCleared(r)).id;
  }
  check(starOk && (seenBits & 6) === 6 && clears > 100, 'every stage clear reports its stars (1 clear, 2 a third of HP left, 4 the goal) in order');
  check(ends.lost === 24, 'every map run ends when the hero falls (there is no last stage any more)');
  // save and restore in the middle of a run (after a few stages)
  const m1 = DD.newChain({ hero: 'guardian', seed: 77 }); DD.drain(m1);
  for (let i = 0; i < 400 && m1.stage.done.length < 5 && m1.phase !== 'lost'; i++) step(m1);
  const m2 = DD.restore(DD.serialize(m1));
  const out = r => { play(r); return r.phase + ':' + r.p.hp + ':' + r.stats.turns + ':' + JSON.stringify(r.stage.done); };
  check(!!m2 && m2.stage && m2.stage.id === m1.stage.id && m2.stage.done.length === 5 && out(m1) === out(m2), 'a restored map run plays out exactly like the original');
  check(DD.restore(JSON.stringify(Object.assign(JSON.parse(DD.serialize(m1)), { phase: 'turn', stage: { id: '2-6', i: 0 } }))) === null, 'a single-stage try saved by round 7 is not resumed');
  // round 9: the endless tower after 6-8
  const t1 = DD.stageAt('T1');
  check(t1 && t1.idx === 48 && t1.tower && DD.stageAt(48) === t1 && DD.stageAt('T1') === t1 && DD.stageName('T3') === '탑 3층' && DD.stageName('2-5') === '2-5', 'after 6-8 come the tower floors T1, T2, ... (shown as 탑 1층 ...)');
  check(DD.stageAt('T0') === null && DD.stageAt('7-1') === null && DD.stageAt('x') === null && DD.stageAt(-1) === null && DD.stageAt(2.5) === null, 'made-up stage ids are not stages');
  const tw = [48, 49, 55, 100, 300].map(i => DD.stageAt(i));
  check(tw.every(d => d.goal === null && d.fights.length >= 1 && d.fights.every(f => DD.ENEMIES[f.id])) && tw[3].hp > tw[0].hp && tw[4].dmg > tw[3].dmg && tw[0].hp > DD.stageAt('6-7').hp, 'tower floors have no star goal and keep getting stronger');
  check(DD.STAGES.every((d, i) => i === 0 || d.hp / DD.STAGES[i - 1].hp > 0.5), 'stage strength has no sudden drops');
  // permanent upgrades and hero levels: no top level, rising cost
  check(DD.UPG_ORDER.length === 6 && DD.UPG_ORDER.every(id => { for (let L = 0; L < 400; L++) if (!(DD.upgCost(id, L + 1) > DD.upgCost(id, L)) || !isFinite(DD.upgCost(id, L + 1))) return false; return DD.UPG[id].t(7).length > 1 && DD.UPG[id].d.length > 1; }), 'every upgrade costs more each level and has no last level');
  check(DD.heroLevel(0).lv === 1 && DD.heroLevel(DD.heroNeed(1)).lv === 2 && DD.heroLevel(1e9).lv > 100 && DD.heroLevel(1e9).into < DD.heroLevel(1e9).need, 'hero levels go on with no top level');
  const pw = DD.power({ atk: 10, hp: 5, def: 3, heal: 0, rune: 2 }, 6);
  check(Math.abs(pw.atk - 2 * 1.2) < 1e-9 && Math.abs(pw.hp - 1.5 * 1.2) < 1e-9 && Math.abs(pw.def - 1.3) < 1e-9 && Math.abs(pw.rune - 1.2) < 1e-9 && Math.abs(pw.heal - 0.15) < 1e-9 && DD.power({ heal: 500 }, 1).heal < 1, 'power: +10% a level, +4% damage and HP a hero level, healing never passes 100%');
  const u0 = DD.newChain({ hero: 'guardian', seed: 9 }), u1 = DD.newChain({ hero: 'guardian', seed: 9, up: { hp: 10, atk: 'x', def: -3 }, lv: 1 });
  check(u1.p.maxHp === Math.round(u0.p.maxHp * 2) && u1.p.hp === u1.p.maxHp && u1.stage.up.atk === 0 && u1.stage.up.def === 0 && u1.pw.atk === 1, 'upgrades raise max HP; bad levels count as 0');
  const strong = DD.newChain({ hero: 'wanderer', seed: 11, up: { atk: 20 } }), weak = DD.newChain({ hero: 'wanderer', seed: 11 });
  strong.e.hp = weak.e.hp = 9999; strong.e.block = weak.e.block = 0; strong.dice.forEach(d => { d.v = 6; }); weak.dice.forEach(d => { d.v = 6; });
  const atkSlot = weak.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk');
  DD.place(weak, 0, atkSlot); DD.place(strong, 0, atkSlot);
  const dealt = r => DD.drain(r).filter(e => e.type === 'hit').reduce((x, e) => x + e.v, 0), dw = dealt(weak), ds = dealt(strong);
  check(dw > 0 && ds === Math.round(dw * 3) || (dw > 0 && Math.abs(ds - dw * 3) <= 1), `+20 attack levels: three times the damage (${dw} → ${ds})`);
  // runes and XP at every stage clear; the run goes on past 6-8 into the tower
  const st = DD.newChain({ hero: 'gambler', seed: 21, up: { atk: 60, hp: 60, def: 30, heal: 30, rune: 10 }, lv: 40 }), sev = [];
  for (let k = 0; k < 60000 && st.phase !== 'lost' && DD.chainCleared(st) < 52; k++) sev.push(...step(st));
  const sc = sev.filter(e => e.type === 'stageClear');
  check(DD.chainCleared(st) >= 52 && st.phase !== 'won' && st.stage.id.startsWith('T') && sev.filter(e => e.type === 'mapClear').length === 1, `a strong run clears 6-8 and goes on into the tower (${DD.chainCleared(st)} stages)`);
  check(sc.every(e => e.xp === DD.stageRunes(DD.stageAt(e.id).idx) && e.runes >= Math.round(e.xp * 2) && e.runes <= Math.round(e.xp * 2 * 1.9)) && st.stage.runes === sc.reduce((x, e) => x + e.runes, 0) && sc[50].runes > sc[2].runes, 'every stage gives runes (more further in, +10% a rune level) and XP');
  const st2 = DD.restore(DD.serialize(st));
  check(st2 && st2.pw.atk === st.pw.atk && st2.stage.runes === st.stage.runes && st2.stage.id === st.stage.id, 'a saved tower run keeps its power and runes');
  // round 10: dice hands, relic slots and relic pairs (adventure map only)
  const HO = DD.handOf;
  check(HO([1, 2, 3, 5, 5]) === 'pair' && HO([2, 2, 4, 4, 6]) === 'two' && HO([3, 3, 3, 1, 6]) === 'three' && HO([1, 2, 3, 4, 6]) === 'run4' && HO([2, 2, 5, 5, 5]) === 'full' && HO([2, 3, 4, 5, 6]) === 'run5' && HO([6, 6, 6, 6, 1]) === 'four' && HO([4, 4, 4, 4, 4]) === 'five' && HO([1, 2, 4, 5, 6]) === 'none' && HO([1, 1, 2, 3, 4, 5]) === 'run5', 'dice hands are read from the dice');
  check(DD.HAND_ORDER.every((id, k) => k === 0 || DD.HANDS[id].m > DD.HANDS[DD.HAND_ORDER[k - 1]].m - 0.25), 'better hands multiply more');
  const hs = DD.newChain({ hero: 'wanderer', seed: 11 }); hs.e.hp = 9999; hs.e.block = 0; hs.dice.forEach((d, k) => { d.v = [5, 5, 5, 2, 2][k]; });
  check(DD.handNow(hs) === 'full', 'before a die is placed the hand follows the dice');
  const hci = hs.cards.findIndex(c => c.id === 'blade'); DD.place(hs, 0, hci); const he = DD.drain(hs), hh = he.find(e => e.type === 'hit');
  check(hs.hand && hs.hand.id === 'full' && he.some(e => e.type === 'hand' && e.id === 'full') && hh && hh.calc && hh.calc.hm === 2 && hh.calc.hb === 4 && hh.v === Math.round((5 + 4) * 2), `a full house adds 4 and doubles a blade hit (${hh && hh.v})`);
  hs.dice[3].v = 6; check(DD.handNow(hs) === 'full', 'the hand stays set for the rest of the turn');
  hs.stage.hl.full = 3; check(DD.handVal(hs, 'full').m === 2.5 && DD.handVal(hs, 'full').b === 8 && DD.handLv(hs, 'pair') === 1, 'hand levels raise base and multiplier, with no top');
  check(DD.handVal(Object.assign({}, hs, { stage: Object.assign({}, hs.stage, { hl: { five: 1e300 } }) }), 'five').m > 1e299, 'hand levels stay finite at any size');
  const ten = DD.newRun(5, { hero: 'wanderer', boon: false }); ten.e.hp = 9999; ten.e.block = 0; ten.dice.forEach((d, k) => { d.v = [5, 5, 5, 2, 2][k]; });
  DD.place(ten, 0, ten.cards.findIndex(c => c.id === 'blade')); const th = DD.drain(ten).find(e => e.type === 'hit');
  check(th && th.v === 5 && !th.calc && !ten.hand, 'the 10-floor run has no dice hands (its share codes replay as before)');
  let handR = 0; for (let i = 0; i < 40; i++) { const r = DD.newChain({ seed: 100 + i }); r.e.hp = 1; r.dice[0].v = 6; DD.place(r, 0, r.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk' && DD.COND[DD.CARDS[c.id].cond].ok(6))); DD.drain(r); if (r.phase === 'reward' && r.rewards.some(o => o.kind === 'hand')) { handR++; const k = r.rewards.findIndex(o => o.kind === 'hand'), id = r.rewards[k].id; DD.pickReward(r, k); if (handR === 1) check(r.stage.hl[id] === 2, 'a hand reward levels that hand up for the run'); } }
  check(handR > 5, `dice hand rewards show up between fights (${handR} of 40)`);
  const rs = DD.newChain({ hero: 'wanderer', seed: 3, bonus: { relics: 9 } });
  check(DD.relicSlots(rs) === 5 && rs.relics.length === 5 && DD.relicsFull(rs) && DD.relicSlots(DD.newChain({ seed: 3, up: { slot: 2 } })) === 7 && !rs.relics.includes('purse') && !rs.relics.includes('coupon'), 'the map has 5 relic slots, more with the slot upgrade, and no gold relics');
  rs.phase = 'reward'; rs.rewards = [{ kind: 'relic', id: 'phoenix' }]; const old = rs.relics[1];
  check(!DD.pickReward(rs, 0) && rs.relics.length === 5, 'a relic with every slot full needs one to give up');
  rs.phase = 'reward'; check(DD.pickReward(rs, 0, 1) && rs.relics.includes('phoenix') && !rs.relics.includes(old) && rs.relics.length === 5, 'a new relic takes the place of the one given up');
  const rp1 = DD.newChain({ seed: 6, bonus: { relics: 0 } }); rp1.phase = 'reward'; rp1.relics = ['heart']; rp1.rewards = [{ kind: 'relic', id: 'shell' }]; DD.pickReward(rp1, 0);
  const rp2 = DD.newRun(6, { hero: 'wanderer', boon: false }); rp2.phase = 'reward'; rp2.relics = ['heart']; rp2.rewards = [{ kind: 'relic', id: 'shell' }]; DD.pickReward(rp2, 0);
  check(rp1.syn.includes('ironheart') && !rp2.syn.includes('ironheart'), 'relic pairs light up in the map and not in the 10-floor run');
  // no limits (round 9): push every number to extreme sizes; everything stays finite and a save still loads
  const finite = o => JSON.stringify(o, (k, v) => { if (typeof v === 'number' && !isFinite(v)) throw new Error('not finite at ' + k); return v; }) && true;
  const huge = DD.newChain({ hero: 'wanderer', seed: 4, up: { atk: 1e12, hp: 1e12, def: 1e12, heal: 1e12, rune: 1e12 }, lv: 1e15, bonus: { hp: 1e300, ups: 1e9, relics: 50 } });
  check(isFinite(huge.p.maxHp) && huge.p.maxHp > 1e100 && isFinite(huge.pw.atk) && huge.pw.heal <= 1 && finite(huge), 'upgrade level 10^12 and hero level 10^15 give huge but finite power');
  const hev = []; for (let k = 0; k < 20000 && huge.phase !== 'lost' && DD.chainCleared(huge) < 60; k++) hev.push(...step(huge));
  check(DD.chainCleared(huge) >= 60 && hev.every(e => Object.values(e).every(v => typeof v !== 'number' || isFinite(v))) && finite(huge), `a huge run plays on with finite numbers everywhere (${DD.chainCleared(huge)} stages)`);
  const hr = DD.restore(DD.serialize(huge)); check(hr && hr.p.maxHp === huge.p.maxHp && hr.pw.atk === huge.pw.atk && !/Infinity|NaN/.test(DD.serialize(huge)), 'a huge run saves and loads with no lost numbers');
  const maxT = 'T' + (Number.MAX_SAFE_INTEGER - DD.STAGES.length), far = DD.stageAt(maxT);
  check(far && isFinite(far.hp) && isFinite(far.dmg) && far.hp > 0 && DD.stageName(maxT).length > 2 && DD.stageAt('T' + (Number.MAX_SAFE_INTEGER)) === null && isFinite(DD.stageRunes(1e9)), 'the tower goes on to the largest exact floor number, with finite enemies and runes');
  const ft = DD.newChain({ hero: 'guardian', seed: 2 }); ft.stage.id = maxT; ft.stage.i = 0; const ftr = DD.restore(DD.serialize(ft));
  check(!ftr || isFinite(ftr.e ? ftr.e.hp : 0), 'a save from the far end of the tower never holds Infinity');
  const t0 = Date.now(); const hl = DD.heroLevel(1.7e308), hl2 = DD.heroLevel(Infinity), hl3 = DD.heroLevel(NaN);
  check(Date.now() - t0 < 50 && hl.lv > 1e100 && isFinite(hl.lv) && isFinite(hl2.lv) && hl3.lv === 1 && hl.into >= 0, 'hero level is found at once even from the largest XP');
  check([1e3, 1e6, 1e100, 1e300].every(L => DD.UPG_ORDER.every(id => isFinite(DD.upgCost(id, L)) && DD.upgCost(id, L) > 0)), 'upgrade costs stay finite at any level');
  const hit = DD.newChain({ hero: 'wanderer', seed: 11, up: { atk: 1e300 }, lv: 1e300 }); hit.e.hp = 1e300; hit.dice.forEach(d => { d.v = 6; });
  DD.place(hit, 0, hit.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk')); const hv = DD.drain(hit).filter(e => e.type === 'hit');
  check(hv.length && hv.every(e => isFinite(e.v) && e.v > 0) && isFinite(hit.e.hp), 'damage at the very top stays a finite number');
  // balance over many runs (tools/meta-tune.js): bot players keep runes, buy the cheapest upgrade and level up
  const H = ['wanderer', 'guardian', 'gambler', 'alchemist'], NP = +(process.env.META_PLAYERS || 24), NJ = 12, CAP = 60;
  const starN = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1), table = [];
  for (let p = 0; p < NP; p++) {
    const pl = { hero: H[p % 4], stars: {}, runes: 0, xp: 0, up: {} }, row = [];
    for (let j = 0; j < NJ; j++) {
      const ns = Object.values(pl.stars).reduce((a, b) => a + starN(b), 0), nb = [1, 2, 3, 4, 5, 6].filter(c => pl.stars[c + '-8']).length;
      const r = DD.newChain({ hero: pl.hero, seed: p * 7919 + j * 31 + 7, bonus: { hp: Math.floor(ns / 4), ups: Math.ceil(nb / 2), relics: Math.floor(nb / 2) }, up: pl.up, lv: DD.heroLevel(pl.xp).lv });
      for (let k = 0; k < 200000 && r.phase !== 'lost' && DD.chainCleared(r) < CAP; k++) for (const e of step(r)) if (e.type === 'stageClear') { pl.stars[e.id] = (pl.stars[e.id] || 0) | e.v; pl.runes += e.runes; pl.xp += e.xp; }
      for (;;) { const c = DD.UPG_ORDER.map(id => [id, DD.upgCost(id, pl.up[id] || 0)]).sort((x, y) => x[1] - y[1])[0]; if (c[1] > pl.runes) break; pl.runes -= c[1]; pl.up[c[0]] = (pl.up[c[0]] || 0) + 1; }
      row.push(DD.chainCleared(r));
    }
    table.push(row);
  }
  const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], col = j => table.map(r => r[j]);
  const firstClear = med(table.map(r => { const i = r.findIndex(n => n >= 48); return i < 0 ? 99 : i + 1; }));
  console.log(`  map bot over ${NJ} runs: median stages ${Array.from({ length: NJ }, (x, j) => med(col(j))).join(' ')} · first clear of all 48 at run ${firstClear}`);
  check(med(col(0)) >= 6 && med(col(0)) <= 16, 'with no upgrades a first run falls about a quarter of the way');
  check(med(col(2)) > med(col(0)) && med(col(5)) > med(col(2)), 'upgrades and levels take each run further');
  check(firstClear >= 4 && firstClear <= 11, 'with upgrades the whole map falls after several runs (about 5 to 10)');
}

// 7. round 11: seasons by date, legendary hands, card and relic variants (adventure map only)
{
  const S = k => DD.seasonOfDay(k);
  check(S(20261218).id === '2026wi' && S(20270115).id === '2026wi' && S(20270228).id === '2026wi' && S(20270301).id === '2027sp' && S(20270601).key === 'su' && S(20270915).key === 'au' && S(20271130).key === 'au' && S(20271201).id === '2027wi', 'seasons follow the months, and winter keeps the year it starts in');
  check(S(20261218).start === 20261201 && S(20261218).end === 20270301 && S(20400410).start === 20400301 && S(20400410).end === 20400601, 'each season knows its first and its next first day');
  let ok = true; for (let y = 2026; y <= 2045; y++) for (let m = 1; m <= 12; m++) { const s = S(y * 10000 + m * 100 + 15); if (!DD.SEASONS[s.key] || !(s.start <= y * 10000 + m * 100 + 15 && s.end > y * 10000 + m * 100 + 15)) ok = false; }
  check(ok, 'every month from 2026 to 2045 falls in a season that holds it');
  const plain = DD.newChain({ seed: 77 }), sp = DD.newChain({ seed: 77, season: 'sp' }), bad = DD.newChain({ seed: 77, season: 'zz' });
  check(!plain.stage.ss && sp.stage.ss === 'sp' && !bad.stage.ss, 'a map run keeps the season it started in');
  const su = DD.newChain({ seed: 77, season: 'su' });
  check(DD.handVal(su, 'pair').b === DD.handVal(plain, 'pair').b + 1 && DD.handVal(su, 'none').b === 0, 'summer adds 1 to every hand');
  const wi = DD.newChain({ seed: 77, season: 'wi', up: { def: 10 } }), w0 = DD.newChain({ seed: 77, up: { def: 10 } });
  const shield = r => { r.dice.forEach(d => { d.v = 6; }); const ci = r.cards.findIndex(c => c.id === 'shield'); DD.place(r, 0, ci); return DD.drain(r).filter(e => e.type === 'block').reduce((x, e) => x + e.v, 0); };
  const b1 = shield(wi), b0 = shield(w0);
  check(b1 > b0 && b1 === Math.round(6 * 2 * 1.15), `winter gives 15% more block (${b0} → ${b1})`);
  // legendary hands
  const lg = DD.newChain({ seed: 5 }); lg.e.hp = 99999; lg.e.block = 50; lg.dice.forEach(d => { d.v = 4; }); DD.drain(lg);
  const atk = lg.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk'); DD.place(lg, 0, atk); const le = DD.drain(lg);
  check(le.some(e => e.type === 'legend' && e.id === 'five') && lg.e.block === 50, 'five of a kind is a legendary hand, and its hits ignore block');
  check(DD.LEGEND.join() === 'run5,four,five', 'the legendary hands are the big straight, four and five of a kind');
  // variants
  const v = DD.newChain({ seed: 6 }); v.e.hp = 99999; v.e.block = 0;
  v.cards.push({ id: 'herb', lv: 1, used: false, vt: 'sturdy' }, { id: 'herb', lv: 1, used: false, vt: 'keen' }); v.dice.forEach(d => { d.v = 2; }); DD.drain(v);
  DD.place(v, 0, v.cards.length - 2); const ve = DD.drain(v);
  check(ve.some(e => e.type === 'block' && e.v === 3), 'a sturdy card also gives 3 block');
  DD.place(v, 1, v.cards.length - 1); check(v.p.charge === 3, 'a keen card makes the next hit 3 stronger');
  const rr = v.rerolls; v.cards.push({ id: 'herb', lv: 1, used: false, vt: 'lucky' }); DD.place(v, 2, v.cards.length - 1); check(v.rerolls === rr + 1, 'a lucky card gives one more reroll');
  // rewards: variants only on the map, about one card in six
  let mapV = 0, mapC = 0, shine = 0, rel = 0, runV = 0;
  for (let k = 0; k < 300; k++) {
    const m = DD.newChain({ seed: 1000 + k }); m.e.hp = 1; m.dice.forEach(d => { d.v = 6; });
    const bl = m.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk'); DD.place(m, 0, bl);
    (m.rewards || []).forEach(o => { if (o.kind === 'card') { mapC++; if (o.vt) mapV++; } if (o.kind === 'relic') { rel++; if (o.shine) shine++; } });
    const r = DD.newRun(2000 + k, { boon: false }); r.e.hp = 1; r.dice.forEach(d => { d.v = 6; }); DD.place(r, 0, 0);
    (r.rewards || []).forEach(o => { if (o.vt || o.shine) runV++; });
  }
  check(mapC > 100 && mapV / mapC > 0.1 && mapV / mapC < 0.27 && rel > 5 && runV === 0, `variants come only on the map, about 1 card in 6 (${mapV}/${mapC} cards, ${shine}/${rel} relics)`);
  const pk = DD.newChain({ seed: 7 }); pk.phase = 'reward'; pk.rewards = [{ kind: 'card', id: 'great', vt: 'bright' }, { kind: 'relic', id: 'whet', shine: true }];
  DD.pickReward(pk, 0); check(pk.cards.some(c => c.id === 'great' && c.vt === 'bright'), 'a picked variant card keeps its prefix');
  pk.phase = 'reward'; pk.rewards = [{ kind: 'relic', id: 'whet', shine: true }]; DD.pickReward(pk, 0);
  check(pk.stage.shine.includes('whet') && DD.shineN(pk) === 1, 'a shining relic is kept as shining');
  const back = DD.restore(DD.serialize(pk)); check(back.cards.some(c => c.vt === 'bright') && DD.shineN(back) === 1, 'variants survive a save and load');
  pk.relics = pk.relics.filter(r => r !== 'whet'); check(DD.shineN(pk) === 0, 'shine counts only relics still in the bag');
}

// 8. round 12: the engine marks a finish on exactly the HP left, and a fight won without losing HP
{
  const a = DD.newChain({ seed: 11 }); a.e.block = 0; a.e.hp = 99999; a.dice.forEach(d => { d.v = 6; }); DD.drain(a);
  const atk = a.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk'), s0 = DD.serialize(a);
  DD.place(a, 0, atk); const h0 = DD.drain(a).find(e => e.type === 'hit');
  check(h0 && h0.v > 0 && !h0.exact, 'a hit that leaves HP is not marked as spot on');
  const b = DD.restore(s0); b.e.hp = h0.v; DD.place(b, 0, atk); const be = DD.drain(b);
  const bk = be.find(e => e.type === 'kill');
  check(be.some(e => e.type === 'hit' && e.exact) && bk && bk.flawless === true, 'a finish on exactly the HP left is marked, and a fight with no HP lost is flawless');
  const c = DD.restore(s0); c.e.hp = h0.v - 1; DD.place(c, 0, atk); const ce = DD.drain(c);
  check(ce.some(e => e.type === 'kill') && !ce.some(e => e.exact), 'an overkill is not spot on');
  const d = DD.restore(s0); d.p.hp -= 1; d.e.hp = 1; DD.place(d, 0, atk); const dk = DD.drain(d).find(e => e.type === 'kill');
  check(dk && dk.flawless === false, 'a fight where HP was lost is not flawless');
}

// 9. round 13: golden die, first-run pair
{
  const B = require('./bot.js');
  const step = r => { if (r.phase === 'turn') B.botTurn(DD, r); else if (r.phase === 'reward') B.botReward(DD, r); else B.botRoom(DD, r); return DD.drain(r); };
  // play until the run ends; tapGold: tap the golden die at the start of each golden fight
  const play = (r, tapGold, log) => { let k = 0, gf = -1; while (r.phase !== 'won' && r.phase !== 'lost' && k++ < 20000) {
    if (r.phase === 'turn' && r.stage.gf !== gf) { gf = r.stage.gf; if (log) log.push(r.stage.gold); if (tapGold && r.stage.gold === 1) DD.goldTap(r); }
    step(r); } return r; };
  // how often: every two or three fights, never the first
  const log = []; play(DD.newChain({ seed: 41 }), false, log);
  let gaps = [], last = 0; log.forEach((g, i) => { if (g) { gaps.push(i + 1 - last); last = i + 1; } });
  check(log.length > 6 && log[0] === 0 && gaps.every((g, i) => i === 0 ? g >= 2 && g <= 3 : g >= 2 && g <= 3), `a golden die comes every 2 or 3 fights, never in the first (${gaps.join(',')})`);
  // tapping it changes nothing about the rolls: the dice come from the same rng either way
  const g1 = DD.newChain({ seed: 52 }), g2 = DD.newChain({ seed: 52 });
  let k = 0; while (!(g1.phase === 'turn' && g1.stage.gold === 1) && k++ < 3000) { step(g1); step(g2); }
  check(g1.stage.gold === 1 && g2.stage.gold === 1 && JSON.stringify(g1.dice) === JSON.stringify(g2.dice), 'two runs on one seed reach the same golden fight');
  const r0 = g1.rerolls, kind = g1.stage.gk;
  check(DD.GOLD_KINDS.includes(kind) && DD.goldTap(g1) === true && DD.goldTap(g1) === false && g1.stage.gold === 2, 'the golden die can be tapped once per fight');
  check(kind === 'roll' ? g1.rerolls === r0 + 2 : g1.stage.gx === 1, 'its gift is two rerolls or double damage this turn (' + kind + ')');
  check(DD.goldTap(DD.newChain({ seed: 52 })) === false, 'no golden die, no tap');
  // double damage: the same hit is twice as strong (before block)
  { const a = DD.newChain({ seed: 11 }); a.e.block = 0; a.e.hp = 99999; a.dice.forEach(d => { d.v = 6; }); DD.drain(a);
    const atk = a.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk'), s0 = DD.serialize(a);
    DD.place(a, 0, atk); const h1 = DD.drain(a).find(e => e.type === 'hit');
    const b = DD.restore(s0); b.stage.gold = 1; b.stage.gk = 'x2'; DD.goldTap(b); DD.place(b, 0, atk); const h2 = DD.drain(b).find(e => e.type === 'hit');
    check(h1 && h2 && Math.abs(h2.v - h1.v * 2) <= 1 && h2.calc.hm === h1.calc.hm * 2, `double damage doubles the hit (${h1 && h1.v} → ${h2 && h2.v})`);
    DD.endTurn(b); check(b.phase !== 'turn' || !b.stage.gx, 'double damage ends with the turn'); }
  // a run where the golden die was tapped still makes a share code that replays and checks out
  { const r = play(DD.newChain({ seed: 63 }), true), c = DD.shareCode(r), v = DD.verifyCode(c);
    check(/G/.test(r.inp) && v.ok && v.score === DD.mapScore(r), 'a run with golden taps makes a code that checks out'); }
  // first run: the first two rolls of the first fight always hold a pair; the flag rides in the code
  let allPair = true, other = 0;
  for (let i = 0; i < 200; i++) {
    const f = DD.newChain({ seed: 5000 + i, first: true }); if (DD.handOf(f.dice.map(d => d.v)) === 'none') allPair = false;
    const atk = f.cards.findIndex(c => DD.CARDS[c.id].kind === 'atk'); f.e.hp = 99999; DD.place(f, 0, atk); DD.endTurn(f);
    if (f.phase === 'turn' && f.turn === 2 && DD.handOf(f.dice.map(d => d.v)) === 'none') allPair = false;
    if (DD.handOf(DD.newChain({ seed: 5000 + i }).dice.map(d => d.v)) === 'none') other++;
  }
  check(allPair && other > 5, `a first run starts with a pair on its first two rolls (${other} of 200 other runs did not)`);
  const fr = DD.newChain({ seed: 77, first: true }), spec = DD.specOf(fr);
  check(/\.1$/.test(spec) && DD.fromMapSpec(spec).stage.nb === 1 && !DD.fromMapSpec(DD.specOf(DD.newChain({ seed: 77 }))).stage.nb, 'the first-run mark rides in the run spec');
  { const c = DD.shareCode(play(DD.newChain({ seed: 78, first: true }), true)), v = DD.verifyCode(c); check(v.ok, 'a first run makes a code that checks out'); }
  const old = DD.newChain({ seed: 79 }); check(!/\.1$/.test(DD.specOf(old)) && DD.fromMapSpec(DD.specOf(old)), 'specs without the mark still read as before');
}

{ // the dice of fate reads its number the Korean way: 1이 2가 3이 4가 5가 6이
  const seen = {};
  for (let k = 0; k < 200; k++) {
    const s = DD.newChain({ seed: k + 1 }); s.event = {}; const t = DD.EVENTS.fate.pick(s, 0), m = /^([1-6])(이|가) 나왔어요/.exec(t);
    check(!!m && m[2] === '이가이가가이'[m[1] - 1], 'fate text: ' + t); if (m) seen[m[1]] = 1;
  }
  check(Object.keys(seen).length === 6, 'every face of the dice of fate was read');
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
process.exit(failures ? 1 : 0);
