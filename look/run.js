'use strict';
const { chromium, webkit } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const job = process.argv[2], site = path.resolve(process.argv[3]), here = path.join(__dirname, '..'), out = path.join(__dirname, 'out', job); fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/dice-dungeon/') ? path.join(here, u.slice(13)) : path.join(site, u); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b || ''); }); });
const lines = [], log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); lines.push(s); console.log(s); fs.writeFileSync(path.join(out, 'log.txt'), lines.join('\n') + '\n'); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port;
  let n = 0, browser;
  const K = { log, base, out,
    // open(url part, { vp:[w,h], lang, q, seed, dsf })
    async open(at, o = {}) {
      if (!browser) browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
      const vp = o.vp || [390, 760], c = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: o.dsf || 2, serviceWorkers: 'block', hasTouch: o.touch !== false, isMobile: o.touch !== false, locale: o.lang === 'en' ? 'en-US' : 'ko-KR', timezoneId: 'Asia/Seoul' });
      if (o.seed) await c.addInitScript(s => { if (!sessionStorage.getItem('look')) { sessionStorage.setItem('look', '1'); for (const k in s) localStorage.setItem(k, s[k]); } }, o.seed);
      if (o.init) await c.addInitScript(o.init);
      const p = await c.newPage(); p.on('pageerror', e => log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log('console.' + m.type(), m.text().slice(0, 300)); });
      await p.goto(base + at + (o.q == null ? '?3d=1' : o.q)); p.vpname = vp.join('x'); return p;
    },
    async shot(p, name, o = {}) { try { await p.screenshot({ path: path.join(out, String(++n).padStart(2, '0') + '-' + name + '.jpg'), type: 'jpeg', quality: o.q || 72, timeout: 60000 }); } catch (e) { log('shot failed', name, e.message.slice(0, 200)); } },
    wait: ms => new Promise(r => setTimeout(r, ms)),
    // everything a finger could press, with its size, and text that is small or cut
    audit: (p, name) => p.evaluate(() => {
      const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))) && (e.contains(document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))))); };
      const nm = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\s+/).join('.') : '')) + ' "' + (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 30) + '"';
      const small = [], tiny = {}, cut = []; document.querySelectorAll('button,a[href],[role=button],input,summary,select').forEach(e => { if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 40) small.push(nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
      const w = document.createTreeWalker(document.body, 4); let t; while (t = w.nextNode()) { const s = t.nodeValue.trim(), e = t.parentElement; if (!s || !e || /SCRIPT|STYLE/.test(e.tagName) || !vis(e)) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 12) (tiny[f.toFixed(1)] = tiny[f.toFixed(1)] || []).push(s.slice(0, 24)); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth) cut.push(nm(e)); }
      return { small, tiny, cut, wide: document.documentElement.scrollWidth > innerWidth ? document.documentElement.scrollWidth : 0 };
    }).then(r => log('AUDIT', name, r)).catch(e => log('audit failed', name, e.message.slice(0, 200))),
    // a finger at the middle of the thing; false when it is not there to press
    tap: async (p, sel) => { const b = await p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; }); if (!e) return null; let r = e.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) { e.scrollIntoView({ block: 'center' }); r = e.getBoundingClientRect(); } const x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return { x, y, off: !!e.disabled, hit: !!t && (e.contains(t) || t.contains(e)), on: t ? (t.id || t.className || t.tagName) + '' : '' }; }, sel); if (!b) { log('no', sel); return false; } if (!b.hit) log('covered', sel, 'by', b.on); if (b.off) log('disabled', sel); await p.mouse.click(b.x, b.y); return b.hit && !b.off; },
    left: () => 330 - process.uptime(),
    webkit
  };
  const base2 = job.replace(/_.*/, ''), arg = job.includes('_') ? job.replace(/^[^_]*_/, '') : '';
  try { await require('./s/' + base2 + '.js')(K, arg); log('done'); } catch (e) { log('FAILED', e.stack); }
  if (browser) await browser.close(); srv.close(); process.exit(0);
})();
setTimeout(() => { log('out of time'); process.exit(0); }, 300000);
