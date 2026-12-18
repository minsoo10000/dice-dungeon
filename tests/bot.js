// Greedy bot shared by tests and balance sim. Plays fights, rewards, forks, shops, rests and events.
function botTurn(DD, s) {
  const C = DD.CARDS;
  const incoming = () => s.e.intent ? DD.intentTotal(s, s.e.intent) : 0;
  const scoreFor = (card, d) => {
    const k = C[card.id].kind; const need = Math.max(0, incoming() - s.p.block);
    const v = d.v + (DD.chainFor(s, d.v) ? s.chain + 1 : 0);
    let sc;
    if (k === 'atk') sc = v * 1.6 + (card.id === 'great' ? v : 0) + (card.id === 'bomb' ? 14 : 0) + (card.id === 'twin' ? v : 0) + (card.id === 'gamble' ? (d.v >= 5 ? v * 2 : -2) : 0) + (card.id === 'order' ? s.chain * 4 : 0);
    else if (k === 'def') sc = need > 0 ? Math.min(need, v * (card.id === 'rampart' ? 2 : 1)) * 1.5 + 1 : 0.3;
    else if (k === 'heal') sc = (s.p.maxHp - s.p.hp) > 4 || s.p.poison > 2 ? 5 : 0.2;
    else sc = 4;
    return sc + card.lv + (DD.chainFor(s, d.v) ? 2 : 0);
  };
  const bestAssign = () => {
    let best = null;
    s.dice.forEach((d, di) => { if (d.used || d.seal) return; s.cards.forEach((c, ci) => { if (!DD.canPlace(s, di, ci)) return; const sc = scoreFor(c, d); if (!best || sc > best.sc) best = { di, ci, sc }; }); });
    return best;
  };
  // reroll phase: lock dice that fit some card well (>=4 or matching special), reroll the rest
  while (s.rerolls > 0 && s.phase === 'turn') {
    let anyBad = false;
    s.dice.forEach((d, i) => { if (d.used || d.seal) return; const fit = s.cards.some(c => !c.used && DD.COND[C[c.id].cond].ok(d.v) && C[c.id].cond !== 'any'); const want = d.v >= 4 || fit; if (!!d.lock !== want) DD.toggleLock(s, i); if (!want) anyBad = true; });
    if (!anyBad) break;
    DD.reroll(s);
  }
  // unlock through the engine so the input log (s.inp) stays a faithful record of the run
  s.dice.forEach((d, i) => { if (d.lock && !d.used && !d.seal) DD.toggleLock(s, i); });
  let a; let guard = 20;
  while (s.phase === 'turn' && (a = bestAssign()) && guard--) DD.place(s, a.di, a.ci);
  if (s.phase === 'turn') DD.endTurn(s);
}
function lowestCard(s) { return s.cards.reduce((m, c, k) => c.lv < s.cards[m].lv ? k : m, 0); }
function upgradeTarget(DD, s) {
  const up = s.cards.map((c, i) => i).filter(i => s.cards[i].lv < (DD.capLv ? DD.capLv(s) : DD.MAX_LV));
  if (!up.length) return -1;
  const atk = up.filter(i => DD.CARDS[s.cards[i].id].kind === 'atk');
  return (atk.length ? atk : up)[0];
}
function botReward(DD, s) {
  const o = s.rewards, at = k => o.findIndex(x => x.kind === k);
  let i = -1;
  if (s.p.hp < s.p.maxHp * 0.4) i = at('heal');
  if (i < 0) i = at('relic');
  if (i < 0 && s.cards.length >= 5) i = at('hand'); // the adventure map: a fuller deck levels its dice hands
  if (i < 0) i = at('card');
  if (i < 0) i = at('hand');
  if (i < 0) i = 0;
  const rep = o[i].kind === 'card' && s.cards.length >= DD.MAX_SLOTS ? lowestCard(s) : o[i].kind === 'relic' && DD.relicsFull && DD.relicsFull(s) ? 0 : undefined;
  DD.pickReward(s, i, rep);
}
function botRoom(DD, s) {
  const hpr = s.p.hp / s.p.maxHp;
  if (s.phase === 'boon') {
    const pref = ['relic', 'maxhp', 'forge', 'card', 'gold', 'dice', 'pact'];
    const i = s.boons.reduce((m, k, j) => pref.indexOf(k) < pref.indexOf(s.boons[m]) ? j : m, 0);
    return DD.chooseBoon(s, i);
  }
  if (s.phase === 'map') {
    const score = d => ({ fight: 2, elite: hpr > 0.75 ? 3 : 0, rest: hpr < 0.5 ? 5 : 1, shop: s.gold >= 80 ? 4 : 0.5, event: 2.5 }[d.t]);
    const i = score(s.doors[0]) >= score(s.doors[1]) ? 0 : 1;
    return DD.chooseDoor(s, i);
  }
  if (s.phase === 'shop') {
    const items = s.shop.items;
    let bought = true, n = 10;
    while (bought && n--) {
      bought = false;
      const order = ['relic', 'upgrade', 'card', 'heal'];
      for (const k of order) {
        const i = items.findIndex((it, j) => it.kind === k && DD.canBuy(s, j));
        if (i < 0) continue;
        if (k === 'heal' && hpr > 0.6) continue;
        if (k === 'card' && s.cards.length >= DD.MAX_SLOTS) continue;
        const arg = k === 'upgrade' ? upgradeTarget(DD, s) : undefined;
        if (DD.buy(s, i, arg)) { bought = true; break; }
      }
    }
    return DD.leaveRoom(s);
  }
  if (s.phase === 'rest') {
    const t = upgradeTarget(DD, s);
    if (hpr < 0.6 || t < 0) return DD.rest(s, 'heal');
    return DD.rest(s, 'upgrade', t);
  }
  if (s.phase === 'event') {
    if (!s.event.done) {
      const opts = DD.eventOptions(s);
      let i = opts[0].ok ? 0 : 1;
      if (s.event.id === 'spring') i = hpr < 0.7 ? 0 : 1;
      if (s.event.id === 'altar' && hpr < 0.5) i = 1;
      if (s.event.id === 'smith') i = opts[0].ok ? 0 : opts[1].ok && hpr > 0.6 ? 1 : 2;
      if (s.event.id === 'chest') i = hpr > 0.5 ? 0 : 1;
      DD.eventChoose(s, i);
    }
    return DD.leaveRoom(s);
  }
}
function playRun(DD, seed, opts) {
  const s = DD.newRun(seed, opts); let n = 0;
  while (s.phase !== 'won' && s.phase !== 'lost' && n++ < 3000) {
    if (s.phase === 'turn') botTurn(DD, s);
    else if (s.phase === 'reward') botReward(DD, s);
    else botRoom(DD, s);
    DD.drain(s);
  }
  return s;
}
module.exports = { botTurn, botReward, botRoom, playRun };
