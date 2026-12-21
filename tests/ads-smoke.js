// Ads layer test in jsdom: ads stay off by default, the ?adsdemo=1 preview shows every ad spot with fake ads,
// and a real publisher ID only adds Google's script (jsdom never downloads it).
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
function boot(src, url) {
  const errors = [];
  const dom = new JSDOM(src, { url, runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) { Object.defineProperty(w.navigator, 'languages', { value: ['ko-KR'], configurable: true }); Object.defineProperty(w.navigator, 'language', { value: 'ko-KR', configurable: true });  w.onerror = m => errors.push(String(m)); w.console.error = (...a) => errors.push(a.join(' ')); w.localStorage.setItem('diceDungeon.v1', JSON.stringify({ tut: true })); } });
  const w = dom.window;
  return { w, d: w.document, errors, click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), idle: async () => { for (let i = 0; i < 200 && w.DDUI.state().busy; i++) await wait(50); await wait(30); } };
}
async function die(P) {
  const S = P.w.DDUI.state().S; S.p.hp = 1; S.p.block = 0; S.e.intent = { t: 'atk', v: 80 };
  await P.idle(); P.click(P.d.getElementById('endBtn')); await P.idle();
}

(async () => {
  // 1. off by default
  {
    const P = boot(html, 'http://localhost/');
    check(!P.w.DDADS.on && !P.d.querySelector('script[src]') && !P.d.querySelector('.adunit'), 'off by default: no Google script, no ad spot');
    P.click(P.d.getElementById('dailyBtn')); await wait(300); P.click(P.d.querySelector('[data-boon="0"]')); await wait(900);
    await die(P);
    check(P.w.DDUI.state().mode === 'over' && !P.d.getElementById('reviveBtn'), 'off by default: losing goes straight to the result screen');
    { let ran = 0; P.w.GameAds.breakAt('death', 'x', () => ran++); P.w.GameAds.breakAt('next', 'x', () => ran++);
      check(ran === 2 && P.w.GameAds.count === 0 && !P.w.GameAds.slot(P.d.body) && !P.d.querySelector('.adfake,.adres'), 'off by default: GameAds.breakAt just carries on and GameAds.slot adds nothing'); }
    check(!P.errors.length, 'off by default: no script errors' + (P.errors.length ? ': ' + P.errors[0] : ''));
  }
  // 2. demo preview: every spot visible with fake ads
  {
    const P = boot(html, 'http://localhost/?adsdemo=1');
    const u = P.d.querySelector('.adunit');
    check(P.w.DDADS.demo && u && !u.hidden && u.textContent.includes('미리보기') && !P.d.querySelector('script[src]'), 'demo: title shows the ad spot, still nothing loads from outside');
    P.click(P.d.getElementById('dailyBtn')); await wait(300); P.click(P.d.querySelector('[data-boon="0"]')); await wait(900);
    check(P.d.querySelector('.adunit').hidden, 'demo: the ad spot hides during play');
    await die(P);
    check(P.w.DDUI.state().mode === 'revive' && P.d.getElementById('reviveBtn').disabled && !!P.d.getElementById('giveUpBtn'), 'demo: losing offers a second wind while the ad loads');
    await wait(800);
    check(!P.d.getElementById('reviveBtn').disabled, 'demo: the watch button turns on once an ad is ready');
    P.click(P.d.getElementById('reviveBtn')); await wait(50);
    const fake = P.d.querySelector('.adfake');
    check(!!fake && P.w.DDADS.playing(), 'demo: the fake rewarded ad covers the game and game sound is held');
    await wait(3300);
    P.click(fake.querySelector('button.btn:not(.adfake-x)')); await P.idle(); await wait(200);
    const S = P.w.DDUI.state().S;
    check(P.w.DDUI.state().mode === 'play' && S.phase === 'turn' && S.p.hp === Math.round(S.p.maxHp / 2) && !P.d.getElementById('hero').classList.contains('dead'), 'demo: watching to the end brings the hero back at half HP');
    check(!P.w.DDADS.playing(), 'demo: game sound comes back after the ad');
    await die(P);
    const dbrk = P.d.querySelector('.adfake');
    check(!!dbrk && dbrk.textContent.includes('쓰러졌을 때') && P.w.DDUI.state().mode !== 'over' && P.w.DDUI.state().busy, 'demo: after the second wind is used, a fall shows a break before the result');
    await wait(2200); dbrk.querySelector('button.btn:not(.adfake-x)').click(); await P.idle(); await wait(100);
    check(P.w.DDUI.state().mode === 'over' && !P.d.getElementById('reviveBtn'), 'demo: the second wind is offered only once per run');
    const rs = P.d.querySelector('#adRes .adres');
    check(!!rs && rs.textContent.includes('결과 화면') && P.d.querySelector('.adunit:not(.adres)').hidden, 'demo: the result screen has its own ad spot, the title spot stays hidden');
    const G = P.w.GameAds; let ran = 0;
    G.breakAt('death', 'again', () => ran++);
    check(ran === 1 && !P.d.querySelector('.adfake'), 'demo: the same kind of break waits a minute before it shows again');
    P.click(P.d.getElementById('againBtn')); await wait(300); P.click(P.d.querySelector('[data-boon="0"]')); await wait(900);
    await die(P);
    P.click(P.d.getElementById('giveUpBtn')); await wait(50);
    check(P.w.DDUI.state().mode === 'over' && !!P.d.getElementById('scoreN'), 'demo: "그만하기" ends the run as usual');
    // interstitial between floors (from floor 3)
    P.click(P.d.getElementById('againBtn')); await wait(300); P.click(P.d.querySelector('[data-boon="0"]')); await wait(900);
    const R = P.w.DDUI.state().S; R.floor = 2; R.e.hp = 1; R.e.block = 0; R.e.poison = 5; await P.idle(); P.click(P.d.getElementById('endBtn')); await P.idle(); await wait(300);
    P.click(P.d.getElementById('skipRew')); await wait(50);
    const brk = P.d.querySelector('.adfake');
    check(R.floor === 3 && !!brk && brk.textContent.includes('층 사이') && P.w.DDUI.state().busy, 'demo: a break ad shows before floor 3 and holds the game');
    await wait(2200); brk.querySelector('button.btn:not(.adfake-x)').click(); await P.idle();
    check(!P.d.querySelector('.adfake') && P.w.DDUI.state().mode === 'play' && !P.w.DDUI.state().busy && P.d.querySelectorAll('[data-die]').length >= 5, 'demo: closing the break ad starts the floor 3 fight');
    // never during play: with a fight on screen, a break is skipped at once
    { let ran = 0; const c0 = P.w.GameAds.count; P.w.GameAds.breakAt('next', 'mid-fight', () => ran++);
      check(ran === 1 && P.w.GameAds.count === c0 && !P.d.querySelector('.adfake') && P.w.DDUI.state().mode === 'play', 'demo: no break ever starts while a fight is on screen'); }
    check(!P.errors.length, 'demo: no script errors' + (P.errors.length ? ': ' + P.errors[0] : ''));
  }
  // 3. a real publisher ID only adds Google's script tag
  {
    const src = html.replace("client: '', slots: { home: '', result: '' }, h5: false", "client: 'ca-pub-1234567890123456', slots: { home: '9876543210', result: '' }, h5: false");
    const P = boot(src, 'http://localhost/');
    const s = P.d.querySelector('script[src*="adsbygoogle.js"]');
    check(!!s && s.src.includes('client=ca-pub-1234567890123456') && s.crossOrigin === 'anonymous' && !s.hasAttribute('data-adbreak-test'), 'with an ID: Google\'s ad script is added once, with the ID');
    const ins = P.d.querySelector('.adunit ins.adsbygoogle');
    check(!!ins && ins.getAttribute('data-ad-slot') === '9876543210' && ins.getAttribute('data-ad-client') === 'ca-pub-1234567890123456', 'with an ID: the title ad unit uses the slot ID');
    P.click(P.d.getElementById('dailyBtn')); await wait(300); P.click(P.d.querySelector('[data-boon="0"]')); await wait(900);
    await die(P);
    check(P.w.DDUI.state().mode === 'over', 'with an ID but game ads not approved: no rewarded offer');
    P.click(P.d.getElementById('homeBtn'));
    check(P.d.querySelectorAll('.adunit').length === 1 && P.d.querySelectorAll('ins.adsbygoogle').length === 1, 'with an ID: going back to the title reuses the same ad, no new request');
    const bad = boot(html.replace("client: ''", "client: 'pub-123'"), 'http://localhost/');
    // game ads approved: breaks wait a quiet start, then keep about 3 minutes apart, and only at death, between stages or at the result
    {
      const live = boot(html.replace("client: '', slots: { home: '', result: '' }, h5: false", "client: 'ca-pub-1234567890123456', slots: { home: '', result: '5555' }, h5: true, quietSec: 0"), 'http://localhost/');
      const L = live.w, calls = [];
      L.adBreak = o => { calls.push(o); o.beforeAd && o.beforeAd(); o.afterAd && o.afterAd(); o.adBreakDone && o.adBreakDone({}); };
      let ran = 0;
      L.GameAds.breakAt('pause', 'x', () => ran++);
      L.GameAds.breakAt('death', 'd1', () => ran++);
      L.GameAds.breakAt('next', 'n1', () => ran++);
      check(ran === 3 && calls.length === 1 && calls[0].type === 'next' && calls[0].name === 'death-d1', 'live: only death, next and result break; then about 3 minutes pass before the next one');
      const slow = boot(html.replace("client: '', slots: { home: '', result: '' }, h5: false", "client: 'ca-pub-1234567890123456', slots: { home: '', result: '' }, h5: true"), 'http://localhost/');
      const sc = []; slow.w.adBreak = o => sc.push(o); let r2 = 0; slow.w.GameAds.breakAt('death', 'early', () => r2++);
      check(r2 === 1 && sc.length === 0, 'live: no break in the first few minutes after opening the game');
      check(!live.errors.length && !slow.errors.length, 'live breaks: no script errors');
    }
    check(!bad.w.DDADS.on && !bad.d.querySelector('script[src]'), 'a malformed ID keeps ads off');
    check(!P.errors.length, 'with an ID: no script errors' + (P.errors.length ? ': ' + P.errors[0] : ''));
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})();
