module.exports = async (K, a) => {
  const vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open('/games/bounce-brigade/', { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' }), b = pc ? s => p.click(s, { timeout: 3000 }).catch(e => K.log('x ' + s)) : s => K.tap(p, s, { timeout: 3000 });
  await K.wait(4000); await K.shot(p, 'title'); await K.audit(p, 'title'); await b('#btnPlay'); await K.wait(3000); await K.shot(p, 'start'); await K.audit(p, 'start'); if (await p.locator('#tut:visible').count()) { await b('#btnTutOk'); await K.wait(900); await K.shot(p, 'start2'); }
  for (let i = 0; i < 7; i++) {
    const r = await p.locator('#arena').boundingBox(); if (!r) break; const x = r.x + r.width / 2, y = r.y + r.height * .8; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 30 - i * 14, y + 30, { steps: 4 }); await p.mouse.move(x + 30 - i * 20, r.y + r.height * .3, { steps: 6 }); if (i < 2) await K.shot(p, 'aim' + i); await p.mouse.up(); await K.wait(1500); await K.shot(p, 'fly' + i); await K.wait(7000);
    if (await p.locator('#pickCards button:visible').count()) { await K.shot(p, 'pick' + i); await K.audit(p, 'pick'); await b('#pickCards button'); await K.wait(1200); }
  }
  await K.shot(p, 'later'); await K.audit(p, 'later'); await b('#btnPause'); await K.wait(600); await K.shot(p, 'pause'); await b('#btnGiveUp'); await K.wait(500); await b('#btnGiveUp'); await K.wait(2500); await K.shot(p, 'result'); await K.audit(p, 'result'); await b('#btnResShop'); await K.wait(900); await K.shot(p, 'shop'); await K.audit(p, 'shop');
};
