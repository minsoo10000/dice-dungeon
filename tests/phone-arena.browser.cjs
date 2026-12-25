'use strict';
// An upright phone with the browser's bars showing: a first hand of four cards leaves its spare room to the arena, and the
// lesson about the foe's plan leaves both the plan and the foe in sight.
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core'), root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => { const f = path.resolve(root, new URL(q.url, 'http://local').pathname.replace(/^\/dice-dungeon\//, '') || 'index.html'); if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end(); r.setHeader('content-type', f.endsWith('.html') ? 'text/html;charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream'); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  try {
    for (const engine of (process.env.DD_TEST_ENGINES || 'chromium,webkit').split(',')) {
      const b = await pw[engine].launch();
      try {
        for (const locale of ['ko-KR', 'en-US']) {
          const c = await b.newContext({ viewport: { width: 390, height: 664 }, locale, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(String(e))); p.setDefaultTimeout(12000);
          await p.goto('http://127.0.0.1:' + server.address().port + '/dice-dungeon/'); await p.locator('#playBtn').click(); await p.waitForFunction(() => DDUI.state().mode === 'play' && !DDUI.state().busy); await p.locator('#coach').waitFor();
          const box = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height }; }, sel);
          const stage = await box('#stage'), end = await box('#endBtn'); A.ok(stage.h >= 210, 'the arena takes the spare room: ' + stage.h); A.ok(end.b <= 664, 'the end-turn button stays on the screen');
          // an effect is as tall as its own lines, with no hole between them; the foe's plan lies over the gilded frame
          const words = await p.evaluate(() => [...document.querySelectorAll('#cards .ds')].map(e => { const l = parseFloat(getComputedStyle(e).lineHeight), h = e.getBoundingClientRect().height; return { h, l, rows: h / l }; })); A.ok(words.length && words.every(w => w.l <= 18 && Math.abs(w.rows - Math.round(w.rows)) < .1), 'card texts are set tight: ' + JSON.stringify(words));
          A.ok(await p.evaluate(() => +getComputedStyle(document.querySelector('#intentW')).zIndex > +getComputedStyle(document.querySelector('.table-frame')).zIndex), 'the frame does not cut the plan');
          await p.locator('[data-die="0"]').click(); const k = await p.evaluate(() => { const s = DDUI.state().S; return s.cards.findIndex((_, i) => DD.canPlace(s, 0, i)); }); await p.locator('[data-card="' + k + '"]').click(); await p.waitForFunction(() => !DDUI.state().busy && document.querySelector('#coach.low'));
          const note = await box('#coach'), foe = await box('#foe'), apart = o => note.r <= o.l + 1 || note.l >= o.r - 1 || note.b <= o.t + 1 || note.t >= o.b - 1;
          A.ok(apart(foe), 'the lesson leaves the foe in sight: ' + JSON.stringify({ note, foe })); A.ok(apart(await box('#intent')), 'and the plan above it'); A.deepEqual(errors, []); await c.close(); console.log('PASS phone arena', engine, locale);
        }
      } finally { await b.close(); }
    }
  } finally { server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
