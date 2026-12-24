'use strict';
// The tray button places the remaining dice, stops for the player's hand, and never ends the turn. Holding a rune upgrade keeps buying.
const A = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.join(__dirname, '..'), server = http.createServer((q, r) => { const f = path.join(root, new URL(q.url, 'http://x').pathname.replace(/^\/dice-dungeon\/?/, '') || 'index.html'); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.setHeader('Content-Type', f.endsWith('.js') ? 'application/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream'); r.end(d); }); });
(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  for (const engine of (process.env.DD_TEST_ENGINES || 'chromium,webkit').split(',')) {
    const b = await pw[engine].launch({ headless: true });
    try {
      for (const [viewport, locale] of [[{ width: 390, height: 780 }, 'ko-KR'], [{ width: 1365, height: 900 }, 'en-US']]) {
        const c = await b.newContext({ viewport, locale, serviceWorkers: 'block' }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(15000);
        await p.goto('http://127.0.0.1:' + server.address().port + '/dice-dungeon/?flat');
        await p.evaluate(() => { const chain = DD.newChain; DD.newChain = o => chain({ ...o, seed: 77 }); });
        await p.click('#playBtn'); await p.locator('#coachSkip').waitFor(); A.equal(await p.locator('#autoPlace').isVisible(), false, 'the first lesson is played by hand');
        await p.click('#coachSkip'); const auto = p.locator('#autoPlace'); await auto.waitFor();
        const used = () => p.evaluate(() => DDUI.state().S.dice.filter(d => d.used).length), turn = () => p.evaluate(() => DDUI.state().S.turn);
        const q = await auto.boundingBox(); A.ok(q.height >= 28 && q.x >= 0 && q.x + q.width <= viewport.width);
        // a die in the hand brings the lock and clear buttons back
        await p.locator('[data-die]').first().click(); A.equal(await auto.isVisible(), false); A.ok(await p.locator('#lockSelected').isVisible()); await p.click('#clearSelected'); A.ok(await auto.isVisible());
        // stops for the player
        await auto.click(); await p.waitForFunction(() => DDUI.state().S.dice.some(d => d.used)); await p.locator('.top').click({ position: { x: 120, y: 10 } }); const stopped = await used(); await p.waitForTimeout(1300); A.equal(await used(), stopped, 'a press anywhere takes over');
        // runs to the end, leaves the turn to the player
        if (await auto.isVisible()) { await auto.click(); await p.waitForFunction(() => DDUI.state().S.phase !== 'turn' || !DD.suggest(DDUI.state().S)); A.ok(await used() >= stopped); }
        A.equal(await turn(), 1, 'it never ends the turn');
        // End turn pressed while the dice are still going down: every die it would have placed is placed first, then the turn ends once
        p.on('console', m => console.log('PAGE', m.text())); p.on('crash', () => console.log('CRASH')); p.on('framenavigated', f => console.log('NAV', f.url()));
        await p.evaluate(() => { let f = 0, last = performance.now(), gap = 0; const r = () => { f++; requestAnimationFrame(r); }; r(); window.addEventListener('error', e => console.log('ERR ' + e.message + ' ' + (e.error && e.error.stack)));
          for (const t of ['pointerdown', 'click', 'keydown', 'blur', 'focus', 'visibilitychange', 'pagehide', 'resize']) window.addEventListener(t, e => console.log('EV ' + t + ' ' + ((e.target && (e.target.id || e.target.className)) || '')), true);
          setInterval(() => { const n = performance.now(); let x; try { const d = DDUI.state(), s = d.S; x = { turn: s && s.turn, ph: s && s.phase, busy: d.busy, mode: d.mode, hp: s && s.p && s.p.hp, ehp: s && s.e && s.e.hp, menu: d.menu, coach: d.coach, dice: s && s.dice && s.dice.map(x => x.v + (x.used ? 'u' : '')).join(), au: document.getElementById('autoPlace')?.textContent, hint: document.getElementById('hint')?.textContent }; } catch (e) { x = String(e); } console.log('HB', Math.round(n), 'gap', Math.round(n - last), 'raf', f, JSON.stringify(x)); last = n; f = 0; }, 400); });
        const fresh = p.locator('#endBtn'); await fresh.click(); A.equal(await auto.isVisible(), false, 'nothing to press while the enemy acts');
        await p.waitForFunction(() => DDUI.state().S.turn === 2 && !DDUI.state().busy); await auto.waitFor();
        await p.evaluate(() => { window.placed = 0; const place = DD.place; DD.place = (...a) => { const ok = place(...a); if (ok) window.placed++; return ok; }; const s = DDUI.state().S; s.e.hp = s.e.maxHp = 9999; });
        const due = await p.evaluate(() => { const s = DD.restore(DD.serialize(DDUI.state().S)); let n = 0, m; while ((m = DD.suggest(s)) && DD.place(s, m.di, m.ci)) n++; window.placed = 0; return n; });
        A.ok(due >= 2); await auto.click(); await p.waitForFunction(() => window.placed >= 1); await fresh.click(); await p.waitForFunction(() => DDUI.state().S.turn >= 3); A.equal(await p.evaluate(() => window.placed), due, 'nothing is thrown away'); A.equal(await turn(), 3, 'one turn ended');
        // hold a rune upgrade
        await p.evaluate(() => { const k = 'diceDungeon.v1', d = JSON.parse(localStorage.getItem(k) || '{}'); d.runes = 1e6; d.tut = true; localStorage.setItem(k, JSON.stringify(d)); });
        await p.reload(); await p.click('#mapBtn'); await p.click('#upgBtn'); const sum = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('diceDungeon.v1')).upg || {}).reduce((a, x) => a + x, 0)), start = await sum();
        await p.locator('[data-upg]').first().hover(); /* waits until the panel has stopped sliding in */ await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up();
        const held = await sum(); A.ok(held >= start + 4, 'hold bought ' + (held - start)); await p.waitForTimeout(500); A.equal(await sum(), held);
        A.deepEqual(errors, []); await c.close(); console.log('PASS auto place + hold', engine, viewport.width, locale);
      }
    } finally { await b.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
