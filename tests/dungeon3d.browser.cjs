'use strict';
// The 3D pictures in a real browser: they start, the camera stays put while a fight is played with real taps, the dice show the
// values of the engine, a lost graphics context or a far too slow machine brings the drawn picture back, and ?flat never loads the kernel.
//   node tests/dungeon3d.browser.cjs      (needs playwright)
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core'), root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => { const f = path.join(root, new URL(q.url, 'http://x').pathname.replace(/^\/dice-dungeon\//, '') || 'index.html'); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const base = 'http://127.0.0.1:' + server.address().port + '/dice-dungeon/index.html';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (q, v) => { const c = await b.newContext({ viewport: v, serviceWorkers: 'block', hasTouch: true, locale: 'ko-KR' }), p = await c.newPage(); p.errors = []; p.asked = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('request', r => p.asked.push(r.url())); await p.goto(base + q); return p; };
  const on = p => p.waitForFunction(() => window.DD3 && DD3.on, null, { timeout: 60000 });
  const pic = p => p.evaluate(() => ({ on: DD3.on, canvas: document.querySelectorAll('.g3d').length, room: getComputedStyle(document.querySelector('.bg>svg')).display !== 'none', die: getComputedStyle(document.querySelector('#dice .cube')).visibility }));
  async function run(v, name) {
    const p = await open('?3d=1', v); await on(p); await p.waitForTimeout(500); A.equal(await p.locator('.scene .g3d').count(), 1); await p.locator('#playBtn').click();
    // wait for the first 3D frames of the fight (room + dice tray) instead of a fixed pause: software WebGL on a busy runner can take longer than 1.5 s
    await p.waitForFunction(() => document.querySelectorAll('.g3d').length === 2 && getComputedStyle(document.querySelector('#dice .cube')).visibility === 'hidden', null, { timeout: 30000 }).catch(() => {});
    A.deepEqual(await pic(p), { on: true, canvas: 2, room: false, die: 'hidden' }, name);
    const cam = () => p.evaluate(() => { const c = DD3.stage.camera, r = document.querySelector('#stage .g3d').getBoundingClientRect(); return [...c.matrixWorld.elements, ...c.projectionMatrix.elements, r.left, r.top].map(n => +n.toFixed(4)).join(); }), first = await cam();
    const skip = p.getByText('건너뛰기'); if (await skip.count()) await skip.first().click();
    for (let i = 0; i < 2; i++) { const d = p.locator('#dice .die:not(.used)').first(); await d.click(); A.equal(await cam(), first, name + ': the camera moved'); await p.locator('#cards [data-card="' + i + '"]').click(); await p.waitForTimeout(500); A.equal(await cam(), first, name + ': the camera moved on a hit'); }
    const s = await p.evaluate(() => ({ dice: DDUI.state().S.dice.map(d => d.v), shown: DD3.shown(), stats: DD3.stage.stats() })); A.deepEqual(s.shown, s.dice, name + ': dice values'); A.ok(s.stats.calls > 5 && s.stats.calls < 90 && s.stats.tris < 300000, JSON.stringify(s.stats));
    // the dice as drawn: whole on the felt, and none leaning into the next one (a low, wide tray used to look at them from too near)
    const drawn = await p.evaluate(() => { const c = DD3.tray.camera, k = 1 / Math.tan(c.fov * Math.PI / 360), f = document.querySelector('.tray').getBoundingClientRect(), W = f.width, H = f.height; return { W, dice: [...document.querySelectorAll('#dice>.die')].map(e => { const r = e.getBoundingClientRect(), x = (r.left + r.width / 2 - f.left - W / 2) / 50, h = Math.min(r.width, r.height) / 50 * .43, to = v => W / 2 + v * k / (c.position.z - .3 - h) * H / 2; return [to(x - h), to(x + h)].map(Math.round); }) }; });
    drawn.dice.forEach(([l, r], i) => { A.ok(l >= 0 && r <= drawn.W, name + ': die ' + (i + 1) + ' is cut off ' + JSON.stringify(drawn)); if (i && drawn.dice[i - 1][0] < l) A.ok(l >= drawn.dice[i - 1][1] - 1, name + ': dice ' + i + ' and ' + (i + 1) + ' run into each other ' + JSON.stringify(drawn)); });
    if (await p.locator('#endBtn').isEnabled()) { await p.locator('#endBtn').click(); await p.waitForTimeout(900); A.equal(await cam(), first, name + ': the camera moved on the foe turn'); }
    await p.setViewportSize({ width: v.height, height: v.width }); await p.waitForTimeout(500); await p.setViewportSize(v); await p.waitForTimeout(600); A.deepEqual(p.errors, [], name);
    if(process.env.EVIDENCE_DIR){fs.mkdirSync(process.env.EVIDENCE_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.EVIDENCE_DIR,'webgl-'+name+'.png')});}
    await p.evaluate(() => DD3.stage.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()); await p.waitForFunction(() => !DD3.on, null, { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(300);
    A.deepEqual(await pic(p), { on: false, canvas: 0, room: true, die: 'visible' }, name + ': no fallback'); A.deepEqual(p.errors, [], name); await p.context().close(); console.log('ok', name, 'calls', s.stats.calls, 'triangles', s.stats.tris);
  }
  async function flat() { const p = await open('?flat', { width: 390, height: 844 }); await p.locator('#playBtn').click(); await p.waitForTimeout(500); A.ok(!p.asked.some(u => /g3d\.js/.test(u))); A.equal(await p.locator('.g3d').count(), 0); A.deepEqual(p.errors, []); await p.context().close(); console.log('ok flat'); }
  async function slow() {
    const p = await open('?3d=try', { width: 390, height: 844 }); await on(p); await p.locator('#playBtn').click();
    await p.evaluate(() => { const busy = () => { const t = performance.now(); while (performance.now() - t < 140); requestAnimationFrame(busy); }; busy(); });
    await p.waitForFunction(() => !DD3.on && !document.querySelector('.g3d'), null, { timeout: 60000 }); A.deepEqual(p.errors, []); await p.context().close(); console.log('ok gives up when too slow');
  }
  await Promise.all([run({ width: 390, height: 844 }, 'phone'), run({ width: 1280, height: 720 }, 'desktop'), flat()]); for(const height of [655,740,780])await run({width:390,height},'portrait-'+height); await run({ width: 844, height: 340 }, 'sideways'); await slow(); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
