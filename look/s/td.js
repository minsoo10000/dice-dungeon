module.exports = async (K, a) => {
  const at = '/games/tower-defense/', vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open(at, { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' }); await K.wait(5000); await K.shot(p, 'title'); await K.audit(p, 'title');
  await K.tap(p, '#btnPlay').catch(() => 0); if (pc) await p.click('#btnPlay').catch(() => 0); await K.wait(4000); await K.shot(p, 'start'); await K.audit(p, 'start'); K.log(await p.evaluate(() => { const S = window.LG3 || window.GD3; return Object.keys(window).filter(k => /3$|^LG|^TD|UI$/.test(k)); }));
  const b = pc ? s => p.click(s, { timeout: 3000 }).catch(e => K.log('x ' + s)) : s => K.tap(p, s, { timeout: 3000 });
  await b('#bSummon'); await K.wait(1500); await K.shot(p, 'summon1'); await b('#bSummon'); await K.wait(1200); await b('#bSummon'); await K.wait(1200); await K.shot(p, 'summon3'); await b('#callBtn'); await K.wait(6000); await K.shot(p, 'wave'); await K.wait(6000); await K.shot(p, 'wave2'); await b('#bSummon'); await b('#bSummon'); await b('#bKup'); await K.wait(1000); await K.shot(p, 'kup'); await K.audit(p, 'kup'); await b('#kupClose'); await K.wait(8000); await K.shot(p, 'later'); await K.audit(p, 'later'); await b('#bPause'); await K.wait(800); await K.shot(p, 'pause');
};
