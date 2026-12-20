// node scripts/banner/render.cjs  (needs playwright-core and Chrome)
const { chromium } = require(process.env.PW || 'playwright-core');
const path = require('path');
const out = path.join(__dirname, '../../assets');
const page = 'file://' + path.join(__dirname, 'banner.html');
const jobs = [
  ['banner-light', 'wide', 'light', 1280, 420, 2], ['banner-dark', 'wide', 'dark', 1280, 420, 2],
  ['banner-compact-light', 'compact', 'light', 640, 400, 2], ['banner-compact-dark', 'compact', 'dark', 640, 400, 2],
  ['social-preview', 'social', 'light', 1280, 640, 1],
];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const [name, v, theme, w, h, dsf] of jobs) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
    await p.goto(`${page}?v=${v}&theme=${theme}`); await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${name}.png` }); await p.close();
  }
  await b.close();
})();
