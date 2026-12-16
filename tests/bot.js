// Greedy bot shared by tests and balance sim.
function botTurn(DD, s) {
  const C = DD.CARDS;
  const incoming = () => s.e.intent ? DD.intentTotal(s, s.e.intent) : 0;
  const scoreFor = (card, v) => {
    const k = C[card.id].kind; const need = Math.max(0, incoming() - s.p.block);
    let sc;
    if (k === 'atk') sc = v * 1.6 + (card.id === 'great' ? v : 0) + (card.id === 'bomb' ? 14 : 0) + (card.id === 'twin' ? v : 0) + (card.id === 'gamble' ? (v >= 5 ? v * 2 : -2) : 0);
    else if (k === 'def') sc = need > 0 ? Math.min(need, v * (card.id === 'rampart' ? 2 : 1)) * 1.5 + 1 : 0.3;
    else if (k === 'heal') sc = (s.p.maxHp - s.p.hp) > 4 ? 5 : 0.2;
    else sc = 4;
    return sc + card.lv;
  };
  const bestAssign = () => {
    let best = null;
    s.dice.forEach((d, di) => { if (d.used) return; s.cards.forEach((c, ci) => { if (!DD.canPlace(s, di, ci)) return; const sc = scoreFor(c, d.v); if (!best || sc > best.sc) best = { di, ci, sc }; }); });
    return best;
  };
  // reroll phase: lock dice that fit some card well (>=4 or matching special), reroll the rest
  while (s.rerolls > 0 && s.phase === 'turn') {
    let anyBad = false;
    s.dice.forEach(d => { if (d.used) return; const fit = s.cards.some((c, ci) => !c.used && DD.COND[C[c.id].cond].ok(d.v) && C[c.id].cond !== 'any'); d.lock = d.v >= 4 || fit; if (!d.lock) anyBad = true; });
    if (!anyBad) break;
    DD.reroll(s);
  }
  s.dice.forEach(d => d.lock = false);
  let a; let guard = 20;
  while (s.phase === 'turn' && (a = bestAssign()) && guard--) DD.place(s, a.di, a.ci);
  if (s.phase === 'turn') DD.endTurn(s);
}
function botReward(DD, s) {
  const o = s.rewards;
  // prefer relic, then upgrade of attack card, then card, heal if low
  let i = -1;
  if (s.p.hp < s.p.maxHp * 0.4) i = o.findIndex(x => x.kind === 'heal');
  if (i < 0) i = o.findIndex(x => x.kind === 'relic');
  if (i < 0) i = o.findIndex(x => x.kind === 'card');
  if (i < 0) i = 0;
  let rep;
  if (o[i].kind === 'card' && s.cards.length >= DD.MAX_SLOTS) { rep = s.cards.reduce((m, c, k) => c.lv < s.cards[m].lv ? k : m, 0); }
  DD.pickReward(s, i, rep);
}
function playRun(DD, seed, opts) {
  const s = DD.newRun(seed, opts); let n = 0;
  while ((s.phase === 'turn' || s.phase === 'reward') && n++ < 2000) { if (s.phase === 'turn') botTurn(DD, s); else botReward(DD, s); DD.drain(s); }
  return s;
}
module.exports = { botTurn, botReward, playRun };
