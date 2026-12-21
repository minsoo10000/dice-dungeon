// Browser check in real Chrome: the game installs its offline copy, then opens with the server gone,
// and starts with every outside request (ads included) blocked.
// Needs puppeteer-core and a Chrome: npm install --no-save puppeteer-core@23, then CHROME_PATH=/path/to/chrome node tests/browser-offline.js
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require(process.env.PUPPETEER_PATH || 'puppeteer-core');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.txt': 'text/plain' };
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };

// serve the repo at /dice-dungeon/, like GitHub Pages does
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (!p.startsWith('/dice-dungeon/')) { rsp.writeHead(404); return rsp.end(); }
      p = p.slice('/dice-dungeon/'.length) || 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(f).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

// fail cleanly instead of hanging if Chrome stops answering
setTimeout(() => { console.log('FAIL the browser check timed out'); process.exit(1); }, 90000).unref();

(async () => {
  const srv = await serve(), port = srv.address().port, base = `http://localhost:${port}/dice-dungeon/`;
  const args = ['--no-sandbox'].concat((process.env.CHROME_ARGS || '').split(' ').filter(Boolean));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, args });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  const errors = [], outside = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.setRequestInterception(true);
  page.on('request', r => { const u = r.url(); if (/^https?:\/\/localhost:/.test(u) || u.startsWith('data:')) r.continue(); else { outside.push(u); r.abort(); } });

  await page.goto(base, { waitUntil: 'load' });
  check(await page.$('#playBtn') !== null, 'the game opens with outside requests blocked');
  const man = await page.evaluate(async () => { const r = await fetch('manifest.webmanifest'); const j = await r.json(); const ok = await Promise.all(j.icons.map(i => fetch(i.src).then(x => x.ok))); return { name: j.name, icons: ok.every(Boolean), apple: (await fetch('icons/apple-touch-icon.png')).ok }; });
  check(man.name.includes('주사위 던전') && man.name.includes('Dice Dungeon') && man.icons && man.apple, 'manifest and all icons load');
  // round 11: the same share codes and golden numbers in a real browser as in Node
  {
    const G = require('./golden-lib.js'), fx = f => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
    const res = await page.evaluate((gm, gc, math, d3, d2) => {
      const goldenMath = new Function('return ' + gm)(), goldenCodes = new Function('return ' + gc)();
      const old = d2.codes.filter(f => { const r = window.DD.verifyCode(f.code); return !(r.ok && r.score === f.expect.score); }).length;
      return { math: goldenMath(window.DD, math), codes: goldenCodes(window.DD, d3), old };
    }, G.goldenMath.toString(), G.goldenCodes.toString(), fx('golden-math.json'), fx('dd3-codes.json'), fx('dd2-codes.json'));
    check(!res.math.length && !res.codes.length && !res.old, 'this browser gives the same golden numbers and share-code results as Node' + (res.math.length || res.codes.length || res.old ? ': ' + JSON.stringify(res).slice(0, 200) : ''));
  }
  const sw = await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; return reg.scope; });
  check(sw === base, 'the offline helper is installed for /dice-dungeon/ only');
  await page.reload({ waitUntil: 'load' });
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'after a reload the page runs through the offline helper');
  const cached = await page.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks.find(k => k.startsWith('dice-dungeon-'))); return (await c.keys()).map(r => new URL(r.url).pathname); });
  check(cached.includes('/dice-dungeon/index.html') && cached.includes('/dice-dungeon/privacy.html'), 'the game and privacy page are stored');
  check(!cached.some(p => !p.startsWith('/dice-dungeon/')), 'nothing from other sites is stored');
  await page.click('#playBtn'); await new Promise(r => setTimeout(r, 600));
  await page.evaluate(() => { const ui = window.DDUI; if (ui.state().mode === 'boon') ui.pickBoon(0); });
  await new Promise(r => setTimeout(r, 1500));
  check(await page.evaluate(() => window.DDUI.state().mode === 'play'), 'a run starts while ads are blocked');

  // the server goes away: everything must come from the stored copy
  await new Promise(r => srv.close(r)); srv.closeAllConnections && srv.closeAllConnections();
  await page.goto(base, { waitUntil: 'load' });
  check(await page.$('#playBtn') !== null, 'with the server gone the game still opens, with the run to continue');
  await page.click('#playBtn'); await new Promise(r => setTimeout(r, 800));
  check(await page.evaluate(() => window.DDUI.state().mode === 'play'), 'the saved run continues offline');
  await page.goto(base + 'privacy.html', { waitUntil: 'load' });
  check((await page.content()).includes('개인정보'), 'the privacy page opens offline');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
  check(outside.length === 0, 'no outside requests' + (outside.length ? ': ' + outside.slice(0, 2).join(' ') : ''));
  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
