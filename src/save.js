/* 주사위 던전 — saved records: schema number, migration, backup export/import. Pure logic, no DOM.
 *
 * Rules that keep old saves working for years:
 *  - The storage keys never change ('diceDungeon.v1' for records, 'diceDungeon.run' for the 10-floor run in progress,
 *    'diceDungeon.map' for the adventure-map run in progress, added in round 8).
 *  - The schema number lives inside the records. Every change adds one step to MIGRATIONS.
 *    Steps only add or rename fields, never drop data.
 *  - Unknown fields are kept as they are, so records written by a newer version survive an older one.
 *  - The backup format matches the games box (minsoo10000.github.io/games/), so its whole-site backup file works here too.
 */
(function (root) {
  'use strict';
  var KEY = 'diceDungeon.v1', RUN_KEY = 'diceDungeon.run', MAP_KEY = 'diceDungeon.map';
  var SLOTS = Object.freeze({ free: RUN_KEY, stage: MAP_KEY, daily: 'diceDungeon.dailyRun',
    weekly: 'diceDungeon.weeklyRun', challenge: 'diceDungeon.challengeRun' });
  var SAVE_KEYS = Object.freeze([KEY].concat(Object.values(SLOTS)));
  var GIFT_KEY = 'gamebox:gift:dice';
  var BACKUP_KEYS = Object.freeze(SAVE_KEYS.concat(GIFT_KEY));
  var SCHEMA = 7;
  var APP = 'dice-dungeon';
  var BACKUP_FORMAT = 1;
  var KEEP_DAYS = 120;
  var KEEP_WEEKS = 60;
  // Supported stable hero IDs; a parity test compares the native engine table.
  var HERO_IDS = Object.freeze(['wanderer','guardian','gambler','alchemist']);

  function defaults() {
    return {
      schema: SCHEMA, best: 0, wins: 0, runs: 0, ascMax: 0, asc: 0, bestScore: 0,
      daily: {}, heroBest: {}, heroScore: {}, ach: {}, played: {}, codex: {}, weekly: {}, stages: {}, chainBest: 0, chainRuns: 0, chainWins: 0, runes: 0, upg: {}, heroXp: {}, hands: {}, handBest: {}, vars: {}, seasons: {}, mapBest: 0, mapCode: '',
      hero: 'wanderer', muted: false, vib: true, shake: true, fast: false, praise: true, tut: false, lang: ''
    };
  }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  // The documented round-4 compatibility fixture includes a 'knight' selection,
  // which is no longer playable. Preserve its historical records, not the invalid selection.
  function legacyKnight(d) {
    return isObj(d) && d.hero === 'knight' && (d.schema === undefined || d.schema === 1) &&
      ['best','wins','runs'].every(k => Object.hasOwn(d,k)) &&
      isObj(d.heroBest) && Object.hasOwn(d.heroBest,'knight');
  }

  // MIGRATIONS[n] turns a schema-n object into schema n+1.
  var MIGRATIONS = {
    // v1 (Dec 2026 launch to round 4): no schema field. daily[YYYY-MM-DD] = { floor, won }.
    // v2 adds the best score per hero and per day (daily[..].s) and the share code of that run (daily[..].c).
    1: function (d) {
      if (!isObj(d.heroScore)) d.heroScore = {};
      if (isObj(d.daily)) for (var k in d.daily) if (!isObj(d.daily[k])) delete d.daily[k];
      return d;
    },
    // v3 (round 6) adds the combo codex (codex[id] = YYYY-MM-DD found) and this week's challenge records
    // (weekly[YYYYMMDD of Monday] = { floor, won, s, c }). Nothing old changes.
    2: function (d) {
      if (!isObj(d.codex)) d.codex = {};
      if (!isObj(d.weekly)) d.weekly = {};
      return d;
    },
    // v4 (round 7) adds the stage map: stages['1-3'] = stars won there (bits: 1 clear, 2 a third of HP left, 4 the stage's goal).
    // Chapters a veteran already earned open from best/wins at load time, so nothing old changes here.
    3: function (d) {
      if (!isObj(d.stages)) d.stages = {};
      return d;
    },
    // v5 (round 8): the map is one run from 1-1 that goes on until the hero falls. chainBest = most stages cleared
    // in one run (0-48), chainRuns = runs started, chainWins = runs that cleared 6-8. Stars stay as they were.
    4: function (d) {
      if (typeof d.chainBest !== 'number') d.chainBest = 0;
      if (typeof d.chainRuns !== 'number') d.chainRuns = 0;
      if (typeof d.chainWins !== 'number') d.chainWins = 0;
      return d;
    },
    // v6 (round 9): growth with no top level. runes = runes in hand, upg[atk|hp|def|heal|rune] = permanent upgrade
    // levels, heroXp[hero] = each hero's experience. chainBest may now go past 48 (the endless tower).
    5: function (d) {
      if (typeof d.runes !== 'number') d.runes = 0;
      if (!isObj(d.upg)) d.upg = {};
      if (!isObj(d.heroXp)) d.heroXp = {};
      return d;
    },
    // v7 (round 11): hands[id] = YYYY-MM-DD a dice hand was first made, handBest[id] = its highest level, vars[id] = the day a
    // card variant (or 'shine' for a shining relic) was first found, seasons['2026wi'] = most stages cleared in one run
    // that started in that season, mapBest / mapCode = the best map score and its share code (DD3).
    6: function (d) {
      ['hands', 'handBest', 'vars', 'seasons'].forEach(function (k) { if (!isObj(d[k])) d[k] = {}; });
      if (typeof d.mapBest !== 'number') d.mapBest = 0;
      if (typeof d.mapCode !== 'string') d.mapCode = '';
      return d;
    }
  };

  function trimDaily(d, keep) {
    var ks = Object.keys(d.daily || {}).sort();
    while (ks.length > (keep || KEEP_DAYS)) delete d.daily[ks.shift()];
    var ws = Object.keys(d.weekly || {}).sort();
    while (ws.length > KEEP_WEEKS) delete d.weekly[ws.shift()];
    return d;
  }

  // Accepts whatever was stored (object, JSON text, null, garbage) and returns a current-schema object.
  function migrate(raw) {
    var d = raw;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!isObj(d)) return defaults();
    d = JSON.parse(JSON.stringify(d));
    var v = typeof d.schema === 'number' && d.schema >= 1 ? Math.floor(d.schema) : 1;
    while (v < SCHEMA) { d = MIGRATIONS[v](d); v++; }
    var def = defaults();
    for (var k in def) if (d[k] == null || typeof d[k] !== typeof def[k] || Array.isArray(d[k]) !== Array.isArray(def[k])) d[k] = def[k];
    for (var id in d.stages) if (!/^\d+-\d+$/.test(id) || typeof d.stages[id] !== 'number' || !(d.stages[id] >= 0)) delete d.stages[id]; else d.stages[id] &= 7;
    ['chainBest', 'chainRuns', 'chainWins'].forEach(function (k) { d[k] = isFinite(d[k]) && d[k] >= 0 ? Math.floor(d[k]) : 0; });
    // nothing has a top (round 9): keep any finite, non-negative whole number
    d.runes = isFinite(d.runes) && d.runes >= 0 ? Math.floor(d.runes) : 0;
    for (var u in d.upg) if (!/^[a-z]{2,6}$/.test(u) || !isFinite(d.upg[u]) || !(d.upg[u] >= 0)) delete d.upg[u]; else d.upg[u] = Math.floor(d.upg[u]);
    for (var h in d.heroXp) if (!/^[a-z]{2,12}$/.test(h) || !isFinite(d.heroXp[h]) || !(d.heroXp[h] >= 0)) delete d.heroXp[h]; else d.heroXp[h] = Math.floor(d.heroXp[h]);
    for (var hk in d.handBest) if (!/^[a-z0-9]{2,8}$/.test(hk) || !isFinite(d.handBest[hk]) || !(d.handBest[hk] >= 0)) delete d.handBest[hk];
    for (var sk in d.seasons) if (!/^\d{4}[a-z]{2}$/.test(sk) || !isFinite(d.seasons[sk]) || !(d.seasons[sk] >= 0)) delete d.seasons[sk]; else d.seasons[sk] = Math.floor(d.seasons[sk]);
    d.mapBest = isFinite(d.mapBest) && d.mapBest >= 0 ? Math.floor(d.mapBest) : 0;
    if (d.mapCode.length > 400300) d.mapCode = '';
    d.schema = Math.max(v, SCHEMA); // keep the higher number if a newer version already wrote this save
    return trimDaily(d);
  }

  // A backup is plain JSON text, readable by people and by any future version.
  var MAX_SAVE_CHARS = 2e6, MAX_BACKUP_BYTES = 4e6;
  function byteLength(text) {
    var n = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) n++; else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length && text.charCodeAt(i + 1) >= 0xdc00 && text.charCodeAt(i + 1) <= 0xdfff) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }
  // A gift is one coupled (count, local-day) record. Never synthesize a new pair.
  function giftRecord(raw) {
    var d; try { d = JSON.parse(raw); } catch (_) { return null; }
    if (!d || typeof d !== 'object' || Array.isArray(d) || !Number.isSafeInteger(d.n) || d.n < 0 || !Number.isSafeInteger(d.last)) return null;
    if (d.n === 0) return d.last === 0 ? d : null;
    var y = Math.floor(d.last / 10000), m = Math.floor(d.last / 100) % 100, day = d.last % 100, date = new Date(0);
    date.setFullYear(y, m - 1, day); date.setHours(0, 0, 0, 0);
    return y >= 1000 && y <= 9999 && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === day ? d : null;
  }
  function mergeGift(current, incoming) {
    var next = giftRecord(incoming); if (!next) return null;
    if (current === null) return incoming;
    var prior = giftRecord(current); if (!prior) return null;
    if (next.n >= prior.n && next.last >= prior.last) return incoming;
    if (next.n <= prior.n && next.last <= prior.last) return current;
    return null; // independent/contradictory histories need an explicit choice, not guessed progress
  }
  function makeBackup(get, now) {
    var data = {};
    BACKUP_KEYS.forEach(function (k) {
      var v = get(k);
      if (v != null) {
        v = String(v);
        if (v.length > MAX_SAVE_CHARS) throw new RangeError('backup-size');
        data[k] = v;
      }
    });
    var text = JSON.stringify({ app: APP, format: BACKUP_FORMAT, schema: SCHEMA, createdAt: new Date(now || Date.now()).toISOString(), data: data }, null, 1);
    if (byteLength(text) > MAX_BACKUP_BYTES) throw new RangeError('backup-size');
    return text;
  }
  // Returns { ok:true, entries:{key:value} } or { ok:false, err }. Also takes a whole games-box backup.
  function readBackup(text, validateCheckpoint) {
    var b;
    if (byteLength(String(text || '')) > MAX_BACKUP_BYTES) return { ok: false, err: 'value' };
    try { b = JSON.parse(String(text || '').trim()); } catch (e) { return { ok: false, err: 'json' }; }
    if (!isObj(b) || !isObj(b.data)) return { ok: false, err: 'shape' };
    var entries = {}, n = 0;
    for (var k in b.data) {
      if (!BACKUP_KEYS.includes(k)) continue;
      if (typeof b.data[k] !== 'string' || b.data[k].length > MAX_SAVE_CHARS) return { ok: false, err: 'value' };
      entries[k] = b.data[k]; n++;
    }
    if (!n) return { ok: false, err: 'empty' };
    // Normal loading can recover damaged data with defaults. A deliberate import
    // must instead reject malformed profiles, not silently erase a healthy record.
    for (var key in entries) {
      var parsed;
      try { parsed = JSON.parse(entries[key]); } catch (e) { return { ok: false, err: 'value' }; }
      if (!isObj(parsed)) return { ok: false, err: 'value' };
      if (key === GIFT_KEY) {
        if (!giftRecord(entries[key])) return { ok: false, err: 'value' };
      } else if (key === KEY) {
        var def = defaults(), recognized = Object.keys(def).filter(function (k) { return k !== 'schema' && Object.hasOwn(parsed, k); });
        if (!recognized.length || recognized.some(function (k) {
          return parsed[k] == null || typeof parsed[k] !== typeof def[k] || Array.isArray(parsed[k]) !== Array.isArray(def[k]) || (typeof parsed[k] === 'number' && (!Number.isFinite(parsed[k]) || parsed[k] < 0));
        })) return { ok: false, err: 'value' };
        if (['heroBest','heroScore','stages','upg','heroXp','handBest','seasons'].some(function (k) { return Object.hasOwn(parsed,k) && Object.values(parsed[k]).some(function (v) { return !Number.isFinite(v) || v < 0; }); })) return { ok: false, err: 'value' };
        if (Object.hasOwn(parsed,'hero') && !HERO_IDS.includes(parsed.hero) && !legacyKnight(parsed)) return { ok: false, err: 'value' };
        if (parsed.schema !== undefined && (!Number.isInteger(parsed.schema) || parsed.schema < 1 || parsed.schema > SCHEMA)) return { ok: false, err: 'value' };
        entries[KEY] = JSON.stringify(parsed);
      } else {
        try { if (typeof validateCheckpoint !== 'function' || !validateCheckpoint(entries[key], key)) return { ok: false, err: 'value' }; }
        catch (_) { return { ok: false, err: 'value' }; }
      }
    }
    return { ok: true, entries: entries, createdAt: b.createdAt || '' };
  }

  // Apply only fields present in a valid partial profile. Migration is performed
  // on the incoming document separately, never on an invented combination of versions.
  function mergeProfile(current, incoming) {
    var original = current;
    if (typeof original === 'string') { try { original = JSON.parse(original); } catch (_) { original = null; } }
    var raw = typeof incoming === 'string' ? JSON.parse(incoming) : incoming;
    if (isObj(original) && original.schema !== undefined && (!Number.isInteger(original.schema) || original.schema < 1 || original.schema > SCHEMA)) return null;
    if (!isObj(original) && !['best','wins','runs'].every(function (k) { return Object.hasOwn(raw,k); })) return null;
    var prior = migrate(original), next = migrate(raw);
    var supplied = Object.fromEntries(Object.keys(raw).filter(function (k) { return k !== 'schema'; }).map(function (k) { return [k, next[k]]; }));
    var merged = { ...prior, ...supplied, schema: Math.max(prior.schema, next.schema) };
    if (merged.hero === 'knight' && (legacyKnight(raw) || !Object.hasOwn(raw,'hero') && legacyKnight(original))) merged.hero = defaults().hero;
    return HERO_IDS.includes(merged.hero) ? merged : null;
  }

  // localStorage has no transaction. Snapshot first and attempt to roll back any partial write
  // on quota/storage failure; omitted keys are never touched.
  function applyBackupEntries(storage, entries, expected) {
    var keys = BACKUP_KEYS.filter(function (k) { return Object.hasOwn(entries, k); }), before = {}, written = [];
    try {
      if (expected) Object.keys(expected).forEach(function (k) { if (storage.getItem(k) !== expected[k]) throw new Error('changed since preview'); });
      keys.forEach(function (k) {
        before[k] = storage.getItem(k);
        if (expected && Object.hasOwn(expected, k) && expected[k] !== before[k]) throw new Error('changed since preview');
      });
      var values = { ...entries };
      if (keys.includes(GIFT_KEY)) {
        values[GIFT_KEY] = mergeGift(before[GIFT_KEY], entries[GIFT_KEY]);
        if (values[GIFT_KEY] === null) throw new Error('conflicting gift history');
      }
      keys.forEach(function (k) {
        written.push(k);
        storage.setItem(k, values[k]);
        if (storage.getItem(k) !== values[k]) throw new Error('not persisted');
      });
      return true;
    } catch (_) {
      written.reverse().forEach(function (k) {
        try { if (before[k] === null) storage.removeItem(k); else storage.setItem(k, before[k]); } catch (_) {}
      });
      return false;
    }
  }

  // A token is a scoped checkpoint plus the exact value last read/written by this run.
  // Different tabs/invalid or mismatched records are left alone. The old shared keys
  // are read in place until a new run specifically needs to reclaim one.
  function checkpoints(storage, restore, kindOf) {
    const read = key => storage.getItem(key);
    const get = (key, raw) => ({ key, raw, state: raw === null ? null : restore(raw) });
    const typed = (key, raw, kind) => { const e = get(key, raw); return kindOf(e.state) === kind ? e : null; };
    const legacyLane = (kind, key, state) => key === RUN_KEY && !state.stage && ['daily','weekly','challenge'].includes(kind) ||
      key === MAP_KEY && !!state.stage && kind === 'challenge';
    function find(kind) {
      if (!storage || !Object.hasOwn(SLOTS, kind)) return null;
      try {
        for (const key of new Set([SLOTS[kind], RUN_KEY, MAP_KEY])) {
          if ((kind === 'stage' || kind === 'free') && key !== SLOTS[kind]) continue;
          const e = typed(key, read(key), kind);
          if (e && (key === SLOTS[kind] || legacyLane(kind,key,e.state))) return e;
        }
      } catch (_) {}
      return null;
    }
    function start(kind) {
      if (!Object.hasOwn(SLOTS, kind)) return null;
      const key = SLOTS[kind];
      if (!storage) return { key, raw: null }; // private/partitioned browsers can still play
      try {
        const raw = read(key);
        if (raw === null) return { key, raw };
        if (key !== RUN_KEY && key !== MAP_KEY) return null;
        const e = get(key, raw), oldKind = kindOf(e.state);
        if (!oldKind || !legacyLane(oldKind,key,e.state)) return null;
        const to = SLOTS[oldKind], existing = read(to);
        if (existing !== null && existing !== raw) return null;
        if (read(key) !== raw) return null;
        if (existing === null) storage.setItem(to, raw);
        if (read(to) !== raw || read(key) !== raw) return null;
        storage.removeItem(key);
        return read(key) === null ? { key, raw: null } : null;
      } catch (_) { return null; }
    }
    function write(owner, raw) {
      if (!storage || !owner || !SAVE_KEYS.includes(owner.key) || owner.key === KEY) return false;
      try {
        if (read(owner.key) !== owner.raw) return false;
        storage.setItem(owner.key, raw);
        if (read(owner.key) !== raw) return false;
        owner.raw = raw; return true;
      } catch (_) { return false; }
    }
    function clear(owner) {
      if (!storage || !owner || owner.raw === null || !SAVE_KEYS.includes(owner.key) || owner.key === KEY) return false;
      try {
        if (read(owner.key) !== owner.raw) return false;
        storage.removeItem(owner.key);
        if (read(owner.key) !== null) return false;
        owner.raw = null; return true;
      } catch (_) { return false; }
    }
    return { find, start, write, clear };
  }
  var api = { MAX_SAVE_CHARS, MAX_BACKUP_BYTES, GIFT_KEY, BACKUP_KEYS, giftRecord, mergeGift, KEY: KEY, RUN_KEY: RUN_KEY, MAP_KEY: MAP_KEY, SLOTS, SAVE_KEYS, HERO_IDS, checkpoints, SCHEMA: SCHEMA, APP: APP, KEEP_DAYS: KEEP_DAYS, defaults: defaults, migrate: migrate, trimDaily: trimDaily, makeBackup: makeBackup, readBackup: readBackup, mergeProfile, applyBackupEntries, MIGRATIONS: MIGRATIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DDSAVE = api;
})(typeof window !== 'undefined' ? window : this);
