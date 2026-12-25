module.exports = async (K, a) => {
  const vp = a === 'land' ? [844, 390] : a === 'pc' ? [1440, 900] : [390, 664], pc = a === 'pc';
  const p = await K.open('/games/idle-adventure/', { vp, touch: !pc, dsf: pc ? 1 : 2, lang: a === 'en' ? 'en' : 'ko' }), b = pc ? s => p.click(s, { timeout: 3000 }).catch(e => K.log('x ' + s)) : s => K.tap(p, s, { timeout: 3000 });
  await K.wait(5000); await K.shot(p, 'title'); await K.audit(p, 'title'); await b('#titleGo'); await K.wait(3000); await K.shot(p, 'start'); await K.audit(p, 'start'); await K.wait(5000); await K.shot(p, 'fight');
  await b('#btnMain'); await K.wait(1500); await K.shot(p, 'main1'); await b('#btnMain'); await K.wait(5000); await K.shot(p, 'main2'); const tabs = await p.evaluate(() => Array.from(document.querySelectorAll('nav button')).map(e => (e.id || e.dataset.tab || '') + '|' + e.innerText.trim() + '|' + e.outerHTML.slice(0, 120))); K.log(tabs);
  const n = await p.locator('nav button').count(); for (let i = 0; i < n; i++) { await (pc ? p.locator('nav button').nth(i).click({ timeout: 2500 }) : p.locator('nav button').nth(i).tap({ timeout: 2500 })).catch(e => K.log('tab ' + i + ' ' + e.message.split('\n')[0])); await K.wait(1300); await K.shot(p, 'tab' + i); await K.audit(p, 'tab' + i); await p.keyboard.press('Escape'); await K.wait(300); }
  await K.wait(9000); await K.shot(p, 'later'); await b('#btnSettings'); await K.wait(700); await K.shot(p, 'settings');
};
