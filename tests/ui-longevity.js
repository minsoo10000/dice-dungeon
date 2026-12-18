// Long-life UI checks in jsdom: old saves load, backup moves records, today's run makes a share link, #v= links verify.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');
const { botTurn, botReward, botRoom } = require('./bot.js');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
function boot(url, saved) {
  const errors = [];
  const dom = new JSDOM(html, { url: url || 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) {
    w.onerror = m => errors.push(String(m)); w.console.error = (...a) => errors.push(a.join(' '));
    if (saved) w.localStorage.setItem('diceDungeon.v1', saved);
  } });
  const w = dom.window;
  return { w, d: w.document, errors, click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), key: k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: k })) };
}

(async () => {
  // 1. a save from the first release opens with its records
  {
    const { w, d, errors, click } = boot(null, fx('save-v1-launch.json'));
    const st = w.DDUI.state().store;
    check(st.schema === 2 && st.best === 4 && st.muted === true && d.querySelector('.stats b').textContent === '4', 'a first-release save opens with its best floor');
    click(d.getElementById('setBtn')); click(d.getElementById('tgVib'));
    const back = JSON.parse(w.localStorage.getItem('diceDungeon.v1'));
    check(back.schema === 2 && back.best === 4 && back.daily['2026-12-16'].floor === 4, 'the next save writes schema 2 and keeps the old days');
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
    check(w.DDUI.state().store.best === 7 && JSON.parse(w.localStorage.getItem('diceDungeon.v1')).best === 7 && JSON.parse(w.localStorage.getItem('diceDungeon.v1')).schema === 2, 'confirming replaces the records');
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
    check(rec && rec.s === w.DD.score(S) && /^DD1-/.test(rec.c), 'the day keeps its best score and code');
    check(UI.state().store.heroScore.wanderer === w.DD.score(S), 'the best score per hero is kept');
    click(d.getElementById('shareBtn')); await wait(20);
    const box = d.querySelector('.sharebox');
    check(box && box.value.includes('기록 확인: http://localhost/#v=DD1-' + S.dayKey + '-'), 'the shared text carries a check link');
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
    check(!!d.getElementById('dailyBtn') && d.getElementById('vClose'), 'a link for today offers to play the same run');
    key('Escape');
    check(!w.DDUI.state().verify && w.location.hash === '', 'Escape closes the check and clears the link');
    const parts = code.split('-');
    const bad = boot('http://localhost/#v=' + code.replace('-' + parts[2] + '-', '-' + (+parts[2] + 100) + '-'));
    check(bad.d.body.textContent.includes('확인하지 못했어요'), 'a changed score does not pass');
    const old = boot('http://localhost/#v=' + JSON.parse(fx('dd1-codes.json')).codes[0].code);
    check(old.d.body.textContent.includes('진짜 기록이에요') && old.d.body.textContent.includes('2026년 12월 18일') && !old.d.getElementById('dailyBtn').closest('.sheet'), 'an older day verifies and does not offer to play it');
    click(d.getElementById('newBtn')); await wait(200);
    w.location.hash = '#v=nonsense'; await wait(50);
    check(w.DDUI.state().verify && d.body.textContent.includes('코드 모양이 맞지 않아요'), 'a link opened while the page is open is checked too');
    check(errors.length + bad.errors.length + old.errors.length === 0, 'check links: no script errors');
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})();
