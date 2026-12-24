'use strict';
// Native mouse/touch plus explicitly controlled multi-pointer interleavings in real browser DOM handlers.
// TEST_BASELINE serves the unmodified historical HTML to prove the same regression fails before the fix.
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http'), cp = require('node:child_process');
const flatPicture = require('./webkit-flat.cjs');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core'), root = path.resolve(__dirname, '..'), out = process.env.EVIDENCE_DIR;
if (out) fs.mkdirSync(out, { recursive: true });
const old = process.env.TEST_BASELINE ? cp.execFileSync('git', ['show', process.env.TEST_BASELINE + ':index.html'], { cwd: root, maxBuffer: 5e6 }) : null;
const server = http.createServer((q, r) => { try {
  let rel = new URL(q.url, 'http://test').pathname.replace(/^\/dice-dungeon\//, '');
  if (!rel) rel = 'index.html'; const f = path.resolve(root, rel);
  if (!f.startsWith(root + path.sep)) return r.writeHead(404).end();
  r.setHeader('content-type', f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html;charset=utf-8');
  r.end(old && rel === 'index.html' ? old : fs.readFileSync(f));
} catch { r.writeHead(404).end(); } });
const state = p => p.evaluate(() => ({ sel: DDUI.state().sel, raw: DD.serialize(DDUI.state().S), inp: DDUI.state().S.inp }));
const save = p => p.evaluate(() => Object.fromEntries(['diceDungeon.v1', 'diceDungeon.run', 'diceDungeon.map', 'diceDungeon.dailyRun', 'diceDungeon.weeklyRun', 'diceDungeon.challengeRun'].map(k => [k, localStorage.getItem(k)])));
async function emit(p, type, target, props = {}) {
  await p.evaluate(({ type, target, props }) => { const el = document.querySelector(target); if (!el) throw Error('Missing ' + target);
    const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 51, isPrimary: true,
      pointerType: 'touch', button: 0, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, ...props }));
  }, { type, target, props });
}
async function settle(p) { await p.waitForFunction(() => DDUI.state().mode !== 'play' || !DDUI.state().busy, null, { timeout: 20000 }).catch(async e => { throw new Error(e.message + ' ' + JSON.stringify(await p.evaluate(() => { const z = DDUI.state(), s = z.S; return { mode: z.mode, phase: s && s.phase, inp: s && s.inp, foeHp: s && s.e && s.e.hp, hidden: document.hidden, focus: document.hasFocus(), ov: document.getElementById('ov').className }; }))); }); }
async function lane(b, en, width, height) {
  const phone = width < 500, c = await b.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, locale: phone ? 'ko-KR' : 'en-US', serviceWorkers: 'block', ...(en === 'webkit' ? { reducedMotion: 'reduce' } : {}) /* WebKit: see webkit-flat.cjs on crashes with motion on */ });
  if (en === 'webkit') await flatPicture(c); // see webkit-flat.cjs (with the software 3D layer the WebKit page also crashed here once)
  const p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const press = s => phone ? p.locator(s).tap() : p.locator(s).click();
  try {
    await p.goto('http://127.0.0.1:' + server.address().port + '/dice-dungeon/');
    await p.waitForFunction(() => window.DDUI && document.querySelector('#playBtn'));
    await press('#playBtn'); if (await p.locator('[data-boon="0"]').count()) await press('[data-boon="0"]');
    await p.waitForFunction(() => DDUI.state().mode === 'play' && !DDUI.state().busy);
    if (await p.locator('#coachSkip').isVisible()) await press('#coachSkip');
    const first = await state(p), initialSave = await save(p);
    // Non-primary mouse buttons never select, lock, consume a die or modify a checkpoint.
    for (const button of ['right', 'middle']) for (let n = 0; n < 2; n++) await p.locator('#dice [data-die="0"]').click({ button });
    A.deepEqual(await state(p), first, 'right/middle mouse must not select or lock a die');
    A.deepEqual(await save(p), initialSave, 'auxiliary mouse must not write a checkpoint');
    // The normal native input path still selects, locks, unlocks and clears selection.
    await press('#dice [data-die="0"]'); A.equal((await state(p)).sel, 0);
    await press('#dice [data-die="0"]'); A.equal(await p.evaluate(() => DDUI.state().S.dice[0].lock), true);
    await press('#dice [data-die="0"]'); await press('#dice [data-die="0"]');
    A.equal(await p.evaluate(() => DDUI.state().S.dice[0].lock), false);
    const stable = await state(p), stableSave = await save(p);
    // Controlled two-finger ordering: only the pointer that began a gesture may complete or cancel it.
    await emit(p, 'pointerdown', '#dice [data-die="0"]');
    await emit(p, 'pointerdown', '#dice [data-die="1"]', { pointerId: 52, isPrimary: false });
    await emit(p, 'pointerup', '#dice [data-die="1"]', { pointerId: 52, isPrimary: false });
    A.deepEqual(await state(p), stable, 'secondary release cannot choose the other die');
    await emit(p, 'pointercancel', '#dice [data-die="1"]', { pointerId: 52, isPrimary: false });
    await emit(p, 'pointerup', '#dice [data-die="0"]'); A.equal((await state(p)).sel, 0);
    await press('#clearSelected');
    // A cancelled drag restores selection and removes both its ghost and card highlight, without spending anything.
    const pair = await p.evaluate(() => { const s = DDUI.state().S; for (let d = 0; d < s.dice.length; d++) for (let k = 0; k < s.cards.length; k++) if (DD.canPlace(s, d, k)) return [d, k]; });
    A.ok(pair, 'real first encounter has a playable die/card');
    const die = '#dice [data-die="' + pair[0] + '"]', card = '#cards [data-card="' + pair[1] + '"]';
    const beforeCancel = await state(p), beforeCancelSave = await save(p);
    await emit(p, 'pointerdown', die); await emit(p, 'pointermove', card);
    A.equal(await p.locator('.die.ghost').count(), 1); A.equal(await p.locator('.card.hover').count(), 1);
    await emit(p, 'pointerup', card, { pointerId: 52, isPrimary: false });
    A.equal((await state(p)).raw, beforeCancel.raw); A.equal(await p.locator('.die.ghost').count(), 1);
    await emit(p, 'pointercancel', card); await emit(p, 'pointerup', card);
    A.deepEqual(await state(p), beforeCancel); A.deepEqual(await save(p), beforeCancelSave);
    A.equal(await p.locator('.die.ghost,.card.hover').count(), 0);
    // A newer keyboard selection owns the next action; the older held pointer cannot spend that other die.
    await emit(p, 'pointerdown', die); await emit(p, 'pointermove', card);
    const other = (pair[0] + 1) % await p.evaluate(() => DDUI.state().S.dice.length);
    await p.keyboard.press(String(other + 1)); const newerSelection = await state(p);
    A.equal(newerSelection.sel, other); A.equal(newerSelection.raw, beforeCancel.raw);
    await emit(p, 'pointerup', card); A.deepEqual(await state(p), newerSelection); A.deepEqual(await save(p), beforeCancelSave);
    A.equal(await p.locator('.die.ghost,.card.hover').count(), 0); await press('#clearSelected');
    // Blur and opening a real pause menu cancel a gesture before its delayed release.
    await emit(p, 'pointerdown', die); await emit(p, 'pointermove', card);
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await emit(p, 'pointerup', card);
    A.deepEqual(await state(p), beforeCancel); A.equal(await p.locator('.die.ghost,.card.hover').count(), 0);
    await emit(p, 'pointerdown', die); await emit(p, 'pointermove', card); await press('#menuBtn');
    await p.waitForSelector('#closeMenu'); const paused = await state(p), pausedSave = await save(p);
    await emit(p, 'pointerup', card); A.deepEqual(await state(p), paused); A.deepEqual(await save(p), pausedSave);
    A.equal(await p.locator('.die.ghost,.card.hover').count(), 0); await press('#closeMenu');
    // Native PC drag, or owned touch stream on the phone, commits the chosen card exactly once.
    const beforePlace = await state(p);
    if (!phone) {
      const d = await p.locator(die).boundingBox(), k = await p.locator(card).boundingBox();
      await p.mouse.move(d.x + d.width / 2, d.y + d.height / 2); await p.mouse.down();
      await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2, { steps: 8 }); await p.mouse.up();
    } else if (en === 'chromium') {
      // Chromium's real touch protocol supplies trusted multi-touch events. WebKit uses the explicit DOM interleaving above.
      await p.evaluate(() => { window.__touchProof = []; for (const type of ['pointerdown', 'pointerup']) document.addEventListener(type, e => window.__touchProof.push({ type, primary: e.isPrimary, trusted: e.isTrusted })); });
      const d = await p.locator(die).boundingBox(), k = await p.locator(card).boundingBox(), session = await c.newCDPSession(p);
      const start = { id: 1, x: d.x + d.width / 2, y: d.y + d.height / 2 }, end = { id: 1, x: k.x + k.width / 2, y: k.y + k.height / 2 }, second = { id: 2, x: d.x + d.width / 2, y: d.y + d.height / 2 };
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [end, second] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [second] });
      A.equal((await state(p)).raw, beforePlace.raw, 'trusted secondary finger release cannot spend the held die');
      A.equal(await p.locator('.die.ghost').count(), 1);
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [end] });
      A.deepEqual(await p.evaluate(() => window.__touchProof), [
        { type: 'pointerdown', primary: true, trusted: true }, { type: 'pointerdown', primary: false, trusted: true },
        { type: 'pointerup', primary: false, trusted: true }, { type: 'pointerup', primary: true, trusted: true }
      ]);
      await session.detach();
    } else { await emit(p, 'pointerdown', die); await emit(p, 'pointermove', card); await emit(p, 'pointerup', card); }
    await settle(p); const placed = await state(p);
    A.ok(placed.inp.startsWith(beforePlace.inp) && /^P/.test(placed.inp.slice(beforePlace.inp.length)), 'owned drag places a card');
    A.equal((placed.inp.slice(beforePlace.inp.length).match(/P/g) || []).length, 1);
    A.equal(await p.locator('.die.ghost,.card.hover').count(), 0);
    // Native touch/mouse taps on the next legal card retain the normal non-drag action too.
    const next = await p.evaluate(() => { const s = DDUI.state().S; for (let d = 0; d < s.dice.length; d++) for (let k = 0; k < s.cards.length; k++) if (DD.canPlace(s, d, k)) return [d, k]; });
    if (next) { await press('#dice [data-die="' + next[0] + '"]'); await press('#cards [data-card="' + next[1] + '"]'); await settle(p); }
    const checkpoint = await state(p), checkpointSave = await save(p);
    if (out) await p.screenshot({ path: path.join(out, en + '-' + width + '-played.png') });
    await p.reload(); await press('#playBtn'); await settle(p);
    A.deepEqual(JSON.parse((await state(p)).raw), JSON.parse(checkpoint.raw), 'all battle fields resume through title; restore may reorder object keys');
    const resumedSave = await save(p); for (const k of ['diceDungeon.dailyRun', 'diceDungeon.weeklyRun', 'diceDungeon.challengeRun']) A.equal(resumedSave[k], checkpointSave[k]);
    A.deepEqual(errors, []); console.log('PASS', en, width, 'native buttons/taps, owned pointers, cancel/blur/menu, drag, checkpoint');
  } finally { await c.close(); }
}
(async () => { await new Promise(r => server.listen(0, '127.0.0.1', r)); try {
  for (const en of (process.env.DD_TEST_ENGINES || 'chromium,webkit').split(',')) { const b = await pw[en].launch({ headless: true }); try {
    for (const [w, h] of [[390, 844], [1280, 800]]) await lane(b, en, w, h);
  } finally { await b.close(); } }
} finally { server.close(); } })().catch(e => { console.error(e); process.exitCode = 1; server.close(); });
