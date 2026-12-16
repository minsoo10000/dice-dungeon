// UI smoke test in jsdom: boots the page, plays real clicks through a full floor and the reward screen.
// Needs: npm install (jsdom devDependency).
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const errors = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) { w.onerror = (m) => errors.push(String(m)); w.console.error = (...a) => errors.push(a.join(' ')); } });
const w = dom.window, d = w.document;
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const ptr = (el, type) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, clientX: 10, clientY: 10 }));
const wait = ms => new Promise(r => setTimeout(r, ms));
const idle = async () => { for (let i = 0; i < 200 && w.DDUI.state().busy; i++) await wait(50); await wait(30); };

(async () => {
  check(!!d.getElementById('newBtn') && d.body.textContent.includes('주사위 던전'), 'title screen renders');
  click(d.getElementById('helpBtn')); check(d.body.textContent.includes('하는 법'), 'help opens');
  click(d.getElementById('closeHelp')); check(!!d.getElementById('newBtn'), 'help closes to title');
  click(d.getElementById('newBtn')); await wait(400);
  check(d.querySelectorAll('[data-die]').length === 5 && d.querySelectorAll('[data-card]').length === 4, 'play screen: 5 dice, 4 cards');
  check(!!d.querySelector('.intent'), 'enemy intent shown');
  // tap die via pointer events -> selected
  const UI = w.DDUI;
  ptr(d.querySelector('[data-die="0"]'), 'pointerdown'); w.dispatchEvent(new w.MouseEvent('pointerup', { clientX: 10, clientY: 10 }));
  check(UI.state().sel === 0 && d.querySelector('.die.sel'), 'tapping a die selects it');
  ptr(d.querySelector('[data-die="0"]'), 'pointerdown'); w.dispatchEvent(new w.MouseEvent('pointerup', { clientX: 10, clientY: 10 }));
  check(UI.state().S.dice[0].lock && d.querySelector('.die.lock'), 'second tap locks it');
  click(d.getElementById('rerollBtn')); await wait(400);
  check(UI.state().S.rerolls === 1, 'reroll button spends a reroll');
  // keyboard
  w.dispatchEvent(new w.KeyboardEvent('keydown', { key: '2' })); check(UI.state().sel === 1, 'key 2 selects die 2');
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
  }
  // lose quickly -> over screen
  const S = UI.state().S; S.p.hp = 1; S.p.block = 0; S.e.intent = { t: 'atk', v: 50 };
  await idle(); click(d.getElementById('endBtn')); await idle();
  check(UI.state().mode === 'over' && d.getElementById('againBtn'), 'game over screen with retry');
  click(d.getElementById('homeBtn')); check(!!d.getElementById('newBtn'), 'home returns to title');
  const saved = JSON.parse(w.localStorage.getItem('diceDungeon.v1'));
  check(saved && saved.runs === 1 && saved.best >= 1, 'stats saved to localStorage');
  click(d.getElementById('dailyBtn')); await wait(400);
  check(UI.state().S.daily && UI.state().S.seed === w.DD.dailySeed(), 'daily run uses the daily seed');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})();
