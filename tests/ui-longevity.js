// Long-life UI checks in jsdom: old saves load, backup moves records, today's run makes a share link, #v= links verify.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');
const { botTurn, botReward, botRoom } = require('./bot.js');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
function boot(url, saved, run) {
  const errors = [];
  const dom = new JSDOM(html, { url: url || 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) {
    w.onerror = m => errors.push(String(m)); w.console.error = (...a) => errors.push(a.join(' '));
    if (saved) w.localStorage.setItem('diceDungeon.v1', saved);
    if (run) w.localStorage.setItem('diceDungeon.run', run);
  } });
  const w = dom.window;
  return { w, d: w.document, errors, click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), key: k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: k })) };
}

(async () => {
  // 1. a save from the first release opens with its records
  {
    const { w, d, errors, click } = boot(null, fx('save-v1-launch.json'));
    const st = w.DDUI.state().store;
    check(st.schema === w.DDSAVE.SCHEMA && st.schema >= 3 && st.best === 4 && st.muted === true && d.querySelector('.stats b').textContent === '4', 'a first-release save opens with its best floor');
    click(d.getElementById('setBtn')); click(d.getElementById('tgVib'));
    const back = JSON.parse(w.localStorage.getItem('diceDungeon.v1'));
    check(back.schema === w.DDSAVE.SCHEMA && back.best === 4 && back.daily['2026-12-16'].floor === 4 && back.codex && back.weekly, 'the next save writes the new schema and keeps the old days');
    check(errors.length === 0, 'old save: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  // 1b. on the real site the title links back to the games box; elsewhere it does not
  {
    const site = boot('https://minsoo10000.github.io/dice-dungeon/'), local = boot();
    const a = site.d.getElementById('hubLink');
    check(a && a.getAttribute('href') === '/games/' && a.textContent === '작은 게임 상자' && !local.d.getElementById('hubLink'), 'on github.io the title links to 작은 게임 상자 (/games/)');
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
    check(!w.DDUI.state().backup && d.querySelector('.stats b').textContent === '7' && d.body.textContent.includes('기록을 불러왔어요'), 'the title shows the loaded records');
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
    check(d.getElementById('dailyBtn').textContent.includes(' · ' + rec.s + '점'), 'the title shows today\'s best score');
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
    click(d.getElementById('newBtn')); await wait(200);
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
    check(UI.state().codexOpen && d.querySelectorAll('.achr').length === Object.keys(DD.SYN).length && d.body.textContent.includes('???'), 'the codex lists every combo, unknown ones hidden');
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
  // 6. round 7: the stage map
  const playOut = (DD, S) => { let g = 6000; while (S.phase !== 'won' && S.phase !== 'lost' && g--) { if (S.phase === 'turn') botTurn(DD, S); else if (S.phase === 'reward') botReward(DD, S); else botRoom(DD, S); DD.drain(S); } };
  let runJson = null, recJson = null;
  {
    const { w, d, errors, click, key } = boot();
    const UI = w.DDUI, DD = w.DD;
    const mb = d.getElementById('mapBtn');
    check(mb && mb.classList.contains('pri') && mb.textContent.includes('1-1'), 'a new player sees the adventure map first, pointing at 1-1');
    click(mb);
    check(UI.state().stageMap && UI.state().stageMap.ch === 1 && d.querySelectorAll('.snode').length === 8 && d.querySelectorAll('.snode.locked').length === 7 && d.querySelector('.snode.next').dataset.stage === '1-1', 'the map shows chapter 1: stage 1-1 open, the rest locked');
    click(d.querySelector('[data-stage="1-4"]'));
    check(!d.getElementById('stPlay') && d.querySelector('.sdlock'), 'a locked stage shows how it opens and no start button');
    click(d.getElementById('chNext'));
    check(UI.state().stageMap.ch === 2 && d.querySelector('.sfield.shut') && d.body.textContent.includes('1장 보스'), 'chapter 2 is shut until the chapter 1 boss falls');
    key('ArrowLeft'); click(d.querySelector('[data-stage="1-1"]'));
    const runs0 = UI.state().store.runs;
    click(d.getElementById('stPlay')); await wait(300);
    let S = UI.state().S;
    check(UI.state().mode === 'play' && S.stage && S.stage.id === '1-1' && !UI.state().stageMap && UI.state().store.runs === runs0, 'start plays 1-1 (it does not count as a 10-floor run)');
    check(d.getElementById('flbl').textContent.includes('1-1') && d.querySelector('.gchip') && d.querySelectorAll('#map .node').length === DD.STAGE_BY_ID['1-1'].fights.length, 'the top bar shows the stage, its fights and the star goal');
    playOut(DD, S); UI._endRun(); await wait(50);
    if (S.phase !== 'won') { click(d.getElementById('againBtn')); await wait(200); S = UI.state().S; playOut(DD, S); UI._endRun(); await wait(50); }
    const st = UI.state().store;
    check(S.phase === 'won' && (st.stages['1-1'] & 1) && d.body.textContent.includes('1-1 클리어') && d.querySelectorAll('.bigstars i.on').length >= 1, 'a cleared stage shows its stars and keeps them');
    check(st.best === 0 && st.wins === 0 && st.bestScore === 0, 'a stage leaves the 10-floor records alone');
    check(d.getElementById('stNext') && d.getElementById('stNext').textContent.includes('1-2'), 'the result offers the next stage');
    key('Enter'); await wait(300);
    S = UI.state().S;
    check(S.stage.id === '1-2' && UI.state().mode === 'play', 'Enter (or the button) goes straight to the next stage');
    for (let i = 0; i < 3 && S.phase === 'turn'; i++) { botTurn(DD, S); DD.drain(S); }
    runJson = w.localStorage.getItem('diceDungeon.run'); recJson = w.localStorage.getItem('diceDungeon.v1');
    S.p.hp = 0; S.phase = 'lost'; UI._endRun(); await wait(50);
    check(!UI.state().store.stages['1-2'] && d.body.textContent.includes('잃은 건 없어요') && !d.getElementById('stNext'), 'a lost try gives no star and costs nothing');
    click(d.getElementById('againBtn')); await wait(300);
    check(UI.state().S.stage.id === '1-2' && UI.state().S.p.hp === UI.state().S.p.maxHp, 'try again restarts the same stage at full HP');
    UI.state().S.p.hp = 0; UI.state().S.phase = 'lost'; UI._endRun(); await wait(50);
    click(d.getElementById('stMap')); await wait(50);
    check(UI.state().mode === 'title' && UI.state().stageMap && UI.state().stageMap.sel === '1-2' && !d.querySelector('[data-stage="1-2"]').classList.contains('locked'), 'the map button goes back to the map with the stage to play next');
    check(errors.length === 0, 'stage map: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    const { w, d, errors, click } = boot(null, recJson, runJson);
    const cb = d.getElementById('contBtn');
    check(cb && cb.textContent.includes('1-2 스테이지'), 'a stage in progress shows on the continue button');
    click(cb); await wait(200);
    check(w.DDUI.state().S.stage && w.DDUI.state().S.stage.id === '1-2' && w.DDUI.state().mode === 'play', 'continue brings the stage back');
    check(errors.length === 0, 'stage resume: no script errors' + (errors.length ? ': ' + errors[0] : ''));
  }
  {
    // veterans of the 10-floor run: chapters open from their best floor, and chapter bosses open heroes
    const { w, d, errors, click } = boot(null, JSON.stringify({ schema: 3, best: 7, wins: 0, runs: 12 }));
    w.DDUI.openMap(3);
    check(w.DDUI.state().stageMap.ch === 3 && !d.querySelector('[data-stage="3-1"]').classList.contains('locked') && d.querySelectorAll('.snode.locked').length === 7, 'reaching floor 7 before opens chapters 1 to 3 on the map');
    click(d.getElementById('chNext'));
    check(d.querySelector('.sfield.shut'), 'chapter 4 still waits for the chapter 3 boss');
    const b2 = boot(null, JSON.stringify({ schema: 4, best: 0, stages: { '1-8': 3 } }));
    check(b2.d.querySelector('[data-hero="guardian"]') && !b2.d.querySelector('[data-hero="guardian"]').classList.contains('locked') && b2.d.querySelector('[data-hero="gambler"]').classList.contains('locked'), 'beating the chapter 1 boss opens the guardian');
    b2.w.DDUI.openMap(2);
    check(b2.w.DDUI.state().stageMap.ch === 2 && !b2.d.querySelector('[data-stage="2-1"]').classList.contains('locked'), 'and opens chapter 2');
    check(errors.length + b2.errors.length === 0, 'veterans: no script errors');
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})();
