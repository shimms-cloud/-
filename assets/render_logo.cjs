// node render_logo.cjs → logo-a.png, logo-b.png (600×600) + 작은 크기 미리보기 logo-preview.png
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 });
  for (const n of ['a', 'b']) {
    await p.setContent(`<style>body{margin:0}</style>${fs.readFileSync(`logo-${n}.svg`, 'utf8')}`);
    await p.locator('svg').screenshot({ path: `logo-${n}.png`, omitBackground: false });
  }
  const img = (n, s, r) => `<img src="data:image/svg+xml;base64,${Buffer.from(fs.readFileSync(`logo-${n}.svg`)).toString('base64')}" width="${s}" height="${s}" style="border-radius:${r}">`;
  const row = (bg) => `<div style="background:${bg};padding:16px;display:flex;gap:16px;align-items:center">${['a', 'b'].map((n) => img(n, 160, '22%') + img(n, 56, '50%') + img(n, 40, '22%')).join('')}</div>`;
  await p.setViewportSize({ width: 640, height: 400 });
  await p.setContent(`<body style="margin:0">${row('#ffffff')}${row('#17171c')}</body>`);
  await p.screenshot({ path: 'logo-preview.png', fullPage: true });
  await b.close();
})();
