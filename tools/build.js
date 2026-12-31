/* Builds index.html from src/ and stamps sw.js's cache VERSION. Run: node tools/build.js
 * (tests/longevity-test.js fails if index.html or sw.js is out of date)
 * CrazyGames build: node tools/build.js --crazygames [out folder | --out=folder]  (default tools/crazygames/dist/dice-dungeon, not in git)
 * writes one self-contained index.html for a CrazyGames upload; the normal index.html is not touched. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), B = path.join(ROOT, 'src') + '/';
const art = fs.readFileSync(B + 'art.js', 'utf8').replace('/*MODELS3D*/', () => fs.readFileSync(B + 'models3d.js', 'utf8'));
const ui = ['gift.js', 'hold.js'].map(f => fs.readFileSync(B + f, 'utf8') + '\n').join('') + fs.readFileSync(B + 'ui.js', 'utf8').replace('/*ART*/', () => art);
// 3D pictures: the loader, shared props and the dungeon itself; the kernel (3d/g3d.js, three.js inside) is fetched after the page is usable
const look3d = ['3d/load.js', '3d/props.js', 'src/dungeon3d.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
function build() { return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0b0810">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="주사위 던전">
<meta name="description" content="주사위를 굴려 카드에 놓고 몬스터를 쓰러뜨리는 턴제 로그라이트 웹 게임">
<title>주사위 던전</title>
<meta name="claude:search" content="주사위 던전은 주사위를 굴려 카드에 놓아 몬스터와 싸우는 턴제 로그라이트 웹 게임이에요. 직접 그린 몬스터 18종과 지역마다 바뀌는 던전 배경, 3D로 굴러가는 주사위, 타격 효과와 피해 숫자가 있어요. 같은 눈이나 1 큰 눈을 이어 놓는 연계, 주사위 봉인, 갈림길에서 고르는 상점·모닥불·이벤트 방, 골드와 유물로 10층 군주까지 내려가요. 휴대폰 터치와 키보드로 할 수 있어요. 덱빌딩, 주사위 게임, roguelite.">
<script>
/* ===== Google 광고 설정 (AdSense) =====
   비워 두면 광고 코드가 전혀 불러와지지 않아요. 승인 뒤 값을 채우세요. 자세한 순서는 ADS.md
   client : 게시자 ID, 예) 'ca-pub-1234567890123456'
   slots.home : 처음 화면 아래 디스플레이 광고 단위 ID (숫자). 비우면 이 자리는 꺼져요
   h5     : 'H5 게임 광고' 승인을 받은 뒤에만 true (층 사이 전면 광고, 보고 부활하는 보상형 광고)
   test   : true 면 H5 광고를 테스트 모드로 불러와요 (주소 끝에 ?adtest=1 을 붙여도 돼요) */
window.DD_ADS = { client: '', slots: { home: '', result: '' }, h5: false, test: false };
</script>
<style>
@font-face{font-family:'Black Han Sans';src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'fonts/bhs-sub.woff2')).toString('base64')}) format('woff2');font-display:swap}
${fs.readFileSync(B + 'style.css', 'utf8')}
</style>
</head>
<body>
<div id="app"></div><div id="ov"></div>
<script id="ads">
${fs.readFileSync(B + 'ads.js', 'utf8')}
</script>
<script id="save">
${fs.readFileSync(B + 'save.js', 'utf8')}
</script>
<script id="engine">
${fs.readFileSync(B + 'engine.js', 'utf8')}
${fs.readFileSync(B + 'build-advice.js', 'utf8')}
${fs.readFileSync(B + 'checkpoint.js', 'utf8')}
</script>
<script id="i18n">
${fs.readFileSync(B + 'i18n-data.js', 'utf8')}
${fs.readFileSync(B + 'i18n-ui.js', 'utf8')}
${fs.readFileSync(B + 'i18n.js', 'utf8')}
</script>
<script id="music">
${fs.readFileSync(B + 'music.js', 'utf8')}
</script>
<script id="look3d">
${look3d}
</script>
<script id="ui">
${ui}
</script>
</body>
</html>
`; }
const html = build();

// ---------- service worker cache VERSION ----------
// sw.js stores the files in its CORE list under a cache named after VERSION. VERSION is a hash of those files, so any
// change to a stored file gives a new cache (old players get the new files) and an unchanged build keeps the old one.
function swSource(page) {
  const file = path.join(ROOT, 'sw.js'), src = fs.readFileSync(file, 'utf8');
  const core = /const CORE = \[([\s\S]*?)\];/.exec(src), ver = /const VERSION = '[^']*';/;
  if (!core || !ver.test(src)) throw new Error('build: sw.js VERSION or CORE list not found');
  const h = crypto.createHash('sha256');
  for (const f of core[1].match(/'[^']+'/g).map(q => q.slice(1, -1))) {
    if (f === './') continue; // the folder address serves index.html
    h.update(f + '\0');
    h.update(f === './index.html' ? Buffer.from(page) : fs.readFileSync(path.join(ROOT, f)));
    h.update('\0');
  }
  return src.replace(ver, `const VERSION = '${h.digest('hex').slice(0, 12)}';`);
}
const sw = swSource(html);

// ---------- CrazyGames build ----------
// The same page with: the AdSense setting and src/ads.js left out (src/ads-crazygames.js gives the game the same ads
// API on top of the CrazyGames SDK), every game script in the one code slot that tools/crazygames/cg-build.js runs
// after the SDK is ready, no icon or manifest files (the upload is one page), and no service worker or Game Box link.
const CG = require('./crazygames/cg-build.js'), CG_OUT = CG.defaultOut('dice-dungeon');
const CG_NAME = 'Pip Chain: Dice Dungeon';
const CG_CSS = [
  // the rewarded offer: the ad button and the skip button look the same and are the same size
  '#ov .cg-rew{flex:1 1 0;min-height:52px}',
  '#ov .cg-noad{margin:8px 0 0;color:#ffd8ad;font-size:13px}',
  // a short landscape frame (CrazyGames 821x462, phones at 800x450): the desktop stage-and-hand layout, made compact,
  // so the dice, the cards and the buttons sit beside the stage instead of below it
  '@media (min-width:700px) and (max-height:619px) and (min-aspect-ratio:4/3){',
  ' #app:has(>.stage){max-width:none;width:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(330px,1fr);grid-template-rows:40px auto auto auto auto 1fr auto;column-gap:14px;align-content:start;min-height:100dvh;padding:6px 12px}',
  ' #app>.top{grid-column:1/-1;grid-row:1;height:40px}',
  ' #app>.stage{grid-column:1;grid-row:2/8;align-self:stretch;min-height:0;max-height:none;margin-top:6px}',
  ' #app>.relics{grid-column:2;grid-row:2;margin-top:4px}',
  ' #app>.tray{grid-column:2;grid-row:3;margin-top:4px;padding:6px 6px 7px}',
  ' #app>.battle-readout{grid-column:2;grid-row:4;margin-top:4px}',
  ' #app>.hint{grid-column:2;grid-row:5;margin-top:2px;min-height:0}',
  ' #app>.cards{grid-column:2;grid-row:6;align-self:start;margin-top:4px;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}',
  ' #app>.cards>.card{min-height:50px;padding:5px 7px}',
  ' #app>.actions{grid-column:2;grid-row:7;margin-top:6px;padding-top:4px;align-self:end}',
  ' #app>.actions .btn{min-height:42px}',
  ' #app>.tray .die{width:44px;height:44px}',
  '}',
  // no text under 11px (CrazyGames requirement)
  '.intent small,.pname .tier,.card .cd em,.card.used::after,.adunit small,.tic .ti em,.btn.play .save-label,.checkpoint-main small,.checkpoint-main span,.repeat-goal,.hand-state,.turn-forecast,#app>.battle-readout .turn-forecast,#app>.cards .card .cd em,#app>.cards .card .ds,#app>.cards .card .vd,#app>.cards .card .placement-preview,#app>.stage .plates .chip{font-size:11px!important}',
  // large desktop frames (1920x1080 fullscreen): the title screen at a comfortable size
  '@media(min-width:1500px) and (min-height:860px){.title>*{zoom:1.3}}'
].join('\n');
function cgPage() {
  const cut = html.indexOf('<script id="ads">'), tail = '</body>\n</html>\n';
  if (cut < 0 || !html.endsWith(tail)) throw new Error('build --crazygames: page layout changed');
  const conf = /<script>\n\/\* ===== Google 광고 설정[\s\S]*?<\/script>\n/;
  if (!conf.test(html)) throw new Error('build --crazygames: AdSense setting block not found');
  const icon = '<link rel="icon" href="icons/icon-192.png" type="image/png">\n';
  if (html.indexOf(icon) < 0) throw new Error('build --crazygames: icon link not found');
  return html.slice(0, cut).replace(conf, '').replace(icon, '') + '<script>/*JS*/</script>\n' + tail;
}
function cgJs() {
  const cut = (src, from, to) => { if (src.indexOf(from) < 0) throw new Error('build --crazygames: not found: ' + from); return src.split(from).join(to); };
  let u = ui;
  u = cut(u, "navigator.serviceWorker.register('sw.js').catch(() => {})", 'void 0'); // no offline cache inside CrazyGames
  u = cut(u, 'href="/games/"', 'href="#"');                                    // the Game Box link never shows there (GAMEBOX is false)
  // on CrazyGames the game is "Pip Chain: Dice Dungeon" (the plain name is taken); the github.io page keeps its own
  u = cut(u, '<div class="logo"><h1>', '<div class="logo"><small class="plaque">PIP CHAIN</small><h1>');
  let tr = fs.readFileSync(B + 'i18n-ui.js', 'utf8'), tt = fs.readFileSync(B + 'i18n.js', 'utf8');
  tr = cut(tr, "'🎲 Dice Dungeon", "'🎲 " + CG_NAME);
  tt = cut(tt, "title: 'Dice Dungeon'", "title: '" + CG_NAME + "'");
  return [
    fs.readFileSync(B + 'ads-crazygames.js', 'utf8'),
    fs.readFileSync(B + 'save.js', 'utf8'),
    fs.readFileSync(B + 'engine.js', 'utf8'),
    fs.readFileSync(B + 'checkpoint.js', 'utf8'),
    fs.readFileSync(B + 'i18n-data.js', 'utf8'),
    tr,
    tt,
    fs.readFileSync(B + 'music.js', 'utf8'),
    look3d,
    u
  ].join('\n;\n');
}
function buildCG(out) {
  return CG.make({ html: cgPage(), js: cgJs(), kernel: fs.readFileSync(path.join(ROOT, '3d/g3d.js'), 'utf8'), out, css: CG_CSS, title: CG_NAME, autoStart: { keys: ['diceDungeon.v1'], click: '#playBtn' } });
}

if (require.main === module) {
  const a = process.argv.indexOf('--crazygames');
  if (a >= 0) {
    const out = CG.outDir('dice-dungeon');
    const page = buildCG(out);
    console.log('wrote ' + path.join(out, 'index.html'), page.length);
  } else {
    fs.writeFileSync(path.join(ROOT, 'index.html'), html); console.log('wrote index.html', html.length);
    fs.writeFileSync(path.join(ROOT, 'sw.js'), sw); console.log('stamped sw.js', /const VERSION = '([^']*)'/.exec(sw)[1]);
  }
}
module.exports = { html, sw, swSource, buildCG, cgPage, cgJs, CG_OUT };
