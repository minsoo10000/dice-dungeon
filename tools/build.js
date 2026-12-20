/* Builds index.html from src/. Run: node tools/build.js  (tests/build-check.js fails if index.html is out of date) */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), B = path.join(ROOT, 'src') + '/';
const art = fs.readFileSync(B + 'art.js', 'utf8');
const ui = fs.readFileSync(B + 'ui.js', 'utf8').replace('/*ART*/', () => art);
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
</script>
<script id="i18n">
${fs.readFileSync(B + 'i18n-data.js', 'utf8')}
${fs.readFileSync(B + 'i18n-ui.js', 'utf8')}
${fs.readFileSync(B + 'i18n.js', 'utf8')}
</script>
<script id="ui">
${ui}
</script>
</body>
</html>
`; }
const html = build();
if (require.main === module) { fs.writeFileSync(path.join(ROOT, 'index.html'), html); console.log('wrote index.html', html.length); }
module.exports = { html };
