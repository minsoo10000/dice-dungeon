// Long-life checks, Node only (no browser, no installs): saved records, backups, daily seeds far in the future,
// share codes and the build. Run: node tests/longevity-test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const script = id => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`))[1];
const ctx = { Math, console }; vm.createContext(ctx);
vm.runInContext(script('save'), ctx); vm.runInContext(script('engine'), ctx);
const DD = ctx.DD, SV = ctx.DDSAVE;
const { botTurn, botReward, botRoom } = require('./bot.js');
const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');

let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };

// ---------- 1. the shipped page is the build of src/ ----------
{
  const build = require('../tools/build.js'), built = build.html;
  check(built === html, 'index.html matches node tools/build.js (run the build after editing src/)');
  const swNow = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), ver = t => (/const VERSION = '([^']*)'/.exec(t) || [])[1];
  check(build.sw === swNow, 'sw.js cache VERSION is the hash of the files it stores (run npm run build after any change)');
  check(/^[0-9a-f]{12}$/.test(ver(swNow)) && ver(build.swSource(html + ' ')) !== ver(swNow) && ver(build.swSource(html)) === ver(swNow), 'a changed page gives a new cache VERSION, the same page keeps it');
  const miss = require('../tools/font-chars.js').missing();
  check(miss.length === 0, 'the font subset has every character the game shows' + (miss.length ? ': missing ' + miss.join('') : ''));
}

