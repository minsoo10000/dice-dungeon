// Long-life UI checks in jsdom: old saves load, backup moves records, today's run makes a share link, #v= links verify.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');
const { botTurn, botReward, botRoom } = require('./bot.js');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
function boot(url, saved, run, map) {
  const errors = [];
  const dom = new JSDOM(html, { url: url || 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) { Object.defineProperty(w.navigator, 'languages', { value: ['ko-KR'], configurable: true }); Object.defineProperty(w.navigator, 'language', { value: 'ko-KR', configurable: true }); 
    w.onerror = m => errors.push(String(m)); w.console.error = (...a) => errors.push(a.join(' '));
    if (saved) w.localStorage.setItem('diceDungeon.v1', saved);
    if (run) w.localStorage.setItem('diceDungeon.run', run);
    if (map) w.localStorage.setItem('diceDungeon.map', map);
  } });
  const w = dom.window;
  return { w, d: w.document, errors, click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), key: k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: k })) };
}

(async () => {
  // 1. a save from the first release opens with its records
  {
    const { w, d, errors, click } = boot(null, fx('save-v1-launch.json'));
    const st = w.DDUI.state().store;
    check(st.schema === w.DDSAVE.SCHEMA && st.schema >= 3 && st.best === 4 && st.muted === true && !d.getElementById('newBtn') && !!d.getElementById('playBtn'), 'a first-release record retains best floor without retired launch controls');
    click(d.getElementById('setBtn')); click(d.getElementById('tgVib'));
    const back = JSON.parse(w.localStorage.getItem('diceDungeon.v1'));
    check(back.schema === w.DDSAVE.SCHEMA && back.best === 4 && back.daily['2026-12-16'].floor === 4 && back.codex && back.weekly, 'the next save writes the new schema and keeps the old days');
    check(errors.length === 0, 'old save: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  // 1b. on the owner site the title links back to the games box; elsewhere it does not
  {
    const site = boot('https://minsoo10000.github.io/dice-dungeon/'), local = boot(), other = boot('https://another.github.io/dice-dungeon/');
    const a = site.d.getElementById('hubLink');
    check(a && a.getAttribute('href') === '/games/' && a.textContent === '게임 상자' &&
      a.getAttribute('aria-label') === '게임 상자로 돌아가기' &&
      !local.d.getElementById('hubLink') && !other.d.getElementById('hubLink'), 'only the owner site title links to Game Box with the localized accessible name');
  }
  // 2. backup: settings > backup > paste a games box backup > confirm
  {
    const { w, d, errors, click, key } = boot(null, fx('save-v1-launch.json'));
    click(d.getElementById('setBtn'));
    check(!!d.getElementById('bkBtn'), 'settings on the title offer backup');
    click(d.getElementById('bkBtn'));
    check(!!d.getElementById('bkSave') && !!d.getElementById('bkCopy') && !!d.getElementById('bkFile') && !!d.getElementById('bkPaste'), 'backup sheet: save file, copy text, load file, paste text');
    click(d.getElementById('bkCopy')); await wait(20);
    const ta = d.querySelector('.sharebox');
    check(ta && JSON.parse(ta.value).app === 'dice-dungeon' && JSON.parse(JSON.parse(ta.value).data['diceDungeon.v1']).best === 4, 'copy shows the backup text when the clipboard is not available');
    click(d.getElementById('bkPaste'));
    d.getElementById('bkText').value = 'hello'; click(d.getElementById('bkRead'));
    check(d.querySelector('.bkmsg') && d.querySelector('.bkmsg').textContent.includes('읽지 못했어요'), 'pasting something else explains the problem');
    d.getElementById('bkText').value = fx('games-box-backup.json'); click(d.getElementById('bkRead'));
    check(d.getElementById('bkApply') && d.querySelector('.sheet .stats b').textContent === '7', 'a games box backup shows what it holds before replacing');
    click(d.getElementById('bkApply'));
    check(w.DDUI.state().store.best === 7 && JSON.parse(w.localStorage.getItem('diceDungeon.v1')).best === 7 && JSON.parse(w.localStorage.getItem('diceDungeon.v1')).schema === w.DDSAVE.SCHEMA, 'confirming replaces the records');
    check(!w.DDUI.state().backup && !!d.getElementById('playBtn') && !d.getElementById('newBtn') && d.body.textContent.includes('기록을 불러왔어요'), 'the current title keeps the imported records without a retired launch tile');
    click(d.getElementById('setBtn')); click(d.getElementById('bkBtn')); key('Escape');
    check(!w.DDUI.state().backup && w.DDUI.state().menu, 'Escape leaves the backup sheet');
    check(errors.length === 0, 'backup: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  // 3. today's run ends with a best score, a code and a check link
  let code;
  {
    const { w, d, errors, click } = boot();
    click(d.getElementById('dailyBtn')); await wait(300);
    const UI = w.DDUI, S = UI.state().S;
    check(S.daily && S.dayKey === w.DD.dayKey() && S.seed === w.DD.daySeed(S.dayKey), 'today\'s run is the fixed daily run for the device date');
    let g = 6000; while (S.phase !== 'won' && S.phase !== 'lost' && g--) { if (S.phase === 'turn') botTurn(w.DD, S); else if (S.phase === 'reward') botReward(w.DD, S); else botRoom(w.DD, S); w.DD.drain(S); }
    UI._endRun(); await wait(50);
    const k = String(S.dayKey).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3'), rec = UI.state().store.daily[k];
    check(rec && rec.s === w.DD.score(S) && /^DD2-d/.test(rec.c), 'the day keeps its best score and code');
    check(UI.state().store.heroScore.wanderer === w.DD.score(S), 'the best score per hero is kept');
    click(d.getElementById('shareBtn')); await wait(20);
    const box = d.querySelector('.sharebox');
    check(box && box.value.includes('기록 확인: http://localhost/#v=DD2-d' + S.dayKey + '-'), 'the shared text carries a check link');
    code = rec.c;
    check(w.DD.verifyCode(code).ok, 'that code verifies');
    click(d.getElementById('homeBtn'));
    check(d.getElementById('dailyBtn').textContent.includes(rec.s + '점'), 'the title shows today\'s best score');
    check(errors.length === 0, 'daily: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  // 4. opening a #v= link
  {
    const { w, d, errors, click, key } = boot('http://localhost/#v=' + code);
    check(!!w.DDUI.state().verify && d.body.textContent.includes('진짜 기록이에요') && d.querySelector('.score b').textContent === String(w.DD.verifyCode(code).score), 'a shared link opens a check that passes');
    check(!!d.getElementById('vPlay') && d.getElementById('vClose'), 'a shared link offers to play the same run');
    key('Escape');
    check(!w.DDUI.state().verify && w.location.hash === '', 'Escape closes the check and clears the link');
    const parts = code.split('-');
    const bad = boot('http://localhost/#v=' + code.replace('-' + parts[2] + '-', '-' + (+parts[2] + 100) + '-'));
    check(bad.d.body.textContent.includes('확인하지 못했어요'), 'a changed score does not pass');
    const old = boot('http://localhost/#v=' + JSON.parse(fx('dd1-codes.json')).codes[0].code);
    check(old.d.body.textContent.includes('진짜 기록이에요') && old.d.body.textContent.includes('2026년 12월 18일') && !!old.d.getElementById('vPlay'), 'an older day still verifies and can be played as a challenge');
    click(d.getElementById('playBtn')); await wait(200);
    w.location.hash = '#v=nonsense'; await wait(50);
    check(w.DDUI.state().verify && d.body.textContent.includes('코드 모양이 맞지 않아요'), 'a link opened while the page is open is checked too');
    check(errors.length + bad.errors.length + old.errors.length === 0, 'check links: no script errors');
  }

  // 5. round 6: this week's challenge, instant restart, what to aim for, the combo codex, a friend's challenge
  let wcode;
  {
    const { w, d, errors, click, key } = boot();
    const UI = w.DDUI, DD = w.DD;
    const wb = d.getElementById('weekBtn');
    check(wb && d.getElementById('codexBtn') && d.getElementById('codexBtn').textContent.includes('0/' + Object.keys(DD.SYN).length), 'the title offers this week\'s challenge and the combo codex');
    click(wb);
    const M = DD.MUTS[DD.weekMut(DD.weekKey())];
    check(UI.state().weekOpen && d.body.textContent.includes(M.name) && d.getElementById('weekPlay'), 'the weekly sheet names this week\'s rule');
    key('Escape'); check(!UI.state().weekOpen, 'Escape closes the weekly sheet');
    click(d.getElementById('codexBtn'));
    check(UI.state().codexOpen && d.querySelector('.achs').querySelectorAll('.achr').length === Object.keys(DD.SYN).length && d.body.textContent.includes('???'), 'the codex lists every combo, unknown ones hidden');
    check(d.body.textContent.includes('족보 도감 0 / 8') && d.body.textContent.includes('특별한 발견 0 / 6') && d.body.textContent.includes('계절 배지') && d.querySelectorAll('.achs').length === 4, 'the codex also has the hand codex, the special finds and the season badges');
    click(d.getElementById('closeCodex'));
    click(d.getElementById('weekBtn')); click(d.getElementById('weekPlay')); await wait(300);
    let S = UI.state().S;
    check(S.weekly && S.weekKey === DD.weekKey() && S.mut === DD.weekMut(S.weekKey) && S.hero === 'wanderer', 'this week\'s run has the week\'s rule and starts as the wanderer');
    const seed = S.seed;
    let g = 6000; while (S.phase !== 'won' && S.phase !== 'lost' && g--) { if (S.phase === 'turn') botTurn(DD, S); else if (S.phase === 'reward') botReward(DD, S); else botRoom(DD, S); DD.drain(S); }
    UI._endRun(); await wait(50);
    const rec = UI.state().store.weekly[S.weekKey], L = UI.state().lastEnd;
    check(rec && rec.s === DD.score(S) && /^DD2-w/.test(rec.c), 'the week keeps its best score and code');
    check(L && Array.isArray(L.near) && d.getElementById('againBtn') && (L.goal ? d.querySelector('.goal') : true), 'the result shows what to aim for and a one-tap restart');
    check(d.getElementById('shareBtn').textContent.includes('도전장'), 'the result offers a challenge link for a friend');
    wcode = rec.c;
    check(DD.verifyCode(wcode).ok && DD.verifyCode(wcode).kind === 'weekly', 'the weekly code verifies');
    click(d.getElementById('againBtn')); await wait(300);
    S = UI.state().S;
    check(UI.state().mode !== 'over' && S.weekly && S.seed === seed && S.floor <= 1, 'one more goes straight into the same week\'s run');
    check(errors.length === 0, 'weekly: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    const { w, d, errors, click } = boot('http://localhost/#v=' + wcode);
    const r = w.DD.verifyCode(wcode);
    check(d.body.textContent.includes('진짜 기록이에요') && d.getElementById('vPlay'), 'a friend\'s link opens with a play button');
    click(d.getElementById('vPlay')); await wait(300);
    const S = w.DDUI.state().S;
    check(S && S.challenge && S.challenge.score === r.score && S.seed === w.DD.runFor(r.ver, r.spec).seed && w.location.hash === '', 'playing it starts the same run as a challenge');
    let g = 6000; while (S.phase !== 'won' && S.phase !== 'lost' && g--) { if (S.phase === 'turn') botTurn(w.DD, S); else if (S.phase === 'reward') botReward(w.DD, S); else botRoom(w.DD, S); w.DD.drain(S); }
    w.DDUI._endRun(); await wait(50);
    check(d.body.textContent.includes('친구'), 'the result compares with the friend\'s score');
    check(d.getElementById('againBtn').textContent.includes('다시 도전'), 'a challenge restarts as the same challenge');
    check(errors.length === 0, 'challenge: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  // 6. the adventure map: one run from 1-1, carried on until the hero falls (round 8)
  let mapJson = null, recJson = null;
  {
    const t = boot(); t.click(t.d.getElementById('playBtn')); await wait(1200);
    const st = t.w.DDUI.state();
    check(st.mode === 'play' && st.S.stage && st.S.stage.id === '1-1' && t.d.getElementById('coach'), 'one tap starts the adventure at 1-1 with the short guide');
    check(t.errors.length === 0, 'one-tap start: no script errors');
  }
  {
    const { w, d, errors, click, key } = boot();
    const UI = w.DDUI, DD = w.DD;
    const mb = d.getElementById('mapBtn');
    const pb = d.getElementById('playBtn');
    check(mb && pb && pb.textContent.includes('시작하기') && !d.getElementById('contBtn'), 'a new player sees one big start button and a map button');
    click(mb);
    check(UI.state().stageMap && UI.state().stageMap.ch === 1 && d.querySelectorAll('.snode').length === 8 && d.querySelectorAll('.snode.locked').length === 7 && d.querySelector('.snode.next').dataset.stage === '1-1', 'the map shows chapter 1 with 1-1 as the place to start');
    check(d.getElementById('stPlay').textContent.includes('1-1부터') && d.querySelector('.srun').textContent.includes('아직 없어요'), 'the start button always starts at 1-1; no start bonus yet');
    click(d.querySelector('[data-stage="1-4"]'));
    check(d.querySelector('.sdet').textContent.includes('못 가 본') && d.getElementById('stPlay'), 'a stage not reached yet only shows info');
    click(d.getElementById('chNext'));
    check(UI.state().stageMap.ch === 2 && d.querySelector('[data-stage="2-1"]').classList.contains('locked'), 'later chapters can be looked at');
    key('ArrowLeft');
    const runs0 = UI.state().store.runs;
    click(d.getElementById('stPlay')); await wait(300);
    let S = UI.state().S;
    check(UI.state().mode === 'play' && S.stage && S.stage.id === '1-1' && S.stage.run && !UI.state().stageMap && UI.state().store.runs === runs0 && UI.state().store.chainRuns === 1, 'start plays from 1-1 (a map run, not a 10-floor run)');
    check(d.getElementById('flbl').textContent.includes('1-1') && d.querySelector('.gchip'), 'the top bar shows the stage and its star goal');
    // play with the bot through the UI until the first stage is cleared
    let g = 3000; const step = () => { if (S.phase === 'turn') botTurn(DD, S); else if (S.phase === 'reward') botReward(DD, S); else botRoom(DD, S); return UI._sync(); };
    while (S.stage.done.length < 1 && S.phase !== 'lost' && g--) step();
    let st = UI.state().store;
    check(S.stage.done.length === 1 && (st.stages['1-1'] & 1) && st.chainBest === 1 && JSON.parse(w.localStorage.getItem('diceDungeon.v1')).stages['1-1'], 'stars are saved the moment a stage is cleared');
    check(S.phase === 'reward' && UI.state().mode === 'reward' && d.body.textContent.includes('1-1 클리어') && d.querySelector('.sclear .stars') && d.body.textContent.includes('다음: 1-2'), 'between stages: the stars, the next stage and a reward');
    const hp1 = S.p.hp, max1 = S.p.maxHp, deck1 = S.cards.length;
    while (S.stage.done.length < 3 && S.phase !== 'lost' && g--) step();
    check(S.phase !== 'lost' && S.stage.id === '1-4' && S.p.maxHp >= max1 && S.cards.length >= deck1, 'the run goes on stage after stage with the same hero');
    mapJson = w.localStorage.getItem('diceDungeon.map'); recJson = w.localStorage.getItem('diceDungeon.v1');
    check(!!mapJson && JSON.parse(mapJson).stage.id === '1-4' && !w.localStorage.getItem('diceDungeon.run'), 'the map run is saved in its own slot');
    S.p.hp = 0; S.phase = 'lost'; UI._endRun(); await wait(50);
    st = UI.state().store;
    check(d.body.textContent.includes('1-4에서 쓰러졌어요') && d.body.textContent.includes('1-1부터 다시') && st.chainBest === 3 && (st.stages['1-3'] & 1) && !st.stages['1-4'] && !w.localStorage.getItem('diceDungeon.map'), 'a fall ends the run, keeps the stars and the best record');
    check(d.querySelector('.goal') && d.querySelector('.goal').textContent.includes('시작 보너스') && st.runes > 0 && d.querySelector('.sover .stats').textContent.includes('얻은 룬'), 'the result shows the runes won and the next start bonus');
    // spend runes on a permanent upgrade (round 9)
    const r0 = st.runes; click(d.getElementById('upgBtn')); await wait(30);
    check(UI.state().upgOpen && d.querySelectorAll('.supg .urow').length === 6 && d.querySelector('.supg .hlv').textContent.includes('Lv'), 'the upgrade sheet lists six upgrades (relic slots too) and the hero level');
    const cheap = [...d.querySelectorAll('[data-upg]')].find(b => !b.hasAttribute('aria-disabled'));
    if (cheap) { const id = cheap.dataset.upg; click(cheap); await wait(30); check(UI.state().store.upg[id] === 1 && UI.state().store.runes < r0 && JSON.parse(w.localStorage.getItem('diceDungeon.v1')).upg[id] === 1, 'buying an upgrade spends runes and is saved'); }
    else check(false, 'three stages give enough runes for the cheapest upgrade (' + r0 + ')');
    const poor = [...d.querySelectorAll('[data-upg][aria-disabled]')][0]; if (poor) { const id = poor.dataset.upg, rr = UI.state().store.runes, l0 = UI.state().store.upg[id] || 0; click(poor); await wait(10); check((UI.state().store.upg[id] || 0) === l0 && UI.state().store.runes === rr, 'an upgrade that costs too much is not bought'); }
    click(d.getElementById('upgClose')); await wait(20);
    check(!UI.state().upgOpen && d.getElementById('againBtn'), 'closing the upgrade sheet goes back to the result');
    check(st.best === 0 && st.wins === 0 && st.bestScore === 0, 'a map run leaves the 10-floor records alone');
    click(d.getElementById('againBtn')); await wait(300);
    S = UI.state().S;
    check(S.stage.id === '1-1' && S.stage.done.length === 0 && S.p.hp === S.p.maxHp && UI.state().store.chainRuns === 2, 'try again starts a new run at 1-1');
    check(Object.keys(S.stage.up).some(k => S.stage.up[k] === 1) && (S.pw.atk > 1 || S.pw.hp > 1 || S.pw.def > 1 || S.pw.heal > 0.15 || S.pw.rune > 1), 'the next run starts with the upgrade bought');
    S.p.hp = 0; S.phase = 'lost'; UI._endRun(); await wait(50);
    click(d.getElementById('stMap')); await wait(50);
    check(UI.state().mode === 'title' && UI.state().stageMap && !d.querySelector('[data-stage="1-3"]').classList.contains('locked') && d.querySelector('.srun').textContent.includes('최고 기록'), 'the map shows how far the best run went');
    check(errors.length === 0, 'adventure map: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    // closing the app in the middle of a map run, next to a 10-floor run in progress
    const ten = boot(); const oldRun = ten.w.DD.newRun(17,{hero:'wanderer'}); ten.w.DD.chooseBoon(oldRun,0);
    const runJson = ten.w.DD.serialize(oldRun);
    const { w, d, errors, click } = boot(null, recJson, runJson, mapJson);
    const mb = d.getElementById('mapBtn');
    check(!d.getElementById('contBtn') && !!d.getElementById('retiredRunNotice') && d.getElementById('playBtn').textContent.includes('이어하기') && d.getElementById('playBtn').textContent.includes('1-4'), 'retired 10-floor save is disclosed but only the current map can resume');
    click(mb);
    check(d.getElementById('stPlay').textContent.includes('이어하기') && d.querySelector('.srun').textContent.includes('1-4'), 'the map offers to carry on the run in progress');
    click(d.getElementById('stPlay')); await wait(200);
    check(w.DDUI.state().S.stage && w.DDUI.state().S.stage.id === '1-4' && w.DDUI.state().S.stage.done.length === 3 && w.localStorage.getItem('diceDungeon.run') === runJson, 'carry on brings the map run back and leaves the 10-floor run alone');
    check(errors.length + ten.errors.length === 0, 'map resume: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    // round 9: a veteran with runes, upgrades and a hero level who got into the endless tower
    const rec = { schema: 6, runes: 5000, upg: { atk: 4, hp: 2 }, heroXp: { wanderer: 2000 }, chainBest: 60, stages: { '1-1': 7 } };
    const { w, d, errors, click } = boot(null, JSON.stringify(rec));
    const UI = w.DDUI, lv = w.DD.heroLevel(2000).lv;
    check(d.getElementById('bestChip').textContent.includes('최고 탑 12층'), 'the title shows a best record in the tower');
    click(d.getElementById('mapBtn')); await wait(20);
    check(d.querySelector('.srun').textContent.includes('끝없는 탑') && d.getElementById('stPlay').textContent.includes('Lv ' + lv) && d.querySelector('.upgbtn.can'), 'the map shows the tower record, the hero level and that an upgrade can be bought');
    click(d.getElementById('upgBtn')); await wait(20);
    const before = UI.state().store.runes; click(d.querySelector('[data-upg="atk"]')); await wait(20);
    check(UI.state().store.upg.atk === 5 && UI.state().store.runes === before - w.DD.upgCost('atk', 4), 'upgrades go past any fixed top (5th attack level bought)');
    click(d.getElementById('upgClose')); await wait(20);
    click(d.getElementById('stPlay')); await wait(300);
    const S = UI.state().S;
    check(Math.abs(S.pw.atk - 1.5 * (1 + 0.04 * (lv - 1))) < 1e-9 && S.p.maxHp === Math.round((Math.max(w.DD.HEROES.wanderer.hp, 50) + UI.runBonus().hp) * 1.2 * (1 + 0.04 * (lv - 1))), 'a new run uses the upgrades and the hero level');
    // a saved run deep in the tower comes back and shows its floor
    const t = w.DD.newChain({ hero: 'wanderer', seed: 4, up: { atk: 90, hp: 90, def: 40, heal: 40 }, lv: 50 }); let k = 0;
    while (w.DD.chainCleared(t) < 50 && t.phase !== 'lost' && k++ < 80000) { if (t.phase === 'turn') botTurn(w.DD, t); else if (t.phase === 'reward') botReward(w.DD, t); else botRoom(w.DD, t); w.DD.drain(t); }
    check(t.stage.id === 'T3', 'a strong run reaches the third tower floor (' + t.stage.id + ')');
    const b2 = boot(null, JSON.stringify(rec), null, w.DD.serialize(t));
    check(b2.d.getElementById('playBtn').textContent.includes('이어하기') && b2.d.getElementById('playBtn').textContent.includes('탑 3층'), 'the title offers to carry on at 탑 3층');
    b2.click(b2.d.getElementById('mapBtn')); await wait(20);
    check(b2.w.DDUI.state().stageMap.ch === 6 && b2.d.querySelector('.srun').textContent.includes('탑 3층'), 'the map opens at chapter 6 for a run in the tower');
    b2.click(b2.d.getElementById('stPlay')); await wait(300);
    check(b2.d.getElementById('flbl').textContent.includes('탑 3층') && b2.d.getElementById('flbl').textContent.includes('끝없는 탑'), 'the top bar shows the tower floor');
    check(errors.length + b2.errors.length === 0, 'tower and upgrades: no script errors' + (errors.length ? ': ' + errors[0] : b2.errors.length ? ': ' + b2.errors[0] : ''));
  }
  {
    // the start bonus grows with stars and chapter bosses; bosses open heroes
    const stages = {}; for (let c = 1; c <= 2; c++) for (let n = 1; n <= 8; n++) stages[c + '-' + n] = 7;
    const { w, d, errors, click } = boot(null, JSON.stringify({ schema: 4, best: 0, stages }));
    const B = w.DDUI.runBonus();
    check(B.hp === 12 && B.ups === 1 && B.relics === 1, `48 stars and 2 chapter bosses give +12 HP, 1 upgrade, 1 relic (${JSON.stringify(B)})`);
    check(!d.querySelector('[data-hero="guardian"]').classList.contains('locked') && !d.querySelector('[data-hero="gambler"]').classList.contains('locked') && d.querySelector('[data-hero="alchemist"]').classList.contains('locked'), 'chapter bosses open heroes');
    click(d.getElementById('mapBtn'));
    check(d.querySelector('.srun').textContent.includes('최대 체력 +12') && !d.querySelector('[data-stage="1-5"]').classList.contains('locked'), 'the map shows the start bonus');
    w.DDUI.startRun('stage'); await wait(200);
    const S = w.DDUI.state().S;
    check(S.stage.id === '1-1' && S.relics.length === 1 && S.p.maxHp >= 62, 'a new run starts at 1-1 with the bonus');
    // a single-stage try saved by round 7 is dropped quietly
    const old = boot(null, null, JSON.stringify(Object.assign(JSON.parse(w.DD.serialize(S)), { stage: { id: '1-2', i: 0 } })));
    check(!old.d.getElementById('contBtn') && old.errors.length === 0, 'a stage try saved by round 7 does not show as a run to continue');
    check(errors.length === 0, 'start bonus: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    // round 12: a spot-on, flawless finish of the stage that beats the old best shows praise and the record flag
    const { w, d, errors, click } = boot(null, JSON.stringify({ schema: 7, chainBest: 1, tut: true, stages: { '1-1': 1 } }));
    w.DDUI.startRun('stage'); await wait(900);
    const S = w.DDUI.state().S, D = w.DD.stageAt(S.stage.id);
    S.stage.done = [['1-1', 1]]; S.stage.id = '1-2'; S.stage.i = w.DD.stageAt('1-2').fights.length - 1;
    S.e.block = 0; S.e.hp = 99999; S.dice.forEach(x => { x.v = 6; x.seal = 0; });
    const atk = S.cards.findIndex(c => w.DD.CARDS[c.id].kind === 'atk');
    const probe = w.DD.restore(w.DD.serialize(S)); w.DD.place(probe, 0, atk); const dealt = w.DD.drain(probe).find(e => e.type === 'hit').v;
    S.e.hp = dealt;
    w.DDUI.selectDie(0); w.DDUI.placeOn(atk);
    let pr = '', rec = '';
    for (let k = 0; k < 60 && !(pr && rec); k++) { await wait(100); const p = d.querySelector('.praise'), r = d.querySelector('.recfx'); if (p) pr = p.textContent; if (r) rec = r.textContent; }
    check(D && pr.includes('딱 맞췄다!') && pr.includes('무피해!'), 'a finish on exactly the HP left, with no HP lost, says 딱 맞췄다! and 무피해! (' + pr + ')');
    check(rec.includes('신기록!') && rec.includes('1-1을 넘었어요'), 'passing the old best mid-run puts up the record flag (' + rec + ')');
    for (let k = 0; k < 40 && w.DDUI.state().mode !== 'reward'; k++) await wait(100);
    const ur = d.querySelector('.unlock.rec');
    check(ur && ur.textContent.includes('신기록!') && w.DDUI.state().S.stage.rec === 2 && w.DDUI.state().store.chainBest === 2, 'the stage clear sheet shows the record too, and the run remembers it was told');
    click(d.getElementById('setBtn') || d.getElementById('menuBtn'));
    const tp = d.getElementById('tgPraise');
    if (tp) { click(tp); }
    check(tp && w.DDUI.state().store.praise === false, 'settings can turn the praise off');
    check(errors.length === 0, 'praise and record: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    // round 13: the golden die drifts across the stage once in a golden fight; one tap gives its gift
    const { w, d, errors } = boot(null, JSON.stringify({ schema: 7, chainBest: 1, tut: true, chainRuns: 3 }));
    w.DDUI.startRun('stage'); await wait(900);
    const S = w.DDUI.state().S;
    check(!S.stage.nb, 'a player who has played before gets no first-run dice');
    S.stage.gold = 1; S.stage.gk = 'x2';
    for (let k = 0; k < 40 && w.DDUI.state().busy; k++) await wait(100);
    w.DDUI._goldSpawn(); const g = d.getElementById('golddie');
    check(g && g.getAttribute('aria-label') === '황금 주사위' && g.closest('#stage'), 'a golden die appears on the stage');
    g.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(50);
    const fx = d.querySelector('.goldfx'), tag = d.getElementById('gxtag');
    check(S.stage.gold === 2 && S.stage.gx === 1 && fx && fx.textContent.includes('이번 턴 피해 ×2') && tag, 'one tap gives double damage this turn, says so, and tags the stage');
    check(/G/.test(S.inp || ''), 'the tap is written to the run log, so the share code replays it');
    w.DDUI._goldSpawn(); check(!d.getElementById('golddie') || d.getElementById('golddie').classList.contains('got'), 'a golden die comes once per fight');
    check(errors.length === 0, 'golden die: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    // round 13: the dice change look as upgrades add up; crossing a step shows it
    const { w, d, errors, click } = boot(null, JSON.stringify({ schema: 7, tut: true, runes: 100000, upg: { atk: 4 } }));
    const css = () => d.documentElement.style.getPropertyValue('--d2');
    check(w.DDUI._skin().name === '나무 주사위' && css(), 'four upgrades: wooden dice');
    const before = css();
    w.DDUI.openMap(); await wait(0); click(d.getElementById('upgBtn')); await wait(0);
    check(d.querySelector('.skinrow') && d.querySelector('.skinrow').textContent.includes('나무 주사위'), 'the upgrade sheet shows the dice look and the next one');
    w.DDUI.buyUpg('hp'); await wait(0);
    check(w.DDUI._skin().name === '돌 주사위' && css() !== before && d.querySelector('.skinup') && d.querySelector('.skinup').textContent.includes('돌 주사위'), 'the fifth upgrade turns them to stone, with a moment that shows it');
    const big = boot(null, JSON.stringify({ schema: 7, tut: true, upg: { atk: 1e6 } }));
    check(/백금 주사위 \+/.test(big.w.DDUI._skin().name) && big.errors.length === 0, 'past platinum the look keeps going with no top (' + big.w.DDUI._skin().name + ')');
    const fresh = boot(null, JSON.stringify({ schema: 7 }));
    fresh.click(fresh.d.getElementById('playBtn')); await wait(300);
    check(fresh.w.DDUI.state().S.stage && fresh.w.DDUI.state().S.stage.nb === 1, 'a brand-new player starts a first run with a pair on the way');
    check(errors.length === 0, 'dice looks: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})();
