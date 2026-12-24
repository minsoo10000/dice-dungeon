'use strict';
// On the CI runner Playwright's WebKit draws the game's WebGL 3D layer in software at about 4 frames a second (measured in CI:
// 225-250 ms a frame, gaps of 2-4 s between frames, a click taking up to 8 s), and the game's own slow-device fallback needs about
// 15 s of that before it switches to the drawn picture. Meanwhile the page answers late, so tests of layout and input flows timed out
// at random. Those tests start WebKit with the player's own "flat" switch (localStorage gamebox:flat = 1, the same as ?flat in the
// address). The 3D layer itself is still checked in WebKit by scene-presentation, and in Chromium by dungeon3d and stage-container.
//   const flatPicture = require('./webkit-flat.cjs'); if (engine === 'webkit') await flatPicture(context);
module.exports = async function flatPicture(target) {
  await target.addInitScript(() => { try { localStorage.setItem('gamebox:flat', '1'); } catch (e) {} });
};
