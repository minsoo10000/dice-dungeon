// clean pictures of each 3D scene without the buttons, and what one drawn picture costs
module.exports = async (K, a) => {
  const at = { td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/', dd: '/dice-dungeon/' }[a];
  const p = await K.open(at, { vp: [390, 664], dsf: 2, lang: 'ko' }), b = s => K.tap(p, s);
  const clean = async n => { const st = await p.addStyleTag({ content: 'body *{visibility:hidden!important}canvas{visibility:visible!important}' }); await K.shot(p, n, { q: 92 }); await st.evaluate(e => e.remove()); };
  const cost = n => p.evaluate(() => { const o = {}; for (const k of Object.keys(window)) { try { const s = window[k] && window[k].stage; if (s && s.stats) o[k] = s.stats(); } catch { /* not a stage */ } } return o; }).then(o => K.log('COST', n, o));
  await K.wait(4500);
  if (a === 'td') { await clean('title'); await b('#btnPlay'); await K.wait(3500); await b('#bSummon'); await K.wait(1500); await b('#bSummon'); await K.wait(2500); await clean('a'); await cost('a'); for (let i = 0; i < 3; i++) { await b('#mMerge,.mergeBtn'); await K.wait(1500); } await clean('b'); }
  if (a === 'ia') { await b('#titleGo'); await K.wait(4000); for (let i = 0; i < 8; i++) { await clean('a' + i); await K.wait(1200); } await cost('a'); }
  if (a === 'ab') { await clean('title'); await b('#btnPlay'); for (let i = 0; i < 8; i++) { await K.wait(5000); if (await p.locator('#offerCards button:visible').count()) { await K.shot(p, 'offer' + i); await b('#offerCards button'); await K.wait(1200); } await clean('a' + i); } await cost('a'); }
  if (a === 'bb') { await clean('title'); await b('#btnPlay'); await K.wait(3500); await b('#btnTutOk'); await K.wait(1500); await clean('a'); await cost('a'); const r = await p.locator('#arena').boundingBox(); if (r) { const x = r.x + r.width / 2, y = r.y + r.height * .8; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 30, y + 30, { steps: 3 }); await p.mouse.move(x + 20, r.y + r.height * .3, { steps: 5 }); await clean('aim'); await p.mouse.up(); for (let i = 0; i < 5; i++) { await K.wait(700); await clean('fly' + i); } } }
  if (a === 'ns') { await b('#main'); for (let i = 0; i < 9; i++) { await K.wait(5000); await clean('a' + i); } await cost('a'); }
  if (a === 'sk') { await b('#play'); await K.wait(1500); await b('#launch'); for (let i = 0; i < 9; i++) { await K.wait(900); await clean('a' + i); await p.mouse.click(195, 420); } await cost('a'); }
  if (a === 'dd') { await b('#playBtn'); await K.wait(4000); await b('#coachSkip'); await K.wait(1200); await clean('a'); await K.shot(p, 'hud'); await cost('a'); }
};
