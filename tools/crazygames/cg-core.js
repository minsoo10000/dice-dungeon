/* CrazyGames layer — used only by the CrazyGames build of each game (node tools/build.js --crazygames).
 * The github.io / AdSense version never loads this file.
 *
 * CrazyGames HTML5 SDK v3 (https://docs.crazygames.com/sdk/html5-v3/intro):
 *   - init once, before the game reads its save, then run the game code (CG.start)
 *   - gameplayStart / gameplayStop follow the game's own "real play on screen" flag (GameAds.setPlaying)
 *   - loadingStart / loadingStop around booting the game code
 *   - midgame ads only at breaks, rewarded ads only when the player asks; game audio is muted only while an ad
 *     really plays (adStarted .. adFinished/adError), the screen is blocked while an ad is requested or plays
 *   - SDK settings.muteAudio overrides the game's own sound toggle
 *   - saves go through SDK.data (same API as localStorage; synced to the CrazyGames account when logged in)
 *   - language comes from SDK user.systemInfo.locale, English when unknown
 * If the SDK script is blocked, missing, or the page runs outside CrazyGames ("disabled" environment), the game
 * still runs with plain localStorage and no ads: every ad call then finishes at once with "no ad".
 *
 * Exposes window.CG and window.GameAds (the same API as /games/<game>/src/ads.js, plus rewarded ads).
 */
