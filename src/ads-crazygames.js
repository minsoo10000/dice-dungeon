// Ads layer for the CrazyGames build only (node tools/build.js --crazygames). It takes the place of src/ads.js there.
// cg-core.js (tools/crazygames/) runs first and sets window.CG and window.GameAds; this file keeps that object as CGA
// and puts the game's own ads API on top of it, so src/ui.js works the same in both builds:
//   window.GameAds { breakAt(kind, name, done), slot(el), setGuard(fn), on, count, happy(), canOffer(name) }
//   window.DDADS   { on, h5, demo, live, next, reward, home, playing, onPlaying, reviveOk, cg }
// Rules (CrazyGames): midgame ads only at natural breaks and never during a fight; gameplayStart/Stop follow the
// game's own "a fight is on screen" test (setGuard); a rewarded ad only after the player presses the button that says
// so, at most once per CGA.canOffer gap; no display units. A brand-new player sees no midgame ad in the first 3 minutes
// and not before two stage (or floor) changes have gone by.
(function (root) {
  'use strict';
  var CG = root.CG, CGA = CG && CG.GameAds;
  if (!CGA) return; // not inside the CrazyGames page: ui.js falls back to "no ads"

  var NEW_QUIET = 180000;              // first visit: no midgame ad for 3 minutes (day-1 retention)
  var KINDS = { death: 1, next: 1, result: 1 };
  var T0 = Date.now(), breaks = 0, adOn = false, listeners = [], nextSeen = 0;
  var guard = function () { return false; };

  // a brand-new player: no records yet, or no run ever started (read once, when the game code starts)
  function isNewPlayer(store) {
    try {
      var raw = store && store.getItem('diceDungeon.v1');
      if (!raw) return true;
      var r = JSON.parse(raw) || {};
      return !((r.runs || 0) + (r.chainRuns || 0));
    } catch (e) { return true; }
  }
  var fresh = isNewPlayer(root.GAMEBOX_STORE || (function () { try { return root.localStorage; } catch (e) { return null; } })());

  // gameplayStart/Stop: the game says when real play is on screen
  function playingNow() { try { return !!guard(); } catch (e) { return false; } }
  function sync() { try { CGA.setPlaying(playingNow()); } catch (e) { /* */ } }
  if (root.setInterval) { var iv = root.setInterval(sync, 300); if (iv && iv.unref) iv.unref(); }
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', sync);

  // the game's own sound follows an ad that really plays (cg-core also suspends every AudioContext)
  function emit(on) { adOn = on; listeners.forEach(function (f) { try { f(on); } catch (e) { /* */ } }); }
  CGA.hooks({ pause: function () { emit(true); }, resume: function () { emit(false); } });

  function quiet(now) { return fresh && ((now || Date.now()) - T0 < NEW_QUIET || nextSeen < 2); }

  // a midgame break: done() runs exactly once, after the ad or at once when there is none
  function breakAt(kind, name, done) {
    var fin = false;
    function end() { if (fin) return; fin = true; if (typeof done === 'function') done(); }
    sync();
    var q = quiet();
    if (kind === 'next') nextSeen++;
    if (!KINDS[kind] || playingNow() || q) { end(); return; }
    var asked = false;
    try { asked = CGA.breakAt(kind, kind + '-' + (name || kind), function () { end(); }); } catch (e) { end(); return; }
    if (asked) breaks++;
  }

  // rewarded: h = { ready(show), viewed(), dismissed(), none() }; returns cancel()
  function reward(name, h) {
    var dead = false;
    function cancel() { dead = true; }
    sync();
    if (!CGA.canOffer(name)) { h.none(); return cancel; }
    CGA.offerShown(name);
    h.ready(function show() {
      if (dead) return;
      sync();
      CGA.rewarded(name, function (granted) {
        if (dead) return;
        if (granted) h.viewed(); else h.none();
      });
    });
    return cancel;
  }

  // the revive offer: only once the run is worth saving (map: 2 stages cleared, 10 floors: floor 3) and when the
  // CrazyGames pacing allows an offer, so it does not come with every fall
  function reviveOk(s) {
    var D = root.DD;
    if (!s || !D) return false;
    var deep = s.stage ? (D.chainCleared ? D.chainCleared(s) : (s.stage.done || []).length) >= 2 : s.floor >= 3;
    if (!deep) return false;
    sync();
    return CGA.canOffer('revive');
  }

  root.GameAds = {
    breakAt: breakAt,
    slot: function (el) { CGA.slot(el); return false; },
    setGuard: function (f) { guard = typeof f === 'function' ? f : function () { return false; }; sync(); },
    happy: function () { CGA.happy(); },
    canOffer: function (n) { sync(); return CGA.canOffer(n); },
    get on() { return CGA.enabled(); },
    get count() { return breaks; },
    _cg: { sync: sync, quiet: quiet, isNewPlayer: isNewPlayer, setFresh: function (b, t0, seen) { fresh = !!b; if (t0 != null) T0 = t0; if (seen != null) nextSeen = seen; } }
  };
  root.DDADS = {
    cg: true,
    get on() { return CGA.enabled(); },
    get h5() { return CGA.enabled(); },
    demo: false,
    get live() { return CGA.enabled(); },
    next: function (name, done) { breakAt('next', name, done); },
    reward: reward,
    reviveOk: reviveOk,
    home: function () { /* no display units on CrazyGames */ },
    playing: function () { return adOn || CGA.busy(); },
    onPlaying: function (f) { if (typeof f === 'function') listeners.push(f); }
  };
})(typeof window !== 'undefined' ? window : this);
