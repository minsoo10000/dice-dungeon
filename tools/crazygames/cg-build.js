// Turns a game's normal single-file page into its CrazyGames build (one self-contained index.html).
//   require('../../crazygames/cg-build.js').make({ html, js, out, inline, drop, css, title })
// html : the game's page with CSS already filled in and the game code placeholder still in it (default '<script>/*JS*/</script>')
// js   : the game code for CrazyGames (its file list with ads.js left out: cg-core.js provides window.GameAds)
// out  : folder to write index.html into
// inline: { '<script src> value': 'file contents' } scripts to put inside the page (a zip upload has no ../ files)
// drop : script src values to remove (../ads-config.js)
// css  : extra CSS for this game's CrazyGames build
// kernel : the 3D kernel (3d/g3d.js), placed inside the page after everything else so the first picture is not held up
// autoStart : { keys, click } a first visit goes straight into play
// The result never contains AdSense, the Game Box back link, the manifest / install links or ../ paths.
//
// Where it is written (every game's tools/build.js --crazygames uses outDir):
//   --out=<folder>   that folder
//   otherwise        games/crazygames/dist/<game>/index.html (dist/ is in .gitignore, so it is never committed)
'use strict';
const fs = require('fs'), path = require('path');
const CORE = fs.readFileSync(path.join(__dirname, 'cg-core.js'), 'utf8');
const SDK = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const BASE_CSS = [
  'html[data-cg] [data-gamebox-back],html[data-cg] .gamebox-nav,html[data-cg] .gamebox-back{display:none!important}',
  'body{-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none;-webkit-touch-callout:none}',
  'input,textarea{-webkit-user-select:text;user-select:text}',
  '#cg-adwait{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);cursor:wait;touch-action:none}',
  '#cg-adwait .cg-spin{width:42px;height:42px;border-radius:50%;border:4px solid rgba(255,255,255,.25);border-top-color:#fff;animation:cgspin .9s linear infinite}',
  '@keyframes cgspin{to{transform:rotate(360deg)}}',
  '.cg-adicon{display:inline-block;width:1.15em;height:1.15em;margin-right:.35em;vertical-align:-.18em;fill:currentColor}'
].join('\n');

// The folder a game's CrazyGames page goes to. The older form "--crazygames <folder>" still works.
function outDir(game, argv) {
  argv = argv || process.argv;
  const flag = argv.find(a => a.startsWith('--out='));
  if (flag) return path.resolve(flag.slice(6));
  const i = argv.indexOf('--crazygames'), next = i >= 0 ? argv[i + 1] : undefined;
  if (next && !next.startsWith('--')) return path.resolve(next);
  return defaultOut(game);
}
function defaultOut(game) { return path.join(__dirname, 'dist', game); }

function esc(s) { return String(s).replace(/<\/script/gi, '<\\/script'); }

function make(o) {
  let html = o.html;
  const slot = o.slot || '<script>/*JS*/</script>';
  if (html.indexOf(slot) < 0) throw new Error('cg-build: game code placeholder not found');
  // autoStart: { keys: [save keys], click: 'selector' } — a first visit (no save yet) lands in play
  const auto = o.autoStart ? 'window.CG_AUTO = ' + esc(JSON.stringify(o.autoStart)) + ';\n' : '';
  html = html.replace(slot, () => '<script type="text/plain" id="cg-game">' + esc(o.js) + '</script>\n<script>' + auto + esc(CORE) + '\nCG.start();</script>');
  for (const [src, body] of Object.entries(o.inline || {})) {
    const tag = '<script src="' + src + '"></script>';
    if (html.indexOf(tag) < 0) throw new Error('cg-build: script not found ' + src);
    html = html.replace(tag, () => '<script>' + esc(body) + '</script>');
  }
  for (const src of o.drop || []) {
    const tag = '<script src="' + src + '"></script>';
    if (html.indexOf(tag) >= 0) html = html.replace(tag, '');
  }
  if (o.kernel) html = html.replace('</body>', () => '<script id="g3d-inline">' + esc(o.kernel) + '</script>\n</body>');
  html = html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>\s*/g, '');
  html = html.replace(/<meta name="(?:apple-mobile-web-app-[a-z-]+|mobile-web-app-capable)"[^>]*>\s*/g, '');
  html = html.replace(/<html([^>]*)>/, (m, a) => '<html' + a + ' data-cg="1">');
  html = html.replace(/<meta charset="utf-8">/i, m => m + '\n<script src="' + SDK + '"></script>');
  html = html.replace('</head>', () => '<style id="cg-style">\n' + BASE_CSS + '\n' + (o.css || '') + '\n</style>\n</head>');
  if (o.title) html = html.replace(/<title>[^<]*<\/title>/, '<title>' + o.title + '</title>');
  check(html);
  if (o.out) {
    fs.mkdirSync(o.out, { recursive: true });
    fs.writeFileSync(path.join(o.out, 'index.html'), html);
  }
  return html;
}

// what CrazyGames does not allow in the upload; the build fails instead of shipping it
function check(html) {
  const bad = [
    [/googlesyndication|adsbygoogle\.js|pagead2/i, 'AdSense code'],
    [/href="\/games\//, 'Game Box link'],
    [/src="\.\.\//, '../ path (not in the zip)'],
    [/ads-config\.js/, 'AdSense config'],
    [/serviceWorker\.register\(/, 'service worker (not needed inside CrazyGames)']
  ];
  const found = bad.filter(([re]) => re.test(html)).map(([, why]) => why);
  if (found.length) throw new Error('cg-build: not allowed in the CrazyGames build: ' + found.join(', '));
  if ((html.match(/sdk\.crazygames\.com\/crazygames-sdk-v3\.js/g) || []).length !== 1) throw new Error('cg-build: SDK script must appear once');
  return true;
}

module.exports = { make, check, outDir, defaultOut, CORE, SDK };
