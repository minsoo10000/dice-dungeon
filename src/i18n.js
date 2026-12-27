/* Korean and English (round 10).
 * The game is written in Korean. In English the page is translated as it is drawn: every bit of text that
 * lands on the page (text, aria-label, title, placeholder) is turned into a pattern, with names of game
 * things and numbers lifted out ("{0}층에서 쓰러졌어요"), and the pattern is looked up:
 *   - game data (cards, relics, enemies, events, ...) comes from window.DD_EN (src/i18n-data.js),
 *   - everything else from window.DD_EN_UI (src/i18n-ui.js).
 * A pattern with no English is left as it is and remembered in I18N.missing (tests fail on it).
 * The language follows the browser (Korean only when the browser prefers Korean) until the player picks one. */
(function (G) {
  'use strict';
  const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
  // a comma belongs to the number only between its digits: "방어 8, 힘 +1" is 8 and 1
  const NUM = '\\d+(?:,\\d+)*(?:\\.\\d+)?(?:e\\+?\\d+|[KMBTQ][a-z]?|[만억조경해자양구간정재극](?![가-힣]))?';
  const I = { lang: 'ko', missing: new Set(), ready: false };

  function prefers() {
    const n = G.navigator || {};
    const ls = n.languages && n.languages.length ? n.languages : [n.language || ''];
    return /^ko\b/i.test(String(ls[0] || '')) ? 'ko' : 'en';
  }
  I.detect = saved => (saved === 'ko' || saved === 'en' ? saved : prefers());

  // ---------- names of game things ----------
  let NAMES = null, NAME_RX = null, DICT = null;
  const EXACT = {};
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function addName(m, ko, en) { if (ko && en && ko !== en && HANGUL.test(ko) && ko.length >= 2) m.set(ko, en); }
  function buildNames() {
    const D = G.DD, E = G.DD_EN, m = new Map();
    if (!D || !E) return m;
    for (const id in D.CARDS) addName(m, D.CARDS[id].name, E.cards[id] && E.cards[id].name);
    for (const id in D.RELICS) addName(m, D.RELICS[id].name, E.relics[id] && E.relics[id].name);
    for (const id in D.ENEMIES) addName(m, D.ENEMIES[id].name, E.enemies[id]);
    for (const id in D.HEROES) addName(m, D.HEROES[id].name, E.heroes[id] && E.heroes[id].name);
    for (const id in D.SYN) addName(m, D.SYN[id].name, E.syn[id] && E.syn[id].name);
    for (const id in D.MUTS) addName(m, D.MUTS[id].name, E.muts[id] && E.muts[id].name);
    for (const id in D.EVENTS) addName(m, D.EVENTS[id].name, E.events[id] && E.events[id].name);
    if (D.HANDS) for (const id in D.HANDS) addName(m, D.HANDS[id].name, E.hands && E.hands[id]);
    if (D.VARIANTS && E.vars) { for (const id in D.VARIANTS) addName(m, D.VARIANTS[id].name, E.vars[id] && E.vars[id].name); if (E.shine) addName(m, D.SHINE.name, E.shine.name); }
    // upgrade names (공격력, 방어, 회복 …) are everyday words, so they are translated as text, not lifted out as names
    (D.CHAPTERS || []).forEach((c, i) => addName(m, c.name, E.chapters[i] && E.chapters[i].name));
    (D.ZONES || []).forEach((z, i) => addName(m, z, E.zones[i]));
    if (D.chapterAt) { const t = D.chapterAt(1e6); if (t) addName(m, t.name, E.tower.name); }
    return m;
  }
  // a pattern: names and numbers become {0}, {1}, ... in the order they appear
  function pattern(text) {
    const args = [], kinds = [];
    const key = text.replace(NAME_RX, (all, url, name, num) => {
      args.push(url || (name ? NAMES.get(name) : num)); kinds.push(url ? 'u' : name ? 'n' : '#');
      return '{' + (args.length - 1) + '}';
    }).replace(/(\{\d+\})(를|을|가|이|는|은|와|과|로|으로)(?=$|[\s.,!?·:)」』"'…/])/g, (a, p, j) => p + ({ 를: '을', 가: '이', 는: '은', 와: '과', 로: '으로' }[j] || j))
      .replace(/(\{\d+\})(예요|이에요)/g, '$1이에요').replace(/(\{\d+\})(라는|이라는)/g, '$1이라는').replace(/(\{\d+\})(야|이야)(?=$|[\s.,!?])/g, '$1이야');
    return { key, args, kinds };
  }
  const fill = (tpl, args) => tpl.replace(/\{(\d+)\}/g, (a, i) => (args[+i] != null ? args[+i] : ''));
  // English template for a Korean text and its English twin: the same names and numbers become the same {n}
  function twin(ko, en) {
    const p = pattern(ko); let t = String(en);
    const used = [];
    p.args.forEach((a, i) => {
      const rx = p.kinds[i] === 'n' ? new RegExp(esc(a)) : new RegExp('(?<![\\d.{])' + esc(String(a)) + '(?![\\d.}])');
      const m = rx.exec(t);
      if (m && !used.includes(m.index)) { t = t.slice(0, m.index) + '{' + i + '}' + t.slice(m.index + m[0].length); used.push(m.index); }
    });
    return [p.key, t];
  }
  function buildDict() {
    const d = {}, D = G.DD, E = G.DD_EN;
    const put = (ko, en) => { if (typeof ko !== 'string' || typeof en !== 'string' || !HANGUL.test(ko)) return; const [k, v] = twin(ko, en);
      // a text that is all number ("6만" reads as 60,000) is kept word for word, so a lone {0} never turns into it
      if (!HANGUL.test(k)) { EXACT[ko] = en; return; }
      if (!(k in d)) d[k] = v; };
    if (D && E) {
      for (const id in D.COND) put(D.COND[id].label, E.cond[id]);
      // from the top level down, so that the words kept are the ones for many ("+2 rerolls"); one() below makes 1 of them single
      for (const id in D.CARDS) for (let lv = 12; lv >= 1; lv--) put(D.CARDS[id].desc(lv), E.cards[id].desc(lv));
      for (const id in E.cardsw) if (D.CARDS[id].dw) for (let lv = 12; lv >= 1; lv--) put(D.CARDS[id].dw(lv), E.cardsw[id](lv));
      for (const id in E.cards3) if (D.CARDS[id].d3) for (let lv = 12; lv >= 1; lv--) put(D.CARDS[id].d3(lv), E.cards3[id](lv));
      for (const id in E.relics3) put(D.RELICS[id].d3, E.relics3[id]);
      for (const id in E.syn3) put(D.SYN[id].d3, E.syn3[id]);
      for (const id in E.perks3) put(D.HEROES[id].p3, E.perks3[id]);
      for (const id in D.HEROES) { put(D.HEROES[id].perk, E.heroes[id].perk); if (D.HEROES[id].unlock) put(D.HEROES[id].unlock.text, E.heroes[id].unlock); }
      for (const id in D.RELICS) put(D.RELICS[id].desc, E.relics[id].desc);
      for (const id in D.TRAITS) for (let n = 1; n <= 30; n++) put(D.TRAITS[id](n), E.traits[id](n));
      for (const id in D.ROOM_NAMES) put(D.ROOM_NAMES[id], E.rooms[id]);
      for (const id in D.SYN) put(D.SYN[id].desc, E.syn[id].desc);
      for (const id in D.MUTS) put(D.MUTS[id].desc, E.muts[id].desc);
      for (const id in D.BOONS) put(D.BOONS[id].t, E.boons[id].t);
      if (D.VARIANTS && E.vars) { for (const id in D.VARIANTS) put(D.VARIANTS[id].d, E.vars[id].d); if (E.shine) put(D.SHINE.d, E.shine.d); }
      // season names are one syllable (봄), so they are looked up as whole text, not lifted out as names
      if (D.SEASONS && E.seasons) for (const id in D.SEASONS) { put(D.SEASONS[id].name, E.seasons[id].name); put(D.SEASONS[id].d, E.seasons[id].d); }
      if (D.GOALS) for (const id in D.GOALS) for (let v = 1; v <= 40; v++) put(D.GOALS[id].t(v), E.goals[id].t(v));
      if (D.UPG) for (const id in D.UPG) { put(D.UPG[id].d, E.upg[id].d); for (let L = 0; L <= 60; L++) put(D.UPG[id].t(L), E.upg[id].t(L)); }
      const S = D.newRun ? D.newRun(1) : null;
      for (const id in D.EVENTS) {
        put(D.EVENTS[id].text, E.events[id].text);
        if (S) for (const full of [false, true]) {
          const s = Object.assign({}, S, { cards: full ? new Array(D.MAX_SLOTS).fill(S.cards[0]) : S.cards });
          try { const k = D.EVENTS[id].opts(s), e = E.events[id].opts(s); k.forEach((o, i) => e[i] && put(o.t, e[i].t)); } catch (e) {}
        }
      }
    }
    const U = G.DD_EN_UI || {};
    for (const k in U) d[k] = U[k];
    return d;
  }
  function init() {
    if (I.ready) return;
    NAMES = buildNames();
    const names = [...NAMES.keys()].sort((a, b) => b.length - a.length).map(esc);
    NAME_RX = new RegExp('(https?://\\S+)|' + (names.length ? '(' + names.join('|') + ')|' : '()') + '(' + NUM + ')', 'g');
    DICT = buildDict();
    I.ready = true;
  }
  // one piece of text into English (Korean stays as it is in Korean)
  const cache = new Map();
  // English counts of one: "1 waves" reads "1 wave"
  const ONE = /(^|[^\w.,\/-])1 (more |extra |new |heart |card )?(attack|ball|board|brick|burst|card|chest|coin|copie|day|elite|ember|enemie|fight|floor|foe|friend|fuse|guest|hour|item|kill|lantern|letter|level|light|memorie|merge|minute|monster|neighbour|pair|piece|record|relic|reroll|reward|ring|rune|run|second|shard|shot|slot|soul|stage|star|stone|target|tile|time|tree|trie|trip|turn|upgrade|wave|win)s\b/g;
  function one(s) { return s.replace(ONE, function (m, a, b, c) { return a + '1 ' + (b || '') + (/(cop|memor|enem|tr)ie$/.test(c) ? c.slice(0, -2) + 'y' : c); }); }
  function t(text) {
    if (I.lang !== 'en' || text == null) return text;
    text = String(text);
    if (!HANGUL.test(text)) return text;
    if (cache.has(text)) return cache.get(text);
    init();
    const lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0], core = text.trim();
    let out = tr(core);
    if (out == null) out = core;
    out = lead + one(out) + tail;
    if (cache.size > 5000) cache.clear();
    cache.set(text, out);
    return out;
  }
  // a whole text into English, or null. Texts the game joins together (lines, "a · b", "[cond] desc") are tried part by part.
  const SEPS = [/(\n)/, /(\s·\s)/, /(?<=[.!?])(\s)/, /(, )/];
  function tr(core, depth) {
    if (!HANGUL.test(core)) return core;
    const ev = G.DD_EN && G.DD_EN.misc && G.DD_EN.misc.eventResult;
    if (ev && G.DD) for (const id in G.DD.EVENTS) { const r = ev(id, core); if (r) return r; }
    if (core in EXACT) return EXACT[core];
    const p = pattern(core);
    if (p.key in DICT) return fill(DICT[p.key], p.args);
    if (!HANGUL.test(p.key)) return fill(p.key, p.args);
    const br = /^\[([^\]]+)\]\s*([\s\S]*)$/.exec(core);
    if (br) { const a = tr(br[1], 0), b = tr(br[2], 0); if (a != null && b != null) return '[' + a + '] ' + b; }
    for (let i = depth || 0; i < SEPS.length; i++) {
      const parts = core.split(SEPS[i]);
      if (parts.length < 2) continue;
      const out = parts.map(x => (x.trim() ? tr(x.trim(), i + 1) : x));
      if (out.every(x => x != null)) return parts.map((x, k) => (x.trim() ? x.match(/^\s*/)[0] + out[k] + x.match(/\s*$/)[0] : x)).join('');
      return null; // the parts that are missing were noted below
    }
    I.missing.add(p.key);
    return null;
  }
  I.t = t;
  I.has = text => { init(); const p = pattern(String(text).trim()); return String(text).trim() in EXACT || p.key in DICT || !HANGUL.test(p.key); };
  I.patternOf = text => { init(); return pattern(String(text)).key; };

  // ---------- the page ----------
  const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) { const v = node.nodeValue; if (HANGUL.test(v)) { const n = t(v); if (n !== v) node.nodeValue = n; } return; }
    if (node.nodeType !== 1) return;
    if (node.getAttribute('lang') === 'ko') return; // the name of the Korean language itself
    const tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT' && node.type !== 'button') { ATTRS.forEach(a => attr(node, a)); return; }
    ATTRS.forEach(a => attr(node, a));
    for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
  }
  function attr(el, a) { const v = el.getAttribute && el.getAttribute(a); if (v && HANGUL.test(v)) { const n = t(v); if (n !== v) el.setAttribute(a, n); } }
  let obs = null;
  function watch() {
    if (obs || !G.MutationObserver || !G.document || !G.document.body) return;
    obs = new G.MutationObserver(recs => {
      if (I.lang !== 'en') return;
      for (const r of recs) {
        if (r.type === 'characterData') walk(r.target);
        else if (r.type === 'attributes') attr(r.target, r.attributeName);
        else r.addedNodes.forEach(walk);
      }
    });
    obs.observe(G.document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  const HEAD = {
    ko: { title: '주사위 던전', desc: '주사위를 굴려 카드에 놓고 몬스터를 쓰러뜨리는 턴제 로그라이트 웹 게임' },
    en: { title: 'Dice Dungeon', desc: 'Roll dice, drop them on cards and knock out monsters. A cozy turn-based roguelite you can play in your browser.' },
  };
  I.set = function (lang) {
    I.lang = lang === 'en' ? 'en' : 'ko';
    const doc = G.document;
    if (doc) {
      doc.documentElement.lang = I.lang;
      doc.documentElement.classList.toggle('lang-en', I.lang === 'en');
      doc.title = HEAD[I.lang].title;
      const m = doc.querySelector('meta[name="apple-mobile-web-app-title"]'); if (m) m.setAttribute('content', HEAD[I.lang].title);
      const ds = doc.querySelector('meta[name="description"]'); if (ds) ds.setAttribute('content', HEAD[I.lang].desc);
      if (I.lang === 'en') { watch(); walk(doc.body); }
    }
    return I.lang;
  };
  I.name = () => HEAD[I.lang].title;
  G.I18N = I;
})(typeof window !== 'undefined' ? window : globalThis);
