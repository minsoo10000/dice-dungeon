// Korean and English (round 10), in jsdom.
// Opens the game in an English browser and walks through every screen (title, help, settings, records, the map,
// upgrades, map runs with dice hands and relic slots, 10-floor runs with shops, campfires and events, results,
// ads preview, backup, check links), and fails on any Korean left on the page. Then the same in Korean:
// no English pattern leaks in, and switching language in settings works both ways and is remembered.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const { botTurn, botReward, botRoom } = require('./bot.js');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
const VERBOSE = process.argv.includes('-v');

function boot(lang, opts = {}) {
  const errors = [];
  const dom = new JSDOM(html, { url: opts.url || 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) {
    Object.defineProperty(w.navigator, 'languages', { value: [lang], configurable: true });
    Object.defineProperty(w.navigator, 'language', { value: lang, configurable: true });
    w.onerror = m => errors.push(String(m)); w.console.error = (...a) => errors.push(a.join(' '));
    if (opts.now) { const NativeDate=w.Date; w.Date=class extends NativeDate { constructor(...a){super(...(a.length?a:[opts.now]));} static now(){return new NativeDate(opts.now).getTime();} }; }
    if (opts.saved) w.localStorage.setItem('diceDungeon.v1', opts.saved);
    if (opts.box) w.localStorage.setItem('gamebox:lang', opts.box);
  } });
  const w = dom.window;
  return { w, d: w.document, errors, click: el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), key: k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: k })) };
}
// every bit of Korean a player could see or hear read out: text, aria-label, title, placeholder
// the text a player sees (scripts and styles left out)
function shown(d) { const c = d.body.cloneNode(true); c.querySelectorAll('script,style').forEach(x => x.remove()); return c.textContent; }
function koreanLeft(d) {
  const out = [];
  const walk = n => {
    if (n.nodeType === 3) { if (HANGUL.test(n.nodeValue)) out.push(n.nodeValue.trim()); return; }
    if (n.nodeType !== 1) return;
    if (n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
    if (n.getAttribute('lang') === 'ko') return;
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = n.getAttribute(a); if (v && HANGUL.test(v)) out.push('[' + a + '] ' + v); }
    if (n.tagName === 'TEXTAREA' && HANGUL.test(n.value)) out.push('[value] ' + n.value);
    for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
  };
  walk(d.body);
  if (HANGUL.test(d.title)) out.push('[title] ' + d.title);
  return out;
}
const seen = new Map(); // pattern -> where
async function look(P, where) {
  await wait(0);
  const left = koreanLeft(P.d);
  for (const t of left) P.w.I18N.t(t.replace(/^\[[a-z-]+\] /, ''));
  for (const k of P.w.I18N.missing) if (!seen.has(k)) seen.set(k, where);
  if (left.length && !P.w.I18N.missing.size) for (const t of left) if (!seen.has(t)) seen.set(t, where + ' (not translated on the page)');
}
function step(P) {
  const U = P.w.DDUI, S = U.state().S, DD = P.w.DD;
  if (!S) return false;
  if (S.phase === 'turn') botTurn(DD, S);
  else if (S.phase === 'reward') botReward(DD, S);
  else if (S.phase === 'boon') U.pickBoon(0);
  else if (S.phase === 'won' || S.phase === 'lost') return false;
  else botRoom(DD, S);
  U._sync(); U.render();
  return true;
}

