module.exports = async (K, a) => {
  const vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open('/dice-dungeon/', { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' });
  const go = async (re, ms) => { const l = p.locator('button:visible').filter({ hasText: re }).first(); if (!await l.count()) { K.log('no ' + re); return false; } await (pc ? l.click({ timeout: 3000 }) : l.tap({ timeout: 3000 })).catch(e => K.log('x ' + re + e.message.split('\n')[0])); await K.wait(ms || 1200); return true; }, btns = async t => K.log(t, await p.locator('button:visible').evaluateAll(l => l.map(e => (e.id ? '#' + e.id : e.className) + ':' + e.innerText.replace(/\s+/g, ' ').slice(0, 40))));
  await K.wait(4000); await K.shot(p, 'title'); await K.audit(p, 'title'); await btns('title'); await p.locator('button:visible').first().tap().catch(() => 0); 
  await go(/모험|시작|Start|Play|출발/, 2500); await K.shot(p, 'step1'); await btns('step1'); await K.audit(p, 'step1');
  for (let i = 2; i < 9; i++) { const done = await go(/시작|출발|확인|계속|전투|고르기|다음|굴리|턴 끝|Start|Next|Continue|Roll|End/, 2500); await K.shot(p, 'step' + i); await btns('step' + i); if (!done) break; } await K.audit(p, 'last');
};
