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
  var SCHEMA = 7;
  var APP = 'dice-dungeon';
  var BACKUP_FORMAT = 1;
  var KEEP_DAYS = 120;
  var KEEP_WEEKS = 60;

  function defaults() {
    return {
      schema: SCHEMA, best: 0, wins: 0, runs: 0, ascMax: 0, asc: 0, bestScore: 0,
      daily: {}, heroBest: {}, heroScore: {}, ach: {}, played: {}, codex: {}, weekly: {}, stages: {}, chainBest: 0, chainRuns: 0, chainWins: 0, runes: 0, upg: {}, heroXp: {}, hands: {}, handBest: {}, vars: {}, seasons: {}, mapBest: 0, mapCode: '',
      hero: 'wanderer', muted: false, vib: true, shake: true, fast: false, praise: true, tut: false, lang: ''
    };
  }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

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
  function makeBackup(get, now) {
    var data = {};
    [KEY, RUN_KEY, MAP_KEY].forEach(function (k) { var v = get(k); if (v != null) data[k] = String(v); });
    return JSON.stringify({ app: APP, format: BACKUP_FORMAT, schema: SCHEMA, createdAt: new Date(now || Date.now()).toISOString(), data: data }, null, 1);
  }
  // Returns { ok:true, entries:{key:value} } or { ok:false, err }. Also takes a whole games-box backup.
  function readBackup(text) {
    var b;
    try { b = JSON.parse(String(text || '').trim()); } catch (e) { return { ok: false, err: 'json' }; }
    if (!isObj(b) || !isObj(b.data)) return { ok: false, err: 'shape' };
    var entries = {}, n = 0;
    for (var k in b.data) {
      if (k !== KEY && k !== RUN_KEY && k !== MAP_KEY) continue;
      if (typeof b.data[k] !== 'string' || b.data[k].length > 2e6) return { ok: false, err: 'value' };
      entries[k] = b.data[k]; n++;
    }
    if (!n) return { ok: false, err: 'empty' };
    if (entries[KEY] != null) entries[KEY] = JSON.stringify(migrate(entries[KEY]));
    return { ok: true, entries: entries, createdAt: b.createdAt || '' };
  }

  var api = { KEY: KEY, RUN_KEY: RUN_KEY, MAP_KEY: MAP_KEY, SCHEMA: SCHEMA, APP: APP, KEEP_DAYS: KEEP_DAYS, defaults: defaults, migrate: migrate, trimDaily: trimDaily, makeBackup: makeBackup, readBackup: readBackup, MIGRATIONS: MIGRATIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DDSAVE = api;
})(typeof window !== 'undefined' ? window : this);
