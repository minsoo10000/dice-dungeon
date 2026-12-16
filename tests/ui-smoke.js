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
    if (UI.state().mode === 'play' && S.phase === 'turn') click(d.getElementById('endBtn'));
    await wait(700);
  }
  const st = UI.state();
  check(st.mode === 'reward' || st.mode === 'over', 'clicking through a fight reaches the reward or game-over screen (' + st.mode + ')');
  if (st.mode === 'reward') {
    check(d.querySelectorAll('[data-rew]').length >= 2, 'reward options shown');
    click(d.querySelector('[data-rew="0"]')); await wait(400);
    const s2 = UI.state();
    if (s2.mode === 'reward') { click(d.querySelector('[data-card="0"]')); await wait(400); }
    check(UI.state().mode === 'play' && UI.state().S.floor === 2, 'picking a reward starts floor 2');
  }
  // lose quickly -> over screen
  const S = UI.state().S; S.p.hp = 1; S.p.block = 0; S.e.intent = { t: 'atk', v: 50 };
  click(d.getElementById('endBtn')); await wait(900);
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
