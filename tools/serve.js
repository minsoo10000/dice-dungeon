/* A small static server for local play, with no packages: node tools/serve.js [port]  (npm start uses port 5173)
 * Serves this folder at / and also at /dice-dungeon/ (the GitHub Pages address), so the service worker and offline
 * play work the same as on the real site. Only GET and HEAD; nothing outside this folder is ever read. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8'
};
// the file a request names, or null when it is outside the folder, hidden (.git, .github) or not a file
function fileFor(url) {
  let p;
  try { p = decodeURIComponent(new URL(url, 'http://local').pathname); } catch (e) { return null; }
  if (p === '/dice-dungeon') return { redirect: '/dice-dungeon/' };
  if (p.startsWith('/dice-dungeon/')) p = p.slice('/dice-dungeon'.length);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.resolve(ROOT, '.' + p), rel = path.relative(ROOT, f);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).some(s => s.startsWith('.') || s === 'node_modules')) return null;
  try { return fs.statSync(f).isFile() ? { file: f } : null; } catch (e) { return null; }
}
function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { allow: 'GET, HEAD' }); return res.end(); }
  const hit = fileFor(req.url);
  if (hit && hit.redirect) { res.writeHead(301, { location: hit.redirect }); return res.end(); }
  if (!hit) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(hit.file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(hit.file).pipe(res);
}
function start(port, cb) { const srv = http.createServer(handler); srv.listen(port, '127.0.0.1', () => cb && cb(srv)); return srv; }
if (require.main === module) {
  const port = Number(process.argv[2] || process.env.PORT || 5173);
  start(port, srv => console.log(`Dice Dungeon: http://localhost:${srv.address().port}/dice-dungeon/  (Ctrl+C to stop)`));
}
module.exports = { start, fileFor };
