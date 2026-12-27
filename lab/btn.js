// do the two big buttons stay while a die is in hand, sideways? before and after this round
module.exports = async ({ open, sleep, arg }) => {
  const [kind] = arg.split('_'), dir = kind === 'old' ? '/old/dice-dungeon/' : '/dice-dungeon/', G = require('../seed.js'); let state;
  const p = await open(dir, { wait: 2500, init: `if(!localStorage.getItem('diceDungeon.v1'))localStorage.setItem('diceDungeon.v1',JSON.stringify({schema:7,runs:6,stages:{'1-1':7},hero:'wanderer',muted:true,tut:true}))` });
  await p.tap('#playBtn', { wait: 2600 });
  if (kind === 'wc') await p.addStyleTag({ content: '#app>.actions{will-change:transform}' });
  if (kind === 'flat') await p.addStyleTag({ content: '#app>.actions{z-index:auto;background:none}#app>.actions>.btn{transform:none;filter:none}' });
  const facts = () => p.evaluate(() => ['rerollBtn', 'endBtn'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); let o = 1, v = ''; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); o *= +s.opacity; v = v || (s.visibility !== 'visible' ? s.visibility : ''); } return id + ' ' + [r.left, r.top, r.width, r.height].map(Math.round) + ' op' + o + v + (e.disabled ? ' off' : '') + ' top:' + (t && (t.id || t.className)) + ' an' + e.getAnimations({ subtree: true }).map(a => (a.animationName || a.transitionProperty) + '@' + Math.round(a.currentTime)).join('/'); }).join(' | '));
  for (let i = 0; i < 14; i++) { await p.evaluate(i => { const S = DDUI.state().S; DDUI.selectDie(i % 5); }, i); await sleep(900); await p.shot('a' + i, 30); }
  console.log(await facts());
};
