'use strict';
// Four things about Playwright's WebKit on the Linux CI runner (measured there, not seen in Chromium):
// 1. It draws the game's WebGL 3D layer in software at about 4 frames a second (225-250 ms a frame, gaps of 2-4 s, a click taking
//    up to 8 s), and the game's own slow-device fallback needs about 15 s of that before it switches to the drawn picture.
// 2. On a still page its animation frames came late or not at all (the game's pad polling got one frame after load and then none),
//    and Playwright's own waits (the "stable" check before a click, waitForFunction) run on animation frames.
// 3. After a service-worker update, WebKit sometimes never fired load on the next navigation while the 3D kernel was being fetched
//    (audit-offline, mode-checkpoints, tap-zoom-upgrade); with the flat picture the kernel is not requested, and later runs did not show it.
// 4. Every WebKit page crash seen there ('Target crashed', in models3d, audit-art, pointer-ownership and scene-presentation) happened
//    with the game's motion on, at random points and not on every run; none happened with reduced motion. So the WebKit half of those
//    tests runs with reducedMotion: 'reduce', and the motion-on half is checked in Chromium.
// So tests of layout and input flows start WebKit with the player's own "flat" switch (localStorage gamebox:flat = 1, the same as
// ?flat in the address) and keep a requestAnimationFrame loop running from the first moment, as a real display would. The 3D layer
// itself is still checked in WebKit by scene-presentation, and in Chromium by dungeon3d and stage-container.
//   const flatPicture = require('./webkit-flat.cjs'); if (engine === 'webkit') await flatPicture(context);
module.exports = async function flatPicture(target) {
  await target.addInitScript(() => {
    try { localStorage.setItem('gamebox:flat', '1'); } catch (e) {}
    const tick = () => requestAnimationFrame(tick); requestAnimationFrame(tick);
  });
};
