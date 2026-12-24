// Letter shortcuts work in Korean input mode, and Space rerolls after End Turn was clicked with the mouse.
'use strict';
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'));
const server = http.createServer((q, r) => { if (q.url !== '/') return r.writeHead(404).end(); r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(html); });
(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  try {
    for (const engine of ['chromium', 'webkit']) {
      const b = await pw[engine].launch({ headless: true });
      try {
        const c = await b.newContext({ viewport: { width: 1280, height: 720 }, locale: 'ko-KR', reducedMotion: 'reduce' }), p = await c.newPage(), errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.goto('http://127.0.0.1:' + server.address().port + '/');
        const press = (key, code) => p.evaluate(([key, code]) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true })), [key, code]);
        const idle = () => p.waitForFunction(() => !DDUI.state().busy);
        const muted = await p.evaluate(() => DDUI.state().store.muted);
        await press('\u3161', 'KeyM');
        A.equal(await p.evaluate(() => DDUI.state().store.muted), !muted, 'M in Korean input mode');
        await p.locator('#playBtn').click();
        await p.waitForFunction(() => DDUI.state().S && DDUI.state().S.phase === 'turn');
        await idle();
        if (await p.locator('#coachSkip').count()) await p.locator('#coachSkip').click();
        await p.evaluate(() => DDUI.state().S.dice.forEach(d => { d.lock = false; }));
        await press('1', 'Digit1');
        A.equal(await p.evaluate(() => DDUI.state().sel), 0);
        await press('\u3163', 'KeyL');
        A.equal(await p.evaluate(() => DDUI.state().S.dice[0].lock), true, 'L in Korean input mode locks the selected die');
        await p.locator('#endBtn').click();
        await idle();
        A.equal(await p.evaluate(() => DDUI.state().mode), 'play');
        A.notEqual(await p.evaluate(() => document.activeElement && document.activeElement.id), 'endBtn', 'a mouse press lets go of End Turn');
        const turn = await p.evaluate(() => ({ turn: DDUI.state().S.turn, rerolls: DDUI.state().S.rerolls }));
        await p.keyboard.press('Space');
        await idle();
        const after = await p.evaluate(() => ({ turn: DDUI.state().S.turn, rerolls: DDUI.state().S.rerolls }));
        A.equal(after.turn, turn.turn, 'Space did not end another turn');
        A.equal(after.rerolls, turn.rerolls - 1, 'Space rerolled');
        // a die kept with the mouse stays kept when Space rerolls the others (Space used to press the lock button again)
        const die = await p.evaluate(() => DDUI.state().S.dice.findIndex(d => !d.used && !d.seal));
        await p.evaluate(() => { DDUI.state().S.rerolls = 2; });
        await p.locator('[data-die="' + die + '"]').click();
        await p.locator('#lockSelected').click();
        A.equal(await p.evaluate(i => DDUI.state().S.dice[i].lock, die), true, 'the button keeps the die');
        await p.keyboard.press('Space');
        await idle();
        A.deepEqual(await p.evaluate(i => [!!DDUI.state().S.dice[i].lock, DDUI.state().S.rerolls], die), [true, 1], 'Space rerolls the others and leaves the kept die alone');
        A.deepEqual(errors, []);
        await c.close();
        console.log('PASS shortcut keys', engine);
      } finally { await b.close(); }
    }
  } finally { server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; server.close(); });
