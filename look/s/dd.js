module.exports = async (K, a) => {
  const vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open('/dice-dungeon/', { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' }); await K.wait(3500); if (a) await K.shot(p, 'title'); await K.tap(p, '#playBtn'); await K.wait(4000); await K.shot(p, 'start'); await K.audit(p, 'start');
  for (let i = 0; i < 3; i++) { await K.tap(p, '[data-die="' + i + '"]'); await K.wait(500); if (!i) await K.shot(p, 'die'); await K.tap(p, '[data-card="' + (i % 2) + '"]'); await K.wait(700); await K.shot(p, 'placed' + i); await K.wait(1800); }
  await K.shot(p, 'after'); await K.tap(p, '#endBtn'); await K.wait(900); await K.shot(p, 'end0'); await K.wait(2500); await K.shot(p, 'end1'); await K.wait(3000); await K.shot(p, 'turn2'); await K.audit(p, 'turn2');
};