// ---------- 2. saved records ----------
{
  const a = SV.migrate(fx('save-v1-launch.json'));
  check(a.schema === SV.SCHEMA && a.best === 4 && a.runs === 3 && a.muted === true, 'launch-era save: keeps its numbers and gets the current schema');
  check(a.daily['2026-12-16'].floor === 4 && a.hero === 'wanderer' && a.vib === true && a.bestScore === 0, 'launch-era save: missing fields get safe defaults');
  const b = SV.migrate(fx('save-v1-round4.json'));
  check(b.hero === 'knight' && b.vib === false && b.fast === true && b.tut === true && b.ach.win === '2026-12-18', 'round-4 save: settings, hero and achievements survive');
  check(b.heroBest.knight === 6 && b.bestScore === 1630 && b.daily['2026-12-17'].won === true, 'round-4 save: records survive');
  check(!('bad' in b.daily) && typeof b.heroScore === 'object', 'round-4 save: broken day entries are dropped, the new per-hero score is added');
  const c = SV.migrate(fx('save-future.json'));
  check(c.schema === 99 && c.cloud && c.cloud.id === 'from-a-later-version' && c.newThing.length === 3 && c.best === 9, 'a save from a newer version keeps its schema number and unknown fields');
  for (const g of [null, '', 'not json', '[]', '42', '{"best":"lots"}']) {
    const d = SV.migrate(g);
    check(d.schema === SV.SCHEMA && d.best === 0 && typeof d.daily === 'object', `garbage in storage (${JSON.stringify(g)}) gives clean records`);
  }
  check(typeof b.codex === 'object' && typeof b.weekly === 'object' && (c2 => typeof c2 === 'object' && !Array.isArray(c2) && !Object.keys(c2).length)(SV.migrate({ schema: 2, best: 5, codex: [1] }).codex), 'schema 2 saves get an empty codex and weekly records');
  const s3 = SV.migrate({ schema: 3, best: 6, wins: 1, codex: { echo: '2026-12-18' }, weekly: {} });
  check(s3.schema === SV.SCHEMA && SV.SCHEMA >= 4 && s3.best === 6 && s3.wins === 1 && s3.codex.echo && typeof s3.stages === 'object' && !Object.keys(s3.stages).length, 'schema 3 saves (round 6) keep their records and get an empty stage map');
  const st = SV.migrate({ schema: 4, stages: { '1-1': 7, '1-2': 13, '2-1': 'x', 'x-1': 3, '2-2': -1 } }).stages;
  check(st['1-1'] === 7 && st['1-2'] === 5 && !('2-1' in st) && !('x-1' in st) && !('2-2' in st), 'stage stars keep only the three star bits, broken entries are dropped');
  const s4 = SV.migrate({ schema: 4, best: 3, stages: { '1-1': 3, '2-8': 1 } });
  check(SV.SCHEMA >= 5 && s4.schema === SV.SCHEMA && s4.best === 3 && s4.stages['2-8'] === 1 && s4.chainBest === 0 && s4.chainRuns === 0 && s4.chainWins === 0, 'schema 4 saves (round 7) keep their stars and start the map record at zero');
  const s5 = SV.migrate({ schema: 5, chainBest: 99.7, chainRuns: -3, chainWins: 'x', stages: { '1-1': 3 } });
  check(s5.chainBest === 99 && s5.chainRuns === 0 && s5.chainWins === 0, 'map records are clamped to sane numbers (the tower lets the best record pass 48)');
  check(SV.SCHEMA >= 6 && s5.schema === SV.SCHEMA && s5.runes === 0 && !Object.keys(s5.upg).length && !Object.keys(s5.heroXp).length && s5.stages['1-1'] === 3, 'schema 5 saves (round 8) keep their stars and start with no runes, upgrades or hero XP');
  const s6 = SV.migrate({ schema: 6, runes: 1234.9, upg: { atk: 7, hp: 2.5, def: -1, heal: 'x', '__proto__x': 3, rune: 1e9 }, heroXp: { guardian: 500, gambler: -4, 'bad key!': 3 } });
  check(s6.runes === 1234 && s6.upg.atk === 7 && s6.upg.hp === 2 && !('def' in s6.upg) && !('heal' in s6.upg) && s6.upg.rune === 1e9 && s6.heroXp.guardian === 500 && !('gambler' in s6.heroXp) && Object.keys(s6.heroXp).length === 1, 'runes, upgrade levels and hero XP are cleaned up');
  const big = SV.migrate({ schema: 6, chainBest: 9e15, runes: 1e300, upg: { atk: 1e200 }, heroXp: { guardian: 1.7e308 } });
  check(big.chainBest === 9e15 && big.runes === 1e300 && big.upg.atk === 1e200 && big.heroXp.guardian === 1.7e308, 'no top on records, runes, upgrade levels or hero XP');
  const inf = SV.migrate(JSON.stringify({ schema: 6, runes: 1e999, upg: { atk: 'Infinity' } }));
  check(inf.runes === 0 && !('atk' in inf.upg) && JSON.stringify(inf).indexOf('null') < 0, 'Infinity and NaN never get into a save');
  check(SV.migrate({ schema: 6, runes: -5, upg: [1], heroXp: 'x' }).runes === 0 && !Array.isArray(SV.migrate({ schema: 6, upg: [1] }).upg), 'broken growth records give clean ones');
  const w = { schema: 2, weekly: {} }; for (let i = 0; i < 90; i++) w.weekly[String(20270104 + i * 100)] = { floor: 1, won: false };
  check(Object.keys(SV.migrate(w).weekly).length === 60, 'weekly records are trimmed to the last 60 weeks');
  const twice = SV.migrate(JSON.stringify(SV.migrate(fx('save-v1-round4.json'))));
  check(JSON.stringify(twice) === JSON.stringify(b), 'migrating twice changes nothing');
  const many = { daily: {} }; for (let i = 0; i < 400; i++) many.daily['2027-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(i).padStart(3, '0')] = { floor: 1, won: false };
  check(Object.keys(SV.migrate(many).daily).length === SV.KEEP_DAYS, `daily records are trimmed to the last ${SV.KEEP_DAYS} days`);
}

// ---------- 3. backup ----------
{
  const store = { 'diceDungeon.v1': fx('save-v1-round4.json'), 'diceDungeon.run': DD.serialize(DD.newRun(37,{hero:'wanderer'})), 'diceDungeon.map': DD.serialize(DD.newChain({hero:'wanderer',seed:84})) };
  const text = SV.makeBackup(k => store[k], Date.UTC(2040, 1, 29, 12));
  const j = JSON.parse(text);
  check(j.app === 'dice-dungeon' && j.format === 1 && j.schema === SV.SCHEMA && j.createdAt === '2040-02-29T12:00:00.000Z', 'backup has app, format, schema and date');
  const r = SV.readBackup(text,raw=>!!DD.restore(raw));
  check(r.ok && JSON.parse(r.entries['diceDungeon.v1']).hero === 'knight' && r.entries['diceDungeon.run'] === store['diceDungeon.run'] && r.entries['diceDungeon.map'] === store['diceDungeon.map'], 'our own backup reads back, with both runs in progress');
  const g = SV.readBackup(fx('games-box-backup.json'),raw=>!!DD.restore(raw));
  check(g.ok && JSON.parse(g.entries['diceDungeon.v1']).best === 7 && !('lantern-garden:v1' in g.entries), 'a games box backup reads, and only the dice dungeon keys are taken');
  check(SV.readBackup('nope').err === 'json' && SV.readBackup('{"a":1}').err === 'shape' && SV.readBackup('{"data":{"x":"1"}}').err === 'empty', 'broken backups are refused with a reason');
  check(SV.readBackup(text.slice(0, -20)).ok === false, 'a backup cut short is refused');
  // a real adventure-map run (with its season and records) goes out and comes back through the game's own backup
  let m = DD.newChain({ hero: 'guardian', seed: 77, season: 'wi' });
  for (let t = 0; t < 4000 && m.phase !== 'won' && m.phase !== 'lost' && m.stage.done.length < 2; t++) { if (m.phase === 'turn') botTurn(DD, m); else if (m.phase === 'reward') botReward(DD, m); else botRoom(DD, m); DD.drain(m); }
  const rec = Object.assign(SV.defaults(), { mapBest: 340, chainBest: 3, stages: { '1-1': 3 }, seasons: { '2026wi': 2 }, hands: { five: '2026-12-18' } });
  const st2 = { 'diceDungeon.v1': JSON.stringify(rec), 'diceDungeon.map': DD.serialize(m) };
  const back = SV.readBackup(SV.makeBackup(k => st2[k]),raw=>!!DD.restore(raw));
  const m2 = back.ok && DD.restore(back.entries['diceDungeon.map']), r2 = back.ok && SV.migrate(back.entries['diceDungeon.v1']);
  check(m2 && m2.stage && m2.stage.ss === 'wi' && m.stage.done.length === 2 && m2.stage.done.length === 2 && m2.p.hp === m.p.hp && m2.phase === m.phase && DD.serialize(DD.restore(DD.serialize(m2))) === DD.serialize(m2), 'an adventure-map run in progress survives the game\'s own backup and restore');
  check(r2 && r2.mapBest === 340 && r2.seasons['2026wi'] === 2 && r2.hands.five === '2026-12-18' && r2.stages['1-1'] === 3, 'map records, season badges and the hand codex survive the backup');
}

// ---------- 4. daily seeds: fixed values, far dates and leap days ----------
{
  // These numbers define the daily runs. Changing them changes every past day: that would need share code DD2.
  const FIXED = { 20261218: 3767213148, 20280229: 233111475, 20400229: 918118161, 20401231: 2065731853, 20991231: 3965051367 };
  for (const k in FIXED) check(DD.daySeed(+k) === FIXED[k], `daily seed for ${k} is fixed (${FIXED[k]})`);
  check(DD.dayKey(new Date(2040, 1, 29, 23, 59)) === 20400229 && DD.dayKey(new Date(2040, 2, 1, 0, 0)) === 20400301, 'leap day 2040-02-29 is its own day, then March 1');
  check(DD.dayKey(new Date(2040, 11, 31, 23, 59)) === 20401231 && DD.dayKey(new Date(2041, 0, 1)) === 20410101, 'the last day of 2040 rolls into 2041');
  check(DD.validDay(20400229) && DD.validDay(20280229) && !DD.validDay(20270229) && !DD.validDay(21000229) && !DD.validDay(20401301) && !DD.validDay(19991231), 'real calendar dates only (2100 is not a leap year)');
  check(DD.dailySeed(new Date(2040, 1, 29)) === DD.daySeed(20400229), 'today\'s seed uses the device date');
  const seen = new Set(); for (let y = 2026; y <= 2040; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d += 9) seen.add(DD.daySeed(y * 10000 + m * 100 + d));
  check(seen.size === 15 * 12 * 4, 'daily seeds do not repeat from 2026 to 2040');
}

// ---------- 5. share codes ----------
function playDaily(k) {
  const s = DD.newDaily(k); let g = 6000;
  while (s.phase !== 'won' && s.phase !== 'lost' && g--) { if (s.phase === 'turn') botTurn(DD, s); else if (s.phase === 'reward') botReward(DD, s); else botRoom(DD, s); DD.drain(s); }
  return s;
}
{
  const fixtures = JSON.parse(fx('dd1-codes.json'));
  fixtures.codes.forEach((f, i) => {
    const r = DD.verifyCode(f.code), e = fixtures.expect[i];
    check(r.ok && r.day === e.day && r.score === e.score && r.floor === e.floor && r.won === e.won, `fixed ${f.code.slice(0, 3)} code for ${f.day} still verifies (${e.score} points)`);
  });
  let okAll = true, lost = 0, n = 0;
  for (const k of [20261218, 20270101, 20280229, 20330615, 20400229, 20401231]) {
    const s = playDaily(k), code = DD.shareCode(s), r = DD.verifyCode(code); n++;
    if (s.phase === 'lost') lost++;
    if (!(code.startsWith('DD1-' + k + '-' + DD.score(s) + '-') && r.ok && r.score === DD.score(s) && r.floor === s.floor)) okAll = false;
  }
  check(okAll, `a played daily run's code verifies on any date (${n} days, ${lost} lost)`);
  const s = playDaily(20400229), code = DD.shareCode(s);
  const again = playDaily(20400229);
  check(again.inp === s.inp && DD.score(again) === DD.score(s), 'same date and same inputs give the same score');
  const parts = code.split('-');
  const body = (sc, inp, day) => ['DD1', day || parts[1], sc, inp].join('-');
  const withCheck = b => b + '-' + (DD.hashStr(b) % 1679616).toString(36).padStart(4, '0');
  check(DD.verifyCode(withCheck(body(+parts[2] + 500, parts[3]))).err === 'score', 'a raised score with a correct check still fails: the replay gives the real score');
  check(DD.verifyCode(code.replace('-' + parts[2] + '-', '-' + (+parts[2] + 1) + '-')).err === 'check', 'changing one number without fixing the check fails');
  check(DD.verifyCode(withCheck(body(parts[2], parts[3], '20400301'))).ok === false, 'the same inputs on another date do not verify');
  check(DD.verifyCode(withCheck(body(parts[2], parts[3].slice(0, 40)))).ok === false, 'a run cut short does not verify');
  check(DD.verifyCode(withCheck(body(parts[2], 'P99' + parts[3]))).err === 'replay', 'an impossible move does not verify');
  check(DD.verifyCode(code.slice(0, 30)).err === 'form' && DD.verifyCode('').err === 'form', 'a cut link fails as a broken code');
  check(DD.verifyCode('DD9' + code.slice(3)).err === 'version', 'a code from newer rules says so');
  check(DD.verifyCode(withCheck(body(parts[2], parts[3], '20270229'))).err === 'date', 'a date that does not exist fails');
  check(DD.verifyCode('  ' + code + '\n').ok, 'spaces around a pasted code are fine');
  // a normal run and a run saved before input logging make no code
  const normal = DD.newRun(7, { boon: false }); check(DD.shareCode(normal) === null, 'an unfinished run has no code');
  const old = DD.newDaily(20261218); const json = JSON.parse(DD.serialize(old)); delete json.inp;
  const back = DD.restore(JSON.stringify(json));
  back.phase === 'boon' ? DD.chooseBoon(back, 0) : DD.reroll(back);
  check(back.inp === null && DD.shareCode(Object.assign(back, { phase: 'lost' })) === null, 'a daily run saved before this version keeps playing but makes no code');
  const mid = DD.newDaily(20261218); DD.chooseBoon(mid, 1); const r2 = DD.restore(DD.serialize(mid));
  check(r2.inp === mid.inp && r2.inp.length > 0, 'the input log survives save and continue');
}

// ---------- 5b. DD2 (round 6): every kind of run has a code; weekly twists; combos ----------
function playOut(s) { let g = 6000; while (s.phase !== 'won' && s.phase !== 'lost' && g--) { if (s.phase === 'turn') botTurn(DD, s); else if (s.phase === 'reward') botReward(DD, s); else botRoom(DD, s); DD.drain(s); } return s; }
{
  const fixtures = JSON.parse(fx('dd2-codes.json'));
  fixtures.codes.forEach(f => {
    const r = DD.verifyCode(f.code), e = f.expect;
    check(r.ok && r.spec === f.spec && r.kind === e.kind && r.score === e.score && r.floor === e.floor && r.won === e.won && (r.mut || null) === e.mut && r.hero === e.hero && r.asc === e.asc, `fixed DD2 code for ${f.spec} still verifies (${e.kind}${e.mut ? ' ' + e.mut : ''}, ${e.score} points)`);
  });
  check(new Set(fixtures.codes.map(f => f.expect.mut).filter(Boolean)).size === DD.MUT_ORDER.length, 'the fixtures cover every weekly twist');
  // the week starts on Monday, and the twist rotates without repeating two weeks in a row
  check(DD.weekKey(new Date(2026, 11, 14)) === 20261214 && DD.weekKey(new Date(2026, 11, 20, 23, 59)) === 20261214 && DD.weekKey(new Date(2026, 11, 21)) === 20261221, 'a week runs Monday to Sunday');
  check(DD.weekKey(new Date(2041, 0, 2)) === 20401231 && DD.weekKey(new Date(2040, 2, 1)) === 20400227, 'weeks cross years and leap days');
  let same = 0, prev = null, seen = new Set();
  for (let i = 0; i < 52 * 15; i++) { const d = new Date(2026, 11, 14 + i * 7), wk = DD.weekKey(d), m = DD.weekMut(wk); if (m === prev) same++; prev = m; seen.add(m); if (!DD.isMonday(wk)) same += 1000; }
  check(same === 0 && seen.size === DD.MUT_ORDER.length, 'from 2026 to 2041 every week starts on a Monday and no twist repeats two weeks in a row');
  check(DD.weekMut(20261214) === 'chain' && DD.weekMut(20400227) === DD.MUT_ORDER[(Math.round((Date.UTC(2040, 1, 27) - Date.UTC(2026, 11, 14)) / 6048e5)) % 6], 'the twist of a week is fixed by its date');
  // codes for each kind
  const kinds = [DD.newDaily(20330615, 2), DD.newWeekly(20330613), DD.newRun(123456789, { hero: 'guardian', asc: 2, unlocked: ['quake', 'pierce'] })];
  kinds.forEach(s0 => { const s = playOut(s0), code = DD.shareCode(s), r = DD.verifyCode(code); check(code.startsWith('DD2-' + DD.specOf(s) + '-') && r.ok && r.score === DD.score(s), `a played ${r.kind} run's DD2 code verifies (${DD.specOf(s)})`); });
  check(DD.specOf(kinds[2]) === 's' + (123456789).toString(36) + '.1.2.' + (1 + 8).toString(36), 'a free run spec keeps seed, hero, ascension and unlocked cards');
  const f = DD.fromSpec(DD.specOf(kinds[2])); check(f.hero === 'guardian' && f.asc === 2 && f.unlocked.join() === 'quake,pierce' && f.seed === 123456789, 'a spec rebuilds the same start');
  check(DD.fromSpec('w20261215') === null && DD.fromSpec('d20270229') === null && DD.fromSpec('s1.9.0.0') === null && DD.fromSpec('s1.0.11.0') === null && DD.fromSpec('x') === null, 'bad specs (not a Monday, no such day, no such hero, ascension too high) build nothing');
  const w = playOut(DD.newWeekly(20330613)), wc = DD.shareCode(w), wp = wc.split('-');
  const wcheck = b => b + '-' + (DD.hashStr(b) % 1679616).toString(36).padStart(4, '0');
  check(DD.verifyCode(wcheck(['DD2', 'w20330620', wp[2], wp[3]].join('-'))).ok === false, 'the same inputs in another week do not verify');
  check(DD.verifyCode(wcheck(['DD2', 'w20330614', wp[2], wp[3]].join('-'))).err === 'date', 'a week that does not start on Monday fails');
  check(DD.verifyCode(wcheck(['DD2', wp[1], +wp[2] + 100, wp[3]].join('-'))).err === 'score', 'a raised weekly score fails');
  check(DD.verifyCode(wcheck(['DD1', 'w20330613', wp[2], wp[3]].join('-'))).err === 'form', 'DD1 takes only dates');
  // the same day under DD1 and DD2 keeps the same seed; old rules stay reachable
  const d1 = DD.newDaily(20261218), d2 = DD.newDaily(20261218, 2);
  check(d1.seed === d2.seed && d1.rv === 1 && d2.rv === 2 && !d1.syn && Array.isArray(d2.syn), 'DD1 and DD2 dailies share the seed; only DD2 has combos');
  // a run saved by round 5 (no rv) keeps the old rules
  const r5 = JSON.parse(DD.serialize(DD.newDaily(20261218))); delete r5.rv; delete r5.syn;
  const back5 = DD.restore(JSON.stringify(r5)); check(!back5.rv && !back5.syn && DD.specOf(back5) === 'd20261218', 'a run saved before round 6 keeps the old rules and its DD1 code path');
}

// ---------- 6. nothing in the engine reads the clock or Math.random during play ----------
{
  // dayKey is the one place that reads the device date (to pick today's run)
  const eng = script('engine').replace(/\n *function dayKey[^\n]*/, '');
  check(eng.length > script('engine').length - 200, 'only the dayKey line is left out of this check');
  check(!/Math\.random|Date\.now|new Date\(\)/.test(eng.replace(/\/\/[^\n]*/g, '')), 'the rules use only the seeded random numbers');
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
process.exit(failures ? 1 : 0);
