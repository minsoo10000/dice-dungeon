// The local server behind npm start (tools/serve.js), Node only: node tests/serve.test.cjs
'use strict';
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { start } = require('../tools/serve.js');
const ROOT = path.join(__dirname, '..');
const get = (port, p, method = 'GET') => new Promise((ok, no) => {
  const q = http.request({ host: '127.0.0.1', port, path: p, method }, r => { const b = []; r.on('data', d => b.push(d)); r.on('end', () => ok({ status: r.statusCode, type: r.headers['content-type'], location: r.headers.location, body: Buffer.concat(b) })); });
  q.on('error', no); q.end();
});
start(0, async srv => {
  const port = srv.address().port;
  try {
    const page = fs.readFileSync(path.join(ROOT, 'index.html'));
    for (const p of ['/', '/index.html', '/dice-dungeon/', '/dice-dungeon/index.html']) {
      const r = await get(port, p);
      A.equal(r.status, 200, p); A.match(r.type, /^text\/html/); A.ok(r.body.equals(page), p + ' is index.html');
    }
    A.equal((await get(port, '/dice-dungeon')).location, '/dice-dungeon/');
    const sw = await get(port, '/dice-dungeon/sw.js');
    A.equal(sw.status, 200); A.match(sw.type, /^text\/javascript/);
    A.match((await get(port, '/manifest.webmanifest')).type, /^application\/manifest\+json/);
    A.equal((await get(port, '/icons/icon-192.png')).type, 'image/png');
    for (const p of ['/../../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd', '/..%2f..%2f..%2fetc/passwd', '/dice-dungeon/..%2f..%2f..%2fetc/passwd', '/.git/config', '/.github/workflows/tests.yml', '/nope.html', '/src'])
      A.equal((await get(port, p)).status, 404, p + ' is not served');
    A.equal((await get(port, '/', 'POST')).status, 405);
    const head = await get(port, '/index.html', 'HEAD');
    A.equal(head.status, 200); A.equal(head.body.length, 0);
    console.log('PASS npm start server: the game at / and /dice-dungeon/, right file types, nothing outside the folder or hidden');
  } catch (e) { console.error(e); process.exitCode = 1; } finally { srv.close(); }
});