(function (root) {
  'use strict';
  var doc = root.document;
  var INIT_WAIT = 6000;              // give up on the SDK after this long and run without it
  var REWARD_GAP = 150000;           // an optional reward offer of the same kind at most every 2.5 minutes
  var HAPPY_GAP = 60000;             // happytime is for rare moments
  var NO_AD_WAIT = 10000;            // a requested ad that never starts or errors: let the game go on

  var sdk = null, env = 'none', readyFlag = false, booted = false;
  var playing = false, sentPlaying = null, adOn = false, adBusy = false, settingsMute = false;
  var muteFns = [], ctxs = [], lastHappy = 0, offered = {}, adblock = false, rewardFails = 0, rewardFailAt = 0;
  var hooks = {}, store = null, pauseFns = [], resumeFns = [], loaded = false;
  function fire(list) { list.forEach(function (f) { try { f(); } catch (e) { /* */ } }); }

  function usable() { return !!sdk && (env === 'crazygames' || env === 'local'); }
  function call(fn) { if (!usable()) return; try { fn(sdk); } catch (e) { /* the SDK must never break the game */ } }

  // ---- audio: every AudioContext the game makes is suspended while muted (ad playing or CrazyGames mute setting)
  function muted() { return adOn || settingsMute; }
  function applyMute() {
    var m = muted();
    ctxs.forEach(function (c) {
      try { if (m) { if (c.state === 'running') origSuspend.call(c); } else if (c.__cgWant !== false && c.state === 'suspended') origResume.call(c); } catch (e) { /* */ }
    });
    muteFns.forEach(function (f) { try { f(m); } catch (e) { /* */ } });
  }
  var AC = root.AudioContext || root.webkitAudioContext, origResume = null, origSuspend = null;
  if (AC && AC.prototype) {
    origResume = AC.prototype.resume; origSuspend = AC.prototype.suspend;
    // the game may call resume() on a tap; while muted it only records that it wants sound back
    AC.prototype.resume = function () { this.__cgWant = true; if (muted()) return Promise.resolve(); return origResume.apply(this, arguments); };
    AC.prototype.suspend = function () { this.__cgWant = false; return origSuspend.apply(this, arguments); };
    var Wrapped = function (opts) {
      var c = opts === undefined ? new AC() : new AC(opts);
      ctxs.push(c);
      if (muted()) { try { origSuspend.call(c); } catch (e) { /* */ } }
      return c;
    };
    Wrapped.prototype = AC.prototype;
    try { if (root.AudioContext) root.AudioContext = Wrapped; if (root.webkitAudioContext) root.webkitAudioContext = Wrapped; } catch (e) { /* */ }
  }
  // iOS: an interrupted AudioContext only comes back from a user gesture
  function unlock() { if (!muted()) ctxs.forEach(function (c) { try { if (c.__cgWant !== false && c.state !== 'running' && c.state !== 'closed') origResume.call(c); } catch (e) { /* */ } }); }
  if (doc && doc.addEventListener) { doc.addEventListener('touchend', unlock, true); doc.addEventListener('click', unlock, true); }

  // ---- a screen-wide blocker while an ad is requested or plays (no taps or keys reach the game)
  var blocker = null;
  function keyEat(e) { if (adBusy) { e.stopPropagation(); e.preventDefault(); } }
  function block(on) {
    adBusy = on;
    if (!doc || !doc.body) return;
    if (on && !blocker) {
      blocker = doc.createElement('div'); blocker.id = 'cg-adwait'; blocker.setAttribute('aria-busy', 'true');
      blocker.innerHTML = '<span class="cg-spin" aria-hidden="true"></span>';
      ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'wheel'].forEach(function (t) {
        blocker.addEventListener(t, function (e) { e.stopPropagation(); e.preventDefault(); }, { passive: false });
      });
    }
    if (on) { if (!blocker.parentNode) doc.body.appendChild(blocker); }
    else if (blocker && blocker.parentNode) blocker.parentNode.removeChild(blocker);
  }
  if (root.addEventListener) { root.addEventListener('keydown', keyEat, true); root.addEventListener('keyup', keyEat, true); }

  // ---- ads
  function request(type, name, h) {
    // h: { done(ok, err) } — always called exactly once
    var fin = false, started = false;
    function end(ok, err) {
      if (fin) return; fin = true;
      if (adOn) { adOn = false; applyMute(); }
      block(false);
      if (started) { if (root.GameMusic) root.GameMusic.hold(false); if (hooks.resume) { try { hooks.resume(); } catch (e) { /* */ } } fire(resumeFns); }
      try { h.done(ok, err); } catch (e) { /* */ }
      sendPlaying();
    }
    if (!usable() || adBusy) { end(false, { code: usable() ? 'busy' : 'unavailable' }); return; }
    block(true);
    setTimeout(function () { if (!started) end(false, { code: 'timeout' }); }, NO_AD_WAIT);
    try {
      sdk.ad.requestAd(type, {
        adStarted: function () {
          if (fin) return; started = true; adOn = true; applyMute();
          if (hooks.pause) { try { hooks.pause(); } catch (e) { /* */ } }
          if (root.GameMusic) root.GameMusic.hold(true);
          fire(pauseFns);
        },
        adFinished: function () { end(true); },
        adError: function (err) { end(false, err || { code: 'other' }); }
      });
    } catch (e) { end(false, { code: 'other' }); }
  }

  function sendPlaying() {
    var want = playing && !adBusy && loaded;
    if (want === sentPlaying) return;
    sentPlaying = want;
    call(function (s) { if (want) s.game.gameplayStart(); else s.game.gameplayStop(); });
  }

  var GA = {
    log: [],
    setPlaying: function (b) { playing = !!b; sendPlaying(); },
    isPlaying: function () { return playing; },
    hooks: function (h) { hooks = h || {}; },
    // same as the onPause/onResume of some games' ads.js: called when an ad really starts / after it ends
    onPause: function (f) { if (typeof f === 'function') pauseFns.push(f); },
    onResume: function (f) { if (typeof f === 'function') resumeFns.push(f); },
    enabled: function () { return usable(); },
    // a midgame break at a natural pause. CrazyGames paces them (about one per 3 minutes), so every break is asked.
    // done(shown) is optional; it is called once, after the ad or at once when there is none.
    breakAt: function (kind, name, done) {
      GA.log.push({ kind: kind, name: name, playing: playing, at: Date.now() });
      var cb = typeof done === 'function' ? done : null;
      if (playing || !usable() || adBusy) { if (cb) cb(false); return false; }
      request('midgame', name, { done: function (ok) { if (cb) cb(ok); } });
      return true;
    },
    // CrazyGames build shows no display units
    slot: function (el) { if (el) { el.innerHTML = ''; el.style.display = 'none'; if (el.classList) el.classList.remove('on'); } return false; },
    // rewarded: only after the player pressed a button that says an ad will play. cb(granted:boolean, err)
    rewarded: function (name, cb) {
      if (playing) { cb(false, { code: 'playing' }); return; }
      offered[name] = Date.now();
      request('rewarded', name, { done: function (ok, err) {
        if (ok) rewardFails = 0; else { rewardFails++; rewardFailAt = Date.now(); }
        cb(!!ok, err);
      } });
    },
    // whether to show an offer button now: SDK usable, no adblock, not offered within REWARD_GAP for this name,
    // and not right after two failed tries (then wait the same gap)
    canOffer: function (name, now) {
      now = now || Date.now();
      if (!usable() || adblock || adBusy || playing) return false;
      if (offered[name] && now - offered[name] < REWARD_GAP) return false;
      if (rewardFails >= 2 && now - rewardFailAt < REWARD_GAP) return false;
      return true;
    },
    // mark an offer as shown even if the player skipped it, so the same offer does not come back at once
    offerShown: function (name, now) { offered[name] = now || Date.now(); },
    adblocked: function () { return adblock; },
    happy: function () { var n = Date.now(); if (n - lastHappy < HAPPY_GAP) return; lastHappy = n; call(function (s) { s.game.happytime(); }); },
    busy: function () { return adBusy; },
    _reset: function () { playing = false; sentPlaying = null; offered = {}; rewardFails = 0; GA.log = []; }
  };

  // ---- storage: SDK.data when available (same calls as localStorage)
  function plainStore() { try { return root.localStorage || null; } catch (e) { return null; } }
  function dataStore(d) {
    return {
      getItem: function (k) { try { var v = d.getItem(String(k)); return v == null ? null : String(v); } catch (e) { return null; } },
      setItem: function (k, v) { d.setItem(String(k), String(v)); },
      removeItem: function (k) { try { d.removeItem(String(k)); } catch (e) { /* */ } },
      clear: function () { try { d.clear(); } catch (e) { /* */ } }
    };
  }

  function locale() {
    var l = '';
    try { var si = sdk && sdk.user && sdk.user.systemInfo; l = (si && si.locale) || ''; } catch (e) { /* */ }
    return String(l || 'en').toLowerCase();
  }
  function langPick() { return /^ko\b/.test(locale()) ? 'ko' : 'en'; }

  // ---- boot
  function runGame() {
    if (booted) return; booted = true;
    store = (usable() && sdk.data) ? dataStore(sdk.data) : plainStore();
    root.GAMEBOX_STORE = store;
    // first visit: language from the CrazyGames locale (Korean for ko, English otherwise); a later in-game pick wins
    try { if (store && store.getItem('gamebox:lang') == null) store.setItem('gamebox:lang', langPick()); } catch (e) { /* */ }
    if (usable()) {
      try { settingsMute = !!(sdk.game.settings && sdk.game.settings.muteAudio); } catch (e) { /* */ }
      call(function (s) { s.game.addSettingsChangeListener(function (ns) { settingsMute = !!(ns && ns.muteAudio); applyMute(); }); });
      try { var p = sdk.ad.hasAdblock(); if (p && p.then) p.then(function (r) { adblock = !!r; }, function () { /* */ }); } catch (e) { /* */ }
      applyMute();
    }
    // a brand-new player (none of the game's save keys yet) goes straight into play, with no click on the title
    var auto = root.CG_AUTO, fresh = false;
    try { fresh = !!(auto && store && auto.keys.every(function (k) { return store.getItem(k) == null; })); } catch (e) { /* */ }
    call(function (s) { s.game.loadingStart(); });
    var src = doc && doc.getElementById('cg-game');
    if (src) {
      var s = doc.createElement('script');
      s.text = src.textContent;              // runs at global scope, like the normal build's inline script
      (doc.body || doc.documentElement).appendChild(s);
    }
    var stop = function () {
      call(function (s) { s.game.loadingStop(); }); loaded = true; sendPlaying();
      if (fresh) setTimeout(function () { autoStart(auto.click); }, 80);
    };
    if (root.requestAnimationFrame) root.requestAnimationFrame(function () { root.requestAnimationFrame(stop); }); else setTimeout(stop, 0);
  }

  // press the game's own start button, if it is on screen
  function autoStart(sel) {
    var b = doc && doc.querySelector && doc.querySelector(sel);
    if (b && !b.disabled && (!b.getClientRects || b.getClientRects().length)) b.click();
  }

  var CG = {
    GameAds: GA,
    // the small video mark for buttons that play a rewarded ad (CrazyGames asks to show that an ad will play)
    AD_ICON: '<svg class="cg-adicon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="14" height="14" rx="3"/><path d="M17 10l5-3v10l-5-3z"/></svg>',
    env: function () { return env; },
    usable: usable,
    locale: locale,
    lang: langPick,
    muted: muted,
    onMute: function (f) { if (typeof f === 'function') { muteFns.push(f); try { f(muted()); } catch (e) { /* */ } } },
    store: function () { return store; },
    ready: function () { return readyFlag; },
    // start: init the SDK (or give up after INIT_WAIT), then run the game code in <script type="text/plain" id="cg-game">
    start: function () {
      var C = root.CrazyGames && root.CrazyGames.SDK;
      var done = false;
      function go() { if (done) return; done = true; readyFlag = true; runGame(); }
      if (!C || typeof C.init !== 'function') { env = 'none'; return go(); }
      sdk = C;
      setTimeout(function () { if (!done) { env = 'timeout'; go(); } }, INIT_WAIT);
      var p;
      try { p = C.init(); } catch (e) { env = 'error'; return go(); }
      Promise.resolve(p).then(function () {
        try { env = String(C.environment || 'none'); } catch (e) { env = 'none'; }
        go();
      }, function () { env = 'error'; go(); });
    },
    _test: { applyMute: applyMute, ctxs: ctxs, setSdk: function (s, e) { sdk = s; env = e; }, block: block, setAdblock: function (b) { adblock = b; } }
  };

  root.CG = CG;
  root.GameAds = GA;
  if (typeof module !== 'undefined' && module.exports) module.exports = CG;
})(typeof window !== 'undefined' ? window : this);
