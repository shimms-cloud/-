// cd assets && node render_logo.cjs → logo-a.png(600×600, 앱인토스 규격) + 작은 크기 미리보기 logo-preview.png
// 그림은 앱의 MASCOT(src/scene.js)에 말풍선만 더해요. 토스 목록에서 원·둥근 사각으로 잘려도 되게 핵심은 가운데 80% 안에 둬요.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const { LOGO_BUBBLE, MASCOT } = await import('../src/scene.js');
  const [x, y, w] = [-101, -178, 202];
  // 흰 테두리: 그림자를 살짝 번지게 한 뒤 또렷하게 잘라 스티커처럼 둘러요
  const logo = MASCOT.replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${w}" width="600" height="600" font-family="Jua">
    <filter id="line" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.1"/><feComponentTransfer result="edge"><feFuncA type="linear" slope="14" intercept="-1.2"/></feComponentTransfer>
      <feFlood flood-color="#fff"/><feComposite in2="edge" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <rect x="${x}" y="${y}" width="${w}" height="${w}" fill="#8CCBFF"/><g filter="url(#line)">`).replace('</svg>', `${LOGO_BUBBLE}</g></svg>`);
  const font = `<style>@font-face{font-family:Jua;src:url(data:font/woff2;base64,${fs.readFileSync('../src/fonts/jua-scene.woff2').toString('base64')})}body{margin:0}</style>`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 });
  await p.setContent(font + logo);
  await p.evaluate(() => document.fonts.load('16px Jua', '본전만제발요'));
  await p.screenshot({ path: 'logo-a.png' });
  const img = (s, r) => `<img src="data:image/png;base64,${fs.readFileSync('logo-a.png').toString('base64')}" width="${s}" height="${s}" style="border-radius:${r}">`;
  const row = (bg) => `<div style="background:${bg};padding:16px;display:flex;gap:16px;align-items:center">${img(160, '22%')}${img(56, '50%')}${img(40, '22%')}</div>`;
  await p.setViewportSize({ width: 320, height: 384 });
  await p.setContent(`${font}${row('#ffffff')}${row('#17171c')}`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: 'logo-preview.png' });
  await b.close();
})();
