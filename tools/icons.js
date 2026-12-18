// Renders tools/icon.svg into icons/*.png. Dev-only: needs Playwright and a Chromium (here @sparticuz/chromium). Run again after changing the SVG.
const { chromium } = require('playwright'); const sc = require('@sparticuz/chromium'); const fs = require('fs');
const R = require('path').join(__dirname, '..') + '/';
(async () => {
  const svg = fs.readFileSync(R + 'tools/icon.svg', 'utf8');
  const b = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
  const out = [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['apple-touch-icon.png', 180, 1], ['icon-maskable-512.png', 512, 0.8]];
  const ctx = await b.newContext(); const p = await ctx.newPage();
  for (const [name, size, k] of out) {
    await p.setViewportSize({ width: size, height: size });
    const inner = size, off = 0;
    const art = k === 1 ? svg : svg.replace('<rect width="512" height="512" fill="url(#bg)"/>', '<rect width="512" height="512" fill="url(#bg)"/><g transform="translate(' + 256 * (1 - k) + ' ' + 256 * (1 - k) + ') scale(' + k + ')">').replace('</svg>', '</g></svg>');
    await p.setContent(`<html><body style="margin:0;background:#0b0810"><div style="position:absolute;left:${off}px;top:${off}px;width:${inner}px;height:${inner}px">${art.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`);
    await p.screenshot({ path: R + 'icons/' + name, omitBackground: false });
  }
  await b.close(); console.log('icons done');
})();