(async () => {
  // ---------- English ----------
  {
    const P = boot('en-US');
    const { w, d, click } = P;
    check(w.I18N.lang === 'en' && d.documentElement.lang === 'en' && d.title === 'Dice Dungeon', 'an English browser opens the game in English');
    await look(P, 'title (new player)');
    for (const [b, close] of [['helpBtn', 'closeHelp'], ['achBtn', 'closeAch'], ['codexBtn', null], ['weekBtn', null], ['setBtn', 'closeMenu']]) {
      click(d.getElementById(b)); await look(P, b);
      if (b === 'setBtn') { click(d.getElementById('bkBtn')); await look(P, 'backup'); P.key('Escape'); }
      if (close && d.getElementById(close)) click(d.getElementById(close)); else P.key('Escape');
      await wait(0);
    }
    // locked heroes explain themselves
    for (const h of ['guardian', 'gambler', 'alchemist']) { click(d.querySelector(`[data-hero="${h}"]`)); await look(P, 'locked hero'); }
    // the map, every chapter, and the upgrade sheet
    click(d.getElementById('mapBtn')); await look(P, 'map');
    for (let i = 0; i < 7; i++) { click(d.getElementById('chNext')); await look(P, 'map chapter'); }
    click(d.getElementById('upgBtn')); await look(P, 'upgrades'); click(d.getElementById('upgClose'));
    click(d.getElementById('mapClose'));
    // a map run: play it out with the bot, looking at every screen on the way
    click(d.getElementById('playBtn')); await wait(1200); await look(P, 'map run start (guide)');
    const U = w.DDUI;
    for (let k = 0; k < 6000 && step(P); k++) if (k % 7 === 0) await look(P, 'map run ' + U.state().S.stage.id + ' ' + U.state().S.phase);
    await look(P, 'map run end');
    U._endRun(); await wait(50); await look(P, 'map run result');
    // a veteran deep in the tower with every hero, runes and a full set of upgrades
    const vet = boot('en-GB', { saved: JSON.stringify({ schema: 6, tut: true, best: 10, wins: 2, ascMax: 3, played: { wanderer: true }, runes: 1234567, upg: { atk: 30, hp: 22, def: 12, heal: 9, rune: 5, slot: 3 }, heroXp: { wanderer: 1e7 }, chainBest: 70, stages: { '1-1': 7, '1-8': 7, '2-8': 7, '3-8': 7 } }) });
    await look(vet, 'title (veteran)');
    vet.click(vet.d.getElementById('mapBtn')); await look(vet, 'map (veteran)'); vet.click(vet.d.getElementById('upgBtn')); await look(vet, 'upgrades (veteran)');
    vet.click(vet.d.getElementById('upgClose')); vet.click(vet.d.getElementById('stPlay')); await wait(1200);
    const V = vet.w.DDUI, VS = V.state().S;
    // full relic slots: the replace sheet
    while (V.state().S.relics.length < vet.w.DD.relicSlots(V.state().S)) V.state().S.relics.push(Object.keys(vet.w.DD.RELICS).filter(r => !V.state().S.relics.includes(r))[0]);
    for (let k = 0; k < 6000 && step(vet); k++) { if (k % 9 === 0) await look(vet, 'tower ' + V.state().S.stage.id); if (V.state().S.stage.done.length > 55) break; }
    if (V.state().S.phase === 'reward') { const r = V.state().S.rewards.findIndex(o => o.kind === 'relic'); if (r >= 0) { vet.click(vet.d.querySelector(`[data-rew="${r}"]`)); await look(vet, 'relic replace'); } }
    vet.w.DDUI.state().S.p.hp = 0; vet.w.DDUI.state().S.phase = 'lost'; V._endRun(); await wait(50); await look(vet, 'tower result');
    // Current Daily runs: shop, campfire, events, boons, results; six fixed dates provide six public seeded runs
    for (let seed = 1; seed <= 6; seed++) {
      const T = boot('en-US', { now: '2026-12-'+String(10+seed).padStart(2,'0')+'T12:00:00Z', saved: JSON.stringify({ tut: true, best: 3, runs: 2 }) });
      T.w.Math.random = (() => { let x = seed * 9973; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
      T.click(T.d.getElementById('dailyBtn')); await wait(300); await look(T, 'boon');
      for (let k = 0; k < 4000 && step(T); k++) if (k % 3 === 0) await look(T, '10-floor ' + T.w.DDUI.state().S.floor + ' ' + T.w.DDUI.state().S.phase);
      T.w.DDUI._endRun(); await wait(50); await look(T, '10-floor result');
      if (seed === 1) { T.click(T.d.getElementById('shareBtn')); await wait(50); await look(T, 'share'); }
      if (seed === 2) { T.click(T.d.getElementById('homeBtn')); T.click(T.d.getElementById('dailyBtn')); await wait(300); await look(T, 'daily'); }
    }
    // ads preview, revive offer
    const A = boot('en-US', { url: 'http://localhost/?adsdemo=1', saved: JSON.stringify({ tut: true }) });
    await look(A, 'ads title'); A.click(A.d.getElementById('dailyBtn')); await wait(300); A.click(A.d.querySelector('[data-boon="0"]')); await wait(900);
    const AS = A.w.DDUI.state().S; AS.p.hp = 1; AS.p.block = 0; AS.e.intent = { t: 'atk', v: 80 };
    for (let i = 0; i < 100 && A.w.DDUI.state().busy; i++) await wait(50);
    A.click(A.d.getElementById('endBtn')); for (let i = 0; i < 100 && A.w.DDUI.state().busy; i++) await wait(50); await wait(900); await look(A, 'revive');
    // a check link and a friend's challenge
    const code = (() => { const T = boot('en-US', { saved: JSON.stringify({ tut: true }) }); T.click(T.d.getElementById('dailyBtn')); return T; })();
    await wait(300); for (let k = 0; k < 4000 && step(code); k++); code.w.DDUI._endRun(); await wait(50);
    const c = code.w.DDUI.state().lastEnd && code.w.DDUI.state().lastEnd.code;
    if (c) { const L = boot('en-US', { url: 'http://localhost/#v=' + c }); await wait(50); await look(L, 'check link'); }
    const bad = boot('en-US', { url: 'http://localhost/#v=nonsense' }); await wait(50); await look(bad, 'bad link');

    const errs = [P, vet, A, bad].reduce((a, x) => a.concat(x.errors), []);
    if (seen.size) { console.log('Korean left on the English page (' + seen.size + '):'); for (const [k, where] of seen) console.log('  ' + JSON.stringify(k) + (VERBOSE ? '   <- ' + where : '')); }
    check(seen.size === 0, 'English: no Korean left on any screen (' + seen.size + ' texts)');
    check(errs.length === 0, 'English: no script errors' + (errs.length ? ': ' + errs[0] : ''));
    // names stand alone right, and a label that is all number keeps its own words
    { const I = P.w.I18N, D = P.w.DD, E = P.w.DD_EN, ids = Object.keys(D.HEROES);
      check(ids.every(id => I.t(D.HEROES[id].name) === E.heroes[id].name) && I.t('6일 때') === E.cond.six && I.t('1일 때') === E.cond.one && I.t('7') === '7', 'English: a name alone is its own English name, never a label'); }
    // switching back to Korean in settings is remembered
    {
      const Q = boot('en-US', { saved: JSON.stringify({ tut: true }) });
      Q.click(Q.d.getElementById('setBtn')); Q.click(Q.d.querySelector('[data-lang="ko"]')); await wait(0);
      const saved = Q.w.localStorage.getItem('diceDungeon.v1') || '{}';
      check(Q.w.I18N.lang === 'ko' && Q.d.documentElement.lang === 'ko' && JSON.parse(saved).lang === 'ko' && shown(Q.d).includes('설정') && Q.d.title === '주사위 던전', 'settings switch the game to Korean and remember it');
      const again = boot('en-US', { saved });
      check(again.w.I18N.lang === 'ko' && again.d.getElementById('playBtn').textContent.includes('시작'), 'the picked language wins over the browser next time');
    }
    // the game box's language (picked in the hub, shared by every game on the site) wins over the browser and this game's own pick
    {
      const H = boot('en-US', { box: 'ko', saved: JSON.stringify({ tut: true, lang: 'en' }) });
      check(H.w.I18N.lang === 'ko' && H.d.getElementById('playBtn').textContent.includes('시작'), 'the hub\'s Korean wins over an English browser');
      const H2 = boot('ko-KR', { box: 'en' }); await wait(50);
      check(H2.w.I18N.lang === 'en' && !koreanLeft(H2.d).length, 'the hub\'s English wins over a Korean browser');
      H2.click(H2.d.getElementById('setBtn')); H2.click(H2.d.querySelector('[data-lang="ko"]')); await wait(0);
      check(H2.w.localStorage.getItem('gamebox:lang') === 'ko', 'switching language in settings tells the hub too');
    }
    // the first-run walkthrough is all English too, every step
    {
      const F = boot('en-US');
      F.click(F.d.getElementById('playBtn')); await wait(1400);
      const msgs = [];
      const U = F.w.DDUI, D = F.w.DD; let steps = 0;
      for (let i = 0; i < 8 && F.d.getElementById('coach'); i++) {
        steps++; msgs.push(...koreanLeft(F.d));
        const nx = F.d.getElementById('coachNext');
        if (nx) F.click(nx);
        else if (U.state().sel < 0) U.selectDie(0);
        else U.placeOn(U.state().S.cards.findIndex(c => D.CARDS[c.id].kind === 'atk'));
        await wait(700);
      }
      check(steps === 5, 'the first-run walkthrough shows all 5 steps (' + steps + ')');
      check(!msgs.length, 'English: the first-run walkthrough has no Korean' + (msgs.length ? ': ' + msgs[0] : ''));
    }
  }
  // ---------- Korean ----------
  {
    const P = boot('ko-KR');
    const { w, d, click } = P;
    check(w.I18N.lang === 'ko' && d.documentElement.lang === 'ko' && d.title === '주사위 던전' && d.getElementById('playBtn').textContent.includes('시작하기'), 'a Korean browser opens the game in Korean');
        click(d.getElementById('playBtn')); await wait(1200);
    for (let k = 0; k < 3000 && step(P); k++);
    { const m = /.{0,60}(\{\d+\}|undefined|NaN).{0,60}/.exec(shown(d)); check(!m, 'Korean: no placeholder or undefined shows up' + (m ? ': ' + m[0] : '')); }
    click(d.getElementById('menuBtn')); click(d.querySelector('[data-lang="en"]')); await wait(0);
    check(w.I18N.lang === 'en' && !koreanLeft(d).length, 'settings switch a running game to English at once' + (koreanLeft(d).length ? ': ' + koreanLeft(d)[0] : ''));
    { const m = /.{0,60}(\{\d+\}|undefined|NaN).{0,60}/.exec(shown(d)); check(!m, 'English: no placeholder or undefined shows up' + (m ? ': ' + m[0] : '')); }
    check(P.errors.length === 0, 'Korean: no script errors' + (P.errors.length ? ': ' + P.errors[0] : ''));
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})();
