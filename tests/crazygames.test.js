// CrazyGames build checks, Node only (no browser, no installs): node tests/crazygames.test.js
//  1. node tools/build.js --crazygames makes one self-contained page with nothing CrazyGames does not allow,
//     and the normal index.html stays the same page as before (AdSense layer, no CrazyGames code)
//  2. the shared CrazyGames layer in tools/crazygames/ is an exact copy of minsoo10000.github.io games/crazygames/
//  3. the page's own boot order runs with a fake CrazyGames SDK: cg-core inits the SDK, then the game code; saves go
//     through SDK.data and the language comes from the SDK locale
//  4. src/ads-crazygames.js: midgame breaks, gameplayStart/Stop, the rewarded revive offer and its rules
//  5. the save stays far below the SDK.data size limit (1 MB)
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..'), B = path.join(ROOT, 'src') + '/';
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };
const read = f => fs.readFileSync(f, 'utf8');

// ---------- 1. the build ----------
const build = require('../tools/build.js');
let page = '';
try { page = build.buildCG(); check(true, 'the CrazyGames page builds and passes cg-build check (no AdSense, ../ paths, Game Box links, service worker)'); }
catch (e) { check(false, 'the CrazyGames page builds: ' + e.message); }
{
  const sdk = (page.match(/sdk\.crazygames\.com\/crazygames-sdk-v3\.js/g) || []).length;
  check(sdk === 1, 'the SDK script tag is there once');
  check(!/pagead2|adsbygoogle|DD_ADS|ads-config/.test(page), 'no AdSense code or setting in the page');
  check(!/<link rel="(?:manifest|apple-touch-icon|icon)"/.test(page) && !/src="(?!https:\/\/sdk\.crazygames\.com)/.test(page), 'no icon, manifest or other file links (the upload is one page)');
  check(!/serviceWorker\.register\(/.test(page) && !/href="\/games\//.test(page), 'no service worker and no Game Box link');
  check(/<title>Pip Chain: Dice Dungeon<\/title>/.test(page) && /<html lang="ko" data-cg="1">/.test(page), 'English title, CrazyGames page mark');
  const slot = /<script type="text\/plain" id="cg-game">([\s\S]*?)<\/script>/.exec(page);
  check(!!slot && slot[1].indexOf('window.DDADS = {') < 0 && slot[1].indexOf('root.DDADS = {') >= 0, 'the game code slot uses ads-crazygames.js, not ads.js');
  check(!!slot && slot[1].indexOf('CrazyGames build only') < slot[1].indexOf("var KEY = 'diceDungeon.v1'") && slot[1].indexOf("var KEY = 'diceDungeon.v1'") < slot[1].indexOf('const CGM = !!window.CG'), 'order: CrazyGames ads layer, save, engine, i18n, then the screens');
  let parsed = true; try { new vm.Script(slot[1].replace(/<\\\/script/gi, '</script')); } catch (e) { parsed = false; console.log(e.message); }
  check(parsed, 'the game code in the slot parses as one script');
  check((page.match(/<script id="(?:ads|save|engine|i18n|ui)">/g) || []).length === 0, 'no game code runs outside the slot (it waits for the SDK)');
  check(page.indexOf('CG.start();') > page.indexOf('id="cg-game"'), 'cg-core starts after the slot is in the page');
  check(page.length < 20 * 1024 * 1024 && Buffer.byteLength(page) < 2 * 1024 * 1024, 'the page is small (' + Math.round(Buffer.byteLength(page) / 1024) + ' KB)');
  const live = build.html;
  check(/<script id="ads">/.test(live) && live.indexOf('sdk.crazygames.com') < 0 && live.indexOf('root.DDADS = {') < 0 && live.indexOf('id="cg-game"') < 0 && live.indexOf('window.DD_ADS = {') >= 0, 'the normal index.html keeps its own AdSense layer and has no CrazyGames code');
  check(live === read(path.join(ROOT, 'index.html')), 'index.html is the normal build');
}

// ---------- 2. shared layer copies ----------
{
  const SRC = path.join(ROOT, '..', 'minsoo10000.github.io', 'games', 'crazygames');
  const here = path.join(ROOT, 'tools', 'crazygames');
  if (fs.existsSync(SRC)) for (const f of ['cg-core.js', 'cg-build.js']) check(read(path.join(SRC, f)) === read(path.join(here, f)), 'tools/crazygames/' + f + ' is the same as minsoo10000.github.io games/crazygames/' + f);
  else console.log('SKIP the copies were not compared (minsoo10000.github.io is not next to this repo)');
}

// ---------- a fake CrazyGames SDK and page around cg-core ----------
function fakeSdk(opts) {
  opts = opts || {};
  const data = new Map(Object.entries(opts.data || {}));
  const S = {
    calls: [], ads: [],
    environment: opts.env || 'crazygames',
    init: () => Promise.resolve(),
    user: { systemInfo: { locale: opts.locale || 'en-US' } },
    data: { getItem: k => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k), clear: () => data.clear(), _map: data },
    game: {
      settings: { muteAudio: false },
      gameplayStart: () => S.calls.push('start'), gameplayStop: () => S.calls.push('stop'),
      loadingStart: () => S.calls.push('loadingStart'), loadingStop: () => S.calls.push('loadingStop'),
      happytime: () => S.calls.push('happy'), addSettingsChangeListener: () => {}
    },
    ad: {
      hasAdblock: () => Promise.resolve(false),
      requestAd: (type, cb) => { S.ads.push({ type, cb }); }
    }
  };
  return S;
}
function page0(sdk, gameJs) {
  const timers = [];
  const doc = {
    body: { appendChild(el) { if (el.tagName === 'SCRIPT') vm.runInContext(el.text, ctx); }, removeChild() {} },
    documentElement: {},
    hidden: false,
    getElementById: id => (id === 'cg-game' ? { textContent: gameJs } : null),
    createElement: t => ({ tagName: String(t).toUpperCase(), text: '', style: {}, setAttribute() {}, addEventListener() {}, parentNode: null }),
    addEventListener() {}
  };
  const ctx = { console, Math, JSON, Date, Promise, String, Number, Object, Array, Error, Map, Set, RegExp, parseInt,
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout() {},
    setInterval: () => 0, clearInterval() {}, document: doc, addEventListener() {}, CrazyGames: { SDK: sdk } };
  ctx.window = ctx; vm.createContext(ctx);
  return { ctx, timers };
}
const CORE = read(path.join(ROOT, 'tools', 'crazygames', 'cg-core.js'));
const PARTS = ['ads-crazygames.js', 'save.js', 'engine.js', 'i18n-data.js', 'i18n-ui.js', 'i18n.js'].map(f => read(B + f)).join('\n;\n');
const tick = () => new Promise(r => setImmediate(r));
async function boot(opts) {
  const sdk = fakeSdk(opts);
  const P = page0(sdk, PARTS);
  vm.runInContext(CORE + '\nCG.start();', P.ctx);
  for (let i = 0; i < 5; i++) await tick();
  // the page has finished loading: run cg-core's loadingStop timer (setTimeout 0; there is no requestAnimationFrame here)
  P.timers.filter(t => !t.ms).forEach(t => t.f());
  return Object.assign(P, { sdk, w: P.ctx });
}
// play one ad the fake SDK was asked for
function adEnd(sdk, ok) { const a = sdk.ads.shift(); if (!a) return false; a.cb.adStarted(); if (ok) a.cb.adFinished(); else a.cb.adError({ code: 'unfilled' }); return true; }

(async () => {
  // ---------- 3. boot ----------
  {
    const P = await boot({ locale: 'en-US' });
    const w = P.w;
    check(!!w.CG && w.CG.env() === 'crazygames' && !!w.DD && !!w.DDSAVE && !!w.I18N, 'with the SDK: cg-core inits it, then the game code runs');
    check(w.GAMEBOX_STORE && w.GAMEBOX_STORE.getItem('gamebox:lang') === 'en', 'first visit: language from the SDK locale (en-US gives English) is saved through SDK.data');
    check(w.DDADS && w.DDADS.cg === true && w.DDADS.h5 === true && w.GameAds.on === true && typeof w.GameAds.breakAt === 'function' && typeof w.GameAds.setGuard === 'function', 'the game sees its own ads API (GameAds, DDADS) on top of the SDK');
    check(w.GameAds !== w.CG.GameAds, 'DD\'s GameAds wraps cg-core\'s (kept as CG.GameAds)');
    check(P.sdk.calls[0] === 'loadingStart', 'loadingStart is sent before the game code');
    const K = await boot({ locale: 'ko-KR' });
    check(K.w.GAMEBOX_STORE.getItem('gamebox:lang') === 'ko', 'a Korean locale picks Korean');
    const N = await boot({ env: 'disabled' });
    check(!N.w.CG.usable() && N.w.DDADS.h5 === false, 'outside CrazyGames (SDK disabled): ads are off and the game still starts');
    let ran = 0; N.w.GameAds.breakAt('death', 'x', () => ran++);
    const got = []; N.w.DDADS.reward('revive', { ready: () => got.push('ready'), viewed: () => got.push('viewed'), dismissed: () => got.push('dismissed'), none: () => got.push('none') });
    check(ran === 1 && got.join() === 'none' && N.sdk.ads.length === 0, 'SDK disabled: a break goes on at once, no revive offer');
  }

  // ---------- 4. ads ----------
  {
    const P = await boot({});
    const w = P.w, G = w.GameAds, sdk = P.sdk;
    let fight = false; G.setGuard(() => fight);
    // a brand-new player (no records): no midgame ad in the first 3 minutes
    check(G._cg.isNewPlayer(w.GAMEBOX_STORE) === true, 'no records: a brand-new player');
    let n = 0; G.breakAt('death', 'map', () => n++);
    check(n === 1 && sdk.ads.length === 0, 'brand-new player, first minutes: the death break goes on without an ad');
    G._cg.setFresh(true, Date.now() - 181000, 0);
    n = 0; G.breakAt('next', 'stage', () => n++); G.breakAt('next', 'stage', () => n++);
    check(n === 2 && sdk.ads.length === 0, 'brand-new player: no ad at the first two stage changes, even after 3 minutes');
    n = 0; G.breakAt('next', 'stage', () => n++);
    check(sdk.ads.length === 1 && sdk.ads[0].type === 'midgame' && n === 0, 'after 3 minutes: the stage break asks the SDK for a midgame ad and waits');
    adEnd(sdk, true);
    check(n === 1, 'the game goes on once the ad finished (done runs once)');
    G._cg.setFresh(false);
    n = 0; G.breakAt('result', 'floor10', () => n++); adEnd(sdk, false);
    check(n === 1, 'an ad error: the game goes on (done runs once)');
    n = 0; G.breakAt('menu', 'x', () => n++);
    check(n === 1 && sdk.ads.length === 0, 'only death, next and result are breaks');
    // gameplayStart/Stop follow the guard
    sdk.calls.length = 0;
    fight = true; G._cg.sync(); fight = false; G._cg.sync(); fight = true; G._cg.sync(); G._cg.sync();
    check(sdk.calls.join() === 'start,stop,start', 'gameplayStart/Stop follow the game\'s "a fight is on screen" test, once per change: ' + sdk.calls.join());
    n = 0; G.breakAt('next', 'stage', () => n++);
    check(n === 1 && sdk.ads.length === 0, 'no break while a fight is on screen');
    fight = false; G._cg.sync();
    check(G.count === 2, 'GameAds.count counts the breaks that asked the SDK');
    // input is blocked while an ad is requested
    n = 0; G.breakAt('death', 'x', () => n++);
    check(w.CG.GameAds.busy() === true && w.DDADS.playing() === true, 'while an ad is asked for: input blocked, the game\'s own sound quiet');
    let heard = []; w.DDADS.onPlaying(v => heard.push(v)); adEnd(sdk, true);
    check(n === 1 && heard.join() === 'true,false' && !w.CG.GameAds.busy(), 'the game hears the ad start and end (its sounds pause), then goes on');

    // rewarded revive
    const S = w.DD.newRun(7, { hero: 'wanderer' });
    S.floor = 1; S.phase = 'lost';
    check(w.DDADS.reviveOk(S) === false, 'revive: never offered on floor 1-2 of the 10-floor dungeon');
    S.floor = 3;
    fight = true; G._cg.sync();
    check(w.DDADS.reviveOk(S) === false, 'revive: never while a fight is on screen');
    fight = false;
    check(w.DDADS.reviveOk(S) === true, 'revive: offered from floor 3 when CrazyGames allows an offer');
    const C = w.DD.newChain({ hero: 'wanderer', seed: 5 });
    check(w.DDADS.reviveOk(C) === false, 'revive: not on the first stages of the map (fewer than 2 cleared)');
    C.stage.done = ['1-1', '1-2'];
    check(w.DDADS.reviveOk(C) === (w.DD.chainCleared(C) >= 2), 'revive: offered on the map once 2 stages are cleared');
    const got = []; let show = null;
    const h = { ready: f => { got.push('ready'); show = f; }, viewed: () => got.push('viewed'), dismissed: () => got.push('dismissed'), none: () => got.push('none') };
    w.DDADS.reward('revive', h);
    check(got.join() === 'ready' && sdk.ads.length === 0, 'the offer shows; no ad plays until the player presses the button');
    show();
    check(sdk.ads.length === 1 && sdk.ads[0].type === 'rewarded', 'pressing it asks the SDK for a rewarded ad');
    adEnd(sdk, true);
    check(got.join() === 'ready,viewed', 'the revive is given only when the ad finished');
    check(w.DDADS.reviveOk(S) === false, 'the same offer does not come back right away (CrazyGames pacing)');
    got.length = 0; w.DDADS.reward('revive', h);
    check(got.join() === 'none', 'asked again too soon: no offer');
    got.length = 0; w.DDADS.reward('other', h); show(); adEnd(sdk, false);
    check(got.join() === 'ready,none', 'an ad that fails gives nothing and the offer closes');
    got.length = 0; const cancel = w.DDADS.reward('third', h); cancel(); show();
    check(got.join() === 'ready' && sdk.ads.length === 0, 'a cancelled offer plays nothing');
    // happytime
    sdk.calls.length = 0; G.happy(); G.happy();
    check(sdk.calls.filter(c => c === 'happy').length === 1, 'happytime is sent for a rare moment only (cg-core keeps a gap)');
    // display units: none
    const el = { innerHTML: 'x', style: {}, classList: { remove() {} } };
    check(G.slot(el) === false && el.style.display === 'none', 'no display ad units');
  }

  // ---------- 4b. the screens' CrazyGames rules (read from src/ui.js: no DOM here to run the screens) ----------
  {
    const ui = read(B + 'ui.js');
    check(/LS = window\.GAMEBOX_STORE \|\| window\.localStorage/.test(ui), 'saves go through GAMEBOX_STORE when it is there');
    check(/document\.fullscreenEnabled && !CGM/.test(ui) && /id === 'screenMode'\) return CGM \?/.test(ui), 'no own fullscreen button on CrazyGames');
    check((ui.match(/\$\{CGM \? '' : '<[^']*privacy\.html/g) || []).length === 2, 'no privacy page links on CrazyGames (title and settings)');
    check((ui.match(/if \(CGM\) \{ \/\* the game runs in a CrazyGames frame/g) || []).length === 2, 'sharing copies text only, no frame address');
    check(/DD\.canRevive\(S\) && \(!ADS\.reviveOk \|\| ADS\.reviveOk\(S\)\)/.test(ui), 'the revive offer asks the CrazyGames rules first');
    check(/CGM \? window\.CG\.AD_ICON : ''/.test(ui) && /btn\$\{CGM \? ' cg-rew' : ''\}" id="giveUpBtn"/.test(ui), 'the revive button shows the ad mark; the skip button has the same look');
    check(/GameAds\.setGuard\(CGM \? \(\) => inFight && mode === 'play' && !menu && !help && !document\.hidden/.test(ui), 'gameplay stops for the pause menu and a hidden tab on CrazyGames');
    check(/p\.life \+= dt/.test(ui), 'particles move by elapsed time, not by frames');
  }

  // ---------- 4c. new texts have English ----------
  {
    const ctx = { Math, console }; ctx.window = ctx; vm.createContext(ctx);
    for (const f of ['save.js', 'engine.js', 'i18n-data.js', 'i18n-ui.js', 'i18n.js']) vm.runInContext(read(B + f), ctx);
    const I = ctx.I18N; I.lang = 'en';
    const T = ['지금은 광고가 없어요. 다음에 다시 해 보세요.', '지금은 광고가 없어요', '광고 보는 중', '끝까지 봐야 해요', '광고 보고 부활', '그만하기', '기록 공유하기'];
    const miss = T.filter(t => !I.has(t));
    check(!miss.length, 'every revive and share text has English' + (miss.length ? ': missing ' + miss.join(' | ') : ''));
  }

  // ---------- 5. save size ----------
  {
    const ctx = { Math, console }; vm.createContext(ctx);
    vm.runInContext(read(B + 'save.js'), ctx); vm.runInContext(read(B + 'engine.js'), ctx);
    const SV = ctx.DDSAVE;
    const rec = SV.defaults();
    const code = 'x'.repeat(2600); // the longest daily share code the bot made was about 2.5 KB
    for (let i = 0; i < SV.KEEP_DAYS; i++) rec.daily['2026-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(1 + i).padStart(3, '0')] = { floor: 10, won: true, s: 9999, c: code };
    for (let i = 0; i < 60; i++) rec.weekly[String(20260000 + i)] = { floor: 10, won: true, s: 9999, c: code };
    rec.mapCode = 'y'.repeat(20000);
    const map = 'z'.repeat(12000), run = 'w'.repeat(5000); // a 100-stage map run is about 11 KB
    const total = JSON.stringify(rec).length + map.length + run.length + 4;
    check(total < 700 * 1024, 'a heavy long-term save (120 daily codes, 60 weekly codes, a 100-stage map run) is ' + Math.round(total / 1024) + ' KB, under the 1 MB SDK.data limit');
    const fresh = JSON.stringify(SV.defaults()).length;
    check(fresh < 2048, 'a new player\'s record is ' + fresh + ' bytes');
  }

  console.log(failures ? failures + ' FAILED' : 'ALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
