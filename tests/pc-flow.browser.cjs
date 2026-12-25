'use strict';
// Route only the generated local files. Every run has its own empty storage.
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const flatPicture = require('./webkit-flat.cjs');
const origin = 'https://minsoo10000.github.io';
const root = path.resolve(__dirname, '..');
const base = '/dice-dungeon/';
async function check(browser, width, height, locale) {
  const context = await browser.newContext({
    viewport: { width, height }, locale, reducedMotion: 'reduce',
    hasTouch: width < 500, serviceWorkers: 'block'
  });
  if (browser.browserType().name() === 'webkit') await flatPicture(context); // see webkit-flat.cjs
  try {
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(browser.browserType().name() === 'webkit' ? 20000 : 6000); // WebKit on the CI runner sometimes answers the first click on a fresh page late
    page.setDefaultNavigationTimeout(30000); // WebKit's first cold load on the CI runner can take over 6 s
    page.on('pageerror', e => errors.push(String(e)));
    await context.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.origin !== origin || !u.pathname.startsWith(base)) return route.abort();
      const file = path.resolve(root, u.pathname.slice(base.length) || 'index.html');
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
        return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ path: file });
    });
    const key = k => page.keyboard.press(k);
    const box = id => page.locator(id).boundingBox();
    const click = id => page.locator(id).click();
    const focused = css => page.evaluate(s => document.activeElement.matches(s), css);
    const home = origin + base;
    await page.goto(home);
    if (width >= 1000) {
      const back = await box('#hubLink'), play = await box('#playBtn'), settings = await box('#setBtn');
      const grown = await page.evaluate(() => { const e = document.querySelector('#hubLink'); return e.getBoundingClientRect().height / e.offsetHeight; }); // a big monitor shows the whole page larger
      assert.ok(back.height >= 40 && back.height <= 56 * grown && grown < 1.4, JSON.stringify({ back, grown }));
      assert.ok(play.y > back.y + back.height && settings.y + settings.height <= height);
      assert.ok((await box('.scene')).x < play.x);
    }
    await click('#playBtn');
    await page.waitForSelector('#coach');
    if (width >= 1000) {
      const card = await box('#cards .card:last-child'), end = await box('#endBtn');
      assert.ok(card.y + card.height <= end.y && end.y + end.height <= height, JSON.stringify({card,end}));
    }
    // the guide walk-through must not end early because a random opening placement won the first fight
    await page.evaluate(() => { const s = DDUI.state().S; s.e.hp = s.e.maxHp = 999; });
    for (let step = 0; step < 5; step++) {
      await page.waitForFunction(i => DDUI.state().coach === i && !DDUI.state().busy, step);
      if (step === 1) {
        await key('Escape');
        assert.equal(await page.evaluate(() => DDUI.state().coach), 0);
        await click('[data-die="0"]');
        await click('#menuBtn');
      } else await key('Escape');
      await page.waitForSelector('#closeMenu');
      assert.equal(await page.isVisible('#coach'), false);
      assert.ok(await focused('#ov *'));
      await click('#closeMenu');
      await page.waitForSelector('#coach');
      assert.equal(await page.evaluate(() => DDUI.state().coach), step);
      if (step === 0) await click('[data-die="0"]');
      else if (step === 1) await page.locator('#cards .ok').first().click();
      else await click('#coachNext');
    }
    // Controlled combat and currency fixtures, with the real UI and event playback.
    await page.evaluate(() => {
      const s = DDUI.state().S;
      s.e.intent = { t: 'multi', n: 3, v: 4 }; s.e.str = 0;
      s.p.block = 6;
    });
    const before = await page.evaluate(() => DDUI.state().S.p.hp);
    await click('#endBtn');
    await page.waitForFunction(() => !DDUI.state().busy);
    assert.equal(before - await page.evaluate(() => DDUI.state().S.p.hp), 6);
    assert.match(await page.innerText('#battleCue'), /6.*6/);
    for (const missing of [0, 1]) {
      await page.evaluate(n => {
        const s = DDUI.state().S;
        s.p.hp = s.p.maxHp - n;
        s.phase = 'reward'; s.rewards = [{ kind: 'heal', v: 20 }];
        DDUI._sync(); DDUI.render();
      }, missing);
      const heal = page.locator('[data-rew="0"]');
      assert.equal(await heal.isDisabled(), !missing);
      assert.match(await heal.innerText(), new RegExp('(?:체력 |Heal )' + missing));
    }
    await page.evaluate(() => DDUI._endRun());
    for (const runes of [3,11,12,13]) {
      await page.evaluate(n => { DDUI.state().store.runes = n; DDUI.render(); }, runes);
      const msg = await page.innerText('.goal b');
      if (runes < 12) assert.ok(msg.includes(locale === 'ko' ? '룬 ' + (12-runes) + '개 더' : 'upgrade: ' + (12-runes)), msg);
      else assert.match(msg, /강화할 수 있어요|ready to spend/);
    }
    assert.deepEqual(errors, []);
    console.log('PASS', browser.browserType().name(), width, height, locale);
  } finally { await context.close(); }
}
(async () => {
  for (const engine of ['chromium', 'webkit']) {
    const browser = await pw[engine].launch();
    try {
      for (const size of [[1280,720,'ko'],[1920,1080,'en'],[1024,640,'ko'],[390,844,'en']])
        await check(browser, ...size);
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
