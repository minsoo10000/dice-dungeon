/* Pure checkpoint resume contract shared by Dice Dungeon and the Game Box importer. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory;
  else root.DDCHECK = factory(root.DD, root.DDSAVE);
})(typeof window !== 'undefined' ? window : globalThis, function (DD, SV) {
  'use strict';
  // Legacy restore fills optional fields and deliberately tolerates unknown fields.
  // Require just the live phase's rendering dependencies before offering a resume.
  const known = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);
  const each = (xs, valid) => Array.isArray(xs) && xs.every(valid);
  const dieFace = v => Number.isInteger(v) && v >= 1 && v <= 6;
  const object = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const numbers = (v, fields) => fields.every(k => Number.isFinite(v[k]));
  const enemyKinds = new Set(['atk','multi','atkblock','block','buff','heal','poison','seal']);
  const maxEnemyHits = Math.max(...Object.values(DD.ENEMIES).flatMap(d => d.pat.filter(p => p[0] === 'multi').map(p => p[2])));
  function liveIntent(it) {
    return object(it) && enemyKinds.has(it.t) && Number.isFinite(it.v) && it.v >= 0 &&
      (it.t !== 'multi' || Number.isInteger(it.n) && it.n >= 1 && it.n <= maxEnemyHits) &&
      (it.t !== 'atkblock' || Number.isFinite(it.b) && it.b >= 0) &&
      (it.tactic == null || ['open','shield'].includes(it.tactic));
  }
  function playableTurn(s) {
    const e = s.e, h = s.hand;
    return object(e) && liveIntent(e.intent) && typeof e.name === 'string' &&
      Number.isSafeInteger(e.step) && e.step >= 0 && e.hp > 0 && e.maxHp > 0 &&
      numbers(e,['block','str','poison','weak']) &&
      numbers(s.p,['block','str','charge','thornsTurn','poison','sealNext']) &&
      numbers(s,['rerolls','chain','turn','floor','asc','gold','fightHp0']) &&
      numbers(s.stats,['dmg','turns','kills','gold','bestChain']) &&
      each(s.path, t => typeof t === 'string') && Array.isArray(s.unlocked) &&
      s.dice.length > 0 && s.cards.length > 0 &&
      (s.lastV == null || dieFace(s.lastV)) &&
      (h == null || object(h) && known(DD.HANDS,h.id) && (h.values == null || each(h.values,dieFace))) &&
      (!s.stage && s.pw == null || object(s.pw) && numbers(s.pw,['atk','hp','def','heal','rune']));
  }
  function completePhase(s) {
    if (!s || !Number.isSafeInteger(s.seed) || !Number.isFinite(s.p.hp) ||
        !Number.isFinite(s.p.maxHp) || s.p.maxHp <= 0 ||
        !each(s.dice, d => d && dieFace(d.v)) ||
        !each(s.cards, c => c && known(DD.CARDS,c.id) && Number.isFinite(c.lv) && c.lv >= 1) ||
        !each(s.relics, id => known(DD.RELICS,id)) ||
        (s.syn != null && !each(s.syn, id => known(DD.SYN,id))) ||
        (s.e && (!known(DD.ENEMIES,s.e.id) || !Number.isFinite(s.e.hp) || !Number.isFinite(s.e.maxHp)))) return false;
    const item = o => o && (o.kind === 'card' ? known(DD.CARDS,o.id) : o.kind === 'relic' ? known(DD.RELICS,o.id) : o.kind === 'heal' && Number.isFinite(o.v));
    if (s.phase === 'turn') return playableTurn(s);
    if (s.phase === 'boon') return each(s.boons, k => known(DD.BOONS,k)) && s.boons.length > 0;
    if (s.phase === 'reward') return each(s.rewards, o => item(o) || !!o && (o.kind === 'hand' && known(DD.HANDS,o.id) ||
      o.kind === 'vigor' && !!s.stage && o.v > 0 && Number.isFinite(o.v) ||
      o.kind === 'upgrade' && Number.isInteger(o.ci) && !!s.cards[o.ci]));
    if (s.phase === 'map') return each(s.doors, o => o && known(DD.ROOM_NAMES,o.t) &&
      (!['fight','elite'].includes(o.t) || known(DD.ENEMIES,o.enemy)));
    if (s.phase === 'shop') return !!s.shop && each(s.shop.items, o => item(o) || !!o && ['upgrade','remove'].includes(o.kind));
    if (s.phase === 'event') return !!s.event && known(DD.EVENTS,s.event.id) && (!s.event.roll || dieFace(s.event.roll));
    return s.phase === 'rest';
  }
  function runKind(s) {
    if (!completePhase(s)) return '';
    if (s.challenge != null) {
      const c = s.challenge;
      return typeof c.spec === 'string' && c.spec.length <= 1024 && Number.isFinite(c.score) &&
        !!DD.runFor(c.ver, c.spec) ? 'challenge' : '';
    }
    if (s.stage) return s.daily || s.weekly ? '' : 'stage';
    if (s.daily) return !s.weekly && Number.isInteger(s.dayKey) && DD.validDay(s.dayKey) &&
      DD.daySeed(s.dayKey) === s.seed ? 'daily' : '';
    if (s.weekly) return Number.isInteger(s.weekKey) && DD.isMonday(s.weekKey) &&
      DD.hashStr('dd-weekly-' + s.weekKey) === s.seed && DD.weekMut(s.weekKey) === s.mut ? 'weekly' : '';
    return 'free';
  }
  function validateCheckpoint(raw, key) {
    try {
      const kind = runKind(DD.restore(raw));
      if (!kind) return false;
      const probe = SV.checkpoints({ getItem: k => k === key ? raw : null }, DD.restore, runKind);
      return probe.find(kind)?.key === key;
    } catch (_) { return false; }
  }
  return { runKind, validateCheckpoint };
});
