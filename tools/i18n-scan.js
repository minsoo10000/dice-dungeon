// Every Korean text written in the screens' source (src/ui.js, src/ads.js), checked for English (round 10).
// The crawl in tests/i18n-test.js sees what a run happens to show; this reads the source, so rare screens are covered too.
// Each string and template literal is cut at HTML tags; ${...} parts stand in as a number or a name.
// Usage: node tools/i18n-scan.js [-v]   (exits 1 when a text has no English)
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const ROOT = path.join(__dirname, '..');
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;

// string and template literals of a JS source; a template's ${...} parts become '\u0001'
function literals(src) {
  const out = []; let i = 0;
  function str(q) { let s = ''; i++; while (i < src.length && src[i] !== q) { if (src[i] === '\\') { s += src[i + 1]; i += 2; continue; } s += src[i++]; } i++; return s; }
  function tpl() { let s = ''; i++; while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { s += src[i + 1]; i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { i += 2; expr(); s += '\u0001'; continue; }
      s += src[i++]; } i++; return s; }
  function expr() { let depth = 0; while (i < src.length) { const c = src[i];
      if (c === '}' && depth === 0) { i++; return; }
      if (c === '{') depth++; else if (c === '}') depth--;
      if (c === '"' || c === "'") { out.push(str(c)); continue; }
      if (c === '`') { out.push(tpl()); continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
      i++; } }
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === '"' || c === "'") { out.push(str(c)); continue; }
    if (c === '`') { out.push(tpl()); continue; }
    if (c === '/' && /[=(,:;!&|?{}\n]\s*$/.test(src.slice(Math.max(0, i - 20), i))) { // a regex literal
      i++; while (i < src.length && src[i] !== '/') { if (src[i] === '\\') i++; else if (src[i] === '[') { while (src[i] !== ']') { if (src[i] === '\\') i++; i++; } } i++; } i++; continue; }
    i++;
  }
  return out;
}
// the texts a player sees in a literal: text between tags, and the readable attributes
function texts(lit) {
  const out = [];
  lit.replace(/(?:aria-label|title|placeholder|alt)="([^"]*)"/g, (a, v) => { out.push(v); return a; });
  lit.replace(/<[^>]*>/g, '\u0002').split('\u0002').forEach(x => out.push(x));
  return out.map(x => x.trim()).filter(x => HANGUL.test(x));
}

const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) {
  Object.defineProperty(w.navigator, 'languages', { value: ['en-US'], configurable: true });
} });
const I = dom.window.I18N;
const SKIP = /lang="ko"|한국어/;
// texts whose ${...} parts are words, a date or a particle: each value they take has its own English (checked by hand
// and by the crawl in tests/i18n-test.js), or the line has an English branch of its own
const KNOWN = new Set(['{0}의 다음 행동: {1} {2}', '{0} 고를 수 있어요.', '{0}까지 이 규칙이에요.', '{0}장 보스를 처음 쓰러뜨리면 {1} 하나 더',
  '{0} 스테이지{1}', '{0}룬 +{1} ·', '{0} 다음 도전부터 고를 수 있어요.', '{0}에서 쓰러졌어요', '업적 「{0}」: 이번 판 {1} {2} / {3}', '{0}부터 한 주 도전', '{0}까지']); // the language picker shows each language in its own words
const miss = new Map();
for (const f of (process.env.SCAN || 'src/ui.js,src/ads.js').split(',')) {
  for (const lit of literals(fs.readFileSync(path.join(ROOT, f), 'utf8'))) {
    if (!HANGUL.test(lit) || SKIP.test(lit) && !lit.includes('<')) continue;
    for (const t of texts(lit)) {
      if (t === '한국어') continue;
      // ${...} stands in as a number; also try it as a name (the first hero's) where a particle follows
      const asNum = t.replace(/\u0001/g, '7');
      I.missing.clear(); I.t(asNum);
      if (!I.missing.size) continue;
      const keys = [...I.missing];
      const hero = dom.window.DD.HEROES[Object.keys(dom.window.DD.HEROES)[0]].name;
      I.missing.clear(); I.t(t.replace(/\u0001/g, hero));
      if (!I.missing.size) continue;
      // an icon (an svg element) stands where nothing is read: try ${...} as nothing at the edges
      I.missing.clear(); I.t(t.replace(/^\u0001+|\u0001+$/g, '').replace(/\u0001/g, '7'));
      if (!I.missing.size) continue;
      for (const k of keys) if (!KNOWN.has(k) && !miss.has(k)) miss.set(k, f + ': ' + t.replace(/\u0001/g, '${}').slice(0, 90));
    }
  }
}
for (const [k, where] of miss) console.log(JSON.stringify(k) + (process.argv.includes('-v') ? '   <- ' + where : ''));
console.log(miss.size ? `${miss.size} texts have no English` : 'every Korean text in the screens has English');
process.exit(miss.size ? 1 : 0);
