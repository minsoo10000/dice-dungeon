// The free 10-floor mode and its ascension picker were retired in 68e1f47 (saves kept). Player-facing text must not send
// players to it: hero unlock hints, the English help heading and the end-of-run "next goal". Node only.
'use strict';
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..');
require('../src/engine'); require('../src/i18n-data');
const D = global.DD;
for (const [id, h] of Object.entries(D.HEROES)) if (h.unlock) {
  A.doesNotMatch(h.unlock.text, /10층 던전/, id + ' unlock hint names the retired mode');
  A.match(h.unlock.text, /오늘의 판|이번 주 도전/, id + ' unlock hint names where floors still count');
}
const data = fs.readFileSync(path.join(ROOT, 'src/i18n-data.js'), 'utf8');
for (const line of data.split('\n').filter(l => /unlock: '/.test(l))) A.doesNotMatch(line, /10-floor dungeon/, 'English unlock hint: ' + line.trim());
const ui = fs.readFileSync(path.join(ROOT, 'src/ui.js'), 'utf8');
A.ok(!ui.includes('<h3>The 10-floor dungeon and its forks</h3>'), 'English help heading matches the Korean one');
const goal = ui.slice(ui.indexOf('function nextGoal()'), ui.indexOf('\n  }\n', ui.indexOf('function nextGoal()')));
A.ok(goal.length > 100 && !/승천/.test(goal), 'the next goal never offers ascension, which only the retired mode raised');
console.log('PASS retired 10-floor mode: hero hints, English help and next goal point to modes that exist');
