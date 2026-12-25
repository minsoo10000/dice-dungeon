module.exports = async (K, a) => {
  const vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open('/games/auto-battle/', { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' }), b = pc ? s => p.click(s, { timeout: 3000 }).catch(e => K.log('x ' + s)) : s => K.tap(p, s, { timeout: 3000 });
  await K.wait(4000); await K.shot(p, 'title'); await K.audit(p, 'title'); await b('#btnPlay'); await K.wait(2500); await K.shot(p, 'start'); await K.audit(p, 'start');
  for (let i = 0; i < 9; i++) { await K.wait(5000); if (await p.locator('#tut:visible').count()) { await K.shot(p, 'tut'); await b('#btnTutOk'); } if (await p.locator('#offerCards button:visible').count()) { await K.shot(p, 'offer' + i); if (!i) await K.audit(p, 'offer'); await b('#offerCards button'); await K.wait(1200); } else await K.shot(p, 'play' + i); }
  await K.audit(p, 'play'); await b('#btnFlare'); await K.wait(400); await K.shot(p, 'flare'); await b('#btnPause'); await K.wait(700); await K.shot(p, 'pause'); await b('#btnGiveUp'); await K.wait(500); await b('#btnGiveUp'); await K.wait(3500); await K.shot(p, 'result'); await K.audit(p, 'result'); await b('#btnResCamp'); await K.wait(900); await K.shot(p, 'camp'); await K.audit(p, 'camp');
};
