(function (G) {
  'use strict';
  // Planning aid: one fresh die before use, seals, rerolls, relics or chains.
  const D = G.DD, roles = ['atk', 'def', 'heal', 'util'];
  function profile(cards) {
    const r = { faces: [0, 0, 0, 0, 0, 0], roles: { atk: 0, def: 0, heal: 0, util: 0 } };
    for (const c of cards || []) {
      const C = c && D.CARDS[c.id]; if (!C) continue;
      if (roles.includes(C.kind)) r.roles[C.kind]++;
      for (let v = 1; v <= 6; v++) if (D.COND[C.cond].ok(v)) r.faces[v - 1]++;
    }
    return r;
  }
  function card(cards, incoming, replace) {
    const C = incoming && D.CARDS[incoming.id]; if (!C) return null;
    const before = profile(cards), next = (cards || []).slice();
    if (Number.isInteger(replace) && replace >= 0 && replace < next.length) next[replace] = incoming;
    else next.push(incoming);
    const after = profile(next), faces = D.COND[C.cond].faces.slice();
    return { faces, before, after, competes: faces.map(v => before.faces[v - 1]),
      newlyCovered: faces.filter(v => before.faces[v - 1] === 0),
      lost: [1,2,3,4,5,6].filter(v => before.faces[v - 1] > 0 && after.faces[v - 1] === 0) };
  }
  G.DDBuildAdvice = { profile, card };
})(typeof window !== 'undefined' ? window : globalThis);
