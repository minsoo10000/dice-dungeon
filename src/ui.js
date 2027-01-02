(function () {
  'use strict';
  const DD = window.DD;
  const $ = id => document.getElementById(id);
  const app = $('app'), ov = $('ov');
  const HEADLESS = /jsdom/i.test(navigator.userAgent || '');
  const REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // the CrazyGames build saves through its SDK (window.GAMEBOX_STORE, same calls as localStorage)
  let LS = null; try { LS = window.GAMEBOX_STORE || window.localStorage; LS.getItem('x'); } catch (e) { LS = null; }
  const CGM = !!window.CG; // the CrazyGames build (tools/build.js --crazygames): no links out, no own fullscreen button
  const SV = window.DDSAVE;
  const KEY = SV.KEY;
  // records go through DDSAVE.migrate: old saves get missing fields, unknown fields are kept (see src/save.js)
  const store = SV.migrate((() => { try { return LS && LS.getItem(KEY); } catch (e) { return null; } })());
  // Korean or English: the game box's pick (localStorage "gamebox:lang", shared with the hub and every game on the
  // same site), else this game's own pick, else the browser's language (Korean only when the browser prefers it)
  const I18N = window.I18N || { set: () => 'ko', detect: () => 'ko', t: x => x, lang: 'ko' };
  const BOX_LANG = 'gamebox:lang';
  const boxLang = () => { try { const v = LS && LS.getItem(BOX_LANG); return v === 'ko' || v === 'en' ? v : ''; } catch (e) { return ''; } };
  I18N.set(I18N.detect(boxLang() || store.lang));
  const EN = () => I18N.lang === 'en';
  const HUB = /(^|\.)github\.io$/.test(location.hostname);
  // Site navigation belongs only to the portfolio's own, top-level game page.
  // Standalone packages and embedded portal games must not point outside their host.
  const GAMEBOX = location.hostname === 'minsoo10000.github.io' && window.self === window.top;
  function gameboxBack(id) {
    if (!GAMEBOX) return '';
    const label = EN() ? 'Game Box' : '게임 상자';
    const name = EN() ? 'Back to Game Box' : '게임 상자로 돌아가기';
    return `<div class="gamebox-back-row"><a class="gamebox-back" id="${id}" href="/games/" aria-label="${name}" title="${name}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6M8 12h13"/></svg><span>${label}</span></a></div>`;
  }

  // ask the browser to keep our storage (Safari may clear it after 7 days without a visit unless the game is on the home screen)
  let persistAsked = false;
  function askPersist() {
    if (persistAsked) return; persistAsked = true;
    try { const st = navigator.storage; if (st && st.persist) st.persisted().then(p => p || st.persist()).catch(() => {}); } catch (e) {}
  }
  // offline: the service worker caches the game after the first visit (only on the real site or localhost)
  if (!HEADLESS && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol) && (HUB || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
  const saveProblems = new Set();
  function saveStatus(kind, failed) {
    if (failed) saveProblems.add(kind); else saveProblems.delete(kind);
    refreshSaveNotice();
  }
  let saveLayoutWatch = null;
  function reserveSaveNoticeSpace() {
    const cards = $('cards'), dock = app.querySelector('.actions');
    if (!cards || !dock || !saveProblems.size) return;
    // Some compact layouts have a minimum card row larger than the remaining
    // grid track. Clip the hand to the dock's actual edge and keep it scrollable.
    const limit = Math.max(0, Math.floor(dock.getBoundingClientRect().top - cards.getBoundingClientRect().top - 3));
    cards.style.maxHeight = limit + 'px';
  }
  window.addEventListener('resize', reserveSaveNoticeSpace);
  function refreshSaveNotice() {
    let notice = $('storageSaveNotice');
    if (saveLayoutWatch) { saveLayoutWatch.disconnect(); saveLayoutWatch = null; }
    const cards = $('cards');
    if (!saveProblems.size) { if (notice) notice.remove(); if (cards) cards.style.removeProperty('max-height'); return; }
    const host = app.querySelector('.actions') || app.querySelector('.title') || app;
    if (!notice) { notice = document.createElement('p'); notice.id = 'storageSaveNotice'; notice.className = 'storage-save-notice'; notice.setAttribute('role', 'status'); host.prepend(notice); }
    else if (notice.parentNode !== host) host.prepend(notice);
    notice.textContent = EN() ? 'Could not save on this device. Keep this tab open; closing it may lose progress.' : '이 기기에 저장하지 못했어요. 닫으면 진행을 잃을 수 있으니 이 창을 열어 두세요.';
    if (cards && host.classList.contains('actions')) {
      reserveSaveNoticeSpace();
      if (window.ResizeObserver) { saveLayoutWatch = new ResizeObserver(reserveSaveNoticeSpace); saveLayoutWatch.observe(host); saveLayoutWatch.observe(app); }
    }
  }
  const save = () => {
    let ok = false;
    try { const raw = JSON.stringify(store); if (LS) { LS.setItem(KEY, raw); ok = LS.getItem(KEY) === raw; } } catch (_) {}
    saveStatus('profile', !ok); return ok;
  };
  const { runKind, validateCheckpoint } = window.DDCHECK;
  const checkpoints = SV.checkpoints(LS, DD.restore, runKind);
  let checkpointOwner = null;
  const savedMode = kind => checkpoints.find(kind)?.state || null;
  const savedMap = () => savedMode('stage');
  const clearRun = () => checkpoints.clear(checkpointOwner);
  // heroes open from a Daily/Weekly 10-floor run (best floor, a clear; the free 10-floor mode is retired) or from a chapter boss on the stage map
  const HERO_STAGE = { guardian: '1-8', gambler: '2-8', alchemist: '3-8' };
  const unlocked = id => { if (!Object.hasOwn(DD.HEROES,id)) return false; const u = DD.HEROES[id].unlock; return !u || (u.best && store.best >= u.best) || (u.wins && store.wins >= u.wins) || !!(HERO_STAGE[id] && store.stages[HERO_STAGE[id]]); };
  if (!unlocked(store.hero)) store.hero = 'wanderer';
  // ---------- achievements: checked when a run ends; some add a new card to the reward pool ----------
  const ACH = [
    { id: 'first', t: '첫 사냥', d: '몬스터를 처음 쓰러뜨려요', ok: S => S.stats.kills >= 1 },
    { id: 'floor6', t: '지하묘지 너머', d: '6층에 들어가거나 지도 1장을 깨요', ok: (S, won, n) => n == null ? won || S.floor >= 6 : n >= 8 },
    { id: 'chain4', t: '연계의 달인', d: '한 판에 연계 4를 만들어요', ok: S => S.stats.bestChain >= 4, card: 'link' },
    { id: 'big30', t: '한 방', d: '한 번에 30 피해를 줘요', ok: S => S.stats.bigHit >= 30, card: 'pierce' },
    { id: 'poison', t: '독 장인', d: '한 판에 독으로 50 피해를 줘요', ok: S => S.stats.poisonDmg >= 50, card: 'venom' },
    { id: 'elite2', t: '정예 사냥꾼', d: '한 판에 정예를 2번 쓰러뜨려요', ok: S => S.stats.elites >= 2, card: 'quake' },
    { id: 'floor9', t: '심연의 끝', d: '9층에 들어가거나 지도 3장을 깨요', ok: (S, won, n) => n == null ? won || S.floor >= 9 : n >= 24 },
    { id: 'win', t: '던전 정복', d: '지도 6장 보스나 도전의 마지막 보스를 쓰러뜨려요', ok: (S, won, n) => n == null ? won : n >= 48, card: 'blood' },
    { id: 'rich', t: '부자', d: '한 판에 전투로 골드 200을 벌어요', ok: S => S.stats.gold >= 200 },
    { id: 'shopper', t: '단골손님', d: '한 판에 상점을 2번 들러요', ok: S => S.stats.shops >= 2 },
    { id: 'flawless', t: '무결점', d: '한 판에 체력이 줄지 않은 채로 전투 4번 이기기', ok: S => S.stats.flawless >= 4 },
    { id: 'daily', t: '오늘의 도전자', d: '오늘의 판을 클리어해요', ok: (S, won) => won && S.daily },
    { id: 'asc', t: '승천자', d: '승천 1단계 이상으로 클리어해요', ok: (S, won) => won && S.asc >= 1 },
    { id: 'heroes', t: '모두와 함께', d: '캐릭터 4명으로 한 판씩 해요', ok: () => Object.keys(DD.HEROES).every(h => store.played[h]) },
    // round 11: goals the adventure map grows too
    { id: 'legend', t: '전설의 족보', d: '지도에서 큰 스트레이트, 포카드, 파이브 다이스 중 하나를 만들어요', ok: () => DD.LEGEND.some(h => store.hands[h]) },
    { id: 'five', t: '다섯 개의 같은 눈', d: '지도에서 파이브 다이스를 만들어요', ok: () => !!store.hands.five },
    { id: 'tower', t: '끝없는 탑', d: '지도를 다 깨고 끝없는 탑을 2층 넘게 올라요', ok: (S, won, n) => n != null && n >= 50 },
    { id: 'variant', t: '특별한 발견', d: '이름이 붙은 카드나 반짝이는 유물을 얻어요', ok: () => Object.keys(store.vars).length > 0 },
    { id: 'season', t: '계절 여행자', d: '한 계절 안에 지도 한 판으로 8스테이지를 깨요', ok: () => Object.keys(store.seasons).some(k => store.seasons[k] >= 8) },
  ];
  // ascension went away with the free 10-floor mode: its badge stays for those who earned it, others are not asked for it
  const achShown = () => ACH.filter(a => a.id !== 'asc' || store.ach.asc);
  const unlockedCards = () => ACH.filter(a => a.card && store.ach[a.id]).map(a => a.card);
  const achCount = () => ACH.filter(a => store.ach[a.id]).length;
  function checkAch(S) {
    const won = S.phase === 'won', got = [], n = S.stage ? DD.chainCleared(S) : null;
    store.played[S.hero] = true;
    ACH.forEach(a => { if (!store.ach[a.id] && a.ok(S, won, n)) { store.ach[a.id] = todayKey(); got.push(a); } });
    return got;
  }

/*ART*/

  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const FACE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
  const KIND = { atk: '공격', def: '방어', heal: '회복', util: '보조' };
  const CARD_KEYS = ['q', 'w', 'e', 'r', 't', 'y'];
  const zoneOf = f => f >= 10 ? 4 : f >= 7 ? 3 : f >= 4 ? 2 : 1;
  const zoneNow = () => S && S.stage ? DD.stageAt(S.stage.id).zone : zoneOf(S.floor);
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- sound (synthesized) ----------
  let ac = null;
  const ADS = window.DDADS || { on: false, h5: false, next: (n, d) => d(), reward: (n, h) => { h.none(); return () => {}; }, home() {}, playing: () => false, onPlaying() {} };
  const quiet = () => store.muted || ADS.playing();
  // background music (src/music.js, the same tune maker as the other games): quiet in menus, tense at a boss or low HP
  const MUSIC = window.GameMusic || null;
  function tune() {
    if (!MUSIC) return;
    MUSIC.start('dice'); MUSIC.sound(!store.muted);
    MUSIC.mood(mode === 'title' || !S ? 'menu' : mode !== 'play' ? 'calm' : (S.e && S.e.boss) || S.p.hp < S.p.maxHp * 0.3 ? 'tense' : 'play');
  }
  const acTry = f => { try { const p = f(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
  // iPhone Safari suspends audio after a call, a lock or a switch to another app: wake it on the next touch or key
  function wakeAudio() {
    if (quiet()) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    if (ac.state !== 'running') acTry(() => ac.resume());
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(t => document.addEventListener(t, wakeAudio, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (ac) acTry(() => document.hidden ? ac.suspend() : quiet() ? null : ac.resume()); });
  ADS.onPlaying(on => { if (MUSIC) MUSIC.hold(on); if (ac) acTry(() => on ? ac.suspend() : quiet() ? null : ac.resume()); });
  function tone(f, d, type, vol, slide, delay) {
    if (quiet()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + (delay || 0);
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.06, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) {}
  }
  function noise(d, vol, hp) {
    if (quiet()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), ch = b.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = hp || 800; src.buffer = b; g.gain.value = vol || 0.08;
      src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
    } catch (e) {}
  }
  const SFX = {
    // a rattle while the dice spin, then one click per die as it lands
    roll: n => { for (let i = 0; i < 6; i++) tone(240 + Math.random() * 520, 0.03, 'triangle', 0.03, 0, i * 0.045); noise(0.14, 0.03, 2200); for (let i = 0; i < (n || 5); i++) tone(950 + Math.random() * 600, 0.03, 'square', 0.022, 500, 0.27 + i * 0.028 + Math.random() * 0.015); },
    hit: big => { noise(0.12, big ? 0.14 : 0.09, 600); tone(big ? 120 : 170, 0.16, 'sawtooth', 0.06, 50); if (big) tone(62, 0.24, 'sine', 0.13, 34); },
    // a rising note per chain step, with a chord from chain 3
    discover: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.045, 0, i * 0.07)),
    block: () => tone(620, 0.12, 'triangle', 0.05, 420),
    heal: () => { tone(523, 0.1, 'sine', 0.05); tone(784, 0.14, 'sine', 0.045, 0, 0.08); },
    hurt: () => { tone(110, 0.25, 'square', 0.07, 45); noise(0.15, 0.08, 300); },
    swing: () => noise(0.09, 0.05, 2500),
    place: () => tone(700, 0.05, 'triangle', 0.05, 900),
    chain: n => { const f = [523, 587, 659, 784, 880, 1046, 1175, 1318][Math.min(7, n - 1)]; tone(f, 0.1, 'square', 0.04, f * 1.5); if (n >= 3) tone(f * 1.26, 0.15, 'triangle', 0.035, 0, 0.05); if (n >= 4) tone(f * 1.5, 0.2, 'triangle', 0.03, 0, 0.1); },
    coin: () => { tone(1320, 0.06, 'square', 0.03); tone(1760, 0.1, 'square', 0.03, 0, 0.06); },
    seal: () => tone(1200, 0.25, 'sine', 0.04, 300),
    kill: () => { noise(0.4, 0.1, 200); [392, 523, 659].forEach((f, i) => tone(f, 0.16, 'triangle', 0.05, 0, 0.08 + i * 0.08)); },
    win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, 0, i * 0.1)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.045, 0, i * 0.16)),
    bad: () => tone(140, 0.08, 'square', 0.04),
    door: () => { tone(90, 0.4, 'sawtooth', 0.04, 60); noise(0.3, 0.04, 400); },
    // a legendary hand: a low swell, then a bright rising chord that rings out
    // round 12: a short bright sparkle for a well-played finish, and a little fanfare for a new record mid-run
    praise: () => { [988, 1318, 1760].forEach((f, i) => tone(f, 0.12, 'triangle', 0.04, 0, i * 0.06)); },
    record: () => { [523, 784, 1046].forEach((f, i) => tone(f, 0.16, 'square', 0.035, 0, i * 0.09)); tone(1568, 0.4, 'triangle', 0.04, 0, 0.3); },
    gold: () => { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.18, 'sine', 0.03, 0, i * 0.12)); },
    goldGet: () => { [784, 1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.14, 'triangle', 0.045, 0, i * 0.05)); tone(2637, 0.45, 'sine', 0.035, 0, 0.26); },
    skin: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.04, 0, i * 0.08)); },
    legend: () => { tone(98, 0.7, 'sine', 0.08, 130); [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.045, 0, 0.18 + i * 0.07)); tone(2093, 0.6, 'sine', 0.02, 0, 0.55); },
  };
  const cgHappy = () => { try { window.GameAds && GameAds.happy && GameAds.happy(); } catch (e) {} };
  const buzz = ms => { if (!store.vib) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  // ---------- state ----------
  let S = null;            // engine run
  let mode = 'title';      // title | play | reward | map | shop | rest | event | over
  let help = false;
  let sel = -1;            // selected die
  let picker = null;
  let menu = false, achOpen = false, quitArm = false, lastEnd = null, verify = null, backup = null, codexOpen = false, weekOpen = false, stageMap = null; // stageMap: { ch, sel } · picker: { kind: 'replace'|'upgrade'|'remove'|'rest', i }
  let V = null;            // what the stage currently shows (lags the engine while animations play)
  let busyUntil = 0;
  let timers = [];
  let ang = [];            // accumulated cube angles per die
  let lastIntentKey = '';
  let relicCount = 0;
  let adWait = false, inFight = false; // inFight: a fight is on screen, so no ad may break in
  // CrazyGames also reads this as gameplayStart/Stop, so the pause menu and a hidden tab count as not playing there
  window.GameAds && GameAds.setGuard(CGM ? () => inFight && mode === 'play' && !menu && !help && !document.hidden : () => inFight && mode === 'play');
  const busy = () => adWait || Date.now() < busyUntil;
  const SPD = () => store.fast ? 0.55 : 1;
  const hold = ms => { busyUntil = Math.max(busyUntil, Date.now() + ms * SPD()); };
  const drain = s => { const e = DD.drain(s); noteSyn(e); noteHands(e); noteStage(e); persist(); return e; };
  // round 11: the hand codex (first date of every hand, best level reached) and the variants found
  function noteHands(evs) {
    if (!S || !S.stage) return;
    let fresh = null, ch = false;
    for (const e of evs) {
      if (e.type === 'hand' && DD.HANDS[e.id] && e.id !== 'none') { fresh = store.hands[e.id] ? null : e.id; if (fresh) { store.hands[e.id] = todayKey(); ch = true; } }
      else if (e.type === 'legend') e.first = fresh === e.id;
      else if (e.type === 'handUp' && DD.HANDS[e.id] && e.v > (store.handBest[e.id] || 0)) { store.handBest[e.id] = e.v; ch = true; }
      else if (e.type === 'variant' && e.vt && !store.vars[e.vt]) { store.vars[e.vt] = todayKey(); e.first = true; ch = true; }
    }
    if (ch) save();
  }
  const persist = () => {
    if (!S) return;
    if (S.phase === 'won' || S.phase === 'lost') return clearRun();
    let ok = false;
    try { ok = checkpoints.write(checkpointOwner, DD.serialize(S)); } catch (_) {}
    saveStatus('run', !ok);
    return ok;
  };
  let coach = -1; // first-run tutorial step, -1 when off
  const at = (ms, fn) => { ms *= SPD(); const id = setTimeout(() => { timers = timers.filter(x => x !== id); try { fn(); } catch (e) { console.error(e); } }, ms); timers.push(id); };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; busyUntil = 0; };

  const SHARE_IC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  // 을/를 after a stage name like 1-8 or 탑 3층: by how the last digit or syllable is read
  function josa2(w) { const c = String(w).slice(-1); if (/\d/.test(c)) return '013678'.includes(c) ? '을' : '를'; return josa(String(w)); }
  const FLAG_IC = '<svg class="flag" viewBox="0 0 24 32" width="30" height="40" aria-hidden="true"><path d="M5 2v29" stroke="#e8d7b0" stroke-width="2.4" stroke-linecap="round"/><path class="fl" d="M6 3h14l-4 5 4 5H6z" fill="#ffd36b" stroke="#b97a1f" stroke-width="1.2" stroke-linejoin="round"/><circle cx="5" cy="31" r="2" fill="#b97a1f"/></svg>';
  function josa(w) { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? '을' : '를'; }
  function esc(t) { return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const fmtDay = k => String(k).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const dayLabel = k => { const m = /^(\d{4})(\d\d)(\d\d)$/.exec(String(k)); return m ? `${+m[1]}년 ${+m[2]}월 ${+m[3]}일` : ''; };
  function todayKey() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function modeOf() { return { turn: 'play', reward: 'reward', map: 'map', shop: 'shop', rest: 'rest', event: 'event', won: 'over', lost: 'over', boon: 'boon' }[S.phase]; }

  function snap() {
    const p = S.p, e = S.e;
    return {
      p: { hp: p.hp, maxHp: p.maxHp, block: p.block, poison: p.poison, str: p.str, charge: p.charge, thorns: p.thornsTurn, sealNext: p.sealNext },
      e: e ? { id: e.id, name: e.name, hp: e.hp, maxHp: e.maxHp, block: e.block, poison: e.poison, str: e.str, weak: e.weak, elite: e.elite, boss: e.boss, enraged: e.enraged, intent: e.intent ? Object.assign({}, e.intent) : null } : null,
    };
  }

  // ---------- 3D layer (src/dungeon3d.js): only looks, never touches the game ----------
  const D3 = typeof window !== 'undefined' && window.DD3 || null, live3 = () => !!(D3 && D3.on);

  // ---------- backgrounds ----------
  const heroSpr = id => (id && id !== 'wanderer' && SPRITES[id] ? SPRITES[id] : SPRITES.hero)();
  function bgSvg() {
    let tiles = '';
    for (let x = -200; x <= 600; x += 50) tiles += `<path class="tile" d="M${200 + (x - 200) * 0.45} 212 L${200 + (x - 200) * 1.6} 300" stroke-width="2"/>`;
    [226, 246, 274].forEach(y => tiles += `<path class="tile" d="M0 ${y} H400" stroke-width="2"/>`);
    const torch = (x, k, side) => `<g transform="translate(${x} 96)">
      <circle r="95" fill="url(#tlg)" class="halo"/>
      <g transform="translate(0 40) scale(1 1.3)">${DICE_MODELS3D.roomProp('sconce',1,side)}</g>
      <path class="flame ${k}" d="M0 -22 C9 -10 12 -2 9 6 C7 12 -7 12 -9 6 C-12 -2 -6 -10 0 -22 Z" fill="url(#flg)"/>
      <path class="flame ${k}" d="M0 -8 C4 -2 5 2 4 6 C2 9 -2 9 -4 6 C-5 2 -3 -2 0 -8 Z" fill="#fff6c8"/></g>`;
    // Chapter silhouettes are authored static stage pieces, never encounter or RNG input.
    const chapter = Math.max(1, Math.min(4, S ? zoneNow() : 1));
    const room = S ? (S.stage ? DD.stageAt(S.stage.id).n : S.floor) : 1;
    const roomForm = (room - 1) % 3;
    const roomDetail = [
      '<path d="M161 209V142h78v67M164 145h72M182 145v64M218 145v64" stroke="#a6a48a" opacity=".25" fill="none"/>',
      '<path d="M156 208V130q44-65 88 0v78M162 168h76M176 116v92M200 105v103M224 116v92" stroke="#8d9eaa" opacity=".28" fill="none"/>',
      '<path d="M158 207l14-34-7-20 20-26 8-25M243 208l-11-27 6-19-19-16 4-35" stroke="#b6a98d" opacity=".38" fill="none"/><path d="M133 252l27-5 11 10-20 9zM251 263l15-15 15 13-19 7z" fill="#1b1b23" stroke="#c5b49044"/>'
    ][roomForm];
    const chapterCrest = [
      '<path d="M128 34Q158 0 179 24Q200-24 221 24Q242 0 272 34M165 42Q200 13 235 42" stroke="#a3c391"/><path d="M183 36Q167 6 157 18M217 36Q233 6 243 18" stroke="#d7d49a"/>',
      '<path d="M137 30L158-22 179 8 200-44 221 8 242-22 263 30M157 34L200-12 243 34" stroke="#a0cde1"/><path d="M200-12V48M178 10L222 10" stroke="#d6e8f2"/>',
      '<path d="M137 31L154 6 170 27 188-28 200-7 212-28 230 27 246 6 263 31M176 40L200 9 224 40" stroke="#e8a066"/><path d="M200 18V44" stroke="#ffe0a3"/>',
      '<path d="M136 32Q159-25 180 20L200-32 220 20Q241-25 264 32M157 34Q200 6 243 34" stroke="#d7acd7"/><path d="M188 30L200 13 212 30 200 48Z" stroke="#e8d5a8"/>'
    ][chapter - 1];
    // A few static brush plates give the flat wall a foreground, recess and reflected floor light.
    const buttress = x => `<g transform="translate(${x} 0)">
      <path class="wall2" d="M-27 -120H10L18 186 25 209H-28Z" stroke="#0006" stroke-width="2"/>
      <path d="M-27 -90H10 M-26 -20H12 M-25 51H13 M-24 124H16 M-23 186H19" stroke="#080706" opacity=".55" stroke-width="3"/>
      <path d="M10 -120L18 186 25 209" fill="none" stroke="#b7a67c" opacity=".19" stroke-width="1.5"/>
      <path d="M-27 -120H10L18 186 25 209H-28Z" fill="url(#dd-pier)"/></g>`;
    const chain = x => `<path d="M${x} -120 V58" stroke="#0a0808" stroke-width="5" stroke-dasharray="6 3"/><path d="M${x} -120 V58" stroke="#5a5058" stroke-width="2" stroke-dasharray="5 4"/>`;
    return `<svg viewBox="0 -120 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
      <pattern id="brk" width="44" height="22" patternUnits="userSpaceOnUse"><rect class="wall" width="44" height="22"/><rect class="wall2" x="2" y="2" width="18" height="8" opacity=".55"/><rect class="wall2" x="24" y="13" width="17" height="7" opacity=".4"/><path class="mortar" d="M0 1H44 M0 12H44 M11 1V12 M33 12V22" stroke-width="2" fill="none"/></pattern>
      <radialGradient id="tlg"><stop class="gl" offset="0" stop-opacity=".42"/><stop class="gl" offset=".5" stop-opacity=".12"/><stop class="gl" offset="1" stop-opacity="0"/></radialGradient>
      <linearGradient id="flg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".5" stop-color="#ffb03a"/><stop offset="1" stop-color="#e2461c"/></linearGradient>
      <radialGradient id="agl" cx=".5" cy=".75" r=".7"><stop class="ms" offset="0" stop-opacity=".35"/><stop class="ms" offset="1" stop-opacity="0"/></radialGradient>
      <linearGradient id="dd-pier"><stop offset=".04" stop-opacity=".8"/><stop offset=".68" stop-opacity="0"/><stop offset=".95" stop-opacity=".55"/></linearGradient>
      <radialGradient id="dd-floor-light" cx=".5" cy=".34" r=".55"><stop class="gl" stop-opacity=".23"/><stop class="gl" offset="1" stop-opacity="0"/></radialGradient>
      <linearGradient id="shd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset=".55" stop-color="#000" stop-opacity="0"/></linearGradient>
      <linearGradient id="fsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></linearGradient>
    </defs>
    <rect y="-120" width="400" height="420" fill="url(#brk)"/>
    <path class="mortar" d="M138 214 V124 A62 62 0 0 1 262 124 V214" fill="none" stroke-width="22"/>
    <path class="wall2" d="M138 214 V124 A62 62 0 0 1 262 124 V214" fill="none" stroke-width="16" style="stroke:var(--wall2)"/>
    <path class="mortar" d="M138 150 H154 M246 150 H262 M146 100 L160 108 M254 100 L240 108 M200 62 V78" stroke-width="2.5"/>
    <path class="arch" d="M150 214 V124 A50 50 0 0 1 250 124 V214 Z"/>
    <ellipse cx="200" cy="200" rx="60" ry="70" fill="url(#agl)"/>
    <g transform="translate(200 212)">${DICE_MODELS3D.roomProp('portal',chapter)}</g>
    <path d="M144 211V124a56 56 0 0 1 112 0v87" fill="none" stroke="#0a060a" stroke-width="7"/>
    <path d="M138 209V124a62 62 0 0 1 124 0v85" fill="none" stroke="#b4a284" stroke-opacity=".29" stroke-width="1.3"/>
    <path d="M153 209V125a47 47 0 0 1 94 0v84" fill="none" stroke="#b4a284" stroke-opacity=".13" stroke-width="2"/>
    <path d="M191 122h18m-9-9v18m0-17 8 8-8 8-8-8z" fill="none" stroke="#b4a284" stroke-opacity=".25" stroke-width="1.2"/>
    ${buttress(12)}<g transform="translate(400 0) scale(-1 1)">${buttress(12)}</g>
    ${chain(110)}${chain(292)}
    <rect y="-120" width="400" height="420" fill="url(#shd)"/>
    <path class="floor" d="M0 212 H400 V300 H0 Z"/>
    <g class="mortar" style="stroke:var(--floor2)">${tiles}</g>
    <path d="M0 212 H400" stroke="#000" stroke-opacity=".6" stroke-width="3"/>
    <rect y="212" width="400" height="88" fill="url(#fsh)"/>
    <ellipse cx="200" cy="250" rx="168" ry="50" fill="url(#dd-floor-light)"/>
    <g class="dungeon-relief" aria-hidden="true">
      <path d="M15 212V96q0-58 42-58t42 58v116M301 212V96q0-58 42-58t42 58v116" fill="#08090d66" stroke="#d9c28b26" stroke-width="2"/>
      <path d="M27 210V98q0-43 30-43t30 43v112M313 210V98q0-43 30-43t30 43v112" fill="none" stroke="#05070988" stroke-width="8"/>
      <path d="M56 73v110m-13-92h26m-26 54h26M343 73v110m-13-92h26m-26 54h26" stroke="#dbc29a22" stroke-width="1.4"/>
      <g transform="translate(200 243) scale(1 .32)" fill="none" stroke="#d8b980">
        <circle r="77" stroke-opacity=".14" stroke-width="5"/><circle r="67" stroke-opacity=".28" stroke-width="1.4"/>
        <path d="M0-63 55 32H-55Z M0 63-55-32H55Z" stroke-opacity=".2" stroke-width="2"/>
        <path d="M-85 0H85M0-85V85" stroke-opacity=".13" stroke-width="1.4"/><circle r="27" stroke-opacity=".3" stroke-width="2"/>
      </g>
      <path d="M0 263 66 267 84 300H0M400 263 334 267 316 300H400" fill="#07070c88" stroke="#e4c4a022"/>
      <path d="M14 276 58 279m-30 7 37 3M386 276 342 279m30 7-37 3" stroke="#0009" stroke-width="3"/>
    </g>
    <g class="chapter-dais" aria-hidden="true" fill="none" stroke-width="2" stroke-linejoin="round" opacity=".46">
      ${chapterCrest}
      <path d="M34 215L82 214 109 243 83 263H18M366 215L318 214 291 243 317 263H382" stroke="var(--glow)" stroke-opacity=".25"/>
      <path d="M89 217L122 217 145 237M311 217L278 217 255 237" stroke="#e4cda0" stroke-opacity=".22"/>
      <ellipse cx="90" cy="258" rx="58" ry="12" fill="#040509" stroke="none" opacity=".8"/>
      <ellipse cx="315" cy="258" rx="70" ry="13" fill="#040509" stroke="none" opacity=".8"/>
    </g>
    <g class="relic-hall" aria-hidden="true">
      <path d="M0-120H400V-55H0Z" fill="#08090ed9"/>
      <path d="M0-58H400M0-53H400" stroke="#d5b77c" stroke-opacity=".22" stroke-width="2"/>
      <path d="M0-50L38-20V212H0Z M400-50L362-20V212H400Z" fill="#090c13a8"/>
      <path d="M36-18V212M364-18V212" stroke="#cfaf7555" stroke-width="2"/>
      <g fill="#2c4140" stroke="#d3b77a66" stroke-width="2">
        <path d="M80-18H120V53L100 69 80 53Z"/><path d="M280-18H320V53L300 69 280 53Z"/>
      </g>
      <g stroke="#e3cf9b88" stroke-width="2" fill="none">
        <path d="M100-4 111 17 100 39 89 17Z M100 4V29M94 17H106"/>
        <path d="M300-4 311 17 300 39 289 17Z M293 10L307 24M307 10L293 24"/>
      </g>
      <g transform="translate(27 249)">${DICE_MODELS3D.roomProp('plinth',chapter,1)}</g>
      <g transform="translate(373 249)">${DICE_MODELS3D.roomProp('plinth',chapter,-1)}</g>
      <path d="M0 290H400V300H0Z" fill="#07090ecc"/>
    </g>
    <g class="room-detail" data-room-form="${roomForm}" aria-hidden="true">${roomDetail}</g>
    ${torch(62, '', 1)}${torch(338, 'flame2', -1)}
    </svg>`;
  }

  // ---------- small renderers ----------
  function faceHtml(v, big) { return `<div class="f v${v}">${Array.from({ length: 9 }, (_, k) => `<i${PIPS[v].includes(k) ? ' class="on"' : ''}></i>`).join('')}</div>`; }
  function cubeHtml(big) { return `<div class="cube">${[1, 2, 3, 4, 5, 6].map(v => faceHtml(v, big)).join('')}</div>`; }
  function miniHtml(v) { return `<span class="mini">${Array.from({ length: 9 }, (_, k) => `<i${PIPS[v].includes(k) ? ' class="on"' : ''}></i>`).join('')}</span>`; }
  function condHtml(cond) { const c = DD.COND[cond]; return cond === 'any' ? `<em style="margin:0">아무 눈</em>` : c.faces.map(miniHtml).join('') + (c.faces.length === 1 ? `<em>${esc(c.label)}</em>` : ''); }
  function lvHtml(lv) { return lv > 3 ? `<span class="lv big" aria-label="Lv.${lv}">${lvText(lv)}</span>` : `<span class="lv" aria-label="Lv.${lv}">${[1, 2, 3].map(k => `<i${k <= lv ? ' class="on"' : ''}></i>`).join('')}</span>`; }
  function placementHtml(i) {
    if (sel < 0 || !S || S.phase !== 'turn') return '';
    const p = DD.previewPlacement(S, sel, i);
    if (!p) return '';
    const C0 = DD.CARDS[S.cards[i].id];
    const text = p.conditional ? '조건부 효과 · 미리보기 없음' : [
      p.damage ? '피해 ' + fmt(p.damage) : '', p.block ? '방어 +' + fmt(p.block) : '',
      p.heal ? '회복 +' + fmt(p.heal) : C0.kind === 'heal' && S.p.hp >= S.p.maxHp ? '이미 최대 체력' : '', p.selfDamage ? '자해 ' + fmt(p.selfDamage) : '',
      p.poison ? '독 +' + fmt(p.poison) : '', p.str ? '힘 +' + fmt(p.str) : '',
      p.charge ? '집중 +' + fmt(p.charge) : '', p.rerolls ? '다시 굴리기 +' + fmt(p.rerolls) : '',
      p.chain ? '연계 ' + p.chain : '', p.lethal ? '처치 가능' : ''
    ].filter(Boolean).join(' · ') || '효과 적용';
    const card = S.cards[i], C = DD.CARDS[card.id], V = card.vt && DD.VARIANTS[card.vt];
    const rules = I18N.t(DD.cardDesc(S, C, card.lv));
    // These are descriptions of the card's ability, not predictions of which
    // status will apply to this particular enemy. Keep rules in the pause sheet.
    const essential = {
      frost: rules.replace(EN() ? /enemy hits / : /적 공격 /, ''),
      cleanse: EN() ? 'Clear poison' : '독 제거',
      thorn: rules.split(', ').at(-1).replace(EN() ? / this turn$/ : /^이번 턴 /, ''),
      midas: rules.split(', ')[0],
      hammer: EN() ? 'Break block' : '방어 부숨',
      quake: rules.split(', ').at(-1),
      bolt: EN() ? 'Ignore block' : '방어 무시',
      pierce: EN() ? 'Ignore block' : '방어 무시',
      twin: EN() ? 'Two hits' : '두 번 피해',
      flurry: EN() ? 'Extra hit on chain' : '연계로 한 번 더',
    }[card.id];
    let compact = essential || (text === '효과 적용' ? rules : I18N.t(text));
    const core = {midas: 'damage', hammer: 'damage', quake: 'damage', bolt: 'damage',
      pierce: 'damage', twin: 'damage', flurry: 'damage', thorn: 'block', cleanse: 'heal'}[card.id];
    if (essential && !p.conditional) {
      // Use the same read-only actual forecast as the full card: damage may
      // be zero through block, and healing may be zero at maximum HP.
      if (core) {
        const tag = EN() ? {damage:'Damage',block:'Block',heal:'Heal'}[core]
          : {damage:'피해',block:'방어',heal:'회복'}[core];
        compact += ' · ' + tag + ' ' + fmt(p[core]);
      }
    }
    const variantLabel = V && ({keen: EN() ? 'Charge' : '집중', sturdy: EN() ? 'Block' : '방어',
      fresh: EN() ? 'Heal' : '회복', lucky: EN() ? 'Reroll' : '다시 굴리기',
      bright: EN() ? 'Clear runes' : '룬'}[card.vt]);
    const variantAmount = V && V.d.match(/\d+%?/);
    const variantKey = V && {keen:'charge',sturdy:'block',fresh:'heal',lucky:'rerolls'}[card.vt];
    let variant = variantLabel && variantAmount ? variantLabel + ' +' + variantAmount[0] : V ? I18N.t(V.d) : '';
    if (variantKey && !p.conditional && p[variantKey] > 0 && (!essential || core === variantKey)) {
      variant = EN() ? 'Variant included' : '특성 포함';
    }
    return '<span class="placement-preview" id="placement-preview-' + i + '">' +
      '<span class="preview-standard">' + esc(text) + '</span>' +
      '<span class="preview-compact">' + esc(compact) + (variant ? ' · ' + esc(variant) : '') + '</span></span>';
  }

  // A hand of six on a phone has room for four short lines a card: there the trait says only what it adds, and the small print
  // in brackets waits for the wider cards (rewards, codex, a computer).
  const VAR_SHORT = { keen: ['다음 공격 3', 'next hit 3'], sturdy: ['방어 3', 'block 3'], fresh: ['회복 2', 'heal 2'], lucky: ['굴리기 1', '1 reroll'], bright: ['룬 15%', '15% runes'] };
  function handDesc(d) { d = EN() ? I18N.t(d) : d; const m = /^(.*?)( \([^)]*\))(.*)$/.exec(d); return m ? esc(m[1]) + '<span class="fine">' + esc(m[2]) + '</span>' + esc(m[3]) : esc(d); }
  function cardHtml(c, i, attr, upgradeNote = '') {
    const C = DD.CARDS[c.id];
    let cls = 'card ' + C.kind;
    const wide = (EN() ? I18N.t(C.name) : C.name).length; if (C.cond === 'any') { if (wide > (EN() ? 11 : 7)) cls += ' tight'; } else if (DD.COND[C.cond].faces.length > 2 && wide > (EN() ? 9 : 5)) cls += wide > 13 ? ' tight tighter' : ' tight';
    const preview = attr === 'data-card' && mode === 'play' ? placementHtml(i) : '';
    if (attr === 'data-card' && mode === 'play') {
      if (c.used) cls += ' used';
      else if (sel >= 0) cls += DD.canPlace(S, sel, i) ? ' ok' : ' no';
    }
    const V = c.vt && DD.VARIANTS[c.vt]; if (V) cls += ' var';
    return `<button class="${cls}" ${attr}="${i}" aria-label="${esc(C.name)} 카드"${preview ? ` aria-describedby="placement-preview-${i}"` : ''}><span class="card-engraving" aria-hidden="true">${ICONS[c.id] || ''}</span><span class="ci">${ICONS[c.id] || ''}</span><span class="cb"><span class="nm">${V ? `<span class="vp">${esc(V.name)}</span>` : ''}${esc(C.name)}${lvHtml(c.lv)}</span><span class="cd">${condHtml(C.cond)}</span><span class="ds">${V && attr === 'data-card' ? `<span class="effect-kicker">${EN()?'Base':'기본'} · </span>` : ''}${attr === 'data-card' ? handDesc(DD.cardDesc(S, C, c.lv)) : esc(DD.cardDesc(S, C, c.lv))}</span>${V ? `<span class="vd">${attr === 'data-card' ? `<span class="vd-full"><span class="effect-kicker">${EN()?'Variant':'특성'} · </span>${esc(V.d)}</span><span class="vd-short" aria-hidden="true">${VAR_SHORT[c.vt] ? ('+ ' + VAR_SHORT[c.vt][EN() ? 1 : 0]).replace(/ /g, '\u00a0') : esc(V.d)}</span>` : esc(V.d)}</span>` : ''}${upgradeNote ? `<span class="vd">${esc(upgradeNote)}</span>` : ''}${preview}</span></button>`;
  }
  // who stands behind a door: the foe's own picture, in 3D where 3D is on
  function foePic(id) { const src = live3() && D3.pic ? D3.pic(id, true) : ''; return src ? '<img alt="" src=' + JSON.stringify(src) + '>' : (SPRITES[id] || SPRITES.slime)(); }
  function goldHtml(n) { return `<span class="goldc">${UIC.gold}${n}</span>`; }

  // ---------- seasons (round 11): the date picks the season, no server; each one gives map runs a small rule ----------
  const SEA_IC = {
    sp: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="#ffb3cf">' + [0, 72, 144, 216, 288].map(a => `<ellipse cx="12" cy="6.5" rx="3.2" ry="5" transform="rotate(${a} 12 12)"/>`).join('') + '</g><circle cx="12" cy="12" r="2.6" fill="#ffe28a"/></svg>',
    su: '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#ffd36b" stroke-width="2.2" stroke-linecap="round">' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M12 2.5V5" transform="rotate(${a} 12 12)"/>`).join('') + '</g><circle cx="12" cy="12" r="5" fill="#ffb347"/></svg>',
    au: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15z" fill="#ff8a3d"/><path d="M5 19L15 9" stroke="#7a3410" stroke-width="1.6" stroke-linecap="round"/></svg>',
    wi: '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#cfeeff" stroke-width="2" stroke-linecap="round">' + [0, 60, 120].map(a => `<path d="M12 3v18M9 5.5l3 2 3-2M9 18.5l3-2 3 2" transform="rotate(${a} 12 12)"/>`).join('') + '</g></svg>',
  };
  // a few slow, soft flakes / petals / leaves over the title scene; none when the device asks for less motion
  const seasonLayer = key => REDUCE ? '' : `<div class="seafx s-${key}" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i style="left:${(i * 11 + 4) % 96}%;animation-delay:${-(i * 1.7).toFixed(1)}s;animation-duration:${(11 + (i % 4) * 2.5).toFixed(1)}s"></i>`).join('')}</div>`;

  // ---------- title ----------
  // A saved expedition is a player-readable checkpoint, not a new run or a bonus.
  function checkpointHtml(r) {
    if (!r) return '';
    const pos = r.stage ? DD.stageName(r.stage.id) : (EN() ? 'Floor ' : '층 ') + r.floor;
    const hp = Math.max(0, r.p.hp), cap = Math.max(1, r.p.maxHp);
    return `<section class="checkpoint" aria-label="${EN() ? 'Saved expedition' : '저장된 원정'}"><div class="checkpoint-mark" aria-hidden="true">${UIC.stageMap}</div><div class="checkpoint-main"><small>${EN() ? 'Saved run' : '하던 판'}</small><strong>${esc(pos)} · ${esc(DD.HEROES[r.hero].name)}</strong><div class="checkpoint-hp"><i style="width:${Math.min(100, hp / cap * 100)}%"></i></div><span>HP ${hp}/${cap} · ${EN() ? r.cards.length + (r.cards.length === 1 ? ' card · ' : ' cards · ') + r.relics.length + (r.relics.length === 1 ? ' relic' : ' relics') : '카드 ' + r.cards.length + '장 · 유물 ' + r.relics.length + '개'}</span></div></section>`;
  }
  function buildTitle() {
    clearTimers(); fx.clear(); inFight = false;
    app.className = 'z1';
    const dk = todayKey(); const dd = store.daily[dk], wr = store.weekly[DD.weekKey()];
    const saved = savedMode('free'), sm = savedMap(), sd = savedMode('daily'), sw = savedMode('weekly'), sf = savedMode('challenge');
    const H = DD.HEROES[store.hero];
    const heroes = Object.keys(DD.HEROES).map(id => {
      const ok = unlocked(id), h = DD.HEROES[id];
      return `<button class="hpick${id === store.hero ? ' on' : ''}${ok ? '' : ' locked'}" data-hero="${id}" aria-label="${esc(h.name)}${ok ? '' : ', 잠김'}"><span class="hs">${heroSpr(id)}</span><span class="hn">${ok ? esc(h.name) : UIC.lock}</span></button>`;
    }).join('');
    const tile = (id, icon, label, badge, extra, goal) => `<button class="tic${extra || ''}" id="${id}"><span class="ti">${icon}${badge ? `<em>${badge}</em>` : ''}</span><span class="tl">${label}</span>${goal ? `<small class="repeat-goal">${esc(goal)}</small>` : ''}</button>`;
    const dailyGoal = sd ? dayLabel(sd.dayKey) : dd && dd.s ? (EN() ? 'Beat your best' : '내 최고 기록 도전') : (EN() ? 'Same dice for everyone' : '모두 같은 주사위');
    const weekGoal = sw ? dayLabel(sw.weekKey) : DD.MUTS[DD.weekMut(DD.weekKey())].name;
    const hl = heroLv(store.hero).lv, sea = DD.seasonOf(), SEA = DD.SEASONS[sea.key];
    const playSub = sm ? `${DD.stageName(sm.stage.id)} · ${esc(DD.HEROES[sm.hero].name)}` : store.chainBest ? `1-1부터 · ${esc(H.name)} Lv ${fmt(hl)}` : (EN() ? 'Place dice on cards. Chain to hit harder.' : '주사위를 카드에 놓고 연계로 강하게');
    app.innerHTML = `<div class="title t2">${gameboxBack('hubLink')}
      <div class="scene"><div class="table-frame" aria-hidden="true"></div><div class="bg">${bgSvg()}</div><div class="glow"></div>${seasonLayer(sea.key)}
        <div class="heroT"><div class="spr">${heroSpr(store.hero)}</div></div>
        <div class="foeT"><div class="spr">${SPRITES.slime()}</div></div>
        <div class="bigdie"><div class="hop"><div class="cube">${[1, 2, 3, 4, 5, 6].map(v => faceHtml(v)).join('')}</div></div></div>
        <div class="logo"><h1>주사위 던전</h1><div class="tag">주사위를 카드에 놓고 싸워요</div></div>
      </div>
      <div class="menu">
        <div class="tchips"><span class="tchip gold" id="bestChip">${UIC.trophy}<b>${store.chainBest ? '최고 ' + bestId() : '첫 모험'}</b></span><span class="tchip">${UIC.star}<b>${EN() ? totalStars() : '별 ' + totalStars()}</b></span><span class="tchip rune">${UIC.rune}<b>${EN() ? fmt(store.runes) : '룬 ' + fmt(store.runes)}</b></span><button class="tchip sea s-${sea.key}" id="seaChip" title="${esc(SEA.d)}">${SEA_IC[sea.key]}<b>${esc(SEA.name)}</b></button></div>
        <button class="btn pri play${sm ? ' resume' : ''}" id="playBtn">${sm ? UIC.stageMap : UIC.play}<span>${sm ? '<small class="save-label">저장된 기록</small>' : ''}<b>${sm ? '이어하기' : store.chainBest ? '다시 모험' : '시작하기'}</b><small>${playSub}</small></span></button>
        ${checkpointHtml(sm)}
        <div class="heroes">${heroes}</div>
        <div class="hinfo" id="hinfo"><b>${esc(H.name)}</b> Lv ${fmt(hl)} · ${esc(DD.heroPerk(null, H))}</div>
        <div class="tgrid">
          ${tile('mapBtn', UIC.stageMap, '지도', '', canUpg() ? ' can' : '')}
          ${saved ? '<p class="checkpoint-warning" id="retiredRunNotice">'+(EN()?'The retired 10-floor save is kept in your backup. Start or continue the current adventure above.':'이전 10층 던전 저장은 백업에 보관돼요. 위에서 최신 모험을 시작하거나 이어가세요.')+'</p>' : ''}
          ${tile('dailyBtn', UIC.sun, sd ? (EN() ? 'Resume Daily' : '오늘의 판 이어하기') : '오늘의 판', dd ? (dd.s ? dd.s + '점' : dd.won ? '깼어요' : dd.floor + '층') : '', sd ? ' on' : '', dailyGoal)}
          ${tile('weekBtn', UIC.cal, sw ? (EN() ? 'Resume Weekly' : '이번 주 이어하기') : '이번 주', wr && wr.s ? wr.s + '점' : '', sw ? ' on' : '', weekGoal)}
          ${tile('achBtn', UIC.trophy, '업적', achCount() + '/' + achShown().length)}
          ${tile('codexBtn', UIC.chain, '도감', codexCount() + '/' + Object.keys(DD.SYN).length)}
          ${tile('helpBtn', UIC.help, '하는 법', '')}
          ${tile('setBtn', UIC.gear, '설정', '')}
          ${sf ? tile('challengeContinue', UIC.chain, (EN() ? 'Resume Friend Challenge' : '친구 도전 이어하기'), '', ' on') : ''}
        </div>

        ${CGM ? '' : '<div class="foot"><a href="privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a></div>'}
      </div></div>`;
    const sc = app.querySelector('.scene'); fx.attach(sc, 1); if (D3) { D3.set(store.hero, 1); D3.enter(sc); }
    refreshSaveNotice(); drawGift();
    ADS.home(true); tune();
  }
  // the daily present: runes for coming back, under the big button
  const GIFT_RUNES = [3, 4, 5, 6, 8, 10, 20];
  function drawGift() {
    const at = $('playBtn');
    if (!window.GameGift || !at || !at.parentNode) return;
    window.GameGift.card(at.parentNode, {
      key: 'dice', before: at.nextSibling, lang: () => (EN() ? 'en' : 'ko'), show: () => !!(store.chainBest || store.runes),
      label: day => (EN() ? `Runes +${GIFT_RUNES[day - 1]}` : `룬 +${GIFT_RUNES[day - 1]}`),
      onClaim: day => { store.runes = DD.fin(store.runes + GIFT_RUNES[day - 1]); save(); SFX.place(); const b = app.querySelector('.tchip.rune b'); if (b) b.textContent = fmt(store.runes); }
    });
  }
  function buildPlay() {
    fx.clear(); ADS.home(false);
    app.className = 'z' + zoneNow();
    app.innerHTML = `
      <div class="top"><button class="ib" id="menuBtn" aria-label="메뉴">${UIC.menu}</button>
        <div class="mapw"><div class="map" id="map"></div><div class="floorlbl" id="flbl"></div></div>
        <button class="ib" id="relicToggle" type="button" aria-label="유물" aria-controls="relics" aria-expanded="false" hidden>${UIC.boon}</button><button class="ib" id="muteBtn" aria-label="소리"></button></div>
      <section class="stage" id="stage"><div class="table-frame" aria-hidden="true"></div>
        <div class="bg">${bgSvg()}</div>
        <div class="unit hero" id="hero"><div class="shadow"></div><div class="act"><div class="ward"></div><div class="spr">${heroSpr(S.hero)}</div></div></div>
        <div class="unit foe" id="foe"><div class="shadow"></div><div class="act"><div class="ward"></div><div class="spr" id="foeSpr"></div></div></div>
        <div id="intentW"></div>
        <div class="vig"></div>
        <div class="plates"><div class="plate"><div class="pname">${esc(DD.HEROES[S.hero].name)}</div><div class="hp p" id="php"><i class="lag"></i><i class="fill"></i><span></span></div><div class="chips" id="pchips"></div></div>
          <div class="plate r"><div class="pname" id="ename"></div><div class="hp" id="ehp"><i class="lag"></i><i class="fill"></i><span></span></div><div class="chips" id="echips"></div></div></div>
        <div id="floats"></div><div class="banner" id="banner"></div>
      </section>
      <div class="relics" id="relics"></div>
      <section class="tray"><div class="chainb" id="chainb"></div><div class="handb" id="handb"></div><div class="score" id="score"><span class="sb"></span><i>×</i><span class="sm"></span><b class="st"></b></div><div class="dice" id="dice"></div><div class="die-controls"><span id="dieChoiceLabel"></span><button id="lockSelected" type="button"></button><button id="clearSelected" type="button">${EN()?'Deselect':'선택 해제'}</button><button id="autoPlace" type="button" hidden></button></div></section>
      <div class="battle-readout"><div class="battle-turn"><span id="battleTurn"></span><b id="battlePhase"></b></div><p id="battleCue" role="status" aria-atomic="true"></p><small id="turnForecast" class="turn-forecast"></small></div>
      <div class="hint" id="hint"></div>
      <div class="cards" id="cards"></div>
      <div class="actions"><button class="btn" id="rerollBtn"></button><button class="btn pri" id="endBtn">${UIC.end}턴 끝내기</button></div>`;
    refreshSaveNotice();
    fx.attach($('stage'), 0);
    sizeStage(); watchStage();
    $('foe').dataset.id = '';
    lastIntentKey = ''; relicCount = 0; ang = []; resetBattleCue();
    if (D3) { D3.set(S.hero); D3.enter($('stage')); }
    updateTop(); updateStage(); updateRelics(); buildDice(); updateDice(false); updateCards(); updateButtons(); updateHint();
  }
  function sizeStage() { const st = $('stage'); if (st && st.clientHeight && st.style.getPropertyValue('--sh') !== st.clientHeight + 'px') st.style.setProperty('--sh', st.clientHeight + 'px'); }
  // The fighters are sized from --sh, the stage's real height. Besides the resize events, follow the stage box itself: when the
  // visible height shrinks (phone toolbars), a read right after the change could still see the old height and leave the foe
  // drawn at the taller size, over its name and HP bar.
  let stageWatch = null;
  function watchStage() { if (!window.ResizeObserver) return; if (stageWatch) stageWatch.disconnect(); stageWatch = new ResizeObserver(sizeStage); stageWatch.observe($('stage')); }
  window.addEventListener('resize', sizeStage);
  window.addEventListener('resize', () => fitDice());
  // iOS browser controls can change the visible height without changing the
  // media-query layout viewport. Do not reflow the interface during pinch zoom.
  let battleViewportRAF = 0, battleViewportHeight = 0;
  function queueBattleViewport() {
    if (battleViewportRAF) return;
    battleViewportRAF = requestAnimationFrame(() => {
      battleViewportRAF = 0;
      const v = window.visualViewport;
      if (!v || Math.abs(v.scale - 1) > .02) return;
      const h = Math.floor(v.height);
      if (h <= 0 || Math.abs(h - battleViewportHeight) < 2) return;
      battleViewportHeight = h;
      document.documentElement.style.setProperty('--battle-visible-height', h + 'px');
      sizeStage();
    });
  }
  if (window.visualViewport) window.visualViewport.addEventListener('resize', queueBattleViewport);
  window.addEventListener('resize', queueBattleViewport);
  queueBattleViewport();
  function updateTop() {
    tune();
    if (!$('map')) return;
    if (S.stage) return updateTopStage();
    let h = '';
    for (let f = 1; f <= DD.FLOORS; f++) {
      const cls = ['node', f < S.floor ? 'done' : '', f === S.floor ? 'cur' : '', f % 3 === 0 && f < 10 ? 'elite' : '', f === 10 ? 'boss' : ''].join(' ');
      h += `<i class="${cls}" title="${f}층">${f === 10 ? UIC.crown : ''}</i>`;
    }
    $('map').innerHTML = h;
    $('map').style.setProperty('--prog', ((S.floor - 1) / (DD.FLOORS - 1) * 100) + '%');
    $('flbl').innerHTML = `<b>${S.floor}층</b><span>${esc(DD.ZONES[S.floor])}${S.daily ? ' · 오늘의 판' : S.asc ? ' · 승천 ' + S.asc : ''}</span>${goldHtml(S.gold)}`;
    $('muteBtn').innerHTML = store.muted ? UIC.mute : UIC.snd;
    app.className = 'z' + zoneOf(S.floor);
  }
  // a stage: one dot per fight, the stage name and a live note on its star goal
  function updateTopStage() {
    const D = DD.stageAt(S.stage.id), C = DD.chapterAt(D.ch), nf = D.fights.length, i = Math.min(S.stage.i, nf - 1);
    $('map').innerHTML = D.fights.map((f, k) => `<i class="node ${k < i ? 'done' : ''} ${k === i ? 'cur' : ''} ${D.n === 8 && k === nf - 1 ? 'boss' : DD.ENEMIES[f.id].elite ? 'elite' : ''}" title="전투 ${k + 1}">${D.n === 8 && k === nf - 1 ? UIC.crown : ''}</i>`).join('');
    $('map').classList.add('few'); $('map').style.setProperty('--prog', nf > 1 ? (i / (nf - 1) * 100) + '%' : '0%');
    $('flbl').innerHTML = `<b>${DD.stageName(D.id)}</b><span>${esc(C.name)}${nf > 1 ? ` · 전투 ${i + 1}/${nf}` : ''}</span>${goalChip()}`;
    $('muteBtn').innerHTML = store.muted ? UIC.mute : UIC.snd;
    app.className = 'z' + D.zone;
  }
  const GOAL_SHORT = { chain: '연계', big: '한 방', turns: '턴', flawless: '무결점' };
  function goalChip() {
    const g = DD.stageAt(S.stage.id).goal; if (!g) return '';
    const v = DD.stageGoalNow(S), G = DD.GOALS[g.k];
    const ok = G.under ? v <= g.v : v >= g.v;
    return `<span class="gchip${ok ? ' ok' : G.under ? ' warn' : ''}" title="${esc(DD.stageGoalText(g))}" data-tip="별 목표: ${esc(DD.stageGoalText(g))}">${UIC.star}${G.under && !ok ? `${g.v}턴 넘음` : `${GOAL_SHORT[g.k]} ${Math.min(v, 99)}/${g.v}`}</span>`;
  }
  function intentDmg(it) {
    if (!DD.isAttackIntent(it)) return 0;
    let v = it.v + V.e.str;
    if (V.e.weak > 0) v = Math.floor(v * 0.6);
    if (S.relics.includes('lens')) v = Math.floor(v * 0.8);
    return Math.max(0, v);
  }
  function intentHtml() {
    const it = V.e && V.e.intent; if (!it) return '';
    const per = intentDmg(it);
    let cls, ic, big, sm;
    switch (it.t) {
      case 'atk': cls = 'atk'; ic = UIC.atk; big = per; sm = '공격'; break;
      case 'multi': cls = 'atk'; ic = UIC.multi; big = `${per}×${it.n}`; sm = '연속 공격'; break;
      case 'atkblock': cls = 'atk'; ic = UIC.atk; big = per; sm = `공격 · 방어 ${it.b}`; break;
      case 'block': cls = 'def'; ic = UIC.block; big = it.v; sm = '방어'; break;
      case 'buff': cls = 'buff'; ic = UIC.buff; big = '+' + it.v; sm = '힘'; break;
      case 'heal': cls = 'heal'; ic = UIC.heal; big = it.v; sm = '회복'; break;
      case 'poison': cls = 'psn'; ic = UIC.poison; big = it.v; sm = '독'; break;
      case 'seal': cls = 'seal'; ic = UIC.seal; big = it.v; sm = '주사위 봉인'; break;
    }
    big = String(big).replace(/\d{5,}/g, m => fmt(+m));
    const tip = `${V.e.name}의 다음 행동: ${sm} ${big}${DD.isAttackIntent(it) ? ' 피해' : ''}`;
    const tactic = it.tactic ? `<span class="boss-tactic">${it.tactic === 'shield' ? (EN() ? 'Shield up. Strike next turn' : '방패를 올렸어요. 다음 턴이 공격 기회') : (EN() ? 'OPENING · direct damage ×1.30. Next: shield' : '공격 기회 · 타격 피해 ×1.30. 다음 턴 방패')}</span>` : '';
    return `${tactic}<div class="intent ${cls}" id="intent" title="다음 행동" data-tip="${esc(tip)}"><span class="ii">${ic}</span><span class="il"><b>${big}</b><small>${sm}</small></span></div>`;
  }
  function chip(cls, icon, txt, title) { return `<span class="chip ${cls}"${title ? ` title="${esc(title)}" data-tip="${esc(title)}"` : ''}>${icon}${txt}</span>`; }
  function updateRoomArt() {
    const bg = document.querySelector('#stage>.bg');
    if (!bg || !S) return;
    const key = S.stage ? S.stage.id : 'floor-' + S.floor;
    if (D3) D3.form = ((S.stage ? DD.stageAt(S.stage.id).n : S.floor) - 1) % 3;
    if (bg.dataset.room === key) return;
    bg.innerHTML = bgSvg(); bg.dataset.room = key;
  }
  // the last foe of a chapter is its boss, also when an elite holds the gate
  function stageBoss() { const D = S.stage && DD.stageAt(S.stage.id); return !!D && D.n === 8 && S.stage.i === D.fights.length - 1; }
  function updateStage(anim) {
    if (!$('stage') || !V) return;
    updateRoomArt();
    const p = V.p, e = V.e;
    // hero
    setBar($('php'), p.hp, p.maxHp, p.poison > 0);
    $('pchips').innerHTML = [p.block ? chip('def', UIC.block, p.block, '방어') : '', p.poison ? chip('psn', UIC.poison, p.poison, '독') : '', p.str ? chip('str', UIC.str, p.str, '힘') : '', p.charge ? chip('chg', UIC.charge, '+' + p.charge, '다음 공격') : '', p.thorns ? chip('thr', UIC.thorns, p.thorns, '반격') : '', p.sealNext ? chip('seal', UIC.seal, p.sealNext, '다음 턴 봉인') : ''].join('');
    $('hero').classList.toggle('warded', p.block > 0);
    // foe
    const foe = $('foe');
    if (!e) { foe.style.visibility = 'hidden'; $('intentW').innerHTML = ''; $('ename').textContent = ''; return; }
    if (foe.dataset.id !== e.id || anim === 'enter') {
      foe.dataset.id = e.id; foe.style.visibility = '';
      $('foeSpr').innerHTML = (SPRITES[e.id] || SPRITES.slime)();
      foe.className = 'unit foe' + (e.boss ? ' boss' : e.elite ? ' elite' : '');
      if (anim === 'enter') { restart(foe, 'enter'); if (D3) D3.act('foe', 'enter'); }
    }
    $('ename').innerHTML = `${stageBoss() || e.boss ? '<span class="tier boss">보스</span>' : e.elite ? '<span class="tier">정예</span>' : ''}<span class="who">${esc(e.name)}</span>`;
    setBar($('ehp'), e.hp, e.maxHp, e.poison > 0);
    const d = DD.ENEMIES[e.id];
    const traits = Object.keys(DD.TRAITS).filter(k => d[k]).filter(k => !(k === 'enrage' && e.enraged)).map(k => chip('trait', UIC[k] || '', '', DD.TRAITS[k](DD.traitN(S, k)))).join('');
    $('echips').innerHTML = [e.block ? chip('def', UIC.block, e.block, '방어') : '', e.poison ? chip('psn', UIC.poison, e.poison, '독') : '', e.str ? chip('str', UIC.str, e.str, '힘') : '', e.weak ? chip('wk', UIC.weak, e.weak, '약화') : ''].join('') + traits;
    foe.classList.toggle('warded', e.block > 0);
    const key = JSON.stringify(e.intent) + '|' + e.str + '|' + e.weak;
    if (key !== lastIntentKey) {
      $('intentW').innerHTML = intentHtml();
      if (lastIntentKey && $('intent')) restart($('intent'), 'pop');
      lastIntentKey = key;
    }
  }
  function setBar(el, hp, max, psn) {
    if (!el) return;
    const w = Math.max(0, Math.min(100, hp / max * 100)) + '%';
    el.querySelector('.fill').style.width = w; el.querySelector('.lag').style.width = w;
    el.querySelector('span').textContent = `${fmt(hp)} / ${fmt(max)}`;
    el.classList.toggle('psn', !!psn);
  }
  const shiny = r => !!(S && S.stage && S.stage.shine && S.stage.shine.includes(r));
  function updateRelics(fresh) {
    const el = $('relics'); if (!el) return;
    const syn = S.syn || [];
    const paired = {}; syn.forEach(k => (DD.SYN[k].relics || []).forEach(r => { paired[r] = paired[r] || k; }));
    const free = S.stage ? Math.max(0, Math.min(8, DD.relicSlots(S) - S.relics.length, Math.max(1, 12 - S.relics.length - syn.length * 4))) : 0; // empty relic slots (only a few are drawn)
    el.innerHTML = (!S.relics.length && free ? `<span class="rlbl">${EN() ? 'Relics' : '유물'}</span>` : '') + S.relics.map((r, i) => `<button class="relic${fresh && i >= relicCount ? ' new' : ''}${paired[r] ? ' paired' : ''}${shiny(r) ? ' shine' : ''}" data-relic="${r}" aria-label="${esc(DD.RELICS[r].name)}">${RICONS[r] || ''}</button>`).join('')
      + '<i class="rslot"></i>'.repeat(free)
      + syn.map(k => `<button class="syn" data-syn="${k}">${UIC.chain}${esc(DD.SYN[k].name)}</button>`).join('');
    el.style.display = S.relics.length || syn.length || free ? '' : 'none';
    const toggle = $('relicToggle'); if (toggle) {
      toggle.hidden = !(S.relics.length || syn.length);
      if (toggle.hidden) setRelicDrawer(false);
    }
    relicCount = S.relics.length;
  }
  function setRelicDrawer(open) {
    const toggle = $('relicToggle'), list = $('relics');
    if (!toggle || !list) return;
    toggle.setAttribute('aria-expanded', String(open));
    list.classList.toggle('drawer-open', open);
  }
  function buildDice() {
    const box = $('dice'); if (!box) return;
    box.innerHTML = S.dice.map((d, i) => `<button class="die" data-die="${i}" aria-label="주사위"><span class="badge lk">${UIC.lock}</span><span class="badge sl">${UIC.seal}</span>${cubeHtml()}</button>`).join('');
    ang = S.dice.map(() => ({ x: 0, y: 0 }));
    fitDice();
  }
  // six or more dice on a narrow phone: shrink the whole row so every die stays on screen (zoom keeps taps and the 3D cube in step)
  function fitDice() {
    const box = $('dice'); if (!box || !box.parentElement) return;
    const n = box.children.length, cs = getComputedStyle(box.parentElement);
    const room = box.parentElement.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) - 8;
    const dieWidth = box.firstElementChild ? (parseFloat(getComputedStyle(box.firstElementChild).width) || 52) : 52;
    const gap = parseFloat(getComputedStyle(box).columnGap) || 0;
    const need = n * dieWidth + Math.max(0, n - 1) * gap;
    box.style.zoom = room > 0 && need > room ? String(Math.max(0.6, room / need).toFixed(3)) : '';
  }
  function updateDice(spin) {
    const box = $('dice'); if (!box) return;
    if (box.children.length !== S.dice.length) buildDice();
    S.dice.forEach((d, i) => {
      const el = box.children[i];
      const doSpin = spin === true ? !d.lock && !d.used : (Array.isArray(spin) && spin[i]);
      el.className = 'die' + (d.used ? ' used' : '') + (d.lock ? ' lock' : '') + (d.seal ? ' seal' : '') + (sel === i ? ' sel' : '') + (!d.used && !d.seal && S.lastV != null && DD.chainFor(S, d.v) && S.phase === 'turn' ? ' chainable' : '');
      el.setAttribute('aria-pressed', String(sel === i));
      el.setAttribute('aria-label', `주사위 ${d.v}${d.lock ? ', 잠김' : ''}${d.seal ? ', 봉인' : ''}${d.used ? ', 사용함' : ''}`);
      setCube(el, i, d.v, doSpin);
    });
    const cb = $('chainb');
    if (cb) {
      const was = cb.classList.contains('on');
      cb.innerHTML = `${UIC.chain}연계 ${S.chain}`;
      cb.classList.toggle('on', S.chain > 0 && S.phase === 'turn');
      if (S.chain > 0 && was) restart(cb, 'bump');
    }
    updateHand();
  }
  // the adventure map's dice hand: what the dice make now (set once a die is placed), its level, base and multiplier
  let lastHand = '';
  function updateHand() {
    const hb = $('handb'); if (!hb) return;
    if (!S.stage || S.phase !== 'turn') { hb.className = 'handb'; lastHand = ''; return; }
    const id = DD.handNow(S), H = DD.HANDS[id], v = DD.handVal(S, id), key = id + (S.hand ? '!' : '') + v.lv;
    hb.innerHTML = `${UIC.hand}<b>${esc(H.name)}</b><small class="hand-state">${S.hand ? (EN() ? 'LOCKED THIS TURN' : '이번 턴 확정') : (EN() ? 'PREVIEW' : '예상 족보')}</small>${v.lv > 1 ? `<small>Lv ${fmt(v.lv)}</small>` : ''}${id === 'none' ? '' : `<span><em>+${fmt(v.b)}</em> ×${mulTxt(v.m)}</span>`}`;
    hb.title = S.hand ? (EN() ? 'Locked from the dice before your first placement. Rerolling cannot change this turn’s hand.' : '첫 주사위를 놓기 직전 전체 눈으로 확정해요. 다시 굴려도 이번 턴 족보는 바뀌지 않아요.') : (EN() ? 'Reroll before placing a die to change this hand.' : '첫 주사위를 놓기 전에 다시 굴려 족보를 바꿀 수 있어요.');
    const values = S.hand && S.hand.values;
    if (Array.isArray(values) && values.length && values.length <= 6 && values.every(v => Number.isInteger(v) && v >= 1 && v <= 6)) {
      const source = document.createElement('small'); source.className = 'hand-source';
      source.textContent = values.join(' · '); hb.appendChild(source);
    }
    hb.className = 'handb on h-' + id + (S.hand ? ' set' : '');
    if (key !== lastHand && lastHand && id !== 'none') { restart(hb, 'bump'); if (!S.hand) SFX.chain(Math.min(8, DD.HAND_ORDER.indexOf(id) + 1)); }
    lastHand = key;
  }
  // the score reveal: base, then what adds to it, then the multiplier, then the total that hits (Balatro style)
  function scoreShow(c, total, t) {
    const el = $('score'); if (!el || REDUCE) return t;
    const base = c.base, sum = c.base + c.add + c.hb, mul = c.hm * c.pw, big = total >= 1000;
    at(t, () => { el.querySelector('.sb').textContent = fmt(base); el.querySelector('.sm').textContent = ''; el.querySelector('.st').textContent = ''; el.className = 'score on'; restart(el.querySelector('.sb'), 'pop'); SFX.place(); });
    if (sum !== base) { t += 110; at(t, () => { const b = el.querySelector('.sb'); b.textContent = fmt(sum); restart(b, 'pop'); SFX.chain(2); }); }
    t += 110; at(t, () => { const m = el.querySelector('.sm'); m.textContent = mulTxt(mul); el.classList.add('m'); restart(m, 'pop'); SFX.chain(4); });
    // round 13: the total counts up from the base before it lands, so the multiplier is felt
    const from = Math.min(sum, total), steps = total - from > 1 ? 6 : 0;
    t += 120; at(t, () => { const s2 = el.querySelector('.st'); s2.textContent = fmt(steps ? from : total); el.classList.add('t'); el.classList.toggle('huge', big); el.style.setProperty('--sz', Math.min(2.2, 1 + Math.log10(Math.max(1, total)) * 0.18)); });
    for (let k = 1; k <= steps; k++) at(t + k * 45, () => { const s2 = el.querySelector('.st'); s2.textContent = fmt(k === steps ? total : Math.round(from + (total - from) * k / steps)); if (k < steps) SFX.chain(Math.min(7, 1 + k)); });
    t += steps * 45; at(t, () => { const s2 = el.querySelector('.st'); s2.textContent = fmt(total); restart(s2, 'slam'); SFX.chain(Math.min(8, 4 + Math.floor(Math.log10(Math.max(1, total))))); });
    at(t + 520, () => { el.classList.remove('on'); });
    return t + 60;
  }
  function setCube(el, i, v, spin) {
    const cube = el.querySelector('.cube'); if (!cube) return;
    if (D3) D3.die(i, v, !!spin && !REDUCE);
    const T = FACE[v], a = ang[i] || (ang[i] = { x: 0, y: 0 });
    if (spin && !REDUCE) {
      const kx = Math.ceil((a.x - T[0]) / 360) + 1 + (Math.random() < 0.5 ? 1 : 0);
      const ky = Math.ceil((a.y - T[1]) / 360) + 1;
      a.x = T[0] + 360 * kx; a.y = T[1] + 360 * ky;
      restart(el, 'hop');
    } else {
      a.x = T[0] + 360 * Math.round((a.x - T[0]) / 360); a.y = T[1] + 360 * Math.round((a.y - T[1]) / 360);
    }
    cube.style.transform = `rotateX(${a.x}deg) rotateY(${a.y}deg)`;
  }
  function updateCards() {
    const box = $('cards'); if (!box || !S) return;   // a late picture may ask for the hand after the run was put away
    const focus = box.contains(document.activeElement) ? document.activeElement.dataset.card : null;
    box.innerHTML = S.cards.map((c, i) => cardHtml(c, i, 'data-card')).join('');
    // 7+ cards: smaller cards and a shorter scene so both buttons still fit on a phone screen
    const many = S.cards.length > 6;
    if (box.classList.contains('many') !== many) { box.classList.toggle('many', many); sizeStage(); }
    if (focus != null && box.children[focus]) box.children[focus].focus({ preventScroll: true });
    updateBattleCue();
  }
  // Read-only presentation. The turn number changes when the rolled dice become visible, not when endTurn mutates S.
  let battleTurn = 0, battlePhase = 'player', lastBattleCue = [];
  function resetBattleCue() {
    battleTurn = S.turn; battlePhase = 'player'; lastBattleCue = [];
  }
  function updateBattleCue() {
    const phase = $('battlePhase'), turn = $('battleTurn'), cue = $('battleCue');
    if (!cue || !S) return;
    const die = battlePhase === 'player' && sel >= 0 ? S.dice[sel] : null;
    const n = die ? S.cards.reduce((v, _, i) => v + Number(DD.canPlace(S, sel, i)), 0) : 0;
    const remaining = S.dice.filter(d => !d.used && !d.seal).length;
    const text = die ? `[${die.v}] ${I18N.t(`놓을 카드 ${n}장`)}`
      : lastBattleCue.length ? lastBattleCue.map(I18N.t).join(' · ')
      : battlePhase === 'player' && S.phase === 'turn' ? I18N.t(`남은 주사위 ${remaining}`) : '';
    const title = I18N.t(`턴 ${fmt(battleTurn)}`), name = I18N.t({ player: '내 턴', ending: '턴 마무리', enemy: '적 턴' }[battlePhase]);
    if (turn.textContent !== title) turn.textContent = title;
    if (phase.textContent !== name) phase.textContent = name;
    if (cue.textContent !== text) cue.textContent = text;
    phase.parentElement.dataset.phase = battlePhase;
  }
  function combatCue(...parts) {
    lastBattleCue = parts.filter(Boolean);
    updateBattleCue();
  }
  function updateTurnForecast(live) {
    const el = $('turnForecast'); if (!el) return;
    // Never show a future player turn while the enemy/end-turn animation is playing.
    const p = live && battlePhase === 'player' ? DD.previewEndTurn(S) : null;
    el.hidden = !p;
    if (!p) { el.textContent = ''; return; }
    const end = p.lost ? (EN() ? 'You fall' : '쓰러져요')
      : p.revived ? (EN() ? 'Revival used' : '부활 사용')
      : p.defeated ? (EN() ? 'Enemy defeated' : '적 처치') : '';
    const text = `${EN() ? 'End now' : '지금 턴을 마치면'} · HP ${fmt(S.p.hp)} → ${fmt(p.hp)} / ${fmt(p.maxHp)}${end ? ' · ' + end : ''}`;
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('danger', p.lost);
    el.classList.toggle('safe', !p.lost && p.hp >= S.p.hp);
    el.title = EN() ? 'Preview of ending now, including poison, relics and start-of-turn healing. Playing another card changes it.' : '독·유물·다음 턴 회복까지 포함한 예상 결과예요. 카드를 쓰면 달라져요.';
  }
  function updateButtons() {
    const rb = $('rerollBtn'), eb = $('endBtn'); if (!rb) return;
    const live = S.phase === 'turn' && !busy();
    updateTurnForecast(live);
    const chosen = live && sel >= 0 && S.dice[sel] && !S.dice[sel].used && !S.dice[sel].seal;
    const lock = $('lockSelected'), clear = $('clearSelected'), label = $('dieChoiceLabel');
    if (lock) { lock.disabled = !chosen; lock.textContent = chosen && S.dice[sel].lock ? (EN() ? 'Unlock reroll' : '잠금 해제') : (EN() ? 'Keep on reroll' : '재굴림 잠금'); }
    if (clear) { clear.disabled = !chosen; clear.textContent = EN() ? 'Deselect' : '선택 해제'; }
    // with no die in hand those two have nothing to do: their place goes to "place the rest for me"
    const auto = $('autoPlace'), offer = live && !chosen && coach < 0 && (autoOn || !!DD.suggest(S));
    if (auto) { const words = autoOn ? (EN() ? 'Stop' : '멈추기') : (EN() ? 'Place the rest for me' : '남은 주사위 알아서 놓기'); auto.hidden = !offer; if (auto.textContent !== words) auto.textContent = words; auto.classList.toggle('on', autoOn); }
    if (lock) lock.hidden = offer; if (clear) clear.hidden = offer; if (label) label.hidden = offer;
    if (label) label.textContent = chosen ? (EN() ? 'Face ' : '선택한 눈 ') + S.dice[sel].v : (EN() ? 'Select a die' : '주사위를 골라요');
    const canRoll = live && S.rerolls > 0 && S.dice.some(d => !d.used && !d.lock && !d.seal);
    rb.innerHTML = `${UIC.reroll}다시 굴리기 <span class="cnt">${S.rerolls}</span>`;
    rb.disabled = !canRoll;
    eb.disabled = !live;
    const nothingLeft = live && !S.dice.some((d, di) => S.cards.some((c, ci) => DD.canPlace(S, di, ci)));
    eb.classList.toggle('ready', nothingLeft && !canRoll);
    // round 13: while the golden die's double damage lasts, a small tag says so on the stage
    const st = $('stage'), gx = !!(S.stage && S.stage.gx && S.phase === 'turn');
    let tg = $('gxtag');
    if (st && gx && !tg) { tg = document.createElement('div'); tg.id = 'gxtag'; tg.className = 'gxtag'; tg.textContent = '황금 ×2'; st.appendChild(tg); }
    if (tg && !gx) tg.remove();
    updateBattleCue();
  }
  let hintTimer = null;
  function updateHint(text, hot) {
    const h = $('hint'); if (!h) return;
    if (!text && autoEnd) { text = '남은 주사위를 놓고 턴을 끝내요.'; hot = true; }
    if (text) { h.textContent = text; h.classList.toggle('hot', !!hot); clearTimeout(hintTimer); hintTimer = setTimeout(() => updateHint(), 2600); return; }
    h.classList.remove('hot');
    let t = '';
    if (S.phase === 'turn') {
      if (S.lastV != null && S.dice.some((d, di) => DD.chainFor(S, d.v) && S.cards.some((c, ci) => DD.canPlace(S, di, ci)))) t = '같은 눈이나 다음 눈을 이어 놓으면 연계 효과가 커져요.';
      else if (S.floor === 1 && S.turn <= 2) t = sel < 0 ? '주사위를 눌러 고른 뒤 카드를 누르세요. 끌어다 놓아도 돼요.' : '빛나는 카드에 놓을 수 있어요. 같은 주사위를 한 번 더 누르면 잠가요.';
      else if (sel >= 0) t = '빛나는 카드에 놓거나, 한 번 더 눌러 잠그세요';
      else if (S.floor <= 2 && S.turn <= 4 && S.lastV != null) t = S.lastV < 6 ? `방금 놓은 눈: ${S.lastV}. 이어서 ${S.lastV} 또는 ${S.lastV + 1} 주사위를 놓으면 연계로 효과가 커져요.` : `방금 놓은 눈: ${S.lastV}. 같은 눈을 이어 놓으면 연계로 효과가 커져요.`;
      const playable = S.dice.some((d, di) => S.cards.some((c, ci) => DD.canPlace(S, di, ci)));
      const canRoll = S.cards.some(c => !c.used) && S.rerolls > 0 && S.dice.some(d => !d.used && !d.lock && !d.seal);
      if (!playable) t = canRoll ? '놓을 수 있는 주사위가 없어요. 다시 굴리거나 턴을 마치세요.' : '지금 놓을 수 있는 주사위가 없어요. 턴을 마치세요.';
      else if (sel >= 0 && !S.cards.some((c, ci) => DD.canPlace(S, sel, ci))) t = '이 주사위는 놓을 곳이 없어요. 다른 주사위를 골라 보세요.';
      if (S.dice.some(d => d.seal) && !t) t = '파랗게 언 주사위는 이번 턴에 봉인돼 쓸 수 없어요.';
    }
    h.textContent = t;
  }
  function renderPlayAll() { updateTop(); updateStage(); updateRelics(); updateDice(false); updateCards(); updateButtons(); updateHint(); }

  // ---------- overlays ----------
  let overlayFocus = null, overlayTrigger = null;
  function showOv(html) {
    const prior = ov.contains(document.activeElement) ? document.activeElement.id : '';
    if (!overlayFocus) overlayFocus = { el: document.activeElement !== document.body ? document.activeElement : overlayTrigger };
    ov.innerHTML = html; ov.classList.add('on'); document.body.classList.add('ov-open'); app.setAttribute('inert', '');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    const sh = ov.querySelector('.sheet'), heading = ov.querySelector('h2,h1,h3');
    ov.setAttribute('aria-label', heading ? heading.textContent.trim() : (EN() ? 'Game choices' : '게임 선택'));
    if (sh) sh.scrollTop = 0;
    const target = (prior && $(prior)) || ov.querySelector('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]');
    // a fresh sheet opens at its first line; only a redrawn one goes back to the button that was just pressed
    if (target && target.focus) { target.focus({ preventScroll: true }); if (prior && target.id === prior && target.scrollIntoView) target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    const ar = $('adRes'); if (ar && window.GameAds) GameAds.slot(ar);
  }
  function hideOv() {
    if (pauseFocus) releasePause();
    ov.classList.remove('on'); document.body.classList.remove('ov-open'); ov.innerHTML = '';
    app.removeAttribute('inert'); ov.removeAttribute('role'); ov.removeAttribute('aria-modal'); ov.removeAttribute('aria-label');
    const el = overlayFocus && overlayFocus.el; overlayFocus = null; overlayTrigger = null;
    if (el && el.isConnected && el !== document.body && el.focus) el.focus({ preventScroll: true });
  }
  function buildAdviceText(c, replace) {
    const a = window.DDBuildAdvice.card(S.cards, c, replace); if (!a) return '';
    const en = EN(), roles = ['atk','def','heal','util'];
    const labels = en ? ['Attack','Guard','Heal','Utility'] : ['공격','방어','회복','보조'];
    if (Number.isInteger(replace)) {
      const delta = roles.map((k,i) => a.before.roles[k] !== a.after.roles[k] ? labels[i] + ' ' + a.before.roles[k] + '→' + a.after.roles[k] : '').filter(Boolean);
      const lost = a.lost.length ? (en ? 'No matching card left for face ' + a.lost.join('/') : '바꾸면 ' + a.lost.join('/') + ' 눈을 받을 카드 없음') : '';
      return [delta.join(' · '),lost].filter(Boolean).join(' · ') || (en ? 'Same role and face coverage; compare effects and level.' : '받는 눈이 같아요. 효과와 레벨을 확인하세요.');
    }
    const vals=a.faces.join('/'), same=a.competes.join('/'), fresh=a.newlyCovered.length ? a.newlyCovered.join('/') : (en ? 'none' : '없음');
    return en ? 'Accepts ' + vals + ' (' + a.faces.length + '/6 faces). Existing cards for those faces: ' + same + '. Newly covers: ' + fresh + '.'
      : '받는 눈 ' + vals + ' (' + a.faces.length + '/6종). 이 눈을 받는 지금 카드 ' + same + '장. 새로 받는 눈: ' + fresh + '.';
  }
  function buildProfileHtml() {
    const a = window.DDBuildAdvice.profile(S.cards), en=EN();
    const roleLabels=en ? ['Attack','Guard','Heal','Utility'] : ['공격','방어','회복','보조'];
    const roleText=['atk','def','heal','util'].map((k,i)=>roleLabels[i]+' '+a.roles[k]).join(' · ');
    const faces=a.faces.map((n,i)=>(i+1)+'→'+n).join(' · ');
    return '<aside class="build-profile"><b>' + (en ? 'YOUR BUILD · BEFORE THIS CHOICE' : '내 구성 · 선택 전') + '</b><span>' + roleText + '</span><small>' + (en ? 'Face→matching cards: ' : '눈→받을 수 있는 카드 수: ') + faces + '</small><small>' + (en ? 'One fresh die, before used cards, seals, rerolls, relics and chains. Coverage is not a damage ranking.' : '카드 사용·봉인·다시 굴리기·유물·연계 전, 새 주사위 1개 기준. 카드 수는 피해 순위가 아니에요.') + '</small></aside>';
  }
  function optHtml(attr, i, o) {
    return `<button class="opt k-${o.k}${o.cls ? ' ' + o.cls : ''}${o.vp ? ' var' : ''}" ${attr}="${i}"${o.dis ? ' disabled' : ''}><span class="oi">${o.icon}</span><span class="ob"><span class="k">${esc(o.kl)}</span><span class="t" style="display:block">${o.vp ? `<span class="vp">${esc(o.vp)}</span>` : ''}${esc(o.t)}</span>${o.d ? `<span class="d" style="display:block">${esc(o.d)}</span>` : ''}${o.vd ? `<span class="vd" style="display:block">${esc(o.vd)}</span>` : ''}${o.advice ? `<span class="build-advice">${esc(o.advice)}</span>` : ''}</span>${o.price != null ? `<span class="pr">${UIC.gold}${o.price}</span>` : ''}</button>`;
  }
  function healOpt(amount, alternative) {
    const gain = Math.min(amount, S.p.maxHp - S.p.hp);
    if (!gain && !alternative) return { k: 'rest', icon: UIC.end, kl: EN() ? 'Ready' : '준비 완료',
      t: EN() ? 'Continue without resting' : '쉬지 않고 계속하기', d: EN() ? 'Full health and no card upgrade available.' : '최대 체력이고 강화할 카드도 없어요.' };
    return { k: 'heal', icon: UIC.heal, kl: '휴식', t: `체력 ${fmt(gain)} 회복`,
      d: gain ? `지금 ${fmt(S.p.hp)} / ${fmt(S.p.maxHp)}` : '이미 최대 체력이에요', dis: !gain && alternative };
  }
  // With every card place taken, a new card throws out one that may have been levelled. It is still offered, but last: a player who
  // takes the top line each time gets about twice as far when that line is not a swap back to Lv 1.
  const deckFull = () => S.cards.length >= DD.MAX_SLOTS;
  function rewardOrder() {
    const all = S.rewards.map((o, i) => i), swap = i => deckFull() && S.rewards[i].kind === 'card';
    return all.filter(i => !swap(i)).concat(all.filter(swap));
  }
  function rewardOpt(o) {
    if (o.kind === 'card') { const C = DD.CARDS[o.id], V = o.vt && DD.VARIANTS[o.vt]; return { k: C.kind, icon: ICONS[o.id], kl: '새 카드 · ' + KIND[C.kind] + (deckFull() ? ' · 하나와 바꿔요' : ''), t: C.name, d: `[${DD.COND[C.cond].label}] ${DD.cardDesc(S, C, 1)}`, vp: V && V.name, vd: V && V.d, advice: buildAdviceText({id:o.id,lv:1,vt:o.vt}) }; }
    if (o.kind === 'relic') { const R = DD.RELICS[o.id]; return { k: 'relic', icon: RICONS[o.id], kl: S.stage ? `유물 · ${S.relics.length}/${fmt(DD.relicSlots(S))}칸` : '유물', t: R.name, d: DD.itemDesc(S, R) + (S.stage && DD.relicsFull(S) ? ' · 하나와 바꿔요' : ''), vp: o.shine ? DD.SHINE.name : '', vd: o.shine ? DD.SHINE.d : '' }; }
    if (o.kind === 'hand') { const H = DD.HANDS[o.id], v = DD.handVal(S, o.id), L = v.lv, n = DD.handVal(S, o.id, L + 1); return { k: 'hand', icon: UIC.hand, kl: '족보 책', t: `${H.name} Lv ${fmt(L)} → ${fmt(L + 1)}`, d: `+${fmt(v.b)} ×${mulTxt(v.m)} → +${fmt(n.b)} ×${mulTxt(n.m)}` }; }
    if (o.kind === 'upgrade') { const c = S.cards[o.ci], C = DD.CARDS[c.id]; return { k: C.kind, icon: ICONS[c.id], kl: '카드 강화', t: `${C.name} Lv.${c.lv} → ${c.lv + 1}`, d: [I18N.t(DD.cardDesc(S, C, c.lv)) + ' → ' + I18N.t(DD.cardDesc(S, C, c.lv + 1)), unchangedUpgradeNote(c)].filter(Boolean).join(' · ') }; }
    if (o.kind === 'vigor') return { k: 'heal', icon: UIC.heal, kl: '체력 단련', t: `최대 체력 +${fmt(o.v)}`, d: S.p.hp < S.p.maxHp ? '상처가 가벼워 더 강해져요' : '다친 곳이 없어 더 강해져요' };
    return healOpt(o.v, true);
  }
  function relicPickSheet() {
    const R = DD.RELICS[S.rewards[picker.i].id];
    return `<div class="sheet"><h2>바꿀 유물을 고르세요</h2><p>유물 칸 ${fmt(DD.relicSlots(S))}개가 다 찼어요. <b>${esc(R.name)}</b>${josa(R.name) === '을' ? '과 바꿀 유물을 누르세요. 강화에서 칸을 늘릴 수 있어요.' : '와 바꿀 유물을 누르세요. 강화에서 칸을 늘릴 수 있어요.'}</p>
      <p class="newrel">${RICONS[S.rewards[picker.i].id]}<span><b>${esc(R.name)}</b><small>${DD.itemDesc(S, R)}</small></span></p>
      <div class="opts">${S.relics.map((r, j) => optHtml('data-relrep', j, { k: 'relic', icon: RICONS[r], kl: '내 유물', t: DD.RELICS[r].name, d: DD.itemDesc(S, DD.RELICS[r]), vp: shiny(r) ? DD.SHINE.name : '', vd: shiny(r) ? DD.SHINE.d : '' })).join('')}</div>
      <div class="row2"><button class="btn" id="cancelRep">뒤로</button></div></div>`;
  }
  function upgradeDelta(c) {
    const C = DD.CARDS[c.id];
    if (c.lv >= DD.capLv(S)) return I18N.t(DD.cardDesc(S, C, c.lv)) + ' · ' + unchangedUpgradeNote(c);
    return (EN() ? 'Die requirement unchanged: ' : '주사위 조건 유지: ') + I18N.t(DD.COND[C.cond].label) + ' · ' + I18N.t(DD.cardDesc(S, C, c.lv)) + ' → ' + I18N.t(DD.cardDesc(S, C, c.lv + 1)) + (unchangedUpgradeNote(c) ? ' · ' + unchangedUpgradeNote(c) : '');
  }
  function unchangedUpgradeNote(c) {
    if (c.lv >= DD.capLv(S)) return EN() ? 'Maximum level for this mode. No upgrade cost is spent.' : '이 모드의 최대 강화예요. 강화 비용을 쓰지 않아요.';
    // only the older rules stop here: leech grows by 1 a level on today's map, and so does Bulwark Charge by 2
    return c.id === 'leech' && c.lv >= 2 && !DD.b3(S) || c.id === 'bastion' && c.lv >= 3 && !(S.stage && S.stage.wall === 1)
      ? (EN() ? 'Next level: base effect unchanged' : '다음 레벨: 카드 자체 효과 그대로') : '';
  }
  function pickerSheet() {
    if (picker.kind === 'relic') return relicPickSheet();
    const titles = { replace: '바꿀 카드를 고르세요', upgrade: '강화할 카드를 고르세요', remove: '버릴 카드를 고르세요', rest: '단련할 카드를 고르세요' };
    let note = '';
    let incoming = '';
    if (picker.kind === 'replace') {
      const o = picker.from === 'shop' ? S.shop.items[picker.i] : S.rewards[picker.i], C = DD.CARDS[o.id], V = o.vt && DD.VARIANTS[o.vt];
      note = EN() ? 'The new card stays visible while you choose what to replace.' : '새 카드의 효과를 보고 바꿀 카드를 고르세요.';
      incoming = `<section class="incoming-card" aria-label="${EN() ? 'Incoming card' : '들어올 카드'}"><small>${EN() ? 'INCOMING CARD' : '들어올 카드'}</small><b>${esc(C.name)} · Lv.1</b><span>${esc(DD.COND[C.cond].label)} · ${esc(DD.cardDesc(S, C, 1))}</span>${V ? `<span>${esc(V.name)} · ${esc(V.d)}</span>` : ''}</section>`;
    }
    else if (picker.kind === 'remove') note = '덱이 얇을수록 좋은 카드를 자주 써요. 최소 3장은 남아요.';
    else note = S.stage ? '레벨이 오르면 수치가 커져요. 지도에서는 레벨에 끝이 없어요.' : '레벨이 오르면 수치가 커져요 (최대 Lv.3).';
    const incomingCard = picker.kind === 'replace' ? (picker.from === 'shop' ? S.shop.items[picker.i] : S.rewards[picker.i]) : null;
    const upgrading = picker.kind === 'upgrade' || picker.kind === 'rest';
    const can = (c) => !upgrading || DD.canMeaningfullyUpgrade(S, c);
    return `<div class="sheet"><h2>${titles[picker.kind]}</h2><p>${note}</p>${incoming}${incomingCard ? buildProfileHtml() : ''}
      <div class="cards pick">${S.cards.map((c, i) => can(c) ? cardHtml(c, i, 'data-rep', (upgrading ? upgradeDelta(c) : incomingCard ? buildAdviceText({id:incomingCard.id,lv:1,vt:incomingCard.vt}, i) : '')) : cardHtml(c, i, 'data-x', (upgrading ? upgradeDelta(c) : incomingCard ? buildAdviceText({id:incomingCard.id,lv:1,vt:incomingCard.vt}, i) : '')).replace('class="card', 'disabled class="card no')).join('')}</div>
      <div class="row2"><button class="btn" id="cancelRep">뒤로</button></div></div>`;
  }
  let pauseFocus = null;
  const pauseActive = () => !!S && (menu || pauseFocus && help);
  function showPause(html) {
    const prior = ov.contains(document.activeElement) ? document.activeElement.id : '';
    if (!pauseFocus) pauseFocus = { el: document.activeElement };
    showOv(html);
    app.setAttribute('inert', '');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', EN() ? 'Expedition paused' : '일시 정지');
    const target = (prior && $(prior)) || $('closeMenu') || ov.querySelector('button:not([disabled])');
    if (target) { target.focus({ preventScroll: true }); if (target.scrollIntoView) target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function releasePause() {
    if (!pauseFocus) return;
    const el = pauseFocus.el; pauseFocus = null;
    app.removeAttribute('inert'); ov.removeAttribute('role'); ov.removeAttribute('aria-modal'); ov.removeAttribute('aria-label');
    if (el && el !== document.body && el.isConnected) el.focus({ preventScroll: true });
    else if ($('menuBtn')) $('menuBtn').focus({ preventScroll: true });
  }
  function renderOverlay() {
    cancelDiceDrag();
    tune();
    if (pauseActive()) return showPause(help ? helpHtml() : menuHtml());
    releasePause();
    if (verify) return showOv(verifyHtml());
    if (backup) return showOv(backupHtml());
    if (help) return showOv(helpHtml());
    if (achOpen) return showOv(achHtml());
    if (codexOpen) return showOv(codexHtml());
    if (upgOpen) return showOv(upgHtml());
    if (weekOpen) return showOv(weekHtml());
    if (stageMap) return showOv(mapHtml());
    if (menu) return showOv(menuHtml());
    if (mode === 'play' || mode === 'title') return hideOv();
    if (picker) return showOv(pickerSheet());
    if (mode === 'reward') {
      const g = S.lastGold || 0, sc = S.stage && S.stage.i === 0 && S.stage.done.length ? S.stage.done[S.stage.done.length - 1] : null;
      const next = EN() ? 'Pick a reward, then choose your next fight.' : '보상을 고르면 다음 전투를 골라요.';
      const advice = S.rewards.map((o,i) => { const r=rewardOpt(o); return r.advice ? `<p><b>${esc(r.t)}</b><br>${esc(r.advice)}</p>` : ''; }).join('');
      return showOv(`<div class="sheet spoils reward-first"><div class="spoils-lead"><span class="spoils-seal" aria-hidden="true">${UIC.trophy}</span><div><h2>${sc ? DD.stageName(sc[0]) + ' 클리어!' : S.stage ? `전투 ${S.stage.i}/${DD.stageAt(S.stage.id).fights.length} 승리!` : S.floor + '층 돌파!'}</h2></div></div><div class="sub">${g ? goldHtml('+' + g) : ''}<span>체력 ${fmt(S.p.hp)} / ${fmt(S.p.maxHp)}</span><span>카드 ${S.cards.length}/${DD.MAX_SLOTS}</span></div>
        <p class="choice-step">${S.stage && S.stage.routes===1 && sc && [2,4,6].includes(DD.stageAt(S.stage.id).n) ? next : (EN()?'Pick one reward before continuing.':'보상 하나를 고르면 계속해요.')}</p>
        <div class="opts reward-options">${rewardOrder().map(i => { const r=rewardOpt(S.rewards[i]); delete r.advice; return optHtml('data-rew', i, r); }).join('')}</div>
        <div class="row2"><button class="btn" id="skipRew">넘어가기</button></div>
        <details class="reward-details"><summary>${EN()?'Build, coverage & clear details':'내 구성·눈별 활용·클리어 상세'}</summary>${S.rewards.some(o=>o.kind==='card') ? buildProfileHtml() : ''}${advice}${sc ? stageClearHtml(sc) : ''}</details></div>`);
    }
    if (mode === 'map' && S.stage && S.stage.routes === 1) {
      const labels = EN() ? ['Armored passage','Rush passage'] : ['철벽 통로','연격 통로'];
      const notes = EN() ? ['Armor first. Break or bypass block; poison also passes through armor.','Multiple small hits. Guard each turn or retaliate with thorns.'] : ['먼저 방어를 쌓아요. 부수거나 관통하세요. 독은 방어를 무시해요.','작은 공격이 여러 번 와요. 매 턴 방어하거나 가시로 반격해요.'];
      return showOv(`<div class="sheet route-choice"><h2>${EN()?'Choose your next encounter':'다음 전투를 골라요'}</h2><p>${esc(DD.stageName(S.stage.id))} · ${DD.b3(S)?(EN()?'First foe only. The armored one is tougher, and guards a relic.':'고른 길은 이 스테이지의 첫 상대만 바꿔요. 철벽 통로는 더 단단한 대신 유물을 지키고 있어요.'):EN()?'First foe only. Same base HP, different patterns. Rewards stay random.':'고른 길은 이 스테이지의 첫 상대만 바꿔요. 기본 체력은 같고 행동이 달라요. 보상은 그대로 무작위예요.'}</p><div class="doors">${S.doors.map((d,i)=>`<button class="door fight" data-door="${i}"><span class="di who">${foePic(d.enemy)}</span><span class="t">${labels[i]}</span><span class="d">${esc(I18N.t(DD.ENEMIES[d.enemy].name))}<br>${notes[i]}</span></button>`).join('')}</div><details class="reward-details"><summary>${EN()?'Your build':'내 구성'}</summary>${buildProfileHtml()}</details></div>`);
    }
    if (mode === 'map') {
      const desc = d => {
        if (d.t === 'fight') return `${DD.ENEMIES[d.enemy].name}<br>보상 카드 · 골드`;
        if (d.t === 'elite') return `${DD.ENEMIES[d.enemy].name}<br>어렵지만 유물을 줘요`;
        if (d.t === 'shop') return `카드 · 유물 · 강화<br>골드 ${S.gold}`;
        if (d.t === 'rest') return '체력 35% 회복<br>또는 카드 강화';
        return '무슨 일이 일어날지<br>몰라요';
      };
      return showOv(`<div class="sheet"><h2>갈림길</h2><div class="sub"><span>${S.floor}층 · ${esc(DD.ZONES[S.floor])}</span><span>체력 ${fmt(S.p.hp)} / ${fmt(S.p.maxHp)}</span>${goldHtml(S.gold)}</div><p>어느 문으로 들어갈까요?</p>
        <div class="doors">${S.doors.map((d, i) => `<button class="door ${d.t}" data-door="${i}"><span class="di">${UIC[d.t]}</span><span class="t">${DD.ROOM_NAMES[d.t]}</span><span class="d">${desc(d)}</span></button>`).join('')}</div></div>`);
    }
    if (mode === 'shop') {
      const it = S.shop.items;
      const o = (x, i) => {
        let r;
        if (x.kind === 'card') { const C = DD.CARDS[x.id]; r = { k: C.kind, icon: ICONS[x.id], kl: '카드 · ' + KIND[C.kind], t: C.name, d: `[${DD.COND[C.cond].label}] ${DD.cardDesc(S, C, 1)}`, advice: buildAdviceText({id:x.id,lv:1,vt:x.vt}) }; }
        else if (x.kind === 'relic') { const R = DD.RELICS[x.id]; r = { k: 'relic', icon: RICONS[x.id], kl: '유물', t: R.name, d: DD.itemDesc(S, R) }; }
        else if (x.kind === 'upgrade') r = { k: 'gold', icon: UIC.upgrade, kl: '대장장이', t: '카드 하나 강화', d: '고른 카드의 레벨 +1' };
        else if (x.kind === 'remove') r = { k: 'util', icon: UIC.remove, kl: '정리', t: '카드 하나 버리기', d: '약한 카드를 빼서 덱을 다듬어요' };
        else { const gain = Math.max(0, Math.min(x.v, S.p.maxHp - S.p.hp)); r = { k: 'heal', icon: UIC.heal, kl: '물약', t: `체력 ${fmt(gain)} 회복`, d: gain ? `지금 ${fmt(S.p.hp)} / ${fmt(S.p.maxHp)}` : (EN() ? 'Already at full health' : '이미 최대 체력이에요'), dis: !gain }; }
        r.price = x.price; r.cls = x.sold ? 'sold' : DD.canBuy(S, i) ? '' : 'cant';
        if (x.sold) r.kl += ' · 팔림';
        return optHtml('data-buy', i, r);
      };
      return showOv(`<div class="sheet"><h2>떠돌이 상점</h2><div class="sub">${goldHtml(S.gold)}<span>카드 ${S.cards.length}/${DD.MAX_SLOTS}</span></div><p>"골드만 있으면 뭐든 팔지."</p>
        ${it.some(x=>x.kind==='card'&&!x.sold) ? buildProfileHtml() : ''}<div class="opts">${it.map(o).join('')}</div><div class="row2"><button class="btn pri" id="leaveBtn">떠나기</button></div></div>`);
    }
    if (mode === 'rest') {
      const canUp = S.cards.some(c => DD.canMeaningfullyUpgrade(S, c));
      return showOv(`<div class="sheet"><h2>모닥불</h2><div class="sub"><span>체력 ${fmt(S.p.hp)} / ${fmt(S.p.maxHp)}</span></div><p>따뜻한 불 옆에서 잠시 쉬어 가요. 하나를 고르세요.</p>
        <div class="opts">${optHtml('data-rest', 0, healOpt(Math.round(S.p.maxHp * 0.35), canUp))}${optHtml('data-rest', 1, { k: 'rest', icon: UIC.upgrade, kl: '단련', t: '카드 하나 강화', d: canUp ? '고른 카드의 레벨 +1' : '강화할 카드가 없어요', dis: !canUp })}</div></div>`);
    }
    if (mode === 'event') {
      const E = DD.EVENTS[S.event.id], ops = DD.eventOptions(S);
      return showOv(`<div class="sheet"><h2>${esc(E.name)}</h2><div class="sub"><span>체력 ${fmt(S.p.hp)} / ${fmt(S.p.maxHp)}</span>${goldHtml(S.gold)}</div><p>${esc(E.text)}</p>
        ${S.event.done ? `<div class="result">${S.event.roll ? `<div style="display:flex;justify-content:center;margin-bottom:8px">${miniHtml(S.event.roll).replace('class="mini"', 'class="mini" style="width:36px;height:36px;padding:5px;border-radius:8px"').replace(/<i/g, '<i style="width:6px;height:6px"')}</div>` : ''}${esc(S.event.result)}</div><div class="row2"><button class="btn pri" id="leaveBtn">계속</button></div>`
          : `<div class="opts">${ops.map((o, i) => optHtml('data-ev', i, { k: i === 0 ? 'event' : 'fight', icon: i === 0 ? UIC.event : UIC.end, kl: i === 0 ? '선택' : '', t: o.t, dis: !o.ok })).join('')}</div>`}</div>`);
    }
    if (mode === 'boon') {
      const IC = { relic: UIC.boon, gold: UIC.gold, maxhp: UIC.heal, forge: UIC.upgrade, card: UIC.boon, pact: UIC.skull, dice: UIC.reroll };
      const K = { relic: 'relic', gold: 'gold', maxhp: 'heal', forge: 'rest', card: 'util', pact: 'elite', dice: 'event' };
      const D = { relic: '불사조 깃털은 나오지 않아요', gold: '첫 상점에서 바로 쓸 수 있어요', maxhp: '지금 체력도 같이 올라요', forge: '레벨이 1 올라요', card: '빈 칸에 바로 들어가요', pact: '위험하지만 강한 출발', dice: '초반을 안정적으로' };
      return showOv(`<div class="sheet"><h2>출발 전 축복</h2><div class="sub"><span>${esc(DD.HEROES[S.hero].name)} · 체력 ${fmt(S.p.hp)} / ${fmt(S.p.maxHp)}</span></div><p>던전 입구의 석상이 빛나요. 하나를 고르세요.</p>
        <div class="opts">${S.boons.map((k, i) => optHtml('data-boon', i, { k: K[k], icon: IC[k], kl: '축복', t: DD.BOONS[k].t, d: D[k] })).join('')}</div></div>`);
    }
    if (mode === 'revive') {
      const st = revive.state;
      const label = { loading: '광고 불러오는 중', ready: '광고 보고 부활', showing: '광고 보는 중', none: '지금은 광고가 없어요', dismissed: '끝까지 봐야 해요' }[st];
      // CrazyGames: the button shows that an ad plays, the skip button has the same size and look, and when no ad
      // came the offer goes away with a short note (nothing is given)
      const cgNo = CGM && st === 'none';
      const rb = cgNo ? '' : `<button class="btn${CGM ? ' cg-rew' : ' pri'}" id="reviveBtn"${st === 'ready' ? '' : ' disabled'}>${CGM ? window.CG.AD_ICON : ''}${label}</button>`;
      return showOv(`<div class="sheet" style="text-align:center"><div class="over-ic lost">${UIC.skull}</div>
        <h2>한 번 더 일어설까요?</h2>
        <p>${esc(S.e.name)}에게 쓰러졌어요. 짧은 광고를 끝까지 보면 체력 절반으로 이 싸움을 이어 가요. 한 판에 한 번만 할 수 있어요.</p>
        ${cgNo ? '<p class="cg-noad">지금은 광고가 없어요. 다음에 다시 해 보세요.</p>' : ''}
        <div class="row2"><button class="btn${CGM ? ' cg-rew' : ''}" id="giveUpBtn">그만하기</button>${rb}</div></div>`);
    }
    if (mode === 'over' && S.stage) return showOv(stageOverHtml());
    if (mode === 'over') {
      const won = S.phase === 'won', R = lastEnd || {};
      const H = DD.HEROES[S.hero];
      const sub = S.challenge ? '친구 도전' : S.weekly ? '이번 주 도전 · ' + DD.MUTS[S.mut].name : S.daily ? '오늘의 판' : '';
      return showOv(`<div class="sheet over dossier${won ? ' crowned' : ''}" style="text-align:center"><div class="over-ic${won ? '' : ' lost'}">${won ? UIC.crown : UIC.skull}</div>
        <h2>${won ? '던전을 정복했어요!' : S.floor + '층에서 쓰러졌어요'}</h2>
        <p>${esc(H.name)}${sub ? ' · ' + esc(sub) : ''} · ${won ? '끝까지 깼어요.' : esc(S.e.name) + '에게 졌어요.'}</p>
        <div class="score"><b id="scoreN">${R.score || 0}</b><span>점${R.newBest ? ' · 최고 기록!' : ' · 최고 ' + store.bestScore}</span></div>
        ${(R.near || []).map(n => `<div class="near${n.hot ? ' hot' : ''}">${esc(n.t)}</div>`).join('')}
        ${R.goal ? `<div class="goal"><b>다음 목표</b><span>${esc(R.goal)}</span></div>` : ''}
        <div class="row2"><button class="btn" id="homeBtn">처음으로</button><button class="btn pri" id="againBtn">${S.challenge ? '다시 도전' : '한 번 더'}</button></div>
        <button class="btn" id="shareBtn">${SHARE_IC}${R.code && !CGM ? '친구에게 도전장 보내기' : '기록 공유하기'}</button>
        <div class="path">${S.path.map(t => `<i class="pt ${t}" title="${esc(DD.ROOM_NAMES[t] || t)}">${UIC[t] || UIC.fight}</i>`).join('')}<i class="pt ${won ? 'win' : 'lose'}">${won ? UIC.crown : UIC.skull}</i></div>
        <div class="stats"><div><b>${S.stats.kills}</b><span>처치</span></div><div><b>${S.stats.dmg}</b><span>준 피해</span></div><div><b>${S.stats.bestChain}</b><span>최고 연계</span></div></div>
        ${(R.unlocks || []).map(id => `<div class="unlock">${UIC.upgrade}<span><b>${esc(DD.HEROES[id].name)}</b>${josa(DD.HEROES[id].name)} 고를 수 있어요. ${esc(DD.heroPerk(null, DD.HEROES[id]))}</span></div>`).join('')}
        ${achUnlockHtml(R.ach)}
        ${R.code && (!CGM || R.dayBest || R.weekBest) ? `<p class="saveinfo">${R.dayBest ? (R.newDayBest ? '오늘의 판 새 최고 기록이에요. ' : '오늘의 판 최고 ' + R.dayBest + '점. ') : ''}${R.weekBest ? (R.newWeekBest ? '이번 주 새 최고 기록이에요. ' : '이번 주 최고 ' + R.weekBest + '점. ') : ''}${CGM ? '' : '링크를 받은 친구는 같은 판을 그대로 해 볼 수 있고, 이 점수가 진짜인지도 확인할 수 있어요.'}</p>` : ''}
        <div id="adRes"></div></div>`);
    }
  }
  function achUnlockHtml(list) { return (list || []).map(a => `<div class="unlock ach">${UIC.trophy}<span><b>업적 · ${esc(a.t)}</b>${a.card ? ` 새 카드 「${esc(DD.CARDS[a.card].name)}」${josa(DD.CARDS[a.card].name) === '을' ? '이' : '가'} 보상과 상점에 나와요.` : ' ' + esc(a.d)}</span></div>`).join(''); }
  // round 11: the adventure map shares too (DD3: the run's spec and every input, so anyone can replay and check it)
  function mapShareText() {
    const R = lastEnd || {}, D = DD.stageAt(S.stage.id), sea = DD.SEASONS[S.stage.ss];
    const lines = [
      `🎲 주사위 던전 · 모험 지도${sea ? ' · ' + sea.name : ''}`,
      `${DD.HEROES[S.hero].name} · ${DD.stageName(D.id)}까지 · ${fmt(R.score || DD.mapScore(S))}점`,
      `깬 스테이지 ${R.n || 0} · 처치 ${S.stats.kills} · 최고 연계 ${S.stats.bestChain}`,
    ];
    const code = R.code;
    if (CGM) { /* the game runs in a CrazyGames frame: its address is not a page to send */ }
    else if (code && code.length <= 30000 && /^https?:$/.test(location.protocol)) { lines.push('기록 확인: ' + location.origin + location.pathname + '#v=' + code); }
    else if (HUB) lines.push(location.origin + location.pathname);
    return EN() ? I18N.t(lines.join('\n')) : lines.join('\n');
  }
  function shareText() {
    if (S && S.stage) return mapShareText();
    const won = S.phase === 'won';
    const EM = { fight: '⚔️', elite: '👹', boss: '👑', shop: '🛒', rest: '🔥', event: '❓' };
    const lines = [
      `🎲 주사위 던전${S.weekly ? ' · 이번 주 도전 (' + DD.MUTS[S.mut].name + ')' : S.daily ? ' · 오늘의 판 ' + (S.dayKey ? fmtDay(S.dayKey) : todayKey()) : S.asc ? ' · 승천 ' + S.asc : ''}`,
      `${DD.HEROES[S.hero].name} · ${won ? '🏆 클리어' : '☠️ ' + S.floor + '층'} · ${(lastEnd && lastEnd.score) || DD.score(S)}점`,
      S.path.map(t => EM[t] || '⚔️').join('') + (won ? '🏆' : '☠️'),
      `처치 ${S.stats.kills} · 최고 연계 ${S.stats.bestChain}`,
    ];
    const code = lastEnd && lastEnd.code;
    if (CGM) { /* the game runs in a CrazyGames frame: its address is not a page to send */ }
    else if (code && /^https?:$/.test(location.protocol)) { lines.push('같은 판으로 나한테 도전해 봐요!'); lines.push('기록 확인: ' + location.origin + location.pathname + '#v=' + code); }
    else if (HUB) lines.push(location.origin + location.pathname);
    return EN() ? I18N.t(lines.join('\n')) : lines.join('\n'); // the share sheet and the clipboard are not the page
  }
  async function doShare(btn) {
    const text = shareText();
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); btn.innerHTML = UIC.upgrade + '복사했어요. 붙여넣어 보내세요'; return; } catch (e) {}
    const ta = document.createElement('textarea'); ta.className = 'sharebox'; ta.readOnly = true; ta.value = text; btn.replaceWith(ta); ta.select();
  }
  function tg(id, on, label, sub) { return `<button class="tg${on ? ' on' : ''}" id="${id}" role="switch" aria-checked="${on}"><span><b>${label}</b><small>${sub}</small></span><i></i></button>`; }
  function toggleFullScreen() {
    const method = document.fullscreenElement ? document.exitFullscreen && document.exitFullscreen.bind(document) : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen.bind(document.documentElement);
    if (!method) return;
    try { const p = method(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
  }
  document.addEventListener('fullscreenchange', () => { if (menu) renderOverlay(); });
  function saveToLobby() {
    if (!S || busy() || mode === 'over') return;
    const raw = DD.serialize(S);
    try {
      if (!checkpoints.write(checkpointOwner, raw)) throw new Error('save verification failed');
      saveStatus('run', false);
    } catch (_) {
      const notice = $('lobbySaveNotice');
      if (notice) notice.textContent = EN() ? 'Could not save. Your expedition is still open here.' : '저장하지 못했어요. 원정은 이 화면에 그대로 있어요.';
      return;
    }
    clearTimers(); coachEnd(false); picker = null; menu = false; quitArm = false; help = false;
    hideOv(); mode = 'title'; S = null; buildTitle();
    $('playBtn') && $('playBtn').focus({ preventScroll: true });
  }
  function menuHtml() {
    const inRun = !!S && mode !== 'title' && mode !== 'over';
    return `<div class="sheet">${gameboxBack('menuHubLink')}<h2>${inRun ? '잠시 멈춤' : '설정'}</h2>${inRun ? '<div class="pause-resume"><button class="btn pri" id="closeMenu">계속하기</button></div>' : ''}
      ${document.fullscreenEnabled && !CGM ? `<button class="btn screen-mode" id="screenMode" aria-pressed="${!!document.fullscreenElement}">${EN() ? (document.fullscreenElement ? 'Windowed display' : 'Full-screen display') : (document.fullscreenElement ? '창 모드로' : '전체 화면으로')}</button>` : ''}
      <div class="langsel" role="group" aria-label="언어"><span>${UIC.globe || ''}언어</span><button class="${EN() ? '' : 'on'}" data-lang="ko" lang="ko">한국어</button><button class="${EN() ? 'on' : ''}" data-lang="en" lang="en">English</button></div>
      ${inRun ? `<div class="pause-dossier"><b>${EN() ? 'Where you are' : '지금 위치'}</b><span>${S.stage ? esc(DD.stageName(S.stage.id)) : (EN() ? 'Floor ' : '층 ') + S.floor} · HP ${Math.max(0, S.p.hp)}/${S.p.maxHp}</span><small>${EN() ? 'Keep your dice, cards and progress.' : '주사위·카드·진행 상황을 그대로 보관해요.'}</small></div><button class="btn lobby-save" id="saveLobby" ${busy() ? 'disabled' : ''}>${EN() ? 'Save & return to camp' : '저장하고 시작 화면으로'}<small>${EN() ? 'Continue this expedition from the title' : '시작 화면에서 이 원정을 이어갈 수 있어요'}</small></button><p id="lobbySaveNotice" role="status" aria-live="polite"></p>` : ''}
      ${inRun && mode === 'play' ? `<details class="reward-details deck-details"><summary>${EN() ? 'Card effects and requirements' : '카드 효과와 조건'}</summary>${S.cards.map(c => { const C=DD.CARDS[c.id], V=c.vt && DD.VARIANTS[c.vt]; return `<p><b>${esc(I18N.t(C.name))}</b> · ${esc(I18N.t(DD.COND[C.cond].label))}<br>${esc(I18N.t(DD.cardDesc(S, C, c.lv)))}${V ? ` · ${esc(I18N.t(V.d))}` : ''}</p>`; }).join('')}</details>` : ''}
      <div class="tgs">${tg('tgSnd', !store.muted, '소리', '효과음')}${MUSIC ? tg('tgMus', MUSIC.on(), '배경음', '느린 노래') : ''}${tg('tgVib', store.vib, '진동', '휴대폰이 지원할 때')}${tg('tgFast', store.fast, '빠른 연출', '전투 진행을 더 빠르게')}${live3() ? '' : tg('tgShake', store.shake, '화면 흔들림', '큰 공격에서 흔들려요')}${tg('tgPraise', store.praise, '칭찬 문구', '딱 맞췄다, 무피해 같은 한마디')}</div>
      <div class="row2"><button class="btn" id="menuHelp">하는 법</button>${inRun && mode === 'play' ? '<button class="btn" id="menuTut">안내 다시 보기</button>' : ''}</div>
      ${inRun ? `<p class="saveinfo">${saveProblems.size ? (EN() ? 'Autosave failed. Keep this tab open until saving recovers.' : '자동 저장하지 못했어요. 이 창을 열어 두세요.') : '진행은 자동으로 저장돼요. 창을 닫아도 이어서 할 수 있어요.'}</p><div class="row2"><button class="btn danger" id="quitBtn">${quitArm ? '한 번 더 누르면 포기해요' : '이번 판 포기하기'}</button></div>` : ''}
      ${inRun ? '' : '<div class="row2"><button class="btn" id="bkBtn">기록 백업과 옮기기</button></div>'}
      ${CGM ? '' : '<p class="saveinfo"><a href="privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a></p>'}
      ${inRun ? '' : '<div class="pause-resume end"><button class="btn pri" id="closeMenu">닫기</button></div>'}</div>`;
  }
  function achHtml() {
    return `<div class="sheet"><h2>업적 ${achCount()} / ${achShown().length}</h2><p>판이 끝날 때 확인해요. 카드가 붙은 업적을 이루면 그 카드가 보상과 상점에 나오기 시작해요.</p>
      <div class="achs">${achShown().map(a => { const on = !!store.ach[a.id]; return `<div class="achr${on ? ' on' : ''}"><i>${on ? UIC.trophy : UIC.lock}</i><span><b>${esc(a.t)}</b><small>${esc(a.d)}${a.card ? ` · 보상: 카드 「${esc(DD.CARDS[a.card].name)}」` : ''}</small></span></div>`; }).join('')}</div>
      <div class="row2 stay"><button class="btn pri" id="closeAch">닫기</button></div></div>`;
  }
  // ---------- combo codex ----------
  const codexCount = () => Object.keys(DD.SYN).filter(k => store.codex[k]).length;
  const itemName = x => DD.CARDS[x] ? DD.CARDS[x].name : DD.RELICS[x] ? DD.RELICS[x].name : x;
  function codexHtml() {
    const ids = Object.keys(DD.SYN);
    return `<div class="sheet"><h2>조합 도감 ${codexCount()} / ${ids.length}</h2><p>카드와 유물을 함께 모으면 작은 보너스가 켜져요. 처음 켜지면 여기에 적혀요. 못 찾은 조합은 재료 하나만 보여요.</p>
      <div class="achs">${ids.map(k => { const C = DD.SYN[k], on = !!store.codex[k], need = (C.cards || []).concat(C.relics || []);
        return on ? `<div class="achr on"><i>${UIC.chain}</i><span><b>${esc(C.name)}</b><small>${need.map(x => EN() ? esc(I18N.t(itemName(x))) : '「' + esc(itemName(x)) + '」').join(' + ')} · ${esc(DD.itemDesc(S, C))}</small></span></div>`
          : `<div class="achr"><i>${UIC.lock}</i><span><b>???</b><small>${EN() ? esc(I18N.t(itemName(need[0]))) : '「' + esc(itemName(need[0])) + '」'} + ?</small></span></div>`; }).join('')}</div>
      ${extraCodexHtml()}
      <div class="row2 stay"><button class="btn pri" id="closeCodex">닫기</button></div></div>`;
  }
  // round 11: the hand codex, the variants found and the season badges (all from the adventure map)
  function extraCodexHtml() {
    const hands = DD.HAND_ORDER.filter(h => h !== 'none'), got = hands.filter(h => store.hands[h]).length;
    const vk = DD.VAR_ORDER.concat('shine'), vname = k => k === 'shine' ? DD.SHINE.name : DD.VARIANTS[k].name, vdesc = k => k === 'shine' ? ['유물', DD.SHINE.d] : ['카드', DD.VARIANTS[k].d];
    const parts = a => a.map(x => `<span>${esc(x)}</span>`).join(' · '); // one text per piece, so each is read (and translated) on its own
    const sea = DD.seasonOf(), seas = Object.keys(store.seasons).filter(k => /^\d{4}(sp|su|au|wi)$/.test(k)).sort().reverse();
    const sName = id => `<span>${id.slice(0, 4)}</span> <span>${esc(DD.SEASONS[id.slice(4)].name)}</span>`;
    return `<h3>족보 도감 ${got} / ${hands.length}</h3><p class="saveinfo">모험 지도에서 처음 만든 날과 족보 책으로 올린 최고 레벨이 적혀요.</p>
      <div class="achs">${hands.map(h => { const on = !!store.hands[h], lg = DD.LEGEND.includes(h);
        return `<div class="achr${on ? ' on' : ''}${lg ? ' lgd' : ''}"><i>${on ? UIC.hand : UIC.lock}</i><span><b>${esc(DD.HANDS[h].name)}</b><small>${parts((on ? [store.hands[h]].concat(store.handBest[h] ? ['최고 Lv ' + fmt(store.handBest[h])] : []) : ['아직 못 만들었어요']).concat(lg ? ['전설의 족보'] : []))}</small></span></div>`; }).join('')}</div>
      <h3>특별한 발견 ${vk.filter(k => store.vars[k]).length} / ${vk.length}</h3>
      <div class="achs">${vk.map(k => { const on = !!store.vars[k];
        return `<div class="achr${on ? ' on' : ''}"><i>${on ? UIC.upgrade : UIC.lock}</i><span><b>${on ? esc(vname(k)) : '???'}</b><small>${on ? parts(vdesc(k).concat(store.vars[k])) : '보상에서 가끔 나와요'}</small></span></div>`; }).join('')}</div>
      <h3 id="seasonHead">계절 배지</h3><p class="saveinfo"><span>지금 계절</span> ${sName(sea.id)} · <span>${esc(DD.SEASONS[sea.key].d)}</span><br><span>계절마다 지도 한 판으로 가장 멀리 간 기록이 배지로 남아요.</span></p>
      <div class="achs">${seas.length ? seas.map(id => `<div class="achr on"><i>${UIC.star || UIC.trophy}</i><span><b>${sName(id)}</b><small>깬 스테이지 ${fmt(store.seasons[id])}</small></span></div>`).join('') : `<div class="achr"><i>${UIC.lock}</i><span><b>아직 없어요</b><small>지도에서 스테이지를 깨면 생겨요</small></span></div>`}</div>`;
  }
  // combos: the first time one turns on it joins the codex. A note shows for new ones, and for known ones that turn on mid-run.
  let synQuiet = false;
  function noteSyn(evs) {
    let fresh = false, any = false;
    evs.forEach(e => {
      if (e.type !== 'syn' || !DD.SYN[e.id]) return;
      const C = DD.SYN[e.id], isNew = !store.codex[e.id]; any = true;
      if (isNew) { store.codex[e.id] = todayKey(); fresh = true; }
      if (isNew || !synQuiet) toast(isNew ? '새 조합 발견!' : '조합 완성', C.name + ' · ' + DD.itemDesc(S, C), isNew);
    });
    if (fresh) save();
    if (any && S && $('relics')) updateRelics();
  }
  const toastQ = []; let toastOn = false;
  function toast(t1, t2, hot) {
    toastQ.push({ t1, t2, hot }); if (!toastOn) nextToast();
  }
  function nextToast() {
    // a fight's opening banner speaks first: a toast over it hid both
    const bn = $('banner'); if (toastQ.length && bn && bn.firstChild) { toastOn = true; if ($('toast')) $('toast').className = ''; setTimeout(nextToast, 300); return; }
    const q = toastQ.shift(); let b = $('toast');
    if (!q) { toastOn = false; if (b) b.className = ''; return; }
    toastOn = true;
    if (!b) { b = document.createElement('div'); b.id = 'toast'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = `<b>${UIC.chain}${esc(q.t1)}</b><span>${esc(q.t2)}</span>`; b.className = 'on' + (q.hot ? ' hot' : '');
    if (q.hot) SFX.discover();
    setTimeout(nextToast, 2600);
  }
  // ---------- this week's challenge ----------
  function weekEnd(wk) { const d = new Date(Math.floor(wk / 10000), Math.floor(wk / 100) % 100 - 1, wk % 100 + 6); return DD.dayKey(d); }
  function weekHtml() {
    const resume = savedMode('weekly');
    const now = DD.weekKey(), wk = resume ? resume.weekKey : now, M = DD.MUTS[DD.weekMut(wk)], rec = store.weekly[wk], older = wk !== now;
    return `<div class="sheet week" style="text-align:center"><div class="over-ic">${UIC.boon}</div><h2>${older ? (EN() ? 'Saved Weekly Challenge' : '저장된 주간 도전') : '이번 주 도전'}</h2>
      <p>${older ? (EN() ? 'Resume with the original weekly rule. The current challenge will be available once this run ends.' : '저장한 판의 규칙으로 이어 해요. 이 판을 마치면 이번 주 도전을 할 수 있어요.') : '이번 주에는 모두가 같은 던전을 같은 규칙으로 돌아요. 모험가로 시작하고, 몇 번이든 다시 할 수 있어요.'}</p>
      <div class="mut"><b>${esc(M.name)}</b><span>${esc(M.desc)}</span></div>
      ${older ? '' : `<p class="saveinfo">${rec && rec.s ? `이번 주 최고 ${rec.s}점 · ${rec.won ? '클리어' : rec.floor + '층'}. ` : ''}${dayLabel(weekEnd(wk))}까지 이 규칙이에요. 월요일에 새 규칙으로 바뀌고, 놓쳐도 잃는 건 없어요.</p>`}
      ${resume ? `<p class="saveinfo">${EN() ? 'Saved weekly run: ' : '저장된 주간 판: '}${dayLabel(resume.weekKey)} · ${EN() ? ('Floor ' + resume.floor) : (resume.floor + '층')}</p>` : ''}
      <div class="row2"><button class="btn" id="weekClose">닫기</button><button class="btn pri" id="weekPlay">${resume ? '이어하기' : '시작하기'}</button></div></div>`;
  }
  // ---------- adventure map (round 8): one run from 1-1, HP and deck carry over until the hero falls ----------
  // A fall sends the next run back to 1-1, but stars, the best record and unlocked heroes stay, and they add up
  // to a start bonus, so every run starts a little stronger. No energy, no timer.
  const STG = DD.STAGES, NCH = DD.CHAPTERS.length;
  const stStars = id => store.stages[id] || 0;
  const starN = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
  const totalStars = () => STG.reduce((a, d) => a + starN(stStars(d.id)), 0);
  const chStars = ch => STG.filter(d => d.ch === ch).reduce((a, d) => a + starN(stStars(d.id)), 0);
  const bestId = () => store.chainBest ? DD.stageName(store.chainBest - 1) : '';
  // a stage counts as seen once a run reached it (or it has stars from an older version)
  const reached = d => STG.indexOf(d) <= store.chainBest || !!stStars(d.id);
  const bossesBeaten = () => DD.CHAPTERS.filter((C, i) => stStars((i + 1) + '-8')).length;
  // the start bonus: +1 max HP for every 4 stars; each chapter boss ever beaten gives an upgrade or a relic in turn
  function runBonus() { const b = bossesBeaten(); return { hp: Math.floor(totalStars() / 4), ups: Math.ceil(b / 2), relics: Math.floor(b / 2) }; }
  function bonusText(B) { const o = []; if (B.hp) o.push('최대 체력 +' + B.hp); if (B.ups) o.push('카드 강화 ' + B.ups + '번'); if (B.relics) o.push('유물 ' + B.relics + '개'); return o.join(' · '); }
  function bonusHint() {
    const s = totalStars(), b = bossesBeaten(), o = [];
    o.push(`별 ${4 - s % 4}개 더 모으면 최대 체력 +1`);
    if (b < NCH) o.push(`${b + 1}장 보스를 처음 쓰러뜨리면 ${b % 2 ? '유물' : '카드 강화'} 하나 더`);
    return o.join(' · ');
  }
  // where the map opens: the saved run's stage, or the stage after the best record
  const hereId = () => { const sm = savedMap(), d = sm && DD.stageAt(sm.stage.id); return d && !d.tower ? d.id : STG[Math.min(sm ? STG.length : store.chainBest, STG.length - 1)].id; };
  // the path on the map is the same for every chapter: from the bottom left up to the boss at the top
  const NODE_XY = [[14, 82], [39, 86], [64, 84], [86, 64], [66, 44], [36, 46], [16, 30], [50, 15]];
  const STAR_TXT = g => ['깨기', '체력 3분의 1 이상 남기고 깨기', DD.stageGoalText(g)];
  function starsHtml(b, cls) { return `<span class="stars${cls ? ' ' + cls : ''}">${[1, 2, 4].map(k => `<i class="${b & k ? 'on' : ''}">${UIC.star}</i>`).join('')}</span>`; }
  function openMap(ch, sel) {
    const h = DD.stageAt(hereId());
    ch = ch >= 1 && ch <= NCH ? ch : h.ch;
    const d = sel && DD.stageAt(sel);
    stageMap = { ch, sel: d && d.ch === ch ? d.id : (h.ch === ch ? h.id : ch + '-1') };
    SFX.door(); renderOverlay();
  }
  function mapChapter(ch) {
    if (!stageMap || ch < 1 || ch > NCH) return;
    const h = hereId();
    stageMap = { ch, sel: DD.stageAt(h).ch === ch ? h : ch + '-1' }; SFX.place(); renderOverlay();
  }
  function enemyNames(D) { return D.fights.map(f => DD.ENEMIES[f.id].name).join(', '); }
  function mapHtml() {
    const ch = stageMap.ch, C = DD.CHAPTERS[ch - 1], ds = STG.filter(d => d.ch === ch), here = hereId();
    const D = DD.stageAt(stageMap.sel) || ds[0], b = stStars(D.id), seen = reached(D), sm = savedMap();
    let path = '';
    for (let k = 0; k < 7; k++) { const [x1, y1] = NODE_XY[k], [x2, y2] = NODE_XY[k + 1]; path += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${reached(ds[k + 1]) ? 'done' : ''}"/>`; }
    const nodes = ds.map((d, k) => {
      const sb = stStars(d.id), on = reached(d), boss = d.n === 8;
      const cls = ['snode', boss ? 'boss' : '', on ? '' : 'locked', sb ? 'clear' : '', d.id === D.id ? 'sel' : '', d.id === here ? 'next' : ''].join(' ');
      return `<button class="${cls}" data-stage="${d.id}" style="left:${NODE_XY[k][0]}%;top:calc(var(--cy,50%) + ${NODE_XY[k][1] - 50}% * var(--sy,1))" aria-label="${d.id} 스테이지${on ? ', 별 ' + starN(sb) + '개' : ', 아직 못 가 봤어요'}"><span class="sn">${on ? (boss ? UIC.crown : d.n) : UIC.lock}</span>${on ? starsHtml(sb) : ''}</button>`;
    }).join('');
    const detail = `<div class="sdet"><div class="sdh"><b>${D.id}${D.n === 8 ? ' · 보스' : ''}</b><span>${seen ? (D.fights.length > 1 ? '전투 ' + D.fights.length + '번 · ' : '') + esc(enemyNames(D)) : '아직 못 가 본 곳이에요'}</span></div>
        <div class="sgoals">${STAR_TXT(D.goal).map((t, k) => `<div class="${b & (1 << k) ? 'on' : ''}">${UIC.star}<span>${esc(t)}</span></div>`).join('')}</div></div>`;
    const B = runBonus(), bt = bonusText(B), H = DD.HEROES[store.hero];
    const sk = sm ? sm.stage.ss : DD.seasonOf().key, seaLine = sk && DD.SEASONS[sk] ? `<p class="bonus sea">${SEA_IC[sk]}<span><b>${esc(DD.SEASONS[sk].name)}</b> · <span>${esc(DD.SEASONS[sk].d)}</span>${store.mapBest ? ` · <span>최고 ${fmt(store.mapBest)}점</span>` : ''}</span></p>` : '';
    const run = sm ? `<div class="srun"><p>진행 중 · <b>${DD.stageName(sm.stage.id)}</b> · ${esc(DD.HEROES[sm.hero].name)} · 체력 ${fmt(sm.p.hp)}/${fmt(sm.p.maxHp)} · 깬 스테이지 ${sm.stage.done.length}</p>
        ${seaLine}<button class="btn pri" id="stPlay">이어하기 · ${DD.stageName(sm.stage.id)}</button></div>`
      : `<div class="srun"><p>${store.chainBest ? `최고 기록 <b>${bestId()}</b> ${store.chainBest > STG.length ? '· 지도를 다 깨고 끝없는 탑까지' : `· <span>스테이지 ${store.chainBest}/${STG.length}</span>`}` : '1-1부터 시작해 쓰러질 때까지 이어서 가요. 체력과 카드, 유물이 계속 이어져요.'}</p>
        <p class="bonus">${UIC.upgrade}<span>시작 보너스: ${bt ? '<b>' + esc(bt) + '</b>' : '아직 없어요'}${bonusHint() ? '<br><small>' + esc(bonusHint()) + '</small>' : ''}</span></p>
        ${seaLine}<button class="btn pri" id="stPlay">도전 시작 · 1-1부터 · ${esc(H.name)} Lv ${fmt(heroLv(store.hero).lv)}</button></div>`;
    return `<div class="sheet smap"><div class="chsel"><button class="ib" id="chPrev" aria-label="앞 장"${ch > 1 ? '' : ' disabled'}>‹</button><span><b><span class="chn">${EN() ? 'Chapter ' + ch : ch + '장'}</span><span class="chs"> · </span><span>${esc(C.name)}</span></b><small>${UIC.star}${chStars(ch)} / 24</small></span><button class="ib" id="chNext" aria-label="다음 장"${ch < NCH ? '' : ' disabled'}>›</button></div>
      <div class="sfield z${C.zone}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${path}</svg>${nodes}</div>
      <div class="smapSide">${detail}${run}
      <div class="row2">${upgBtnHtml()}<button class="btn" id="mapClose">닫기</button></div></div></div>`;
  }
  // stars, runes and hero XP are written the moment a stage is cleared, so they are kept even if the run ends later
  let stageNote = null; // { id, bits, fresh, heal, unlocks, runes, lv } for the stage just cleared (shown on the reward sheet)
  function noteStage(evs) {
    if (!S || !S.stage) return;
    let after = false;
    for (const e of evs) {
      if (e.type === 'stageClear') {
        const d = DD.stageAt(e.id), prev = d.tower ? 0 : stStars(e.id), heroes = Object.keys(DD.HEROES).filter(unlocked), lv0 = heroLv(S.hero).lv;
        if (!d.tower) { store.stages[e.id] = prev | e.v; S.stage.nw = (S.stage.nw || 0) + starN(e.v & ~prev); }
        if (d.idx + 1 > store.chainBest) store.chainBest = d.idx + 1;
        // round 12: the first stage in this run past the best from before it started is a record, told right away
        const b0 = S.stage.best0 || 0;
        if (b0 > 0 && d.idx + 1 > b0 && !S.stage.rec) { S.stage.rec = d.idx + 1; e.rec = DD.stageName(b0 - 1); }
        store.runes = DD.fin(store.runes + (e.runes || 0)); store.heroXp[S.hero] = DD.fin((store.heroXp[S.hero] || 0) + (e.xp || 0));
        const lv = heroLv(S.hero).lv;
        // the season badge: most stages cleared in one run during this season (only for a run that started in it)
        const sea = DD.seasonOf(); if (S.stage.ss === sea.key) store.seasons[sea.id] = Math.max(store.seasons[sea.id] || 0, DD.chainCleared(S));
        stageNote = { id: e.id, bits: e.v, fresh: e.v & ~prev, heal: 0, runes: e.runes || 0, lv: lv > lv0 ? lv : 0, tower: d.tower, rec: e.rec || '', unlocks: Object.keys(DD.HEROES).filter(id => unlocked(id) && !heroes.includes(id)), ach: checkAch(S) };
        after = true; save();
        if (CGM && (d.n === 8 || e.rec)) cgHappy(); // a chapter boss down or a new record
      } else if (e.type === 'mapClear') { store.chainWins++; save(); }
      else if (after && e.type === 'heal') { stageNote.heal = e.v; after = false; }
    }
  }
  function stageClearHtml(sc) {
    const n = stageNote && stageNote.id === sc[0] ? stageNote : { bits: sc[1], fresh: 0, heal: 0, unlocks: [] };
    const D = DD.stageAt(sc[0]), N = DD.stageAt(S.stage.id), NC = DD.chapterAt(N.ch);
    const head = D.idx === STG.length - 1 ? `지도의 모든 장을 깼어요! 이제 끝없는 탑이에요.` : D.n === 8 && !D.tower ? `${D.ch}장 보스를 쓰러뜨렸어요. 다음은 ${N.ch}장 · ${esc(NC.name)}` : `다음: ${DD.stageName(N.id)} · ${esc(NC.name)}`;
    return `<div class="sclear">${D.tower ? '' : starsHtml(n.bits, 'mid')}<p>${n.runes ? `${UIC.rune}룬 +${fmt(n.runes)} · ` : ''}${n.fresh && !D.tower ? `새 별 ${starN(n.fresh)}개 · ` : ''}${n.heal ? `체력 +${fmt(n.heal)} · ` : ''}${head}</p>
      ${n.rec ? `<div class="unlock rec">${FLAG_IC}<span><b>신기록!</b> 지난 최고 ${esc(n.rec)}${josa2(n.rec)} 넘었어요.</span></div>` : ''}
      ${n.lv ? `<div class="unlock lvup">${UIC.upgrade}<span><b>${esc(DD.HEROES[S.hero].name)} Lv ${fmt(n.lv)}!</b> 다음 도전부터 피해와 최대 체력이 ${fmt(4 * (n.lv - 1))}% 늘어요.</span></div>` : ''}
      ${n.unlocks.map(id => `<div class="unlock">${UIC.upgrade}<span><b>${esc(DD.HEROES[id].name)}</b>${josa(DD.HEROES[id].name)} 다음 도전부터 고를 수 있어요.</span></div>`).join('')}${achUnlockHtml(n.ach)}</div>`;
  }
  function endStage() {
    cancelRevive(); clearRun(); coachEnd(false);
    const n = DD.chainCleared(S), st = S.stage;
    store.played[S.hero] = true;
    lastEnd = { n, newBest: n > (st.best0 || 0), nw: st.nw || 0, runes: st.runes || 0, lv0: st.lv || 1, lv: heroLv(S.hero).lv, bonus: runBonus(), was: st.bonus || {}, unlocks: Object.keys(DD.HEROES).filter(id => unlocked(id) && !(st.heroes0 || Object.keys(DD.HEROES)).includes(id)) };
    lastEnd.near = nearMiss(false, 0, 0);
    lastEnd.ach = checkAch(S);
    // the run's score and its DD3 share code; the best map score and its code are kept with the records
    lastEnd.score = DD.mapScore(S); lastEnd.code = DD.shareCode(S); lastEnd.mapBest0 = store.mapBest || 0;
    if (lastEnd.score > lastEnd.mapBest0) { store.mapBest = lastEnd.score; store.mapCode = lastEnd.code && lastEnd.code.length <= 400300 ? lastEnd.code : ''; }
    askPersist(); save();
    mode = 'over'; renderOverlay();
  }
  function stageOverHtml() {
    const R = lastEnd || {}, D = DD.stageAt(S.stage.id), C = DD.chapterAt(D.ch), B = R.bonus || runBonus(), W = R.was || {};
    const grew = B.hp > (W.hp || 0) || B.ups > (W.ups || 0) || B.relics > (W.relics || 0), bt = bonusText(B), cheap = cheapestUpg();
    const balance = `룬 ${fmt(store.runes)}개`;
    const advice = !cheap ? '' : store.runes >= cheap[2] ? '강화할 수 있어요' : `강화까지 룬 ${fmt(cheap[2] - store.runes)}개 더 필요해요`;
    return `<div class="sheet over sover dossier" style="text-align:center"><div class="over-ic lost">${UIC.skull}</div>
      <h2>${DD.stageName(D.id)}에서 쓰러졌어요</h2>
      <p>${esc(DD.HEROES[S.hero].name)} · ${esc(C.name)}에서 ${esc(S.e.name)}에게 졌어요. ${EN() ? '다음 도전은 1-1부터예요.' : '다음 도전은 <span class="nb">1-1부터예요.</span>'}</p>
      <div class="stats"><div><b>${R.n || 0}</b><span>깬 스테이지</span></div><div><b>${fmt(R.runes || 0)}</b><span>얻은 룬</span></div><div><b>${bestId() || '-'}</b><span>최고 기록</span></div></div>
      <div class="mscore"><b>${fmt(R.score || 0)}</b><span>점 · 최고 ${fmt(Math.max(store.mapBest || 0, R.score || 0))}점</span></div>
      ${R.newBest && R.n ? `<div class="near hot">최고 기록이에요!</div>` : R.score > (R.mapBest0 || 0) && R.mapBest0 ? `<div class="near hot">지도 최고 점수예요!</div>` : ''}
      ${R.lv > R.lv0 ? `<div class="near hot">${esc(DD.HEROES[S.hero].name)} Lv ${fmt(R.lv0)} → Lv ${fmt(R.lv)}</div>` : ''}
      ${(R.near || []).map(n => `<div class="near${n.hot ? ' hot' : ''}">${esc(n.t)}</div>`).join('')}
      <div class="goal"><b>${UIC.rune}${balance}${advice ? ' · ' + advice : ''}</b><span>${cheap ? `${esc(DD.UPG[cheap[0]].name)} Lv ${fmt(cheap[1] + 1)}: 룬 ${fmt(cheap[2])}개` : ''}</span><small>${bt ? (grew ? '시작 보너스가 늘었어요: ' : '시작 보너스: ') + esc(bt) : '시작 보너스: 아직 없어요'}${R.nw ? `<br>새 별 ${R.nw}개` : ''}</small></div>
      ${(R.unlocks || []).map(id => `<div class="unlock">${UIC.upgrade}<span><b>${esc(DD.HEROES[id].name)}</b>${josa(DD.HEROES[id].name)} 고를 수 있어요. ${esc(DD.heroPerk(null, DD.HEROES[id]))}</span></div>`).join('')}
      ${achUnlockHtml(R.ach)}
      <button class="btn pri wide" id="againBtn">1-1부터 다시</button>
      <div class="row2"><button class="btn" id="stMap">${UIC.stageMap}지도</button><button class="btn" id="upgBtn">${UIC.upgrade}강화</button>${R.n ? `<button class="btn" id="shareBtn">${SHARE_IC}공유하기</button>` : ''}</div>
      ${R.n ? `${R.code && !CGM ? `<p class="saveinfo">공유한 기록은 받은 사람이 처음부터 다시 돌려 봐서 진짜인지 확인할 수 있어요.</p>` : ''}` : ''}
      <div id="adRes"></div></div>`;
  }
  // ---------- permanent upgrades and hero levels (round 9): no top level ----------
  // Runes come from every cleared stage and stay when the hero falls. Each upgrade level costs a little more.
  let upgOpen = false;
  const heroLv = h => DD.heroLevel(store.heroXp[h] || 0);
  const upgLv = id => store.upg[id] || 0;
  function cheapestUpg() { const c = DD.UPG_ORDER.map(id => [id, upgLv(id), DD.upgCost(id, upgLv(id))]).sort((a, b) => a[2] - b[2])[0]; return c; }
  // big numbers stay short on a phone: 12,345 · 12.3만 · 1.2억
  // big numbers: 12,345 · 12.3만 · 4.5억 · 6.7조 … up to 극 (10^48), then 1.2e60. Nothing is capped, so this must read any size.
  const NUM_UNITS = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
  // in English: 123,456 · 1.23M · 4.5B · 6.7T · then Qa, Qi, Sx, Sp, Oc, No, Dc … and 1.2e60 past those
  const EN_UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad'];
  function fmtEn(n) {
    if (n < 1e6) return Math.round(n).toLocaleString('en-US');
    const k = Math.floor(Math.log10(n) / 3);
    if (k >= EN_UNITS.length) { const e = Math.floor(Math.log10(n)); return (Math.floor(n / Math.pow(10, e - 1)) / 10) + 'e' + e; }
    const v = n / Math.pow(10, 3 * k);
    return (v >= 100 ? Math.floor(v) : v >= 10 ? Math.floor(v * 10) / 10 : Math.floor(v * 100) / 100) + EN_UNITS[k];
  }
  function fmt(n) {
    n = +n || 0; if (n < 0) return '-' + fmt(-n);
    if (!isFinite(n)) n = Number.MAX_VALUE;
    if (EN()) return fmtEn(n);
    if (n < 1e5) return Math.round(n).toLocaleString('en-US');
    const k = Math.floor(Math.log10(n) / 4);
    if (k >= NUM_UNITS.length) { const e = Math.floor(Math.log10(n)); return (Math.floor(n / Math.pow(10, e - 1)) / 10) + 'e' + e; }
    const v = Math.floor(n / Math.pow(10, 4 * k - 1)) / 10;
    return (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v) + NUM_UNITS[k];
  }
  // a card level with no top: three pips up to Lv 3, then the number
  const lvText = lv => lv > 3 ? 'Lv ' + fmt(lv) : '';
  const numTxt = t => String(t).replace(/\d{5,}(e\+?\d+)?/g, m => fmt(+m));
  const mulTxt = v => v < 1000 ? v.toFixed(2) : fmt(v);
  function canUpg() { const c = cheapestUpg(); return !!(c && store.runes >= c[2]); }
  function upgBtnHtml() { const c = cheapestUpg(), can = c && store.runes >= c[2]; return `<button class="btn upgbtn${can ? ' can' : ''}" id="upgBtn">${UIC.upgrade}<span>강화 · ${UIC.rune}${fmt(store.runes)}</span>${can ? '<i class="dot"></i>' : ''}</button>`; }
  function upgHtml() {
    const H = DD.HEROES[store.hero], L = heroLv(store.hero), P = DD.power(store.upg, L.lv);
    const rows = DD.UPG_ORDER.map(id => {
      const U = DD.UPG[id], lv = upgLv(id), c = DD.upgCost(id, lv), ok = store.runes >= c;
      return `<div class="urow"><div class="ui"><b>${esc(U.name)} <small>Lv ${fmt(lv)}</small></b><span>${esc(U.d)} ${esc(numTxt(U.t(lv)))} → <em>${esc(numTxt(U.t(lv + 1)))}</em></span></div>
        <button class="btn${ok ? ' pri' : ''}" data-upg="${id}"${ok ? '' : ' aria-disabled="true"'}>${UIC.rune}${fmt(c)}</button></div>`;
    }).join('');
    return `<div class="sheet supg"><h2>강화</h2><p class="rbal">${UIC.rune}<b>${fmt(store.runes)}</b> 룬 · 쓰러져도 룬은 남아요</p>
      <div class="hlv"><b>${esc(H.name)} Lv ${fmt(L.lv)}</b><span>피해 ×${mulTxt(P.atk)} · 최대 체력 ×${mulTxt(P.hp)}</span><i style="--p:${L.need > 0 ? Math.round(L.into / L.need * 100) : 0}%"></i><small>다음 레벨까지 경험치 ${fmt(L.into)} / ${fmt(L.need)} · 스테이지를 깨면 쌓여요</small></div>
      ${skinRowHtml()}
      <div class="ulist">${rows}</div>
      <p class="saveinfo">강화와 레벨에는 끝이 없어요. 다음 도전부터 바로 적용돼요.</p>
      <div class="row2"><button class="btn" id="upgClose">닫기</button></div></div>`;
  }
  // ---------- dice look (round 13) ----------
  // The dice change look as the permanent upgrades add up: wood, stone, silver, gold, platinum, then the platinum keeps
  // turning through new colours every 25 levels, with no last look. Only looks: the dice roll the same.
  const SKINS = [
    { n: 0, name: '나무 주사위', d1: '#f8e4bc', d2: '#dcb27a', d3: '#b07c44', de: '#835426', p1: '#4a2a12', p2: '#1e0f05', gr: 'repeating-linear-gradient(97deg,#0000 0 5px,#6a3a141a 5px 7px,#0000 7px 12px)' },
    { n: 5, name: '돌 주사위', d1: '#f1f2f4', d2: '#c6cad1', d3: '#959aa5', de: '#686e7a', p1: '#2e3340', p2: '#10131a', gr: 'radial-gradient(#3a40502a 1px,#0000 1.7px) 0 0/7px 7px' },
    { n: 15, name: '은 주사위', d1: '#ffffff', d2: '#d6dee8', d3: '#9eacbf', de: '#738299', p1: '#2a3448', p2: '#0c111c', gr: 'linear-gradient(135deg,#fff0 34%,#ffffffc0 47%,#fff0 60%)' },
    { n: 30, name: '금 주사위', d1: '#fff7cf', d2: '#f6cd55', d3: '#c48d24', de: '#8a5c10', p1: '#5a3204', p2: '#241200', gr: 'linear-gradient(135deg,#fff0 34%,#fffbe6c8 47%,#fff0 60%)' },
    { n: 50, name: '백금 주사위', d1: '#ffffff', d2: '#e8eef8', d3: '#b5c0d6', de: '#8794b0', p1: '#25304e', p2: '#0a1022', gr: 'linear-gradient(135deg,#ffd6f000 30%,#c8f0ff88 44%,#ffe6b466 54%,#fff0 66%)' },
  ];
  const SKIN_STEP = 25;
  const upgSum = () => DD.UPG_ORDER.reduce((t, id) => t + upgLv(id), 0);
  function skinOf(sum) {
    sum = Math.max(0, +sum || 0);
    let i = 0; while (i + 1 < SKINS.length && sum >= SKINS[i + 1].n) i++;
    const top = SKINS.length - 1, k = i === top ? Math.floor((sum - SKINS[top].n) / SKIN_STEP) : 0;
    const name = k ? `${SKINS[top].name} +${fmt(k)}` : SKINS[i].name;
    const nextAt = i < top ? SKINS[i + 1].n : SKINS[top].n + (k + 1) * SKIN_STEP;
    const nextName = i < top ? SKINS[i + 1].name : `${SKINS[top].name} +${fmt(k + 1)}`;
    let v = SKINS[i];
    if (k) { const h = Math.round((200 + k * 47) % 360); v = { d1: `hsl(${h} 100% 97%)`, d2: `hsl(${h} 72% 86%)`, d3: `hsl(${h} 48% 68%)`, de: `hsl(${h} 38% 50%)`, p1: `hsl(${h} 45% 26%)`, p2: `hsl(${h} 55% 9%)`, gr: SKINS[top].gr }; }
    return { i, k, id: i + k, name, left: Math.max(1, Math.ceil(nextAt - sum)), nextName, v };
  }
  function applySkin() {
    const r = document.documentElement, v = skinOf(upgSum()).v;
    ['d1', 'd2', 'd3', 'de', 'p1', 'p2', 'gr'].forEach(k => r.style.setProperty('--' + k, v[k]));
  }
  let skinUp = null, skinUpT = null;
  function skinRowHtml() {
    const sk = skinOf(upgSum());
    return `<div class="skinrow"><span class="skinpv">${faceHtml(5)}</span><div><b>${esc(sk.name)}</b><small>강화 ${fmt(sk.left)}번 더 하면 <em>${esc(sk.nextName)}</em></small></div></div>`
      + (skinUp ? `<div class="skinup" role="status"><span class="skinpv big">${faceHtml(6)}</span><b>주사위가 바뀌었어요!</b><small>${esc(skinUp)}</small></div>` : '');
  }
  function buyUpg(id) {
    const lv = upgLv(id), c = DD.upgCost(id, lv);
    if (!DD.UPG[id] || store.runes < c) { SFX.bad(); return; }
    const sk0 = skinOf(upgSum()).id;
    store.runes -= c; store.upg[id] = lv + 1; save(); SFX.place();
    const sk1 = skinOf(upgSum());
    if (sk1.id !== sk0) { applySkin(); skinUp = sk1.name; clearTimeout(skinUpT); skinUpT = setTimeout(() => { skinUp = null; const x = document.querySelector('.skinup'); if (x) x.remove(); }, 2800); SFX.skin(); }
    renderOverlay();
    const b = document.querySelector(`[data-upg="${id}"]`), r = b && b.closest('.urow'); if (r) { r.classList.remove('bump'); void r.offsetWidth; r.classList.add('bump'); }
  }
  // ---------- what to aim for next (shown when a run ends) ----------
  function nearMiss(won, score, prevBest) {
    const out = [];
    if (S.challenge) {
      const d = score - S.challenge.score;
      out.push(d > 0 ? { t: `친구 기록 ${S.challenge.score}점을 ${d}점 넘었어요!`, hot: true } : d === 0 ? { t: `친구와 똑같이 ${score}점이에요.`, hot: true } : { t: `친구 기록 ${S.challenge.score}점까지 ${-d}점 모자라요.` });
    }
    if (!won && S.e && S.e.hp > 0) {
      const r = S.e.hp / S.e.maxHp;
      out.push(r <= 0.25 ? { t: `${S.e.name}의 체력이 ${fmt(S.e.hp)}밖에 안 남았었어요. 정말 아까웠어요.`, hot: true } : { t: `${S.e.name}의 체력이 ${fmt(S.e.hp)} / ${fmt(S.e.maxHp)} 남았었어요.` });
    }
    if (score <= prevBest && prevBest > 0) out.push({ t: `최고 기록 ${prevBest}점까지 ${prevBest - score + 1}점 더 필요해요.` });
    return out;
  }
  function nextGoal() {
    const lk = Object.keys(DD.HEROES).filter(id => !unlocked(id));
    for (const id of lk) { const u = DD.HEROES[id].unlock; if (u.best) return `${DD.HEROES[id].name} 해금까지 ${u.best - store.best}층 더 (${u.best}층에 들어가면 열려요)`; }
    if (lk.length) return `${DD.HEROES[lk[0]].name}: 한 번 클리어하면 열려요`;
    const P = [['chain4', S.stats.bestChain, 4, '최고 연계'], ['big30', S.stats.bigHit, 30, '한 방 피해'], ['poison', S.stats.poisonDmg, 50, '독 피해'], ['elite2', S.stats.elites, 2, '정예 처치'], ['rich', S.stats.gold, 200, '전투 골드'], ['flawless', S.stats.flawless, 4, '무결점 전투']]
      .filter(p => !store.ach[p[0]] && p[1] > 0).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
    if (P.length) { const p = P[0], A = ACH.find(a => a.id === p[0]); return EN() ? `Achievement "${I18N.t(A.t)}": ${I18N.t(p[3])} ${p[1]} / ${p[2]} this run${A.card ? ' · unlocks a new card' : ''}` : `업적 「${A.t}」: 이번 판 ${p[3]} ${p[1]} / ${p[2]}${A.card ? ' · 이루면 새 카드' : ''}`; }
    const left = Object.keys(DD.SYN).length - codexCount();
    if (left) return `조합 도감: 아직 못 찾은 조합이 ${left}개 있어요`;
    return null; // ascension opened only from the retired free 10-floor mode, so it is no longer a goal
  }
  // ---------- backup: the same JSON format as the games box backup ----------
  function backupText() {
    if (!LS) throw new Error('storage-unavailable');
    return SV.makeBackup(k => LS.getItem(k));
  }
  function backupExportError() {
    backup.msg = EN() ? 'Could not create a restorable backup. The save is too large or storage is unavailable. Nothing was changed; keep this tab open.' : '복원 가능한 백업을 만들지 못했어요. 저장 크기나 기기 저장소를 확인해 주세요. 데이터는 바꾸지 않았으니 이 창을 열어 두세요.';
    renderOverlay();
  }
  function backupHtml() {
    const b = backup;
    if (b.view === 'paste') return `<div class="sheet"><h2>글자로 불러오기</h2><p>복사해 둔 백업 글자를 아래에 붙여 넣으세요. 작은 게임 상자의 전체 백업도 돼요.</p>
      <textarea class="sharebox" id="bkText" aria-label="백업 글자" placeholder="{ &quot;app&quot;: ... }"></textarea>${b.msg ? `<p class="bkmsg">${esc(b.msg)}</p>` : ''}
      <div class="row2"><button class="btn" id="bkBack">뒤로</button><button class="btn pri" id="bkRead">확인</button></div></div>`;
    if (b.view === 'confirm') {
      const d = b.preview;
      const scope = b.hasProfile ? '' : (EN() ? 'Only the supplied saved runs will be restored. Existing records and other saved runs stay unchanged.' : '\uC774 \uBC31\uC5C5\uC5D0 \uC788\uB294 \uD310\uB9CC \uBCF5\uC6D0\uD574\uC694. \uAE30\uC874 \uAE30\uB85D\uACFC \uB2E4\uB978 \uD310\uC740 \uADF8\uB300\uB85C \uB0A8\uC544\uC694.');
      return `<div class="sheet"><h2>이 백업으로 바꿀까요?</h2>${scope ? '' : '<p>지금 이 기기의 기록이 백업 내용으로 바뀌어요. 되돌릴 수 없으니, 필요하면 먼저 지금 기록을 저장해 두세요.</p>'}
        ${scope ? '<p class="bk-scope">' + scope + '</p>' : ''}<div class="stats"><div><b>${d.best}</b><span>최고 층</span></div><div><b>${d.wins}</b><span>클리어</span></div><div><b>${d.bestScore}</b><span>최고 점수</span></div></div>
        <p class="saveinfo">${b.when ? '백업한 때: ' + esc(b.when) + ' · ' : ''}업적 ${Object.keys(d.ach || {}).length}개${b.hasRun ? ' · 진행 중인 판 포함' : ''}</p>
        <div class="row2"><button class="btn" id="bkBack">취소</button><button class="btn pri" id="bkApply">바꾸기</button></div></div>`;
    }
    return `<div class="sheet"><h2>기록 백업과 옮기기</h2><p>기록은 이 기기의 브라우저에만 있어요. 브라우저 데이터를 지우거나 기기를 바꾸면 사라지니, 가끔 저장해 두세요. 다른 기기에서 불러오면 그대로 이어져요.</p>
      <div class="row2"><button class="btn" id="bkSave">파일로 저장</button><button class="btn" id="bkCopy">글자로 복사</button></div>
      <div class="row2"><button class="btn" id="bkFile">파일에서 불러오기</button><button class="btn" id="bkPaste">글자로 불러오기</button></div>
      ${b.msg ? `<p class="bkmsg">${esc(b.msg)}</p>` : ''}
      <div class="row2"><button class="btn pri" id="bkClose">닫기</button></div></div>`;
  }
  const BK_ERR = { json: '백업 글자를 읽지 못했어요. 처음부터 끝까지 다 복사됐는지 확인해 주세요.', shape: '주사위 던전이나 작은 게임 상자의 백업이 아니에요.', value: '백업 안의 내용이 망가져 있어요.', empty: '이 백업에는 주사위 던전 기록이 없어요.' };
  function readBackupText(text) {
    const r = SV.readBackup(text, validateCheckpoint);
    if (!r.ok) { backup.msg = BK_ERR[r.err] || BK_ERR.json; return renderOverlay(); }
    let snapshot;
    try { snapshot = Object.fromEntries(SV.BACKUP_KEYS.map(k => [k, LS.getItem(k)])); }
    catch (_) { backup.msg = BK_ERR.value; return renderOverlay(); }
    const d = r.entries[KEY] ? SV.mergeProfile(snapshot[KEY], r.entries[KEY]) : SV.migrate(store);
    if (!d) { backup.msg = BK_ERR.value; return renderOverlay(); }
    const when = r.createdAt && !isNaN(Date.parse(r.createdAt)) ? new Date(r.createdAt).toLocaleString(EN() ? 'en-US' : 'ko-KR') : '';
    backup = { view: 'confirm', entries: r.entries, preview: d, snapshot, when, hasProfile: r.entries[KEY] != null, hasRun: SV.SAVE_KEYS.some(k => k !== KEY && r.entries[k] != null) };
    renderOverlay();
  }
  function applyBackup() {
    const e = { ...backup.entries };
    if (e[KEY] != null) {
      const profile = SV.mergeProfile(backup.snapshot[KEY], e[KEY]);
      if (!profile) { backup = { view: 'menu', msg: BK_ERR.value }; return renderOverlay(); }
      e[KEY] = JSON.stringify(profile);
    }
    if (!SV.applyBackupEntries(LS, e, backup.snapshot)) { backup = { view: 'menu', msg: EN() ? 'Your save changed or could not be fully stored. Check your records, then reopen the backup and try again.' : '기록이 바뀌었거나 저장하지 못했어요. 백업을 다시 열어 시도해 주세요.' }; return renderOverlay(); }
    // Checkpoint-only backups carry no replacement profile. Keep both the
    // in-memory record and its exact stored bytes in that case.
    if (e[KEY] != null) {
      const d = SV.migrate(e[KEY]);
      Object.keys(store).forEach(k => delete store[k]); Object.assign(store, d);
      if (!unlocked(store.hero)) store.hero = 'wanderer';
      save(); applySkin();
    }
    backup = null; menu = false; checkpointOwner = null; S = null; mode = 'title'; renderOverlay(); buildTitle();
    updateHintTitle('기록을 불러왔어요');
  }
  function updateHintTitle(msg) { const f = app.querySelector('.foot'); if (f) f.insertAdjacentHTML('afterbegin', `<b class="bkok">${esc(msg)}</b><br>`); }
  function bkDownload() {
    let text; try { text = backupText(); } catch (_) { return backupExportError(); }
    const d = new Date();
    const name = `dice-dungeon-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      backup.msg = name + ' 파일로 저장했어요.';
    } catch (e) { backup.msg = '이 브라우저는 파일 저장이 안 돼요. 글자로 복사를 써 주세요.'; }
    renderOverlay();
  }
  async function bkCopy() {
    let text; try { text = backupText(); } catch (_) { return backupExportError(); }
    try { await navigator.clipboard.writeText(text); backup.msg = '복사했어요. 메모나 메일에 붙여 넣어 두세요.'; return renderOverlay(); } catch (e) {}
    backup.msg = ''; renderOverlay();
    const sh = ov.querySelector('.sheet'); const ta = document.createElement('textarea'); ta.className = 'sharebox'; ta.readOnly = true; ta.value = text; ta.setAttribute('aria-label', '백업 글자');
    sh.insertBefore(ta, sh.querySelector('.row2:last-child')); ta.select();
  }
  function bkPickFile() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,text/plain';
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; if (f.size > 4e6) { backup.msg = BK_ERR.value; return renderOverlay(); } const r = new FileReader(); r.onload = () => readBackupText(r.result); r.onerror = () => { backup.msg = BK_ERR.json; renderOverlay(); }; r.readAsText(f); };
    inp.click();
  }

  // ---------- record check: #v=<code> replays a shared daily run ----------
  const V_ERR = {
    form: '코드 모양이 맞지 않아요. 링크가 중간에 잘렸을 수 있어요.',
    version: '이 게임보다 새 규칙의 코드예요. 새로고침한 뒤 다시 열어 보세요.',
    check: '코드 글자 일부가 바뀌었어요. 링크를 처음부터 끝까지 다시 복사해 주세요.',
    date: '날짜가 올바르지 않아요.',
    replay: '이 판에서 그대로 둘 수 없는 수가 들어 있어요.',
    unfinished: '끝나지 않은 판이에요.',
  };
  function checkHash() {
    const m = /^#v=(.+)$/.exec(location.hash || '');
    if (!m) return false;
    let code = m[1]; try { code = decodeURIComponent(code); } catch (e) {}
    verify = DD.verifyCode(code);
    renderOverlay();
    return true;
  }
  function codeLabel(r) {
    if (r.kind === 'map') return `모험 지도 · ${DD.HEROES[r.hero].name}${r.season && DD.SEASONS[r.season] ? ' · ' + DD.SEASONS[r.season].name : ''}`;
    if (r.kind === 'weekly') return `${dayLabel(r.week)}부터 한 주 도전 · ${DD.MUTS[r.mut] ? DD.MUTS[r.mut].name : ''}`;
    if (r.kind === 'free') return `자유 모험 · ${DD.HEROES[r.hero].name}${r.asc ? ' · 승천 ' + r.asc : ''}`;
    return `${dayLabel(r.day)} 오늘의 판`;
  }
  function verifyHtml() {
    const r = verify;
    if (r.ok && r.kind === 'map') return `<div class="sheet" style="text-align:center"><div class="over-ic">${UIC.trophy}</div><h2>진짜 기록이에요</h2>
      <p>${esc(codeLabel(r))} · ${r.at ? DD.stageName(r.at) + '까지' : ''}</p>
      <div class="score"><b>${fmt(r.score)}</b><span>점</span></div>
      <p class="saveinfo">같은 시작과 같은 입력으로 처음부터 다시 돌려 봤더니 점수가 똑같이 나왔어요. 깬 스테이지 ${fmt(r.cleared)} · 별 ${fmt(r.stars)} · 처치 ${fmt(r.kills)} · 최고 연계 ${fmt(r.bestChain)}</p>
      <p class="saveinfo">모험 지도는 강화와 레벨이 저마다 달라서 같은 판으로 도전하진 않아요. 지도에서 이 점수를 넘어 보세요.</p>
      <div class="row2"><button class="btn pri" id="vClose">닫기</button></div></div>`;
    if (r.ok) return `<div class="sheet" style="text-align:center"><div class="over-ic">${UIC.trophy}</div><h2>진짜 기록이에요</h2>
      <p>${esc(codeLabel(r))} · ${r.won ? '클리어' : r.floor + '층'}</p>
      <div class="score"><b>${r.score}</b><span>점</span></div>
      <div class="path">${r.path.map(t => `<i class="pt ${t}">${UIC[t] || UIC.fight}</i>`).join('')}<i class="pt ${r.won ? 'win' : 'lose'}">${r.won ? UIC.crown : UIC.skull}</i></div>
      <p class="saveinfo">같은 판을 같은 입력으로 처음부터 다시 돌려 봤더니 점수가 똑같이 나왔어요. 처치 ${r.kills} · 최고 연계 ${r.bestChain}</p>
      <p class="saveinfo">같은 판을 해서 이 점수를 넘어 보세요.</p>
      <div class="row2"><button class="btn" id="vClose">닫기</button><button class="btn pri" id="vPlay">이 판 도전하기</button></div></div>`;
    const why = r.err === 'score' ? `적힌 점수는 ${r.claimed}점인데, 다시 돌려 보니 ${r.score}점이 나와요.` : (V_ERR[r.err] || V_ERR.form);
    return `<div class="sheet" style="text-align:center"><div class="over-ic lost">${UIC.skull}</div><h2>확인하지 못했어요</h2>
      <p>${why}</p>${r.day ? `<p class="saveinfo">${dayLabel(r.day)} 오늘의 판</p>` : ''}
      <div class="row2"><button class="btn pri" id="vClose">닫기</button></div></div>`;
  }
  function closeVerify() {
    verify = null;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    renderOverlay();
  }

  function helpHtml() {
    if (EN()) return helpHtmlEn();
    return `<div class="sheet help"><h2>하는 법</h2>
      <p>매 턴 주사위 5개가 굴러가요. 주사위를 골라 카드에 놓으면 바로 효과가 나요. 카드마다 받을 수 있는 눈이 그려져 있고, 한 턴에 한 번씩 써요.</p>
      <h3>다시 굴리기와 잠금</h3><p>턴마다 두 번 다시 굴릴 수 있어요. 지킬 주사위는 한 번 더 눌러 잠가요.</p>
      <h3>연계</h3><p>방금 놓은 주사위와 <b>같은 눈</b>이나 <b>1 큰 눈</b>을 이어 놓으면 연계가 쌓여요. 연계 1마다 효과 수치 +1 (최대 +4). 예: 3 → 4 → 4 → 5. 이어 놓을 수 있는 주사위는 주황색으로 빛나요.</p>
      <h3>적의 다음 행동</h3><p>싸움 화면 위에 적의 다음 행동이 보여요. 공격이면 방어를, 방어를 쌓으면 독이나 방어 무시 공격을 노려 보세요. <b>봉인</b>은 다음 턴 주사위 몇 개를 얼려 못 쓰게 해요.</p>
      <h3>모험 지도</h3><p>처음 화면의 <b>모험 지도</b>는 6장 48개 스테이지를 1-1부터 한 번에 가는 도전이에요. 한 스테이지는 전투 1~3번이고, 장마다 8번째에 보스가 있어요. 체력, 카드, 강화, 유물이 쓰러질 때까지 계속 이어지고, 스테이지를 깰 때마다 체력이 조금 차요(장 보스 뒤에는 절반). 쓰러지면 다음 도전은 1-1부터지만 별, 최고 기록, 열린 영웅은 남아요. 별 4개마다 최대 체력 +1, 장 보스를 처음 쓰러뜨릴 때마다 카드 강화나 유물이 시작 보너스로 붙어요. 별은 셋: 깨기, 체력 3분의 1 이상 남기기, 스테이지마다 다른 목표. 진행은 저장되니 언제든 닫았다가 이어서 해요.</p>
      <h3>족보와 유물 칸</h3><p>모험 지도에서는 턴에 처음 주사위를 놓을 때 굴린 주사위로 <b>족보</b>가 정해져요(원 페어, 풀하우스, 스트레이트…). 그 턴의 공격은 (기본 피해 + 족보 보너스) × 배율로 한꺼번에 터져요. 보상에서 <b>족보 책</b>을 고르면 그 족보가 끝없이 세져요. 유물은 <b>5칸</b>까지 들고 가고, 꽉 차면 하나와 바꿔요. 칸은 강화에서 늘려요.</p>
      <p>첫 주사위를 놓으면 족보는 이번 턴에 확정돼요. 남은 눈을 다시 굴려도 바뀌지 않아요. 새 모험의 1-8 수문장은 방패와 공격 기회를 번갈아 보여요. 방패는 방어 12, 공격 기회는 타격 피해 ×1.30이에요. 망치로 방어를 부수거나 큰 눈을 다음 턴에 쓰세요.</p><h3>전설의 족보와 특별한 보상</h3><p>큰 스트레이트, 포카드, 파이브 다이스는 <b>전설의 족보</b>예요. 나오면 화면이 잠깐 빛나고, 그 턴의 공격은 적의 방어를 무시해요. 처음 만든 족보는 도감에 날짜가 남아요. 지도 보상에는 가끔 이름이 붙은 카드(날카로운, 단단한…)나 <b>반짝이는</b> 유물이 나와요. 이름이 붙은 카드는 쓸 때마다 작은 효과가 하나 더 나요.</p>
      <h3>계절</h3><p>날짜에 따라 봄, 여름, 가을, 겨울이 바뀌고, 계절마다 지도에 작은 규칙이 하나 붙어요. 지도 한 판은 시작한 계절의 규칙을 끝까지 써요. 계절마다 가장 멀리 간 기록이 도감에 배지로 남아요. 지도 기록도 공유해서 받은 사람이 진짜인지 확인할 수 있어요.</p>
      <h3>일일·주간 도전과 갈림길</h3><p>층을 깨면 보상과 골드를 받아요. 다음 층에서는 두 문 중 하나를 골라요: 전투, 정예(유물), 상점, 모닥불(회복·강화), 수수께끼. 3·6·9층은 정예, 10층은 보스예요.</p>
      <p class="keys">키보드: <kbd>1</kbd>~<kbd>6</kbd> 주사위, <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd><kbd>T</kbd><kbd>Y</kbd> 카드, <kbd>L</kbd> 잠금, <kbd>A</kbd> 알아서 놓기, <kbd>Space</kbd> 다시 굴리기, <kbd>Enter</kbd> 턴 끝, <kbd>M</kbd> 소리</p>
      <p class="keys">표준 게임패드: 이동 키로 선택, A로 누르기, B로 뒤로, Start로 일시정지, X로 다시 굴리기, Y로 턴 끝. 위아래는 주사위·카드·행동 줄을 이동해요.</p>
      <h3>조합</h3><p>어떤 카드와 유물을 함께 가지면 작은 보너스가 켜져요. 켜진 조합은 유물 줄에 보이고, 처음 찾은 조합은 <b>도감</b>에 남아요.</p>
      <h3>오늘의 판, 이번 주 도전, 친구 도전</h3><p>오늘의 판과 이번 주 도전은 모두가 같은 던전을 돌아요. 이번 주 도전에는 그 주만의 규칙이 하나 붙어요. 판이 끝나면 <b>친구에게 도전장 보내기</b>로 링크를 보내 보세요. 받은 사람은 같은 판을 그대로 하고 점수를 견줄 수 있어요.</p>
      <h3>저장</h3><p>진행은 자동으로 저장돼요. 창을 닫았다가 다시 열면 처음 화면에서 <b>이어하기</b>를 누르세요.</p>
      <div class="row2 stay"><button class="btn pri" id="closeHelp">알겠어요</button></div></div>`;
  }

  function helpHtmlEn() {
    return `<div class="sheet help"><h2>How to play</h2>
      <p>Every turn you roll 5 dice. Pick a die, drop it on a card, and the card fires right away. Each card shows which numbers it accepts, and each card works once per turn.</p>
      <h3>Rerolls and locks</h3><p>You get two rerolls every turn. Tap a die you like once more to lock it before you reroll.</p>
      <h3>Chains</h3><p>Follow the die you just placed with <b>the same number</b> or <b>one higher</b> to build a chain. Every chain step adds +1 to the card's effect (up to +4). For example: 3 → 4 → 4 → 5. Dice that keep the chain going glow orange.</p>
      <h3>What the enemy does next</h3><p>The enemy's next move floats above its head. If it's about to attack, block. If it's turtling up, try poison or an attack that ignores block. <b>Seal</b> freezes a few of your dice for the next turn.</p>
      <h3>The adventure map</h3><p>The <b>adventure map</b> on the title screen is one long run through 6 chapters and 48 stages, starting at 1-1. A stage is 1 to 3 fights, and every chapter ends with a boss on stage 8. Your HP, cards, upgrades and relics carry over until you fall, and clearing a stage heals you a little (half after a chapter boss). If you fall, the next run starts again at 1-1, but your stars, best record and unlocked heroes stay. Every 4 stars give +1 max HP, and each chapter boss you beat for the first time adds a card upgrade or a relic to your starting bonus. Each stage has three stars: clear it, finish with at least a third of your HP, and hit that stage's own goal. Your progress is saved, so close the game any time and pick it up later.</p>
      <h3>Dice hands and relic slots</h3><p>On the map, the dice you rolled make a <b>hand</b> the moment you place your first die in a turn (Pair, Full House, Straight…). That turn, every attack hits for (base damage + hand bonus) × multiplier, revealed all at once. Pick a <b>Hand Book</b> from rewards to level a hand up, with no limit. You can carry <b>5 relics</b>; when they're full, swap one out. Get more slots from upgrades.</p>
      <p>The first placement locks the hand for this turn; rerolling remaining dice cannot change it. In new campaigns, the 1-8 guard alternates a 12-block shield and an opening: direct damage before block is ×1.30. Break the shield with Hammer or time your strongest dice for the opening.</p><h3>Legendary hands and special rewards</h3><p>The Big Straight, Four of a Kind and Five Dice are <b>legendary hands</b>. When you roll one, the screen lights up for a moment and every attack that turn ignores the enemy's block. The first time you make a hand, the Codex notes the date. Map rewards sometimes bring a named card (Keen, Sturdy…) or a <b>Shining</b> relic. A named card adds a small extra effect every time you use it.</p>
      <h3>Seasons</h3><p>Spring, summer, autumn and winter follow the calendar, and each season adds one small rule to the map. A map run keeps the rule of the season it started in. Your farthest run in each season stays in the Codex as a badge. You can share map records too, and whoever gets the link can check they're real.</p>
      <h3>Daily and Weekly Challenges and forks</h3><p>Clear a floor to earn a reward and gold. On the next floor you pick one of two doors: Fight, Elite (relic), Shop, Campfire (heal or upgrade) or Mystery. Floors 3, 6 and 9 are elites, and floor 10 is the boss.</p>
      <p class="keys">Keyboard: <kbd>1</kbd>–<kbd>6</kbd> dice, <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd><kbd>T</kbd><kbd>Y</kbd> cards, <kbd>L</kbd> lock, <kbd>A</kbd> place for me, <kbd>Space</kbd> reroll, <kbd>Enter</kbd> end turn, <kbd>M</kbd> sound</p>
      <p class="keys">Standard gamepad: D-pad selects visible controls, A activates, B goes back, Start pauses, X rerolls, Y ends the turn. Up/down changes die, card and action groups; left/right changes the selection. The same controls work with touch or Tab and Enter.</p>
      <h3>Combos</h3><p>Some cards and relics light up a small bonus when you hold them together. Active combos show in your relic row, and every combo you discover is saved in the <b>Codex</b>.</p>
      <h3>Daily run, weekly challenge, friend challenge</h3><p>In the daily run and the weekly challenge, everyone plays the same dungeon. The weekly challenge adds one twist that lasts all week. When a run ends, tap <b>Challenge a friend</b> to send a link. Your friend plays the exact same run and can try to beat your score.</p>
      <h3>Saving</h3><p>Your progress saves by itself. Close the window, come back later and tap <b>Continue</b> on the title screen.</p>
      <div class="row2 stay"><button class="btn pri" id="closeHelp">Got it</button></div></div>`;
  }

  // ---------- effects ----------
  function restart(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function unitPt(id, fy) {
    const st = $('stage'), u = $(id); if (!st || !u) return { x: 0, y: 0 };
    const a = st.getBoundingClientRect(), b = u.getBoundingClientRect();
    const z = a.width / st.offsetWidth || 1; // the page can be enlarged (tablets, big monitors): rects are, the stage's own lengths are not
    return { x: (b.left - a.left + b.width / 2) / z, y: (b.top - a.top + b.height * (fy == null ? 0.45 : fy)) / z };
  }
  function float(id, text, color, size) {
    const box = $('floats'); if (!box) return;
    text = String(text).replace(/\d{5,}(\.\d+)?(e\+?\d+)?/g, m => fmt(+m)); if (EN()) text = I18N.t(text);
    const p = unitPt(id, 0.12);
    const live = [...box.querySelectorAll('[data-actor="' + id + '"]')];
    const f = document.createElement('div');
    f.dataset.actor = id; f.className = 'fl' + (size ? ' ' + size : ''); f.textContent = text; f.style.color = color;
    f.style.setProperty('--dx', '0px'); box.appendChild(f); setTimeout(() => f.remove(), 1100);
    // two words at once stand side by side, the later one toward the middle: they used to land on each other while the first was still rising
    const W = box.clientWidth, w = f.offsetWidth || 44, h = f.offsetHeight || 30, dir = p.x < W / 2 ? 1 : -1, edge = v => Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, v));
    let x = edge(p.x), y = Math.max(76, p.y);
    for (const l of live.map(e => e._at).filter(Boolean).sort((a, b) => (a.x - b.x) * dir)) if (Math.abs(l.y - y) < h && Math.abs(l.x - x) < (l.w + w) / 2 + 4) x = l.x + dir * ((l.w + w) / 2 + 4);
    if ((x - W / 2) * dir > W * .1) { x = edge(p.x); y += h + 4; }
    f._at = { x, y, w }; f.style.left = x + 'px'; f.style.top = y + 'px';
  }
  // Only the most recent actor action owns its pose; terminal poses are independent.
  function anim(id, cls) {
    const u = $(id); if (!u || u.classList.contains('dead')) return;
    u.classList.remove('enter', 'lunge', 'hurt', 'cast');
    restart(u, cls); if (D3) D3.act(id, cls);
  }
  // hit-stop: everything freezes for a moment on a big hit, then the stage pops back; longer for bigger hits
  function hitStop(v) {
    const st = $('stage'), foe = $('foe'); if (!st) return;
    const ms = v >= 25 ? 130 : 80;
    st.classList.add('hitstop'); if (foe) foe.classList.add('flash');
    setTimeout(() => { st.classList.remove('hitstop'); if (foe) foe.classList.remove('flash'); if (!REDUCE && store.shake && !live3()) restart(foe, 'smack'); }, ms);
  }
  function quake(n) { const st = $('stage'); if (!st || REDUCE || !store.shake || live3()) return; st.style.setProperty('--q', Math.min(14, 3 + n * 0.6)); restart(st, 'quake'); }
  function hurtFlash() { const st = $('stage'); if (!st) return; st.classList.add('hurtflash'); setTimeout(() => st.classList.remove('hurtflash'), 220); }
  function impactRing(id) {
    const u = $(id);
    if (!u || REDUCE) return;
    const r = document.createElement('i'); r.className = 'impact-ring';
    r.setAttribute('aria-hidden', 'true'); u.appendChild(r); setTimeout(() => r.remove(), 330);
  }
  function slash(id, color) {
    const u = $(id); if (!u) return;
    const s = document.createElement('div'); s.className = 'slash';
    s.innerHTML = `<svg viewBox="0 0 100 100"><path d="M12 80 Q40 20 92 14" fill="none" stroke="${color || '#fff'}" stroke-width="7" stroke-linecap="round" opacity=".9"/><path d="M18 86 Q50 34 96 26" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    u.appendChild(s); setTimeout(() => s.remove(), 340);
  }
  // A short, local contact mark: it never moves the camera or alters combat timing.
  function contactCut(id, heavy) {
    const u = $(id); if (!u || REDUCE) return;
    u.querySelectorAll('.contact-cut').forEach(e => e.remove());
    const mark = document.createElement('i');
    mark.className = 'contact-cut' + (heavy ? ' heavy' : '');
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = '<b></b><b></b><b></b>';
    u.appendChild(mark); setTimeout(() => mark.remove(), 280);
  }
  function banner(t1, t2, red) {
    const b = $('banner'); if (!b) return;
    b.className = 'banner' + (red ? ' red' : '');
    b.innerHTML = `<div class="bx"><div class="t1">${esc(t1)}</div>${t2 ? `<div class="t2">${esc(t2)}</div>` : ''}</div>`;
    setTimeout(() => { if (b.firstChild) b.innerHTML = ''; }, 1650);
  }
  // round 11: a legendary hand gets its own moment: the stage dims, the hand's name glows, and the turn's rule shows.
  // Light and text only: no camera move, no shake. Fast mode shortens it (the timers run at SPD).
  function legendMoment(id, first) {
    const st = $('stage'); if (!st || !DD.HANDS[id]) return;
    const old = st.querySelector('.legend'); if (old) old.remove();
    const d = document.createElement('div'); d.className = 'legend'; d.setAttribute('role', 'status');
    d.innerHTML = `<div class="lgx"><div class="lg0">전설의 족보</div><div class="lg1">${esc(DD.HANDS[id].name)}</div><div class="lg2">이번 턴 공격이 방어를 무시해요</div>${first ? `<div class="lg3">처음 만든 족보예요! 도감에 날짜를 남겼어요.</div>` : ''}</div>`;
    st.appendChild(d); SFX.legend(); buzz([20, 60, 20]);
    burst('hero', ['#ffd36b', '#fff1b0', '#ffb347'], 36, { up: true, speed: 4, grav: -0.02, life: 70 });
    setTimeout(() => d.remove(), (REDUCE ? 900 : 1500) * SPD());
  }
  // round 12: praise for a well-played moment. Text and a soft sound only: no shake, no camera move, no zoom.
  // The same praise shows at most once every few seconds, and the settings can turn it off.
  const praiseAt = {};
  function praise(t1, t2) {
    const st = $('stage'); if (!st || !store.praise) return;
    const now = Date.now(); if (praiseAt[t1] && now - praiseAt[t1] < 4000) return; praiseAt[t1] = now;
    const old = st.querySelector('.praise'); if (old) old.remove();
    const d = document.createElement('div'); d.className = 'praise'; d.setAttribute('role', 'status');
    d.innerHTML = `<b>${esc(t1)}</b>${t2 ? `<small>${esc(t2)}</small>` : ''}`;
    st.appendChild(d); SFX.praise();
    setTimeout(() => d.remove(), 1500 * SPD());
  }
  // ---------- golden die (round 13) ----------
  // In about one fight of every two or three, a golden die drifts slowly across the stage once. One tap gives a small
  // gift for this turn (the engine picks which: double damage or two more rerolls). Letting it pass costs nothing.
  let goldTimer = null, goldTries = 0;
  function goldClear() { clearTimeout(goldTimer); goldTimer = null; const g = $('golddie'); if (g) g.remove(); }
  function goldSchedule() {
    goldClear(); goldTries = 0;
    if (!S || !S.stage || S.stage.gold !== 1) return;
    goldTimer = setTimeout(goldSpawn, (1800 + Math.random() * 2400) * SPD());
  }
  function goldSpawn() {
    goldTimer = null;
    if (!S || !S.stage || S.stage.gold !== 1) return;
    const st = $('stage');
    if (mode !== 'play' || !st || S.phase !== 'turn' || help || menu || coach >= 0 || busy() || document.hidden) { if (++goldTries < 60) goldTimer = setTimeout(goldSpawn, 1000); return; }
    const g = document.createElement('button'); g.id = 'golddie'; g.className = 'golddie'; g.type = 'button'; g.setAttribute('aria-label', '황금 주사위');
    g.innerHTML = `<span class="gdf">${faceHtml(6)}</span>`;
    g.addEventListener('click', goldClick);
    g.addEventListener('animationend', e => { if (e.target === g) g.remove(); });
    // it floats over the fighters' heads, smaller in a low picture, and is gone before it reaches the foe's plan
    g.style.scale = Math.max(.7, Math.min(1, st.clientHeight * .34 / 66)).toFixed(2);
    st.appendChild(g); SFX.gold();
  }
  function goldClick(e) {
    if (e) e.stopPropagation();
    const g = $('golddie'); if (!g || g.classList.contains('got')) return;
    if (mode !== 'play' || !S || !S.stage || !DD.goldTap(S)) { g.remove(); return; }
    drain(S);
    g.style.left = g.offsetLeft + 'px'; g.style.opacity = getComputedStyle(g).opacity; g.classList.add('got'); setTimeout(() => g.remove(), 600);
    const st = $('stage');
    if (st) {
      st.querySelectorAll('.praise').forEach(x => x.remove());
      const d = document.createElement('div'); d.className = 'praise goldfx'; d.setAttribute('role', 'status');
      d.innerHTML = `<b>황금 주사위!</b><small>${S.stage.gk === 'roll' ? '이번 턴 다시 굴리기 +2' : '이번 턴 피해 ×2'}</small>`;
      st.appendChild(d); setTimeout(() => d.remove(), 1900 * SPD());
    }
    SFX.goldGet(); updateButtons(); updateDice(false); updateCards();
  }
  // a new record in the middle of a run: the moment the run passes the old best stage, a flag goes up on the stage
  function recordMoment(old) {
    const st = $('stage'); if (!st) return;
    st.querySelectorAll('.recfx,.praise').forEach(x => x.remove()); // the record takes the praise's place
    const d = document.createElement('div'); d.className = 'recfx'; d.setAttribute('role', 'status');
    d.innerHTML = `${FLAG_IC}<div><b>신기록!</b><small>지난 최고 ${esc(old)}${josa2(old)} 넘었어요</small></div>`;
    st.appendChild(d); SFX.record(); buzz([15, 40, 15]);
    if (!REDUCE) burst('hero', ['#ffd36b', '#fff1b0', '#7fe0ff'], 28, { up: true, speed: 4, grav: -0.02 });
    setTimeout(() => d.remove(), (REDUCE ? 1100 : 1800) * SPD());
  }
  function burst(id, color, n, opt) { const p = unitPt(id, opt && opt.fy); fx.burst(p.x, p.y, color, Math.min(60, n), opt); } // the number grows, the sparks don't

  // particle layer
  const fx = (() => {
    let cv = null, ctx = null, host = null, parts = [], raf = 0, ambient = 0, w = 0, h = 0, dpr = 1, embers = '#ffb347', last = 0;
    const EMB = { 1: '#ffc26a', 2: '#a8b8ff', 3: '#ff7a2f', 4: '#ffd36b' };
    function size() { if (!cv || !host) return; dpr = Math.min(2, window.devicePixelRatio || 1); w = host.clientWidth; h = host.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx && ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function attach(el, amb) {
      clear(); if (HEADLESS || !el) return;
      cv = document.createElement('canvas'); cv.id = 'fx'; el.appendChild(cv); host = el;
      ctx = cv.getContext && cv.getContext('2d'); if (!ctx) { cv = null; return; }
      size(); ambient = REDUCE ? 0 : (amb ? 0.55 : 0.3); loop();
    }
    function clear() { parts = []; if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; if (cv) cv.remove(); cv = null; ctx = null; host = null; }
    function burst(x, y, color, n, o) {
      if (!ctx || REDUCE) return; o = o || {};
      for (let i = 0; i < n; i++) {
        const a = o.up ? rnd(-Math.PI * 0.85, -Math.PI * 0.15) : rnd(0, Math.PI * 2), sp = rnd(1, o.speed || 5);
        parts.push({ x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.lift || 0), g: o.grav == null ? 0.18 : o.grav, life: 0, max: rnd(24, o.life || 46), s: rnd(1.5, o.size || 4), c: Array.isArray(color) ? color[i % color.length] : color, sq: !!o.sq });
      }
      if (!raf) loop();
    }
    // particles move per 60 Hz frame of real time (dt = 1 at 60 Hz), so a 120/144/165 Hz screen looks the same
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (!ctx) return;
      const t = typeof now === 'number' ? now : (window.performance ? performance.now() : Date.now());
      const dt = last ? Math.min(3, Math.max(0.2, (t - last) / (1000 / 60))) : 1; last = t;
      if (host && (host.clientWidth !== w || host.clientHeight !== h)) size();
      if (ambient && Math.random() < ambient * Math.min(1, dt)) { const e = EMB[zoneOf(S ? S.floor : 1)]; parts.push({ x: rnd(0, w), y: h + 4, vx: rnd(-0.3, 0.3), vy: rnd(-0.6, -1.4), g: -0.002, life: 0, max: rnd(120, 220), s: rnd(0.8, 2.2), c: e, amb: 1 }); }
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      parts = parts.filter(p => {
        p.life += dt; p.vy += p.g * dt; p.x += (p.vx + (p.amb ? Math.sin(p.life / 14) * 0.3 : 0)) * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.985, dt);
        const k = 1 - p.life / p.max; if (k <= 0) return false;
        ctx.globalAlpha = p.amb ? k * 0.7 * (0.6 + Math.random() * 0.4) : k;
        ctx.fillStyle = p.c;
        if (p.sq) ctx.fillRect(p.x, p.y, p.s * 1.6, p.s * 1.6);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (p.amb ? 1 : k + 0.3), 0, Math.PI * 2); ctx.fill(); }
        return true;
      });
      ctx.globalAlpha = 1;
      if (!parts.length && !ambient) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    }
    return { attach, clear, burst };
  })();

  // ---------- event playback ----------
  // Plays the engine's events with timing. V (the stage's view) is updated step by step; returns the total time.
  function play(evs, t0) {
    let taken = 0, guarded = 0;
    let t = t0 || 0, lunged = false, enemyPhase = false, exact = false, praised = false;
    const stage = () => updateStage();
    const startEnemy = () => { if (enemyPhase) return; enemyPhase = true; at(t, () => { battlePhase = 'enemy'; updateBattleCue(); V.e.block = 0; restart($('intent'), 'fire'); stage(); }); t += 160; };
    for (const e of evs) {
      switch (e.type) {
        case 'place':
          if (e.chain > 0) { const n = e.chain; at(t, () => { SFX.chain(n); float('hero', `연계 ${n}${n >= 4 ? '!' : ''}`, n >= 4 ? '#ffd36b' : '#ffb347', n >= 3 ? '' : 'sm'); if (n >= 3) burst('hero', ['#ffb347', '#ffd36b'], 8 + n * 3, { up: true, speed: 3 + n * 0.5, grav: 0.05 }); }); }
          break;
        case 'hit': {
          if (!lunged) { lunged = true; at(t, () => { anim('hero', 'lunge'); SFX.swing(); }); t += 130; }
          const v = e.v, blocked = e.raw - e.v;
          if (e.exact) exact = true;
          if (e.calc) t = scoreShow(e.calc, e.raw, t);
          at(t, () => {
            V.e.hp = Math.max(0, V.e.hp - v); V.e.block = Math.max(0, V.e.block - blocked);
            stage(); combatCue(v ? `가한 피해 ${fmt(v)}` : '', blocked ? `적이 막은 피해 ${fmt(blocked)}` : '');
            if (v > 0) { anim('foe', 'hurt'); slash('foe', v >= 15 ? '#ffd36b' : '#ffffff'); contactCut('foe', v >= 15); }
            if (blocked > 0) { impactRing('foe'); if (v === 0) SFX.block(); }
            if (v > 0) { float('foe', '-' + v, v >= 15 ? '#ffd36b' : '#ff7b6b', v >= 15 ? 'big' : ''); burst('foe', ['#fff', '#ffcf8a', '#ff6a4a'], Math.min(40, 8 + v), { speed: v >= 15 ? 8 : 6 }); SFX.hit(v >= 15); if (v >= 12) quake(v * 0.45); buzz(v >= 15 ? [18, 30, 28] : 12); if (v >= 15) hitStop(v); if (v >= 22) float('foe', '강타!', '#fff1b0', 'sm'); }
            if (blocked > 0) { float('foe', blocked >= e.raw ? '막힘' : '방어 −' + blocked, '#8fd4ff', 'sm'); burst('foe', '#8fd4ff', 8, { speed: 4, sq: true }); }
          });
          t += 170 + (v >= 15 ? (v >= 25 ? 150 : 100) : 0); break;
        }
        case 'spikes': at(t, () => { V.p.hp -= e.v; stage(); float('hero', '-' + e.v, '#9fe6ff', 'sm'); }); t += 60; break;
        case 'break': at(t, () => { V.e.block = 0; stage(); float('foe', '방어 파괴', '#ffd36b', 'sm'); burst('foe', '#8fd4ff', 16, { speed: 6, sq: true }); }); t += 140; break;
        case 'block': at(t, () => { V.p.block += e.v; stage(); combatCue(`방어 +${fmt(e.v)}`); impactRing('hero'); float('hero', '+' + e.v, '#6fc4ff'); burst('hero', '#6fc4ff', 10, { up: true, speed: 3, grav: 0.02 }); SFX.block(); }); t += 120; break;
        case 'heal': if (e.v > 0) { at(t, () => { V.p.hp = Math.min(V.p.maxHp, V.p.hp + e.v); stage(); combatCue(`회복 +${fmt(e.v)}`); float('hero', '+' + e.v, '#5ef0a0'); burst('hero', '#5ef0a0', 14, { up: true, speed: 2.5, grav: -0.03 }); SFX.heal(); }); t += 120; } break;
        case 'cleanse': at(t, () => { V.p.poison = 0; stage(); float('hero', '정화', '#c8ff8a', 'sm'); }); t += 80; break;
        case 'poison': at(t, () => { V.e.poison += e.v; stage(); float('foe', '독 +' + e.v, '#b6ff5a', 'sm'); burst('foe', '#9fe23a', 12, { up: true, speed: 2, grav: -0.02 }); }); t += 120; break;
        case 'str': at(t, () => { V.p.str += e.v; stage(); float('hero', '힘 +' + e.v, '#ff9a4a', 'sm'); $('hero') && $('hero').style.setProperty('--cc', '#ff6a3a'); anim('hero', 'cast'); }); t += 120; break;
        case 'charge': at(t, () => { V.p.charge += e.v; stage(); float('hero', '집중 +' + e.v, '#ffd36b', 'sm'); }); t += 100; break;
        case 'dull': at(t, () => { stage(); float('foe', EN() ? 'Attack −20%' : '공격 −20%', '#ffd9a8', 'sm'); }); t += 90; break;
        case 'weak': at(t, () => { V.e.weak += e.v; stage(); float('foe', '약화', '#a8e4ff', 'sm'); burst('foe', ['#dff6ff', '#8fd8ff'], 16, { speed: 3, grav: 0.05, sq: true }); }); t += 120; break;
        case 'reroll+': at(t, () => updateHint(`다시 굴리기 +${e.v}`, true)); break;
        case 'legend': at(t, () => legendMoment(e.id, e.first)); t += REDUCE ? 900 : 1500; break;
        case 'gold': at(t, () => { float('foe', '+' + e.v + ' 골드', '#ffd36b', 'sm'); SFX.coin(); updateTop(); burst('foe', ['#ffd36b', '#fff1b0'], 14, { speed: 4, sq: true }); }); t += 80; break;
        case 'enrage': at(t, () => { V.e.str += e.v; V.e.enraged = true; stage(); banner('분노!', `${V.e.name}의 힘 +${e.v}`, true); quake(8); burst('foe', '#ff3b3b', 30, { speed: 6 }); }); t += 500; break;
        case 'epoison': at(t, () => { V.e.hp = Math.max(0, V.e.hp - e.v); V.e.poison = Math.max(0, V.e.poison - 1); stage(); float('foe', '-' + e.v, '#b6ff5a'); anim('foe', 'hurt'); burst('foe', '#9fe23a', 14, { up: true, speed: 2.5, grav: -0.02 }); }); t += 380; break;
        case 'hurt': {
          startEnemy();
          if (!lunged) { lunged = true; at(t, () => { anim('foe', 'lunge'); SFX.swing(); }); t += 170; }
          const v = e.v, b = e.blocked;
          at(t, () => {
            taken += Math.min(v, V.p.hp); guarded += b;
            V.p.hp = Math.max(0, V.p.hp - v); V.p.block = Math.max(0, V.p.block - b); stage();
            combatCue(taken ? `받은 피해 ${fmt(taken)}` : '', guarded ? `막은 피해 ${fmt(guarded)}` : '');
            if (v > 0) { slash('hero', '#ff6a5a'); contactCut('hero', false); }
            if (b > 0) impactRing('hero');
            if (v > 0) { anim('hero', 'hurt'); float('hero', '-' + v, '#ff5f6d', v >= 12 ? 'big' : ''); quake(v); hurtFlash(); burst('hero', ['#ff4a4a', '#ff9a7a'], Math.min(40, 10 + v), { speed: 5 }); SFX.hurt(); buzz(30); }
            else { float('hero', '막음', '#8fd4ff'); burst('hero', '#8fd4ff', 12, { speed: 4, sq: true }); SFX.block(); }
          });
          t += 240; break;
        }
        case 'thorns': at(t, () => { V.e.hp = Math.max(0, V.e.hp - e.v); stage(); float('foe', '반격 −' + e.v, '#ffb86b', 'sm'); }); t += 90; break;
        case 'eblock': startEnemy(); at(t, () => { V.e.block += e.v; stage(); $('foe') && $('foe').style.setProperty('--cc', '#4db3ff'); anim('foe', 'cast'); float('foe', '방어 +' + e.v, '#6fc4ff', 'sm'); SFX.block(); }); t += 300; break;
        case 'ebuff': startEnemy(); at(t, () => { V.e.str += e.v; stage(); $('foe') && $('foe').style.setProperty('--cc', '#ff5a3a'); anim('foe', 'cast'); float('foe', '힘 +' + e.v, '#ff9a4a', 'sm'); burst('foe', '#ff5a3a', 18, { up: true, speed: 3, grav: -0.03 }); }); t += 320; break;
        case 'eheal': startEnemy(); if (e.v > 0) { at(t, () => { V.e.hp = Math.min(V.e.maxHp, V.e.hp + e.v); stage(); $('foe') && $('foe').style.setProperty('--cc', '#46e08f'); anim('foe', 'cast'); float('foe', '+' + e.v, '#5ef0a0'); burst('foe', '#5ef0a0', 14, { up: true, speed: 2.5, grav: -0.03 }); }); t += 300; } break;
        case 'epoisonp': startEnemy(); at(t, () => { anim('foe', 'lunge'); }); t += 180; at(t, () => { V.p.poison += e.v; stage(); float('hero', '독 +' + e.v, '#b6ff5a', 'sm'); burst('hero', '#9fe23a', 18, { speed: 3 }); }); t += 200; break;
        case 'seal': startEnemy(); at(t, () => { V.p.sealNext += e.v; stage(); $('foe') && $('foe').style.setProperty('--cc', '#9fdcff'); anim('foe', 'cast'); float('hero', '봉인 ' + e.v, '#bfeaff', 'sm'); burst('hero', ['#e9fbff', '#9fdcff'], 20, { speed: 3, grav: 0.04, sq: true }); SFX.seal(); }); t += 340; break;
        case 'ppoison': at(t, () => { V.p.hp = Math.max(0, V.p.hp - e.v); V.p.poison = Math.max(0, V.p.poison - 1); stage(); float('hero', '-' + e.v, '#b6ff5a'); anim('hero', 'hurt'); }); t += 340; break;
        case 'revive': at(t, () => { V.p.hp = e.v; stage(); banner(e.second ? '다시 일어났어요' : '불사조의 깃털', `체력 ${e.v}로 다시 일어났어요`); $('hero') && $('hero').classList.remove('dead'); burst('hero', ['#ffd36b', '#ff7a2f'], 40, { up: true, speed: 4 }); }); t += 900; break;
        case 'charm': at(t, () => float('hero', '봉인 막음', '#ffd36b', 'sm')); break;
        case 'kill': {
          const boss = V.e && V.e.boss;
          at(t, () => { V.e.hp = 0; stage(); hitStop(30); $('foe').classList.add('dead'); SFX.kill(); quake(10); burst('foe', ['#fff', '#ffd36b', '#ff7a2f', '#c99cff'], 60, { speed: 7 }); $('floats').querySelectorAll('.fl').forEach(f => f.classList.add('off')); banner(boss ? '군주 격파!' : '처치!', V.e.name); $('intentW').innerHTML = ''; lastIntentKey = ''; });
          // round 12: praise a finish that lands on exactly the HP left, and a fight won without losing any HP
          praised = !!(exact || e.flawless) && store.praise;
          if (exact || e.flawless) { const ex = exact, fl = e.flawless; at(t + 260, () => ex ? praise('딱 맞췄다!', fl ? '무피해!' : '남은 체력에 딱 맞는 마무리') : praise('무피해!', '체력을 하나도 안 잃었어요')); }
          exact = false; t += 950; break;
        }
        case 'stageClear': if (e.rec) { const old = e.rec; if (praised) t += 600; at(t, () => recordMoment(old)); t += REDUCE ? 700 : 1200; } break;
        case 'lost': at(t, () => { $('hero') && $('hero').classList.add('dead'); SFX.lose(); }); t += 1200; break;
        case 'won': at(t, () => { SFX.win(); burst('hero', ['#ffd36b', '#fff1b0', '#ff9a4a'], 80, { up: true, speed: 8 }); }); t += 900; break;
        case 'roll': {
          const tt = t;
          at(tt, () => { battleTurn = S.turn; battlePhase = 'player'; V = snap(); updateTop(); updateStage(); updateDice(true); updateCards(); updateHint(); SFX.roll(); });
          at(tt + 380, () => updateButtons());
          t += 380; break;
        }
      }
    }
    return t;
  }
  function settle(t) {
    // after a sequence ends: sync the view to the engine and switch screens if the phase changed
    hold(t + 40);
    at(t, () => {
      const m = modeOf();
      if (m !== 'play') inFight = false;
      if (m === 'over') return S.phase === 'lost' && ADS.h5 && DD.canRevive(S) && (!ADS.reviveOk || ADS.reviveOk(S)) ? offerRevive() : adThen(S.phase === 'lost' ? 'death' : 'result', S.stage ? 'map' : 'floor' + S.floor, endRun);
      if (m !== 'play') { coachEnd(true); mode = m; picker = null; updateTop(); renderOverlay(); if (m === 'reward') SFX.win(); return; }
      V = snap(); updateStage(); updateButtons(); updateHint();
    });
  }

  // ---------- flow ----------
  // kind: 'free' (or false), 'daily' (or true), 'weekly', or 'challenge' with { ver, spec, score } from a friend's link.
  // Every run can be rebuilt from its spec, so every finished run gets a share code that a friend can replay and beat.
  function startRun(kind, ch) {
    if (kind === true) kind = 'daily'; else if (!kind || kind === 'free') kind = 'stage';
    const existing = checkpoints.find(kind);
    if (existing) {
      const previous = existing.state.challenge;
      if (kind !== 'challenge' || ch && previous && previous.ver === ch.ver && previous.spec === ch.spec && previous.score === ch.score)
        return resumeCheckpoint(existing);
      return checkpointBlocked();
    }
    let s = null;
    if (kind === 'daily') s = DD.newDaily(DD.dayKey(), 2);
    else if (kind === 'weekly') s = DD.newWeekly(DD.weekKey());
    else if (kind === 'challenge') { s = ch && DD.runFor(ch.ver, ch.spec); if (s) s.challenge = { ver: ch.ver, spec: ch.spec, score: ch.score }; }
    else if (kind === 'stage') {
      s = DD.newChain({ hero: store.hero, seed: (Math.random() * 4294967296) >>> 0, unlocked: unlockedCards(), bonus: runBonus(), up: store.upg, lv: heroLv(store.hero).lv, season: DD.seasonOf().key, first: !store.chainRuns && !store.runs, balance: 3, tactics: 1, routes: 1, vigor: 2, wall: 1 });
      Object.assign(s.stage, { best0: store.chainBest, heroes0: Object.keys(DD.HEROES).filter(unlocked), nw: 0 });
    }
    else s = DD.newRun((Math.random() * 4294967296) >>> 0, { asc: store.asc, daily: false, hero: store.hero, unlocked: unlockedCards() });
    if (!s) return;
    const owner = checkpoints.start(kind);
    if (!owner) return checkpointBlocked();
    clearTimers(); hideOv(); help = false; menu = false; codexOpen = false; weekOpen = false; upgOpen = false; stageMap = null; lastEnd = null; stageNote = null;
    S = s; checkpointOwner = owner;
    synQuiet = true; drain(S); synQuiet = false;
    sel = -1; picker = null;
    if (S.stage) store.chainRuns++; else store.runs++; // map runs do not count as 10-floor runs
    save();
    if (S.phase === 'boon') { mode = 'boon'; SFX.door(); return renderOverlay(); }
    beginFights();
  }
  function beginFights() {
    mode = 'play'; hideOv();
    V = snap();
    buildPlay();
    enterCombat();
    if (!store.tut && !S.daily && !S.weekly && !S.challenge) at(900, () => coachGo(S && S.dice.some(d => d.used) ? 2 : sel >= 0 ? 1 : 0));
  }
  function pickBoon(i) {
    if (mode !== 'boon' || !DD.chooseBoon(S, i)) return;
    const evs = drain(S); if (evs.some(e => e.type === 'relic')) SFX.win(); else SFX.heal();
    beginFights();
  }
  function checkpointBlocked() {
    if (mode === 'play') return;
    clearTimers(); hideOv(); help = false; menu = false; weekOpen = false; stageMap = null;
    S = null; mode = 'title'; checkpointOwner = null; buildTitle();
    const notice = document.createElement('p');
    notice.id = 'checkpointNotice'; notice.className = 'checkpoint-warning'; notice.setAttribute('role', 'status'); notice.tabIndex = -1;
    notice.textContent = EN() ? 'Your save is still here. Choose another mode or restore a backup in Settings.' : '저장 기록은 그대로 있어요. 다른 모드를 고르거나 설정에서 백업을 불러오세요.';
    $('playBtn').insertAdjacentElement('afterend', notice); notice.focus();
  }
  function resumeRun(map) {
    const entry = checkpoints.find(map === true || !map || map === 'free' ? 'stage' : map);
    if (!entry) return buildTitle();
    return resumeCheckpoint(entry);
  }
  function resumeCheckpoint(entry) {
    clearTimers(); hideOv(); help = false; menu = false; weekOpen = false; lastEnd = null; stageMap = null; stageNote = null;
    S = entry.state; checkpointOwner = entry; sel = -1; picker = null; mode = modeOf();
    if (mode === 'boon') return renderOverlay();
    V = snap();
    buildPlay();
    if (mode === 'play') { inFight = true; updateStage('enter'); goldSchedule(); banner('이어하기', `${!S.stage ? S.floor + '층' : DD.stageAt(S.stage.id).tower ? DD.stageName(S.stage.id) : S.stage.id + ' 스테이지'} · ${S.e.name}`); }
    else { const f = $('foe'); if (f) f.style.visibility = 'hidden'; const ip = $('intentW'); if (ip) ip.innerHTML = ''; renderOverlay(); }
  }
  function enterCombat() {
    inFight = true;
    resetBattleCue();
    V = snap();
    updateTop(); updateRelics(true);
    $('hero') && $('hero').classList.remove('dead');
    $('foe') && ($('foe').style.visibility = '');
    updateStage('enter');
    buildDice(); updateDice(true); updateCards(); updateHint(); updateButtons();
    const e = S.e;
    at(80, () => { SFX.roll(); if (e.boss) { SFX.door(); quake(10); } });
    goldSchedule();
    if (S.stage) {
      const D = DD.stageAt(S.stage.id), nf = D.fights.length, last = stageBoss();
      return banner(last ? '보스 등장' : e.elite ? '정예 등장' : DD.stageName(D.id) + (nf > 1 ? ` · ${S.stage.i + 1}/${nf}` : ''), last || e.elite ? e.name : `${DD.chapterAt(D.ch).name} · ${e.name}`, last || e.elite);
    }
    banner(e.boss ? '최종 보스' : e.elite ? '정예 등장' : `${S.floor}층`, e.boss || e.elite ? e.name : `${DD.ZONES[S.floor]} · ${e.name}`, e.boss || e.elite);
  }
  // let an ad (if any is due) run first, holding input meanwhile; done() always runs once
  function adThen(kind, name, done) {
    inFight = false;
    if (!window.GameAds || !ADS.h5) return done();
    adWait = true; let ran = false;
    GameAds.breakAt(kind, name, () => { if (ran) return; ran = true; adWait = false; done(); });
  }
  function afterRoom() {
    inFight = false;
    drain(S);
    const m = modeOf();
    sel = -1; picker = null;
    if (m === 'play') {
      mode = 'play'; hideOv();
      // a short break only between floors (10-floor run, from floor 3) or between stages (map run), never inside a fight
      const between = S.stage ? S.stage.i === 0 && S.stage.done.length > 0 : S.floor >= 3;
      if (ADS.h5 && between) { const f = S.stage ? S.stage.id : S.floor; return adThen('next', S.stage ? 'stage' : 'floor' + f, () => { if (S && (S.stage ? S.stage.id : S.floor) === f && mode === 'play') enterCombat(); }); }
      enterCombat();
    } else { mode = m; updateTop(); updateRelics(true); if (m === 'map') SFX.door(); renderOverlay(); }
  }
  // second wind after a rewarded ad (only when Google game ads are turned on)
  let revive = { state: 'loading' }, cancelRevive = () => {};
  function offerRevive() {
    mode = 'revive'; revive = { state: 'loading' }; renderOverlay();
    const set = (state, show) => { if (mode !== 'revive') return; revive = { state, show }; renderOverlay(); };
    cancelRevive = ADS.reward('revive', { ready: show => set('ready', show), viewed: doRevive, dismissed: () => set('dismissed'), none: () => set('none') });
  }
  function doRevive() {
    if (mode !== 'revive' || !DD.revive(S)) return;
    cancelRevive(); hideOv(); mode = 'play'; sel = -1; inFight = true;
    const t = play(drain(S), 0); hold(t + 60);
    at(t, () => { V = snap(); updateTop(); updateStage(); updateDice(false); updateCards(); updateButtons(); updateHint(); });
    if (S.phase !== 'turn') settle(t + 200);
  }
  function endRun() {
    if (S.stage) return endStage();
    cancelRevive();
    const won = S.phase === 'won';
    clearRun(); coachEnd(false);
    const before = Object.keys(DD.HEROES).filter(unlocked);
    const score = DD.score(S), prevBest = store.bestScore;
    lastEnd = { score, newBest: score > store.bestScore };
    if (CGM && (won || lastEnd.newBest)) cgHappy(); // CrazyGames happytime: a clear or a new best only
    store.bestScore = Math.max(store.bestScore, score);
    store.heroBest[S.hero] = Math.max(store.heroBest[S.hero] || 0, won ? 10 : S.floor);
    store.best = Math.max(store.best, won ? 10 : S.floor);
    if (won) store.wins++;
    if (won && !S.daily && !S.weekly && !S.challenge) store.ascMax = Math.max(store.ascMax, Math.min(10, S.asc + 1));
    store.heroScore[S.hero] = Math.max(store.heroScore[S.hero] || 0, score);
    lastEnd.code = DD.shareCode(S);
    // a friend's challenge counts as today's run or this week's run only when it is today's or this week's
    if (S.daily && (!S.challenge || S.dayKey === DD.dayKey())) {
      const k = S.dayKey ? fmtDay(S.dayKey) : todayKey(); const prev = store.daily[k] || { floor: 0, won: false };
      const rec = Object.assign({}, prev, { floor: Math.max(prev.floor, won ? 10 : S.floor), won: !!prev.won || won });
      if (score > (prev.s || 0)) { rec.s = score; if (lastEnd.code) rec.c = lastEnd.code; else delete rec.c; lastEnd.newDayBest = !!prev.s; }
      store.daily[k] = rec; lastEnd.dayBest = rec.s || score;
      SV.trimDaily(store);
    }
    if (S.weekly && (!S.challenge || S.weekKey === DD.weekKey())) {
      const k = S.weekKey, prev = store.weekly[k] || { floor: 0, won: false };
      const rec = Object.assign({}, prev, { floor: Math.max(prev.floor, won ? 10 : S.floor), won: !!prev.won || won });
      if (score > (prev.s || 0)) { rec.s = score; if (lastEnd.code) rec.c = lastEnd.code; else delete rec.c; lastEnd.newWeekBest = !!prev.s; }
      store.weekly[k] = rec; lastEnd.weekBest = rec.s || score;
      SV.trimDaily(store);
    }
    askPersist();
    lastEnd.unlocks = Object.keys(DD.HEROES).filter(id => unlocked(id) && !before.includes(id));
    lastEnd.ach = checkAch(S);
    lastEnd.near = nearMiss(won, score, prevBest);
    lastEnd.goal = nextGoal();
    save();
    mode = 'over'; renderOverlay();
  }
  // instant restart: the same kind of run again (a friend's challenge replays the same run)
  function again() {
    if (!S) return;
    if (S.challenge) return startRun('challenge', S.challenge);
    if (S.stage) return startRun('stage');
    return startRun(S.weekly ? 'weekly' : S.daily ? 'daily' : 'free');
  }
  function syncCoachSelection() {
    if (coach === 1 && sel < 0) coachGo(0);
    else if (coach === 0 && sel >= 0) coachGo(1);
  }
  function selectDie(i) {
    if (mode !== 'play' || busy()) return;
    const d = S.dice[i]; if (!d || d.used) return;
    if (d.seal) { SFX.bad(); restart($('dice').children[i], 'nope'); updateHint('봉인된 주사위는 이번 턴에 쓸 수 없어요.', true); return; }
    if (sel === i) { DD.toggleLock(S, i); persist(); sel = -1; SFX.place(); }
    else sel = i;
    updateDice(false); updateCards(); updateButtons(); updateHint();
    syncCoachSelection();
  }
  function flyDie(fromEl, toEl, v) {
    if (!fromEl || !toEl || HEADLESS || REDUCE || !document.body.animate) return;
    const a = fromEl.getBoundingClientRect();
    const f = document.createElement('div'); f.className = 'flyer'; f.setAttribute('aria-hidden', 'true'); f.innerHTML = miniHtml(v);
    f.style.left = (a.left + a.width / 2 - 20) + 'px'; f.style.top = (a.top + a.height / 2 - 20) + 'px';
    document.body.appendChild(f);
    // compact hands (five or more cards, short screens) hide the card's picture: a hidden box reads as 0,0 and sent the die to the corner of the screen
    const ci = toEl.querySelector('.ci'), c = (ci && ci.getClientRects().length ? ci : toEl).getBoundingClientRect();
    const dx = c.left + c.width / 2 - (a.left + a.width / 2), dy = c.top + c.height / 2 - (a.top + a.height / 2);
    f.animate([{ transform: 'translate(0,0) scale(1) rotate(0)' }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 30}px) scale(1.15) rotate(180deg)`, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.5) rotate(360deg)`, opacity: 0.2 }], { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)' }).onfinish = () => f.remove();
  }
  function placeOn(ci) {
    if (mode !== 'play' || sel < 0 || busy()) return;
    const di = sel;
    const dieEl = $('dice') && $('dice').children[di], cardEl = document.querySelector(`[data-card="${ci}"]`);
    const v0 = S.dice[di].v;
    if (DD.place(S, di, ci)) {
      SFX.place(); buzz(10); flyDie(dieEl, cardEl, v0);
      sel = -1;
      if (coach === 1) at(500, () => coachGo(2));
      else if (coach === 3) coachGo(4);
      const evs = drain(S);
      updateDice(false); updateCards(); updateButtons(); updateHint();
      const nc = document.querySelector(`[data-card="${ci}"]`); if (nc) { nc.classList.remove('used'); restart(nc, 'fire'); setTimeout(() => nc.classList.toggle('used', !!(S.cards[ci] && S.cards[ci].used)), 420); }
      const t = play(evs, HEADLESS ? 0 : 200);
      if (S.phase !== 'turn') settle(t + 150);
      else at(t, () => { if (S.phase === 'turn' && !timers.length) { V = snap(); updateStage(); } });
    } else { SFX.bad(); restart(cardEl, 'nope'); }
  }
  // "Place the rest for me": the remaining dice go down one by one in the order DD.suggest finds, each an ordinary
  // placement. It never rerolls and never ends the turn by itself; any press or key stops it. End turn is the exception:
  // pressed while the dice are still going down, it lets them finish (a little faster) and ends the turn right after,
  // where it used to cut the row short and throw the unplaced dice away.
  let autoOn = false, autoT = 0, autoEnd = false;
  function autoStop() { clearTimeout(autoT); autoEnd = false; if (!autoOn) return; autoOn = false; if (mode === 'play' && $('autoPlace')) updateButtons(); }
  function autoStep() {
    const next = autoOn && mode === 'play' && S && S.phase === 'turn' && !busy() && !ov.classList.contains('on') ? DD.suggest(S) : null;
    if (!next) { const end = autoEnd; autoStop(); if (end) doEnd(); return; }
    sel = next.di; updateDice(false); placeOn(next.ci);
    if (S.phase !== 'turn') return autoStop();
    autoT = setTimeout(autoStep, HEADLESS ? 0 : (autoEnd ? 180 : REDUCE ? 260 : 520) * SPD());
  }
  function autoPlace() {
    if (autoOn) return autoStop();
    if (mode !== 'play' || busy() || S.phase !== 'turn') return;
    if (!DD.suggest(S)) return updateHint('지금 놓으면 좋은 주사위가 없어요.', true);
    sel = -1; autoOn = true; autoStep();
  }
  function doReroll() {
    if (mode !== 'play' || busy()) return;
    const spin = S.dice.map(d => !d.used && !d.lock && !d.seal);
    if (DD.reroll(S)) { sel = -1; drain(S); SFX.roll(spin.filter(Boolean).length); updateDice(spin); updateCards(); updateButtons(); updateHint(); syncCoachSelection(); }
  }
  function doEnd() {
    if (mode !== 'play' || busy() || S.phase !== 'turn') return;
    if (autoOn && !DD.suggest(S)) autoStop();   // the last die is down already: end right away
    if (autoOn) { if (!autoEnd) { autoEnd = true; clearTimeout(autoT); autoT = setTimeout(autoStep, HEADLESS ? 0 : 120); updateHint(); } return; }
    sel = -1; syncCoachSelection();
    DD.endTurn(S);
    if (coach >= 0 && coach < 3) coachGo(3);
    battlePhase = 'ending'; lastBattleCue = [];
    const evs = drain(S);
    hold(10000);   // before the buttons: while the enemy acts none of them may look pressable
    updateButtons();
    const t = play(evs, 0);
    busyUntil = 0; hold(t + 60);
    if (S.phase !== 'turn') settle(t + 200);
    else at(t + 80, () => updateButtons());
  }
  function pickReward(i) {
    if (mode !== 'reward') return;
    const o = S.rewards[i]; if (!o || (o.kind === 'heal' && S.p.hp >= S.p.maxHp)) return;
    if (o.kind === 'card' && S.cards.length >= DD.MAX_SLOTS) { picker = { kind: 'replace', i, from: 'reward' }; return renderOverlay(); }
    if (o.kind === 'relic' && S.stage && DD.relicsFull(S)) { picker = { kind: 'relic', i }; return renderOverlay(); }
    if (o.kind === 'hand') SFX.discover();
    DD.pickReward(S, i); afterRoom();
  }
  function onPick(ci) {
    const p = picker; if (!p) return;
    if (p.kind === 'replace' && p.from === 'reward') { picker = null; DD.pickReward(S, p.i, ci); return afterRoom(); }
    if (p.kind === 'replace' || p.kind === 'upgrade' || p.kind === 'remove') { picker = null; if (DD.buy(S, p.i, ci)) { drain(S); SFX.coin(); updateTop(); } return renderOverlay(); }
    if (p.kind === 'rest') { picker = null; DD.rest(S, 'upgrade', ci); SFX.heal(); return afterRoom(); }
  }
  function onBuy(i) {
    const it = S.shop.items[i]; if (!it || !DD.canBuy(S, i)) { SFX.bad(); return; }
    if (it.kind === 'heal' && S.p.hp >= S.p.maxHp) return;
    if (it.kind === 'card' && S.cards.length >= DD.MAX_SLOTS) { picker = { kind: 'replace', i, from: 'shop' }; return renderOverlay(); }
    if (it.kind === 'upgrade' || it.kind === 'remove') { picker = { kind: it.kind, i }; return renderOverlay(); }
    if (DD.buy(S, i)) { drain(S); SFX.coin(); updateTop(); updateRelics(true); renderOverlay(); }
  }

  // ---------- first-run coach ----------
  const COACH = [
    { t: '#dice', m: '주사위를 하나 눌러 골라 보세요.' },
    { t: '#cards', m: '빛나는 카드를 누르면 주사위가 놓이고 바로 효과가 나요.' },
    { t: '#intent', m: '화면 위의 표시가 적의 다음 행동이에요. 공격이 보이면 방어 카드를 먼저 쓰세요.', next: true },
    { t: '#dice', m: () => EN() ? 'Place the same face, or one higher, next: the chain makes each card stronger. The hand made by all five dice is a bonus.' : '같은 눈이나 1 큰 눈을 이어 놓으면 연계가 쌓여 카드가 점점 세져요. 주사위 다섯 개로 만든 족보는 보너스예요.', next: true },
    { t: '.die-controls', m: () => EN() ? 'Keep on reroll saves the selected die. Deselect only clears the selection.' : '재굴림 잠금은 눈을 유지해요. 선택 해제는 선택만 풀어요.', next: true, last: true },
  ];
  function coachGo(i) {
    if (mode !== 'play' || !COACH[i]) return coachEnd(i >= COACH.length);
    const began = coach < 0; coach = i; if (began) updateButtons();   // the lesson is about placing dice by hand
    document.querySelectorAll('.coach-t').forEach(e => e.classList.remove('coach-t'));
    const c = COACH[i], tgt = document.querySelector(c.t);
    if (tgt) tgt.classList.add('coach-t');
    let b = $('coach');
    if (!b) {
      const stage = $('stage'); if (!stage) return;
      b = document.createElement('div'); b.id = 'coach'; stage.appendChild(b);
    }
    b.classList.toggle('low', c.t === '#intent');
    b.innerHTML = `<div class="cstep">${i + 1} / ${COACH.length}</div><p role="status">${esc(typeof c.m === 'function' ? c.m() : c.m)}</p><div class="crow"><button id="coachSkip">건너뛰기</button>${c.next ? `<button id="coachNext" class="cn">${c.last ? '알겠어요' : '다음'}</button>` : ''}</div>`;
  }
  function coachEnd(done) {
    if (coach < 0 && !$('coach')) return;
    coach = -1; if (mode === 'play') updateButtons();
    document.querySelectorAll('.coach-t').forEach(e => e.classList.remove('coach-t'));
    const b = $('coach'); if (b) b.remove();
    if (done !== false) { store.tut = true; save(); }
  }

  // ---------- input ----------
  // A die belongs to the primary contact that picked it up, never an auxiliary click or another finger.
  let drag = null;
  function dicePointable() { return mode === 'play' && S && !busy() && !ov.classList.contains('on'); }
  function cancelDiceDrag() {
    const d = drag; drag = null;
    if (!d) return;
    if (d.ghost) d.ghost.remove();
    document.querySelectorAll('.card.hover').forEach(c => c.classList.remove('hover'));
    if (d.moved && S === d.run && S.inp === d.inp && sel === d.i) {
      sel = d.selected;
      updateDice(false); updateCards(); updateHint();
    }
  }
  function ownsDicePointer(ev) { return drag && ev.pointerId === drag.pointerId; }
  function currentDiceDrag() { return drag && dicePointable() && S === drag.run && S.inp === drag.inp && sel === (drag.moved ? drag.i : drag.selected); }
  document.addEventListener('pointerdown', ev => {
    if (drag || ev.button !== 0 || ev.isPrimary === false || !dicePointable()) return;
    const dieEl = ev.target.closest && ev.target.closest('[data-die]');
    if (!dieEl) return;
    const i = +dieEl.dataset.die; if (!S.dice[i] || S.dice[i].used) return;
    drag = { i, pointerId: ev.pointerId, run: S, inp: S.inp, selected: sel, x: ev.clientX, y: ev.clientY, el: dieEl, ghost: null, moved: false };
  });
  window.addEventListener('pointermove', ev => {
    if (!ownsDicePointer(ev)) return;
    if (!currentDiceDrag() || ev.pointerType === 'mouse' && !(ev.buttons & 1)) { cancelDiceDrag(); return; }
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 10 && !busy() && !S.dice[drag.i].seal) {
      drag.moved = true; sel = drag.i; updateDice(false); updateCards();
      const g = drag.el.cloneNode(true); g.classList.add('ghost'); g.classList.remove('sel', 'hop'); document.body.appendChild(g); drag.ghost = g;
    }
    if (drag.ghost) {
      drag.ghost.style.left = (ev.clientX - 26) + 'px'; drag.ghost.style.top = (ev.clientY - 26) + 'px';
      document.querySelectorAll('.card.hover').forEach(c => c.classList.remove('hover'));
      const under = document.elementFromPoint(ev.clientX, ev.clientY); const c = under && under.closest && under.closest('[data-card]'); if (c) c.classList.add('hover');
    }
  });
  window.addEventListener('pointerup', ev => {
    if (!ownsDicePointer(ev)) return;
    if (ev.button !== 0 || !currentDiceDrag()) { cancelDiceDrag(); return; }
    const d = drag; drag = null;
    document.querySelectorAll('.card.hover').forEach(c => c.classList.remove('hover'));
    if (d.ghost) {
      d.ghost.remove();
      const under = document.elementFromPoint(ev.clientX, ev.clientY); const c = under && under.closest && under.closest('[data-card]');
      if (c) placeOn(+c.dataset.card); else { sel = -1; updateDice(false); updateCards(); updateHint(); }
    } else selectDie(d.i);
  });
  window.addEventListener('pointercancel', ev => { if (ownsDicePointer(ev)) cancelDiceDrag(); });
  // A release from the old layout is not a placement on a newly reflowed card.
  window.addEventListener('resize', cancelDiceDrag);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', cancelDiceDrag);
  window.addEventListener('blur', cancelDiceDrag);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelDiceDrag(); });
  document.addEventListener('click', ev => {
    if (pauseActive() && !ov.contains(ev.target)) return;
    const target = ev.target.closest && ev.target;
    if (target && !target.closest('#relicToggle,#relics')) setRelicDrawer(false);
    const tip = ev.target.closest && ev.target.closest('[data-tip]');
    if (tip && mode === 'play') return updateHint(tip.dataset.tip, true);
    const back = ev.target.closest && ev.target.closest('a.gamebox-back');
    if (back && S && mode !== 'title' && mode !== 'over') {
      saveToLobby();
      if (mode !== 'title') ev.preventDefault();
      return;
    }
    const t = ev.target.closest ? ev.target.closest('button') : null; if (!t) return;
    const id = t.id;
    if (!ov.classList.contains('on')) overlayTrigger = t;
    if (id === 'relicToggle') return setRelicDrawer(t.getAttribute('aria-expanded') !== 'true');
    if (id === 'coachSkip') return coachEnd(true);
    if (id === 'coachNext') return coachGo(coach + 1);
    if (id === 'newBtn') return startRun(false);
    if (id === 'mapBtn') return openMap();
    if (id === 'mapClose') { stageMap = null; return renderOverlay(); }
    if (id === 'upgBtn') { upgOpen = true; SFX.door(); return renderOverlay(); }
    if (id === 'upgClose') { upgOpen = false; if (mode === 'title') buildTitle(); return renderOverlay(); }
    if (t.dataset.upg) return buyUpg(t.dataset.upg);
    if (id === 'chPrev' || id === 'chNext') return mapChapter(stageMap.ch + (id === 'chNext' ? 1 : -1));
    if (t.dataset.stage) { if (stageMap) { stageMap.sel = t.dataset.stage; SFX.place(); renderOverlay(); } return; }
    if (id === 'stPlay') return stageMap && (savedMap() ? resumeRun(true) : startRun('stage'));
    if (id === 'stMap') { const ch = DD.stageAt(S.stage.id).ch; clearTimers(); coachEnd(false); hideOv(); mode = 'title'; S = null; buildTitle(); return openMap(ch); }
    if (id === 'contBtn') return resumeRun();
    if (id === 'challengeContinue') return resumeRun('challenge');
    if (id === 'playBtn') return primaryStart();
    if (id === 'dailyBtn') { if (verify) { verify = null; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} } return startRun(true); }
    if (t.dataset.hero) {
      const h = t.dataset.hero, H = DD.HEROES[h];
      if (!unlocked(h)) { SFX.bad(); const hi = $('hinfo'); if (hi) hi.innerHTML = `<b>${esc(H.name)}</b> · ${esc(H.unlock.text)}`; return; }
      store.hero = h; save(); SFX.place(); return buildTitle();
    }
    if (id === 'helpBtn' || id === 'menuHelp') { menu = false; help = true; return renderOverlay(); }
    if (id === 'menuBtn' || id === 'setBtn') { menu = true; quitArm = false; return renderOverlay(); }
    if (id === 'screenMode') return CGM ? undefined : toggleFullScreen();
    if (id === 'saveLobby') return saveToLobby();
    if (id === 'closeMenu') { menu = false; quitArm = false; return renderOverlay(); }
    if (id === 'menuTut') { menu = false; renderOverlay(); return coachGo(0); }
    if (t.dataset.lang) { if (t.dataset.lang !== I18N.lang) { store.lang = t.dataset.lang; save(); try { LS && LS.setItem(BOX_LANG, store.lang); } catch (e) {} I18N.set(store.lang); SFX.place(); if (mode === 'title') buildTitle(); else if (S) render(); } return renderOverlay(); }
    if (id === 'tgSnd' || id === 'tgVib' || id === 'tgFast' || id === 'tgShake' || id === 'tgPraise' || id === 'tgMus') {
      if (id === 'tgMus' && MUSIC) MUSIC.set(!MUSIC.on()); if (id === 'tgPraise') store.praise = !store.praise; if (id === 'tgSnd') store.muted = !store.muted; if (id === 'tgVib') store.vib = !store.vib; if (id === 'tgFast') store.fast = !store.fast; if (id === 'tgShake') store.shake = !store.shake;
      save(); tune(); if (id === 'tgSnd' && !store.muted) SFX.place(); if (id === 'tgVib') buzz(20); if (S && $('muteBtn')) updateTop(); return renderOverlay();
    }
    if (id === 'shareBtn') return doShare(t);
    if (id === 'vClose') return closeVerify();
    if (id === 'bkBtn') { menu = false; backup = { view: 'menu' }; return renderOverlay(); }
    if (id === 'bkClose') { backup = null; menu = true; return renderOverlay(); }
    if (id === 'bkBack') { backup = { view: 'menu' }; return renderOverlay(); }
    if (id === 'bkSave') return bkDownload();
    if (id === 'bkCopy') return bkCopy();
    if (id === 'bkFile') return bkPickFile();
    if (id === 'bkPaste') { backup = { view: 'paste' }; renderOverlay(); const ta = $('bkText'); if (ta) ta.focus(); return; }
    if (id === 'bkRead') { const ta = $('bkText'); return readBackupText(ta ? ta.value : ''); }
    if (id === 'bkApply') return backup && backup.view === 'confirm' ? applyBackup() : undefined;
    if (id === 'reviveBtn') { if (mode === 'revive' && revive.state === 'ready' && revive.show) { const f = revive.show; revive = { state: 'showing' }; renderOverlay(); f(); } return; }
    if (id === 'giveUpBtn') { if (mode === 'revive') { cancelRevive(); endRun(); } return; }
    if (id === 'closeHelp') { help = false; return renderOverlay(); }
    if (id === 'achBtn') { achOpen = true; return renderOverlay(); }
    if (id === 'codexBtn' || id === 'seaChip') { codexOpen = true; renderOverlay(); if (id === 'seaChip') { const h = $('seasonHead'), sh = h && h.closest('.sheet'); if (sh) sh.scrollTop += h.getBoundingClientRect().top - sh.getBoundingClientRect().top - 14; } return; }
    if (id === 'closeCodex') { codexOpen = false; return renderOverlay(); }
    if (id === 'weekBtn') { weekOpen = true; return renderOverlay(); }
    if (id === 'weekClose') { weekOpen = false; return renderOverlay(); }
    if (id === 'weekPlay') { weekOpen = false; return startRun('weekly'); }
    if (id === 'vPlay') { const r = verify; if (!r || !r.ok) return; verify = null; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} return startRun('challenge', { ver: r.ver, spec: r.spec, score: r.score }); }
    if (t.dataset.syn != null) { const C = DD.SYN[t.dataset.syn]; return updateHint(`조합 「${C.name}」 · ${DD.itemDesc(S, C)}`, true); }
    if (id === 'closeAch') { achOpen = false; return renderOverlay(); }
    if (t.dataset.boon != null) return pickBoon(+t.dataset.boon);
    if (id === 'quitBtn') { if (!quitArm) { quitArm = true; return renderOverlay(); } quitArm = false; menu = false; help = false; clearTimers(); clearRun(); coachEnd(false); hideOv(); mode = 'title'; S = null; return buildTitle(); }
    if (id === 'ascUp') { store.asc = Math.min(store.ascMax, store.asc + 1); save(); return buildTitle(); }
    if (id === 'ascDown') { store.asc = Math.max(0, store.asc - 1); save(); return buildTitle(); }
    if (id === 'muteBtn' || id === 'muteBtn2') { store.muted = !store.muted; save(); if (!store.muted) SFX.place(); return mode === 'title' ? buildTitle() : updateTop(); }
    if (id === 'autoPlace') return autoPlace();
    if (id === 'lockSelected') { if (mode === 'play' && !busy() && sel >= 0 && DD.toggleLock(S,sel)) { persist(); updateDice(false); updateButtons(); updateHint(); } return; }
    if (id === 'clearSelected') { if (mode === 'play' && !busy()) { sel=-1; updateDice(false); updateCards(); updateButtons(); updateHint(); syncCoachSelection(); } return; }
    if (id === 'rerollBtn') return doReroll();
    if (id === 'endBtn') return doEnd();
    if (id === 'skipRew') { if (mode === 'reward') { DD.skipReward(S); afterRoom(); } return; }
    if (id === 'cancelRep') { picker = null; return renderOverlay(); }
    if (id === 'leaveBtn') { if (DD.leaveRoom(S)) afterRoom(); return; }
    if (id === 'homeBtn') { clearTimers(); coachEnd(false); hideOv(); mode = 'title'; S = null; return buildTitle(); }
    if (id === 'againBtn') return again();
    if (t.dataset.rew != null) return pickReward(+t.dataset.rew);
    if (t.dataset.door != null) { if (DD.chooseDoor(S, +t.dataset.door)) afterRoom(); return; }
    if (t.dataset.buy != null) return onBuy(+t.dataset.buy);
    if (t.dataset.rest != null) { if (+t.dataset.rest === 0) { DD.rest(S, 'heal'); SFX.heal(); return afterRoom(); } picker = { kind: 'rest' }; return renderOverlay(); }
    if (t.dataset.ev != null) { if (DD.eventChoose(S, +t.dataset.ev)) { const evs = drain(S); if (evs.some(e => e.type === 'gold')) SFX.coin(); updateTop(); updateRelics(true); renderOverlay(); } return; }
    if (t.dataset.rep != null) return onPick(+t.dataset.rep);
    if (t.dataset.relrep != null && picker && picker.kind === 'relic') { const p = picker; picker = null; DD.pickReward(S, p.i, +t.dataset.relrep); SFX.place(); return afterRoom(); }
    if (t.dataset.relic != null) {
      const R = DD.RELICS[t.dataset.relic], toggle = $('relicToggle');
      if (toggle?.getAttribute('aria-expanded') === 'true') { setRelicDrawer(false); toggle.focus({preventScroll:true}); }
      return updateHint(`${R.name}: ${DD.itemDesc(S, R)}${shiny(t.dataset.relic) ? ` · ${DD.SHINE.name}: ${DD.SHINE.d}` : ''}`, true);
    }
    if (t.dataset.die != null && ev.detail === 0 && mode === 'play' && !ov.classList.contains('on')) return selectDie(+t.dataset.die);
    if (t.dataset.card != null && mode === 'play') return placeOn(+t.dataset.card);
  });
  function primaryStart() { return savedMap() ? resumeRun(true) : startRun('stage'); }
  // Letter shortcuts follow the physical key when the key is not a Latin letter (Korean input mode).
  function keyOf(ev) {
    const k = (ev.key || '').toLowerCase(), code = /^Key([A-Z])$/.exec(ev.code || '');
    if (/^[a-z]$/.test(k)) return k;
    return code && (k.length <= 1 || k === 'process' || k === 'unidentified') ? code[1].toLowerCase() : k;
  }
  // End Turn clicked with the mouse kept focus, so the next Space ended another turn instead of rerolling.
  // In battle a mouse press lets go of its button; keyboard and touch presses keep focus.
  window.addEventListener('click', ev => {
    if (ev.pointerType === undefined ? !(ev.detail > 0) : ev.pointerType !== 'mouse') return;
    const at = document.activeElement;
    if (mode === 'play' && !ov.classList.contains('on') && at && at.matches && at.matches('#endBtn,#rerollBtn,#autoPlace,#lockSelected,#clearSelected,#muteBtn,button[data-die],button[data-card]')) at.blur();
  });
  // any press or key that is not the button itself takes the dice back into the player's hands
  window.addEventListener('pointerdown', ev => { if (autoOn && !(ev.target && ev.target.closest && ev.target.closest('#autoPlace,#endBtn'))) autoStop(); }, true);
  window.addEventListener('keydown', ev => { if (autoOn && keyOf(ev) !== 'a' && ev.key !== 'Enter') autoStop(); }, true);
  if (window.GameHold) window.GameHold.list(ov, 'data-upg');   // hold a rune upgrade to keep buying
  window.addEventListener('keydown', ev => {
    const k = keyOf(ev);
    const tag = ev.target && ev.target.tagName;
    if (ov.classList.contains('on') && k === 'tab') {
      const items = [...ov.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href],summary,[tabindex]:not([tabindex="-1"])')].filter(e => e.getClientRects().length);
      if (items.length) {
        const i = items.indexOf(document.activeElement);
        ev.preventDefault();
        const next = i < 0 ? (ev.shiftKey ? items.length - 1 : 0) : (i + (ev.shiftKey ? -1 : 1) + items.length) % items.length;
        items[next].focus();
      }
      return;
    }
    if (pauseActive() && !['escape','enter',' '].includes(k)) return;
    if (ev.defaultPrevented || ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey || (ev.target && ev.target.closest && ev.target.closest('[contenteditable=true],select'))) return;
    if ((k === 'enter' || k === ' ') && ev.target && ev.target.closest && ev.target.closest('button,a[href],summary')) return;
    if (tag === 'TEXTAREA' || tag === 'INPUT') { if (k === 'escape' && backup) { backup = { view: 'menu' }; renderOverlay(); } return; }
    if (verify) { if (k === 'escape' || k === 'enter') closeVerify(); return; }
    if (backup) { if (k === 'escape') { backup = backup.view === 'menu' ? null : { view: 'menu' }; if (!backup) menu = true; renderOverlay(); } return; }
    if (k === 'escape' && $('relicToggle')?.getAttribute('aria-expanded') === 'true') { setRelicDrawer(false); $('relicToggle').focus({preventScroll:true}); return; }
    if (k === 'm') { store.muted = !store.muted; save(); return mode === 'title' ? buildTitle() : updateTop(); }
    if (weekOpen && k === 'enter') { weekOpen = false; return startRun('weekly'); }
    if (upgOpen) { if (k === 'escape') { upgOpen = false; renderOverlay(); } return; }
    if (stageMap) {
      if (k === 'escape') { stageMap = null; return renderOverlay(); }
      if (k === 'arrowleft' || k === 'arrowright') return mapChapter(stageMap.ch + (k === 'arrowright' ? 1 : -1));
      if (k === 'enter') return savedMap() ? resumeRun(true) : startRun('stage');
      return;
    }
    if (help || menu || achOpen || codexOpen || weekOpen) { if (k === 'escape' || ((help || achOpen || codexOpen) && k === 'enter')) { help = false; menu = false; achOpen = false; codexOpen = false; weekOpen = false; quitArm = false; renderOverlay(); } return; }
    if (mode === 'boon' && /^[1-3]$/.test(k)) return pickBoon(+k - 1);
    if (mode === 'title' && (k === 'enter' || k === ' ')) { ev.preventDefault(); return primaryStart(); }
    if (mode === 'over' && (k === 'enter' || k === 'r')) return again();
    if (mode === 'reward' && !picker && /^[1-4]$/.test(k)) return pickReward(rewardOrder()[+k - 1]);   // the numbers follow the lines on the screen
    if (mode === 'map' && /^[1-2]$/.test(k)) { if (DD.chooseDoor(S, +k - 1)) afterRoom(); return; }
    if (mode !== 'play') return;
    if (/^[1-6]$/.test(k)) return selectDie(+k - 1);
    const ci = CARD_KEYS.indexOf(k); if (ci >= 0) return placeOn(ci);
    if (k === 'l' && sel >= 0) { DD.toggleLock(S, sel); persist(); sel = -1; updateDice(false); updateCards(); updateButtons(); updateHint(); syncCoachSelection(); return; }
    if (k === ' ') { ev.preventDefault(); return doReroll(); }
    if (k === 'a') return autoPlace();
    if (k === 'enter') return doEnd();
    if (k === 'escape') {
      ev.preventDefault();
      if (sel >= 0) { sel = -1; updateDice(false); updateCards(); updateHint(); syncCoachSelection(); }
      else if (!busy()) { menu = true; quitArm = false; renderOverlay(); $('closeMenu') && $('closeMenu').focus({ preventScroll: true }); }
    }
  });

  // Standard pads activate the same visible controls as touch/keyboard. Rising
  // edges only: held A cannot spend several rewards or confirm a second sheet.
  let padRAF = 0, padPrevious = [], padArmed = false, padBlurred = false;
  const padActive = () => !document.hidden && !padBlurred && document.hasFocus();
  function padStop() {
    if (padRAF) cancelAnimationFrame(padRAF);
    padRAF = 0; padPrevious = []; padArmed = false;
  }
  function padControls() {
    const root = ov.classList.contains('on') ? ov : app;
    return [...root.querySelectorAll('button:not([disabled]),a[href],summary,input:not([disabled]),textarea:not([disabled])')]
      .filter(e => e.getClientRects().length && !e.closest('[inert]') && getComputedStyle(e).visibility !== 'hidden');
  }
  function padTick() {
    padRAF = 0;
    if (!padActive()) { padStop(); return; }
    let pad;
    // Portal iframe policies may expose the API while denying its use.
    try { pad = Array.from(navigator.getGamepads()).find(p => p && p.connected && p.mapping === 'standard'); }
    catch (_) { padStop(); return; }
    if (!pad) { padStop(); return; }
    const down = pad.buttons.map(b => b.pressed), edge = i => down[i] && !padPrevious[i];
    if (!padArmed) { padArmed = !down.some(Boolean); padPrevious = down; padRAF = requestAnimationFrame(padTick); return; }
    // Claim edges before click because activation may replace the whole view.
    const confirm = edge(0), back = edge(1), pause = edge(9), reroll = edge(2), end = edge(3);
    const move = edge(12) || edge(14) ? -1 : edge(13) || edge(15) ? 1 : 0, vertical = edge(12) || edge(13);
    padPrevious = down;
    if (!busy()) {
      if (back) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      else if (pause && mode === 'play' && !ov.classList.contains('on')) { const b = $('menuBtn'); if (b) b.click(); }
      else if ((reroll || end) && mode === 'play' && !ov.classList.contains('on')) { const b = $(reroll ? 'rerollBtn' : 'endBtn'); if (b && !b.disabled) b.click(); }
      else {
        const list = padControls(); let at = list.indexOf(document.activeElement);
        if (move && list.length) {
          let next;
          if (mode === 'play' && !ov.classList.contains('on')) {
            const groups = [list.filter(e => e.hasAttribute('data-die')), list.filter(e => e.hasAttribute('data-card')), list.filter(e => ['rerollBtn','endBtn'].includes(e.id))].filter(g => g.length);
            let gi = groups.findIndex(g => g.includes(document.activeElement));
            if (groups.length) { if (gi < 0) next = groups[0][0]; else { const j = groups[gi].indexOf(document.activeElement); if (vertical) { gi = (gi + move + groups.length) % groups.length; next = groups[gi][Math.min(j, groups[gi].length - 1)]; } else next = groups[gi][(j + move + groups[gi].length) % groups[gi].length]; } }
          }
          (next || list[at < 0 ? (move > 0 ? 0 : list.length - 1) : (at + move + list.length) % list.length]).focus({ preventScroll: true });
        }
        else if (confirm && list.length) { const b = at < 0 ? (list.find(e => e.id === 'playBtn') || list[0]) : list[at]; b.focus({ preventScroll: true }); b.click(); }
      }
    }
    padWake();
  }
  function padWake() { if (!padRAF && padActive() && typeof navigator.getGamepads === 'function') padRAF = requestAnimationFrame(padTick); }
  window.addEventListener('gamepadconnected', () => { padStop(); padWake(); });
  window.addEventListener('gamepaddisconnected', () => { padStop(); padWake(); });
  window.addEventListener('blur', () => { padBlurred = true; padStop(); });
  window.addEventListener('focus', () => { padBlurred = false; padStop(); padWake(); });
  document.addEventListener('visibilitychange', () => { padStop(); padWake(); });
  padWake();

  const render = () => { if (mode === 'title') buildTitle(); else if (mode === 'boon') renderOverlay(); else { renderPlayAll(); renderOverlay(); } };
  window.DDUI = { _goldSpawn: () => goldSpawn(), _skin: () => skinOf(upgSum()), state: () => ({ mode, sel, S, store, busy: busy() || timers.length > 0, help, menu, coach, achOpen, verify, backup, codexOpen, weekOpen, upgOpen, stageMap, lastEnd }), startRun, openMap, runBonus, savedMap, buyUpg, again, pickBoon, resumeRun, selectDie, placeOn, doReroll, doEnd, pickReward, render, _endRun: () => endRun(), _sync: () => { const e = drain(S), m = modeOf(); if (m !== mode && m !== 'over') { mode = m; renderOverlay(); } return e; } };
  applySkin();
  buildTitle();
  checkHash();
  window.addEventListener('hashchange', checkHash);
})();
