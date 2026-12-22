/* 작은 게임 상자 — background music, made in code (no files, nothing to download).
 *
 * Every game gets its own tune from a small set of numbers (THEMES): tempo, key, chords, and which instruments play.
 * The tune is written once per theme from a fixed seed: a short phrase, its answer, a middle part, and the phrase again,
 * so it can be hummed and never sounds random. Four moods only change which layers are heard and never restart the tune:
 *   menu   pad and bells           calm   + soft plucks and bass
 *   play   + a light beat          tense  + low drums, brighter chords (bosses)
 *
 *   GameMusic.start('lantern')     choose the tune; sound begins at the first tap, click or key (browsers require it)
 *   GameMusic.mood('play')         cross-fade to another mood
 *   GameMusic.sound(true|false)    the game's own sound switch; music is only heard while it is on
 *   GameMusic.set(true|false)      the music switch (saved as gamebox:music and shared by all games), GameMusic.on()
 *   GameMusic.duck(seconds)        dip under a fanfare
 * Without Web Audio every call does nothing. The page being hidden stops the music; coming back resumes it. */
(function (root) {
  'use strict';
  var KEY = 'gamebox:music', LOOK = 0.35, TICK = 90, LEVEL = 1.05;
  // chords are [root, quality] in semitones above the key; quality picks the notes stacked on the root
  var Q = { M: [0, 4, 7, 11], m: [0, 3, 7, 10], s: [0, 5, 7, 12], d: [0, 4, 7, 14], a: [0, 3, 7, 14] };
  var THEMES = {
    lantern:  { bpm: 74, key: 50, scale: [0, 2, 3, 5, 7, 8, 10], seed: 11, lead: 'bell',  chords: [[0, 'a'], [8, 'M'], [3, 'd'], [10, 'd'], [0, 'a'], [5, 'm'], [8, 'M'], [10, 's']] },
    company:  { bpm: 88, key: 55, scale: [0, 2, 4, 5, 7, 9, 11], seed: 23, lead: 'harp',  chords: [[0, 'd'], [9, 'm'], [5, 'M'], [7, 's'], [0, 'd'], [4, 'm'], [5, 'M'], [7, 'd']] },
    ember:    { bpm: 82, key: 45, scale: [0, 2, 3, 5, 7, 8, 10], seed: 37, lead: 'harp',  chords: [[0, 'a'], [8, 'M'], [3, 'd'], [10, 'd'], [0, 'a'], [8, 'M'], [5, 'm'], [7, 's']] },
    bounce:   { bpm: 108, key: 48, scale: [0, 2, 4, 5, 7, 9, 11], seed: 41, lead: 'wood', chords: [[0, 'd'], [5, 'd'], [9, 'm'], [7, 's'], [0, 'd'], [5, 'd'], [2, 'm'], [7, 'd']] },
    skiff:    { bpm: 70, key: 52, scale: [0, 2, 4, 5, 7, 9, 11], seed: 53, lead: 'bell',  chords: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'd'], [0, 'M'], [4, 'm'], [5, 'M'], [7, 's']] },
    stall:    { bpm: 92, key: 53, scale: [0, 2, 4, 5, 7, 9, 11], seed: 67, lead: 'wood',  chords: [[0, 'M'], [4, 'm'], [9, 'm'], [7, 'd'], [5, 'M'], [4, 'm'], [2, 'm'], [7, 's']] },
    dice:     { bpm: 80, key: 50, scale: [0, 2, 3, 5, 7, 8, 10], seed: 79, lead: 'harp',  chords: [[0, 'a'], [5, 'm'], [8, 'M'], [7, 's'], [0, 'a'], [3, 'd'], [5, 'm'], [7, 's']] }
  };
  // how loud each layer is in each mood
  var MOODS = {
    menu:  { pad: 0.9, lead: 0.75, arp: 0, bass: 0, beat: 0 },
    calm:  { pad: 0.8, lead: 0.6, arp: 0.45, bass: 0.6, beat: 0 },
    play:  { pad: 0.6, lead: 0.5, arp: 0.6, bass: 0.85, beat: 0.5 },
    tense: { pad: 0.75, lead: 0.4, arp: 0.8, bass: 1, beat: 1 }
  };
  var ac = null, out = null, bus = null, noise = null, song = null, name = '', mood = 'menu', want = null, gameSound = true, held = false, timer = 0, step = 0, next = 0, armed = false, stopT = 0;

  function store() { return root.GAMEBOX_STORE || root.localStorage; }
  function readPref() { try { return store().getItem(KEY) !== '0'; } catch (e) { return true; } }
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function rng(s) { return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  // ---- writing the tune: 8 bars of 8 steps, played as phrase, answer, middle, answer
  function write(th) {
    var R = rng(th.seed * 7919), rhythm = [[0, 3, 6], [0, 2, 4, 7], [0, 4, 6], [0, 3, 5]];
    function near(deg, chord) {               // the scale step nearest to deg that belongs to the chord
      var tones = Q[chord[1]].map(function (q) { return (chord[0] + q) % 12; }), best = deg, bd = 99;
      for (var d = deg - 3; d <= deg + 3; d++) {
        var pc = (th.scale[((d % 7) + 7) % 7]) % 12, dist = Math.abs(d - deg) + (tones.indexOf(pc) < 0 ? 9 : 0);
        if (dist < bd) { bd = dist; best = d; }
      }
      return best;
    }
    function phrase(bars, start) {
      var notes = [], deg = start;
      for (var b = 0; b < 4; b++) {
        var hits = rhythm[bars[b]];
        hits.forEach(function (h, i) {
          deg += i === 0 ? Math.round(R() * 2 - 1) : (R() < 0.5 ? -1 : 1) * (R() < 0.75 ? 1 : 2);
          deg = Math.max(5, Math.min(13, deg));
          if (i === 0) deg = near(deg, th.chords[b % 4]);
          notes.push([b * 8 + h, deg]);
        });
      }
      return notes;
    }
    var shape = [Math.floor(R() * 4), Math.floor(R() * 4), 0, 2], A = phrase(shape, 8);
    var B = A.map(function (n) { return n[0] < 16 ? n.slice() : [n[0], n[0] >= 24 ? near(n[1] - 1, th.chords[7]) : n[1]]; });
    var C = phrase([1, 3, 1, 0], 11);
    return { th: th, parts: [A, B, C, B], sp: 60 / th.bpm / 2 };
  }
  function degNote(th, d) { return th.key + 12 + th.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); }

  // ---- instruments
  function env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function osc(type, f, t, dur, peak, a, to, det) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
    env(g, t, peak, a, dur); o.connect(g); g.connect(to); o.start(t); o.stop(t + a + dur + 0.05);
  }
  var LEAD = {
    bell: function (f, t, to, v) { osc('sine', f, t, 1.7, 0.13 * v, 0.006, to); osc('sine', f * 2.76, t, 0.5, 0.022 * v, 0.004, to); osc('triangle', f * 2, t, 0.8, 0.018 * v, 0.006, to); },
    harp: function (f, t, to, v) { osc('triangle', f, t, 1.0, 0.15 * v, 0.005, to); osc('sine', f * 2, t, 0.45, 0.04 * v, 0.004, to); },
    wood: function (f, t, to, v) { osc('sine', f, t, 0.5, 0.18 * v, 0.004, to); osc('sine', f * 3.93, t, 0.09, 0.04 * v, 0.002, to); }
  };
  function hush(t, dur, freq, peak, to, type) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type || 'highpass'; f.frequency.value = freq; env(g, t, peak, 0.003, dur);
    s.connect(f); f.connect(g); g.connect(to); s.start(t, (t * 7.3) % 0.7, dur + 0.05);
  }
  function drum(t, f, peak, to) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(f * 2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09); env(g, t, peak, 0.004, 0.26);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + 0.35);
  }
  function pad(ch, th, t, dur) {
    Q[ch[1]].forEach(function (q, i) {
      var n = th.key + ((ch[0] + q) % 12) + (i === 0 ? 0 : 12), f = hz(n);
      [-6, 6].forEach(function (det) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = f; o.detune.value = det;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.12);
        o.connect(g); g.connect(bus.pad); o.start(t); o.stop(t + dur * 1.15);
      });
    });
  }
  function heard(k) { return MOODS[mood][k] > 0; }
  function playStep(n, t) {
    var th = song.th, sp = song.sp, inBar = n % 8, bar = Math.floor(n / 8) % 8, part = song.parts[Math.floor(n / 32) % 4], at = n % 32, ch = th.chords[bar];
    var long = Math.floor(n / 128) % 3 === 2;           // every third round the lead rests, so an hour of play is not one loop
    if (inBar === 0) pad(ch, th, t, sp * 8);
    if (!long) part.forEach(function (x) { if (x[0] === at) LEAD[th.lead](hz(degNote(th, x[1])), t, bus.lead, inBar === 0 ? 1 : 0.8); });
    if (heard('arp')) { var ar = [0, 2, 1, 3, 2, 1, 3, 2][inBar], q = Q[ch[1]][ar]; if (inBar % 2 === 0 || mood !== 'calm') LEAD.harp(hz(th.key + 12 + ch[0] % 12 + q), t, bus.arp, 0.42); }
    if (heard('bass') && (inBar === 0 || inBar === 5 || (mood === 'tense' && inBar === 3))) osc('triangle', hz(th.key - 12 + ch[0] % 12 + (inBar === 5 ? 7 : 0)), t, sp * 2.2, 0.2, 0.012, bus.bass);
    if (heard('beat')) {
      if (inBar === 0 || inBar === 4 || (mood === 'tense' && inBar === 6)) drum(t, mood === 'tense' ? 52 : 60, mood === 'tense' ? 0.32 : 0.2, bus.beat);
      if (inBar % 2 === 1) hush(t, 0.045, 7000, 0.03, bus.beat);
      if (inBar === 2 || inBar === 6) hush(t, 0.12, 1900, mood === 'tense' ? 0.06 : 0.035, bus.beat, 'bandpass');
    }
  }

  // ---- the mixer: five layers -> a soft top cut -> dry + a small room -> limiter
  function build(ctx) {
    ac = ctx; out = ctx.createGain(); out.gain.value = 0.0001; bus = {};
    var tone = ctx.createBiquadFilter(), wet = ctx.createGain(), room = ctx.createConvolver(), lim = ctx.createDynamicsCompressor();
    tone.type = 'lowpass'; tone.frequency.value = 5200; tone.Q.value = 0.3; wet.gain.value = 0.32;
    var len = Math.floor(ctx.sampleRate * 1.9), ir = ctx.createBuffer(2, len, ctx.sampleRate), R = rng(5);
    for (var c = 0; c < 2; c++) { var d = ir.getChannelData(c); for (var i = 0; i < len; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    room.buffer = ir;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); var nd = noise.getChannelData(0); for (i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;
    lim.threshold.value = -14; lim.ratio.value = 6;
    Object.keys(MOODS.menu).forEach(function (k) { bus[k] = ctx.createGain(); bus[k].gain.value = MOODS[mood][k]; bus[k].connect(tone); });
    tone.connect(out); tone.connect(room); room.connect(wet); wet.connect(out); out.connect(lim); lim.connect(ctx.destination);
  }
  function audible() { return !!song && gameSound && want && !held && !(root.document && root.document.hidden); }
  function pump() {
    if (!ac) return;
    var now = ac.currentTime; if (next < now) next = now + 0.06;
    while (next < now + LOOK) { playStep(step, next); next += song.sp; step++; }
  }
  function level(v, t) { var g = out.gain, now = ac.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(Math.max(0.0001, g.value), now); g.exponentialRampToValueAtTime(Math.max(0.0001, v), now + t); }
  function sync() {
    if (want === null) want = readPref();
    if (audible()) {
      if (!ac) { if (!armed) return; var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return; try { build(new AC()); } catch (e) { ac = null; return; } }
      clearTimeout(stopT); if (ac.state === 'suspended') { var p = ac.resume(); if (p && p.catch) p.catch(function () {}); }
      if (!timer) { next = 0; timer = setInterval(pump, TICK); level(LEVEL, 1.6); pump(); }
    } else if (ac && timer) {
      clearInterval(timer); timer = 0; level(0.0001, 0.25);
      stopT = setTimeout(function () { if (!timer && ac && ac.state === 'running') ac.suspend(); }, 320);
    }
  }
  var M = {
    start: function (id) { if (!THEMES[id]) return; if (name !== id) { name = id; song = write(THEMES[id]); step = 0; } sync(); },
    mood: function (m) {
      if (!MOODS[m] || m === mood) return; mood = m;
      if (ac) Object.keys(bus).forEach(function (k) { bus[k].gain.setTargetAtTime(MOODS[m][k], ac.currentTime, 0.8); });
    },
    now: function () { return { theme: name, mood: mood, playing: !!timer }; },
    sound: function (b) { gameSound = !!b; sync(); },
    hold: function (b) { held = !!b; sync(); },   // silent while an ad plays
    on: function () { if (want === null) want = readPref(); return want; },
    set: function (b) { want = !!b; try { store().setItem(KEY, want ? '1' : '0'); } catch (e) { /* */ } armed = true; sync(); return want; },
    duck: function (s) { if (!ac || !timer) return; var g = out.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t); g.linearRampToValueAtTime(LEVEL * 0.3, t + 0.08); g.linearRampToValueAtTime(LEVEL, t + 0.08 + (s || 1.2)); },
    THEMES: THEMES, MOODS: MOODS, KEY: KEY,
    _write: write,
    // tests: render some seconds of a theme without a sound card
    _render: function (ctx, id, m, seconds) { mood = m; song = write(THEMES[id]); build(ctx); out.gain.value = LEVEL; var t = 0.05, n = 0; while (t < seconds) { playStep(n++, t); t += song.sp; } ac = null; song = null; name = ''; mood = 'menu'; }
  };
  if (root.addEventListener && root.document) {
    ['pointerdown', 'keydown', 'touchend'].forEach(function (e) { root.addEventListener(e, function () { if (!armed || (ac && ac.state !== 'running' && audible())) { armed = true; sync(); } }, true); });
    root.document.addEventListener('visibilitychange', sync);
    root.addEventListener('pagehide', function () { if (ac && timer) { clearInterval(timer); timer = 0; if (ac.state === 'running') ac.suspend(); } });
  }
  root.GameMusic = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
