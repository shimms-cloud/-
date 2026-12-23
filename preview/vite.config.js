// 브라우저에서 열어 보는 미리보기를 HTML 한 파일로 만들어요: npx vite build -c preview/vite.config.js → preview/dist/index.html
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const parts = fileURLToPath(new URL('./parts.tsx', import.meta.url));
const about = '<meta name="claude:search" content="영차개미 미리보기. 레버리지·인버스 ETF의 매수가와 지금 가격을 넣으면 본주가 몇 % 움직여야 본전인지 계산해요. 안전모 개미와 직장인 개미가 회복선 차트를 밀어 올리는 장면이 나와요. ETF 본전 계산기, 평단 계산기."><!-- 장면 글꼴: Jua, SIL Open Font License 1.1 -->';
// 아이폰 파일 앱이나 메신저의 '미리보기'는 스크립트를 꺼서 제목만 보이고 멈춘 것처럼 보여요
const noScript = '<noscript><p style="margin:0;padding:16px 24px;background:#FFEEEE;color:#191F28;font:600 15px/1.5 sans-serif">미리보기 화면에서는 움직이지 않아요. 사파리나 크롬 같은 인터넷 브라우저로 열어 주세요.</p></noscript>';

const oneFile = {
  name: 'one-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    for (const [name, file] of Object.entries(bundle)) {
      if (file === html) continue;
      const css = name.endsWith('.css');
      const code = css ? `<style>${file.source}</style>` : `<script type="module">${file.code.replace(/<\/script/gi, '<\\/script')}</script>`;
      html.source = html.source.replace(css ? /\s*<link rel="stylesheet"[^>]*>/ : /\s*<script type="module"[^>]*><\/script>/, '').replace(css ? '</head>' : '</body>', (end) => code + end);
      delete bundle[name];
    }
    html.source = html.source.replace(', viewport-fit=cover', '').replace('</title>', (t) => t + about).replace('<body>', (t) => t + noScript);
  },
};

export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  publicDir: false,
  plugins: [react(), oneFile],
  resolve: { alias: [{ find: /^(@toss\/.*|@apps-in-toss\/web-framework)$/, replacement: parts }] },
  build: { outDir: 'preview/dist', assetsInlineLimit: 1e6, modulePreload: false, target: 'safari14' },
});
