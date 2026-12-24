'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../src/style.css'),'utf8');
// Only the tabletop-feedback block: from its comment to the next section's comment (the relic hall art).
const start=css.indexOf('/* Tabletop feedback:'),end=css.indexOf('/* Relic hall art direction',start);
A.ok(start>=0&&end>start,'the tabletop feedback block is there and ends before the relic hall art');
const feedback=css.slice(start,end);
A.match(feedback,/\.die\.hop\{animation:table-roll \.72s/);
A.match(feedback,/\.card\.fire\{animation:plaque-stamp \.42s/);
A.match(feedback,/@keyframes table-contact/);
A.match(feedback,/@keyframes combo-seal/);
A.match(feedback,/@media\(prefers-reduced-motion:reduce\)/);
A.match(feedback,/animation:none!important/);
A.match(feedback,/outline:2px solid var\(--k\)/);
A.doesNotMatch(feedback,/position:fixed|pointer-events:auto|z-index|filter:blur|infinite/);
A.match(feedback,/pointer-events:none/);
A.match(feedback,/100%\{transform:none;filter:none\}/);
console.log('tactile feedback contracts PASS');
