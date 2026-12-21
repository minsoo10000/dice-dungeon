// UI smoke test in jsdom: boots the page, plays real clicks through a full floor and the reward screen.
// Needs: npm install (jsdom devDependency).
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const errors = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) { Object.defineProperty(w.navigator, 'languages', { value: ['ko-KR'], configurable: true }); Object.defineProperty(w.navigator, 'language', { value: 'ko-KR', configurable: true });  w.onerror = (m) => errors.push(String(m)); w.console.error = (...a) => errors.push(a.join(' ')); } });
const w = dom.window, d = w.document;
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const ptr = (el, type) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, clientX: 10, clientY: 10 }));
const wait = ms => new Promise(r => setTimeout(r, ms));
const idle = async () => { for (let i = 0; i < 200 && w.DDUI.state().busy; i++) await wait(50); await wait(30); };

(async () => {
  check(!!d.getElementById('playBtn') && d.body.textContent.includes('주사위 던전'), 'title screen renders');
  check(!d.querySelector('script[src], link[href^="http"]') && !w.adsbygoogle && !w.adBreak, 'with no publisher ID set, nothing loads from outside (no ads, no web font)');
  check(/@font-face\{font-family:'Black Han Sans';src:url\(data:font\/woff2/.test(html), 'the title font is built into the page');
  check(!!d.querySelector('a[href="privacy.html"]') && !d.querySelector('.adunit'), 'title links the privacy page and shows no ad slot');
  click(d.getElementById('helpBtn')); check(d.body.textContent.includes('하는 법'), 'help opens');
  click(d.getElementById('closeHelp')); check(!!d.getElementById('playBtn'), 'help closes to title');
  check(d.querySelectorAll('[data-hero]').length === 4 && d.querySelectorAll('.hpick.locked').length === 3, 'hero picker shows 4 heroes, 3 locked');
  click(d.querySelector('[data-hero="gambler"]')); check(w.DDUI.state().store.hero === 'wanderer' && d.getElementById('hinfo').textContent.includes('7층'), 'a locked hero explains how to unlock it');
  check(!d.getElementById('contBtn') && !d.getElementById('newBtn') && !d.getElementById('ascDn') && !d.getElementById('ascUp'), 'retired free-run and ascension controls are absent');
  click(d.getElementById('setBtn')); check(!!d.getElementById('tgSnd') && !d.getElementById('quitBtn'), 'settings open from the title');
  click(d.getElementById('closeMenu'));
  check(!!d.getElementById('achBtn') && d.getElementById('achBtn').textContent.includes('0/19') && !!d.getElementById('codexBtn') && !!d.getElementById('weekBtn'), 'title shows achievements 0/19, the combo codex and this week');
  click(d.getElementById('achBtn')); check(d.querySelectorAll('.achr').length === 19 && !d.querySelector('.achr.on') && d.body.textContent.includes('보상: 카드'), 'achievement list opens with 19 locked entries and card rewards');
  click(d.getElementById('closeAch')); check(!!d.getElementById('playBtn') && !w.DDUI.state().achOpen, 'achievement list closes to title');
  click(d.getElementById('playBtn')); await wait(1300);
  check(w.DDUI.state().S.stage && w.DDUI.state().coach === 0 && !!d.getElementById('coach'), 'current Adventure shows the first-run guide');
  ptr(d.querySelector('[data-die="0"]'), 'pointerdown'); w.dispatchEvent(new w.MouseEvent('pointerup', {clientX:10,clientY:10}));
  check(w.DDUI.state().coach === 1 && !!d.getElementById('coach'), 'Adventure guide moves from selecting a die to placing it');
  click(d.getElementById('coachSkip'));
  check(w.DDUI.state().coach === -1 && !d.getElementById('coach') && w.DDUI.state().store.tut, 'Adventure guide can be skipped and stays off');
  click(d.getElementById('menuBtn')); click(d.getElementById('quitBtn')); click(d.getElementById('quitBtn'));
  if (d.getElementById('homeBtn')) click(d.getElementById('homeBtn'));
  click(d.getElementById('dailyBtn')); await wait(300);
  check(w.DDUI.state().mode === 'boon' && d.querySelectorAll('[data-boon]').length === 3 && d.body.textContent.includes('출발 전 축복'), 'a new run starts with a choice of 3 blessings');
  check(w.DDUI.state().S.unlocked.length === 0, 'no locked cards in the pool before any achievement');
  w.DDUI.state().S.boons[0] = 'gold'; // a neutral blessing so the checks below stay exact
  click(d.querySelector('[data-boon="0"]')); await wait(1300);
  check(w.DDUI.state().S.boon && w.DDUI.state().S.phase === 'turn', 'picking a blessing starts the first fight');
  check(w.DDUI.state().S.daily && !d.getElementById('coach'), 'Daily challenge retains its fixed rules without the Adventure guide');
  check(d.querySelectorAll('[data-die]').length === 5 && d.querySelectorAll('[data-card]').length === 4, 'play screen: 5 dice, 4 cards');
  check(!!d.querySelector('.intent'), 'enemy intent shown');
  check(d.querySelector('#battleTurn').textContent === '턴 1' && d.querySelector('#battlePhase').textContent === '내 턴' && d.querySelector('#battleCue').textContent === '남은 주사위 5', 'tabletop cues show the current turn and available dice');
  // tap die via pointer events -> selected
  const UI = w.DDUI;
  ptr(d.querySelector('[data-die="0"]'), 'pointerdown'); w.dispatchEvent(new w.MouseEvent('pointerup', { clientX: 10, clientY: 10 }));
  check(UI.state().sel === 0 && d.querySelector('.die.sel'), 'tapping a die selects it');
  { const S = UI.state().S, n = S.cards.filter((_, i) => w.DD.canPlace(S, 0, i)).length;
    check(d.querySelector('[data-die="0"]').getAttribute('aria-pressed') === 'true' && d.querySelector('#battleCue').textContent === `[${S.dice[0].v}] 놓을 카드 ${n}장`, 'tactile selection announces exact legal placement count');
  }
  ptr(d.querySelector('[data-die="0"]'), 'pointerdown'); w.dispatchEvent(new w.MouseEvent('pointerup', { clientX: 10, clientY: 10 }));
  check(UI.state().S.dice[0].lock && d.querySelector('.die.lock'), 'second tap locks it');
  click(d.getElementById('rerollBtn')); await wait(400);
  check(UI.state().S.rerolls === 1, 'reroll button spends a reroll');
  // keyboard
  w.dispatchEvent(new w.KeyboardEvent('keydown', { key: '2' })); check(UI.state().sel === 1, 'key 2 selects die 2');
  { const die = d.querySelector('[data-die="2"]'), saved = w.DD.serialize(UI.state().S);
    click(die);
    check(UI.state().sel === 2 && die.getAttribute('aria-pressed') === 'true' && JSON.stringify(w.DD.serialize(UI.state().S)) === JSON.stringify(saved), 'native keyboard button activation selects a die without changing the save');
    d.querySelector('[data-card="0"]').focus();
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: '1' }));
    check(d.activeElement.dataset.card === '0', 'refreshing placement previews preserves card focus');
  }
  // play turns by clicking: place every placeable die on blade/shield, end turn, until the floor ends
  let guard = 60;
  while (UI.state().mode === 'play' && guard--) {
    const S = UI.state().S;
    for (let di = 0; di < S.dice.length; di++) {
      for (let ci = 0; ci < S.cards.length; ci++) {
        if (UI.state().mode !== 'play') break;
        if (w.DD.canPlace(S, di, ci)) { UI.selectDie(di); click(d.querySelector(`[data-card="${ci}"]`)); }
      }
    }
    await idle();
    if (UI.state().mode === 'play' && S.phase === 'turn') click(d.getElementById('endBtn'));
    await idle();
  }
  const st = UI.state();
  check(st.mode === 'reward' || st.mode === 'over', 'clicking through a fight reaches the reward or game-over screen (' + st.mode + ')');
  if (st.mode === 'reward') {
    check(d.querySelectorAll('[data-rew]').length >= 2, 'reward options shown');
    check(!!d.querySelector('.spoils .spoils-seal') && d.querySelector('.spoils h2').textContent.includes('돌파'), 'victory record still leads to the original reward choice');
    click(d.querySelector('[data-rew="0"]')); await wait(100);
    if (d.querySelector('[data-rep]')) { click(d.querySelector('[data-rep="0"]')); await wait(100); }
    check(UI.state().mode === 'map' && UI.state().S.floor === 2 && d.querySelectorAll('[data-door]').length === 2, 'picking a reward opens the floor 2 fork with two doors');
    // force a shop door to test buying
    const S2 = UI.state().S; S2.doors = [{ t: 'shop' }, { t: 'event' }]; S2.gold = 300; UI.render();
    click(d.querySelector('[data-door="0"]')); await wait(50);
    check(UI.state().mode === 'shop' && d.querySelectorAll('[data-buy]').length >= 6, 'shop door opens the shop');
    const nCards = S2.cards.length;
    click(d.querySelector('[data-buy="0"]')); await wait(50);
    if (d.querySelector('[data-rep]')) { click(d.querySelector('[data-rep="0"]')); await wait(50); }
    check(S2.gold < 300 && S2.shop.items[0].sold && S2.cards.length >= nCards, 'buying in the shop spends gold');
    const up = S2.shop.items.findIndex(x => x.kind === 'upgrade'); const lv = S2.cards[0].lv;
    click(d.querySelector(`[data-buy="${up}"]`)); await wait(50);
    if (lv < 3) { click(d.querySelector('[data-rep="0"]')); await wait(50); check(S2.cards[0].lv === lv + 1, 'shop upgrade lets you pick a card'); }
    click(d.getElementById('leaveBtn')); await idle();
    check(UI.state().mode === 'play' && UI.state().S.floor === 3, 'leaving the shop starts floor 3');
    check(d.querySelectorAll('.relic').length === UI.state().S.relics.length, 'relic strip matches relics');
    click(d.querySelector('.intent')); check(d.getElementById('hint').textContent.includes('다음 행동'), 'tapping the intent explains it');
    const run = JSON.parse(w.localStorage.getItem('diceDungeon.dailyRun') || 'null');
    check(run && run.floor === 3 && run.phase === 'turn', 'the current Daily checkpoint is saved as you play');
    var savedRun = w.localStorage.getItem('diceDungeon.dailyRun');
    click(d.getElementById('menuBtn')); check(!!d.getElementById('quitBtn') && !!d.getElementById('tgFast'), 'menu in a run has settings and give up');
    click(d.getElementById('tgFast')); check(UI.state().store.fast === true && d.getElementById('tgFast').classList.contains('on'), 'fast-animation toggle works');
    click(d.getElementById('tgFast')); click(d.getElementById('closeMenu')); check(!UI.state().menu && !w.document.getElementById('ov').classList.contains('on'), 'menu closes back to the fight');
  }
  // lose quickly -> over screen
  const S = UI.state().S; S.p.hp = 1; S.p.block = 0; S.e.intent = { t: 'atk', v: 50 };
  await idle(); click(d.getElementById('endBtn')); await idle();
  check(UI.state().mode === 'over' && d.getElementById('againBtn'), 'game over screen with retry');
  check(+d.getElementById('scoreN').textContent > 0 && d.querySelectorAll('.path .pt').length === UI.state().S.path.length + 1 && !!d.getElementById('shareBtn'), 'game over shows score, path and share');
  check(!w.localStorage.getItem('diceDungeon.dailyRun'), 'a finished run is removed from the save');
  { const st = UI.state().store, k = UI.state().S.stats.kills; check(!!st.played.wanderer && (k > 0) === !!st.ach.first && (k > 0) === d.body.textContent.includes('업적 · 첫 사냥'), 'run end records the hero played and shows newly earned achievements'); }
  if (typeof savedRun === 'string') {
    w.localStorage.setItem('diceDungeon.dailyRun', savedRun);
    click(d.getElementById('homeBtn'));
    check(!!d.getElementById('dailyBtn') && d.getElementById('dailyBtn').classList.contains('on'), 'title offers to continue the current Daily checkpoint');
    click(d.getElementById('dailyBtn')); await wait(300);
    check(UI.state().mode === 'play' && UI.state().S.floor === 3 && d.querySelectorAll('[data-die]').length === 5, 'continue restores the saved fight');
    click(d.getElementById('menuBtn')); click(d.getElementById('quitBtn')); check(!!d.getElementById('quitBtn') && d.getElementById('quitBtn').textContent.includes('한 번 더'), 'give up asks twice');
    click(d.getElementById('quitBtn')); check(!!d.getElementById('playBtn') && !d.getElementById('contBtn') && !w.localStorage.getItem('diceDungeon.dailyRun'), 'giving up clears the save');
  }
  if (d.getElementById('homeBtn')) click(d.getElementById('homeBtn')); check(!!d.getElementById('playBtn'), 'home returns to title');
  const saved = JSON.parse(w.localStorage.getItem('diceDungeon.v1'));
  check(saved && saved.runs === 1 && saved.best >= 1, 'stats saved to localStorage');
  // Current Adventure owns earned cards; Daily still has a fixed empty pool and a saved blessing choice.
  { const st = UI.state().store; st.ach.chain4 = '2026-01-01'; st.ach.win = '2026-01-01'; }
  click(d.getElementById('playBtn')); await wait(300);
  check(UI.state().S.stage && UI.state().S.unlocked.join() === 'link,blood', 'earned card achievements add their cards to the next Adventure pool');
  check(!!w.localStorage.getItem('diceDungeon.map'), 'the current Adventure has a separate checkpoint');
  click(d.getElementById('menuBtn')); click(d.getElementById('quitBtn')); click(d.getElementById('quitBtn')); await idle();
  if (d.getElementById('homeBtn')) click(d.getElementById('homeBtn'));
  click(d.getElementById('dailyBtn')); await wait(300);
  check(JSON.parse(w.localStorage.getItem('diceDungeon.dailyRun')).phase === 'boon', 'the Daily blessing choice is saved');
  const second = UI.state().S.boons[1];
  w.dispatchEvent(new w.KeyboardEvent('keydown', { key: '2' })); await wait(1300);
  check(UI.state().mode === 'play' && UI.state().S.boon === second, 'number keys pick a Daily blessing');
  check(UI.state().S.daily && UI.state().S.seed === w.DD.dailySeed() && UI.state().S.unlocked.length === 0, 'daily run uses the daily seed and no unlocked cards');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})();
