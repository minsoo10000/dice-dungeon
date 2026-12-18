// Ads layer. Everything here stays off until window.DD_ADS.client is set (or ?adsdemo=1 for a local preview).
(function () {
  const C = window.DD_ADS || {};
  const q = new URLSearchParams(location.search);
  const demo = q.get('adsdemo') === '1';
  const client = /^ca-pub-\d{10,20}$/.test(C.client || '') ? C.client : '';
  const live = !!client && !demo;
  const on = live || demo;
  const h5 = on && (demo || !!C.h5);
  let playing = false, listeners = [];

  if (live) {
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
    if (h5) {
      s.setAttribute('data-ad-frequency-hint', C.frequency || '120s');
      if (C.test || q.get('adtest') === '1') s.setAttribute('data-adbreak-test', 'on');
    }
    document.head.appendChild(s);
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
    if (h5) window.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }

  function setPlaying(v) { playing = v; listeners.forEach(f => { try { f(v); } catch (e) {} }); }

  // --- full-screen breaks (H5 Games Ads only) ---
  function demoSheet(html, secs, onClose) {
    const d = document.createElement('div'); d.className = 'adfake';
    d.innerHTML = `<div class="adfake-b"><small>광고 미리보기</small><b>${html}</b><span class="adfake-c"></span><button class="btn" disabled>닫기</button></div>`;
    document.body.appendChild(d);
    const c = d.querySelector('.adfake-c'), b = d.querySelector('button');
    let n = secs; c.textContent = n + '초';
    const iv = setInterval(() => { n--; c.textContent = n > 0 ? n + '초' : ''; if (n <= 0) { clearInterval(iv); b.disabled = false; } }, 1000);
    b.onclick = () => { clearInterval(iv); d.remove(); onClose(true); };
    d.querySelector('.adfake-b').insertAdjacentHTML('beforeend', '<button class="btn adfake-x">건너뛰기</button>');
    d.querySelector('.adfake-x').onclick = () => { clearInterval(iv); d.remove(); onClose(n <= 0); };
  }
  let lastBreak = 0; const demoLast = {};
  // between floors: calls done() exactly once, whether or not an ad showed
  function next(name, done, kind) {
    if (!h5) return done();
    let fin = false, started = false;
    const end = () => { if (fin) return; fin = true; setPlaying(false); done(); };
    if (demo) {
      const k = kind || 'next'; // the preview shows each kind of break at most once a minute
      if (Date.now() - (demoLast[k] || 0) < 60000) return done();
      demoLast[k] = Date.now(); setPlaying(true);
      return demoSheet(kind === 'death' ? '쓰러졌을 때 전면 광고 자리' : kind === 'result' ? '결과 화면 전 전면 광고 자리' : '층 사이 전면 광고 자리', 2, end);
    }
    setTimeout(() => { if (!started) end(); }, 1500); // script blocked or no ad ready: carry on
    try {
      window.adBreak({ type: 'next', name,
        beforeAd() { started = true; setPlaying(true); },
        afterAd() { setPlaying(false); },
        adBreakDone() { end(); } });
    } catch (e) { end(); }
  }
  // rewarded: cb({ ready(show) }, { viewed() }, { none() }); returns cancel()
  function reward(name, h) {
    let dead = false;
    const cancel = () => { dead = true; };
    if (!h5) { h.none(); return cancel; }
    if (demo) { setTimeout(() => !dead && h.ready(() => { setPlaying(true); demoSheet('보상형 광고 자리', 3, ok => { setPlaying(false); if (dead) return; ok ? h.viewed() : h.dismissed(); }); }), 600); return cancel; }
    let offered = false;
    setTimeout(() => { if (!offered && !dead) { dead = true; h.none(); } }, 4000);
    try {
      window.adBreak({ type: 'reward', name,
        beforeAd() { setPlaying(true); },
        afterAd() { setPlaying(false); },
        beforeReward(showAdFn) { if (dead) return; offered = true; h.ready(showAdFn); },
        adDismissed() { if (!dead) h.dismissed(); },
        adViewed() { if (!dead) h.viewed(); },
        adBreakDone(info) { setPlaying(false); if (!offered && !dead) { dead = true; h.none(info); } } });
    } catch (e) { h.none(); }
    return cancel;
  }

  // --- display unit: one block under the title screen, requested once, then only shown or hidden ---
  // (it lives outside the game's re-rendered DOM so it never reloads while you play)
  let homeEl = null;
  function home(show) {
    const slot = demo ? 'demo' : (C.slots || {}).home;
    if (!on || !slot) return;
    if (!homeEl) {
      if (!show) return;
      homeEl = document.createElement('aside'); homeEl.className = 'adunit'; homeEl.setAttribute('aria-label', '광고');
      const ov = document.getElementById('ov'); document.body.insertBefore(homeEl, ov);
      if (demo) homeEl.innerHTML = '<small>광고</small><div class="adfake-box">광고 자리 미리보기 (처음 화면 아래)</div>';
      else {
        homeEl.innerHTML = '<small>광고</small><ins class="adsbygoogle" style="display:block" data-ad-client="' + client + '" data-ad-slot="' + String(slot).replace(/\D/g, '') + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
      }
    }
    homeEl.hidden = !show;
  }

  // --- one door for every break: window.GameAds.breakAt(kind, name, done) ---
  // kind is 'death', 'next' or 'result'. Never during play: the game tells us when a fight is on (setGuard),
  // and a break is skipped then. Live ads wait QUIET after the page opens and keep GAP between breaks.
  const num = (v, d) => (v == null || v === '' || isNaN(+v) ? d : Math.max(0, +v)) * 1000;
  const T0 = Date.now(), GAP = num(C.gapSec, 180), QUIET = num(C.quietSec, 150);
  const KINDS = { death: 1, next: 1, result: 1 };
  let guard = () => false, breaks = 0;
  function breakAt(kind, name, done) {
    done = typeof done === 'function' ? done : () => {};
    if (!h5 || !KINDS[kind] || guard()) return done();
    const now = Date.now();
    if (!demo && (now - T0 < QUIET || (lastBreak && now - lastBreak < GAP))) return done();
    breaks++;
    if (!demo) lastBreak = now; // next() keeps its own spacing in the preview
    return next(kind + '-' + (name || kind), done, kind);
  }
  // a display unit inside a death or result screen; nothing at all while ads are off
  let resEl = null;
  function slot(el) {
    const id = demo ? 'demo' : (C.slots || {}).result;
    if (!on || !id || !el || guard()) return false;
    if (!resEl) {
      resEl = document.createElement('aside'); resEl.className = 'adunit adres'; resEl.setAttribute('aria-label', '광고');
      if (demo) resEl.innerHTML = '<small>광고</small><div class="adfake-box">광고 자리 미리보기 (결과 화면)</div>';
      else {
        resEl.innerHTML = '<small>광고</small><ins class="adsbygoogle" style="display:block" data-ad-client="' + client + '" data-ad-slot="' + String(id).replace(/\D/g, '') + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
      }
    }
    el.appendChild(resEl);
    return true;
  }
  window.GameAds = { breakAt, slot, setGuard: f => { guard = typeof f === 'function' ? f : () => false; }, get on() { return on; }, get count() { return breaks; } };

  window.DDADS = { on, h5, demo, live, next, reward, home, playing: () => playing, onPlaying: f => listeners.push(f) };
})();
