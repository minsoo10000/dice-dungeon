/* A copy of games/hold.js (minsoo10000.github.io): keep the two the same. */
/* press and hold a buy button to keep buying.
 *   GameHold.list(host, 'data-buy')
 * `host` holds buttons that carry that attribute. The game keeps its own click handler: a hold simply presses the same
 * button again and again, faster and faster, until the finger lifts or the button goes grey. The list may be redrawn
 * after every purchase; the button is looked up again by its attribute. auto-battle and bounce-brigade copy this file
 * into the page. */
(function (root) {
  'use strict';
  function list(host, attr) {
    if (!host || !host.addEventListener) return;
    var timer = 0, key = null, held = false, ours = false, sel = '[' + attr + ']';
    function find() { var q = host.querySelectorAll(sel); for (var i = 0; i < q.length; i++) if (q[i].getAttribute(attr) === key) return q[i]; return null; }
    function stop() { clearTimeout(timer); timer = 0; if (held) setTimeout(function () { held = false; }, 80); }   // after the click this release makes
    host.addEventListener('pointerdown', function (e) {
      var b = e.target && e.target.closest && e.target.closest(sel), wait = 160;
      if (!b || b.disabled || e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return;
      clearTimeout(timer); held = false; key = b.getAttribute(attr);
      // a finger's own events stay with the first button even after the list is redrawn
      b.addEventListener('touchend', stop); b.addEventListener('touchcancel', stop);
      timer = setTimeout(function again() {
        var now = find(); if (!now || now.disabled || now.getAttribute('aria-disabled') === 'true' || root.document.hidden) { stop(); return; }
        held = ours = true; now.click(); ours = false;
        wait = Math.max(50, wait * 0.92); timer = setTimeout(again, wait);
      }, 420);
    });
    // the click of the release itself buys nothing more
    host.addEventListener('click', function (e) { if (held && !ours) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    host.addEventListener('contextmenu', function (e) { if (e.target && e.target.closest && e.target.closest(sel)) e.preventDefault(); });
    ['pointerup', 'pointercancel'].forEach(function (n) { root.addEventListener(n, stop, true); });
    // the window losing focus, not capture: a mouse press also blurs whatever button had focus, which ended every hold
    root.addEventListener('blur', stop);
  }
  root.GameHold = { list: list };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GameHold;
})(typeof window !== 'undefined' ? window : globalThis);
