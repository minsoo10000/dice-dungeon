module.exports = async (K, a) => {
  const vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open('/games/night-stall/', { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' }), b = pc ? s => p.click(s, { timeout: 3000 }).catch(e => K.log('x ' + s)) : s => K.tap(p, s, { timeout: 3000 });
  await K.wait(4000); await K.shot(p, 'title'); await K.audit(p, 'title'); await b('#main'); await K.wait(5000); await K.shot(p, 'start'); await K.audit(p, 'start');
  const r = await p.locator('#scene').boundingBox(); for (const [i, q] of [[.2, .55], [.36, .55], [.82, .6], [.2, .55], [.36, .55], [.82, .6]].entries()) { await p.mouse.click(r.x + r.width * q[0], r.y + r.height * q[1]); await K.wait(3500); await K.shot(p, 'serve' + i); }
  const qb = p.locator('#quickChoices button'); K.log(await qb.allInnerTexts()); await qb.first().click({ timeout: 2000 }).catch(e => K.log('hire ' + e.message.split('\n')[0])); await K.wait(4000); await K.shot(p, 'hire'); for (let i = 0; i < 6; i++) { await K.wait(9000); await K.shot(p, 'night' + i); if (await p.locator('#panel:visible').count()) { await K.audit(p, 'panel'); await b('#main'); await K.wait(1500); await K.shot(p, 'next' + i); } }
};
