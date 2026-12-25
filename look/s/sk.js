module.exports = async (K, a) => {
  const vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open('/games/skiffstamp/', { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' }), b = pc ? s => p.click(s, { timeout: 3000 }).catch(e => K.log('x ' + s)) : s => K.tap(p, s, { timeout: 3000 });
  await K.wait(4000); await K.shot(p, 'title'); await K.audit(p, 'title'); K.log(await p.evaluate(() => document.querySelector('#ui').innerHTML.slice(0, 1500))); await b('#play'); await K.wait(1500); await K.shot(p, 'pre'); await K.audit(p, 'pre'); await b('#launch'); await K.wait(1200); await K.shot(p, 'fly0');
  for (let i = 0; i < 12; i++) { await p.mouse.click(vp[0] / 2, vp[1] * .6); await K.wait(1800); if (i % 2 === 0) await K.shot(p, 'fly' + (i + 1)); }
  await K.audit(p, 'fly'); await K.wait(6000); await K.shot(p, 'end'); await K.audit(p, 'end'); K.log(await p.evaluate(() => document.querySelector('#ui').innerHTML.slice(0, 2500)));
};
