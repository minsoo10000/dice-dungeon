/* A copy of games/gift.js (minsoo10000.github.io): keep the two the same. */
/* 작은 게임 상자 — the daily present: seven stamps in a row, one per day you come back.
 * Missing a day never resets anything; the next visit simply gets the next stamp. No server: one small
 * record per game (gamebox:gift:<key>). Each game decides what is inside and hands it out itself.
 *   GameGift.card(host, { key, lang: () => 'ko'|'en', label: day => '🍬 40', show: () => bool, onClaim: day => {} })
 * Every build copies this file into the page. */
(function (root) {
  'use strict';
  var PREFIX = 'gamebox:gift:';
  function store() { return root.GAMEBOX_STORE || root.localStorage; }
  function dayKey(now) { var d = now || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function read(key) {
    try { var v = JSON.parse(store().getItem(PREFIX + key) || 'null'); if (v && v.n >= 0 && v.last >= 0) return v; } catch (e) { /* damaged: start again */ }
    return { n: 0, last: 0 };
  }
  // day = which of the seven stamps is up (when claimable) or was last stamped
  function state(key, now) {
    var v = read(key), ok = dayKey(now) > v.last;
    return { claimable: ok, day: ((ok ? v.n : Math.max(0, v.n - 1)) % 7) + 1, total: v.n };
  }
  function claim(key, now) {
    var s = state(key, now); if (!s.claimable) return null;
    try { store().setItem(PREFIX + key, JSON.stringify({ n: s.total + 1, last: dayKey(now) })); } catch (e) { return null; }
    return s.day;
  }
  var CSS = '.gbgift{box-sizing:border-box;width:100%;max-width:380px;flex:none;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 12px;margin:0 auto;border:1px solid rgba(255,214,110,.55);border-radius:12px;background:linear-gradient(135deg,rgba(255,214,110,.2),rgba(255,150,90,.12));text-align:left;font-size:13px;line-height:1.35;color:inherit}' +
    '.gbgift b{display:block;font-size:13px}.gbgift .gbdots{display:flex;gap:3px;margin-top:3px}.gbgift .gbdots i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.22)}.gbgift .gbdots i.on{background:#ffd34d}.gbgift .gbdots i.now{box-shadow:0 0 0 2px #fff3c4}' +
    '.gbgift button{flex:none;min-height:40px;width:auto;margin:0;padding:6px 14px;border:0;border-radius:10px;background:#ffd34d!important;color:#3a2600!important;font:800 14px/1.2 inherit;font-family:inherit;cursor:pointer}' +
    '.gbgift:not(.done) b::before{content:"";display:inline-block;width:1.05em;height:1.05em;margin-right:.35em;vertical-align:-.15em;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.2%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-4-6-4-6-1.5S9 7 12 7zm0 0c1.5-4 6-4 6-1.5S15 7 12 7z%27/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.2%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-4-6-4-6-1.5S9 7 12 7zm0 0c1.5-4 6-4 6-1.5S15 7 12 7z%27/%3E%3C/svg%3E") center/contain no-repeat}' +
    '.gbgift.done{opacity:.85}';
  function style(doc) {
    var at = doc.head || doc.documentElement;
    if (!at || !at.appendChild || doc.getElementById('gbgift-css')) return;
    var s = doc.createElement('style'); s.id = 'gbgift-css'; s.textContent = CSS; at.appendChild(s);
  }
  function card(host, o) {
    try { return draw(host, o); } catch (e) { return null; }   // the present never stops the game's own screen
  }
  function draw(host, o) {
    var doc = root.document; if (!host || !doc || !doc.createElement) return null;
    var el = host.querySelector && host.querySelector('.gbgift');
    if (o.show && !o.show()) { if (el) el.remove(); return null; }
    style(doc);
    if (!el) { el = doc.createElement('div'); el.className = 'gbgift'; if (o.before) host.insertBefore(el, o.before); else host.appendChild(el); }
    var ko = o.lang() === 'ko', s = state(o.key), dots = '';
    for (var i = 1; i <= 7; i++) dots += '<i class="' + (i < s.day || (i === s.day && !s.claimable) ? 'on' : i === s.day ? 'now' : '') + '"></i>';
    var next = (s.day % 7) + 1;
    el.className = 'gbgift' + (s.claimable ? '' : ' done');
    el.innerHTML = '<div><b></b><span></span><div class="gbdots">' + dots + '</div></div>' + (s.claimable ? '<button type="button"></button>' : '');
    el.querySelector('b').textContent = s.claimable ? (ko ? '오늘의 선물 · ' + s.day + '일째' : 'Daily gift · day ' + s.day) : (ko ? '✓ 오늘 선물은 받았어요' : '✓ Gift collected today');
    el.querySelector('span').textContent = s.claimable ? o.label(s.day) : (ko ? '다음에 오면: ' : 'Next visit: ') + o.label(next);
    var b = el.querySelector('button');
    if (b) {
      b.textContent = ko ? '받기' : 'Claim';
      b.addEventListener('click', function () { var day = claim(o.key); if (day) o.onClaim(day); card(host, o); });
    }
    return el;
  }
  var G = { card: card, claim: claim, state: state, KEY: PREFIX };
  root.GameGift = G;
  if (typeof module !== 'undefined' && module.exports) module.exports = G;
})(typeof window !== 'undefined' ? window : globalThis);
