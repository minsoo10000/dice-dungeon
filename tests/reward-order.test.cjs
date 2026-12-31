'use strict';
// The reward screen: with a full deck a new card is a swap, so it goes last and says so. Indexes into S.rewards stay as they were.
const A = require('node:assert/strict'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../src/ui.js'), 'utf8');
const a = src.indexOf('  const deckFull = '), b = src.indexOf('  function rewardOpt(', a); A.ok(a > 0 && b > a);
const order = (cards, kinds) => new Function('S', 'DD', src.slice(a, b) + '\nreturn rewardOrder();')({ cards: Array(cards).fill({}), rewards: kinds.map(kind => ({ kind })) }, { MAX_SLOTS: 6 });
A.deepEqual(order(5, ['card', 'hand', 'upgrade']), [0, 1, 2]);
A.deepEqual(order(6, ['card', 'hand', 'upgrade']), [1, 2, 0]);
A.deepEqual(order(6, ['card', 'card', 'heal']), [2, 0, 1]);
A.deepEqual(order(6, ['relic', 'vigor']), [0, 1]);
A.match(src, /pickReward\(rewardOrder\(\)\[\+k - 1\]\)/);
console.log('PASS reward order: a swap comes last');
