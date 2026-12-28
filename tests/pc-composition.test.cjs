'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const root=path.join(__dirname,'..'),ui=fs.readFileSync(path.join(root,'src/ui.js'),'utf8'),css=fs.readFileSync(path.join(root,'src/style.css'),'utf8');
A.ok(ui.includes('class="chapter-dais"'));
A.ok(ui.includes('const chapterCrest = ['));
// The PC stage-and-hand layout block (its breakpoint moved from 1100x650 to 1000x620 in 116e3a1; since round 16 only for windows wider than tall, so an upright 12.9 inch tablet keeps the tablet page).
const at=css.indexOf('@media(min-width:1000px) and (min-height:620px) and (orientation:landscape){');
A.ok(at>=0,'the desktop composition block is there');
const block=css.slice(at,css.indexOf('\n}\n',at)+2);
A.match(block,/#app:has\(>\.stage\)\{[^}]*display:grid/);
A.match(block,/#app>\.stage\{grid-column:1;grid-row:2\/8/);
A.match(block,/#app>\.actions\{grid-column:2;grid-row:7/);
A.match(css,/\.chapter-dais\{pointer-events:none\}/);
console.log('PASS chapter static silhouettes and desktop-only stage/hand composition contracts');
