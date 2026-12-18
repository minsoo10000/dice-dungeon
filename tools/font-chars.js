/* Keeps the font subset complete. Adds every non-ASCII character used in src/ to fonts/bhs-chars.txt.
 * If it added any, make the font again (needs fonttools and BlackHanSans-Regular.ttf from Google Fonts, OFL):
 *   pyftsubset BlackHanSans-Regular.ttf --text-file=fonts/bhs-chars.txt --flavor=woff2 --layout-features='*' --output-file=fonts/bhs-sub.woff2
 * then run node tools/build.js. tests/build-check.js fails while a character is missing. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
function usedChars() {
  const t = ['engine.js', 'ui.js', 'ads.js', 'art.js', 'save.js', 'i18n-data.js', 'i18n-ui.js', 'i18n.js'].map(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('');
  return new Set([...t].filter(c => c.codePointAt(0) > 127));
}
function missing() {
  const have = new Set([...fs.readFileSync(path.join(ROOT, 'fonts/bhs-chars.txt'), 'utf8')]);
  return [...usedChars()].filter(c => !have.has(c));
}
if (require.main === module) {
  const miss = missing();
  if (!miss.length) { console.log('font subset has every character'); process.exit(0); }
  const all = new Set([...fs.readFileSync(path.join(ROOT, 'fonts/bhs-chars.txt'), 'utf8'), ...miss]);
  fs.writeFileSync(path.join(ROOT, 'fonts/bhs-chars.txt'), [...all].sort().join(''));
  console.log('added ' + miss.length + ' characters: ' + miss.join('') + '\nnow run pyftsubset (see top of this file) and node tools/build.js');
}
module.exports = { missing };
