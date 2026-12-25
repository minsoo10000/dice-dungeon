module.exports = async K => {
  let p = await K.open('/games/', { q: '', vp: [390, 664] }); await K.wait(1200); await K.shot(p, 'hub'); await K.audit(p, 'hub'); await p.mouse.wheel(0, 560); await K.wait(500); await K.shot(p, 'hub2'); await p.mouse.wheel(0, 560); await K.wait(500); await K.shot(p, 'hub3'); await p.mouse.wheel(0, 900); await K.wait(500); await K.shot(p, 'hub4');
  p = await K.open('/games/', { q: '', vp: [844, 390] }); await K.wait(1000); await K.shot(p, 'hub-land'); p = await K.open('/games/', { q: '', vp: [1440, 900], dsf: 1, touch: false }); await K.wait(1000); await K.shot(p, 'hub-pc');
  p = await K.open('/games/', { q: '', vp: [390, 664], lang: 'en' }); await K.wait(1000); await K.shot(p, 'hub-en');
};
