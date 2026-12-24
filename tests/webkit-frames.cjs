'use strict';
// Playwright's headless WebKit on the Linux CI runner stops running requestAnimationFrame callbacks once nothing on the page repaints
// (seen in CI: two callbacks after load, then none while the page sat still with reduced motion). Playwright waits on animation
// frames itself (the "stable" check before a click), and the game polls the pad from requestAnimationFrame, so a still page could
// hang there. A real browser keeps frames coming; this gives the test page a 1px, nearly transparent element that keeps animating
// (a Web Animation, which the game's reduced-motion CSS cannot stop), so WebKit keeps producing frames. Chromium does not need it.
//   const keepFrames = require('./webkit-frames.cjs'); if (engine === 'webkit') await keepFrames(context);
module.exports = async function keepFrames(target) {
  await target.addInitScript(() => {
    const go = () => { const k = document.createElement('i'); k.setAttribute('aria-hidden', 'true'); k.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;pointer-events:none';
      document.documentElement.appendChild(k); k.animate([{ opacity: .01 }, { opacity: .02 }], { duration: 500, iterations: Infinity, direction: 'alternate' }); };
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', go); else go();
  });
};
