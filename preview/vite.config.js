// 브라우저에서 열어 보는 미리보기를 HTML 한 파일로 만들어요: npx vite build -c preview/vite.config.js → preview/dist/index.html
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const parts = fileURLToPath(new URL('./parts.tsx', import.meta.url));
const about = '<meta name="claude:search" content="본전까지 얼마 미리보기. 레버리지·인버스 ETF의 매수가와 지금 가격을 넣으면 본주가 몇 % 움직여야 본전인지 계산해요. 안전모 개미와 직장인 개미가 회복선 차트를 밀어 올리는 장면이 나와요. ETF 본전 계산기, 평단 계산기."><!-- 장면 글꼴: Jua, SIL Open Font License 1.1 -->';
// 메신저·파일 앱의 '미리보기'는 스크립트를 막아서 제목만 보이고 멈춰요. 앱이 켜지면 이 자리가 앱으로 바뀌고, 2초가 지나도 안 켜지면 안내가 보여요.
const stuck = `<style>.stuck { margin: 16px 0 0; padding: 16px; border-radius: 14px; background: #FFEEEE; font-size: 15px; line-height: 1.6; animation: stuck 2s step-end backwards; } @keyframes stuck { from { visibility: hidden; } }</style>
<p class="stuck">여기는 미리보기 화면이라 앱이 켜지지 않아요. 파일 대신 링크를 받아서 사파리나 크롬으로 열어 주세요.</p>`;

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
    html.source = html.source.replace(', viewport-fit=cover', '').replace('</title>', (t) => t + about).replace('본전일까요?</b>', (t) => t + stuck);
  },
};

export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  publicDir: false,
  plugins: [react(), oneFile],
  resolve: { alias: [{ find: /^(@toss\/.*|@apps-in-toss\/web-framework)$/, replacement: parts }] },
  build: { outDir: 'preview/dist', assetsInlineLimit: 1e6, modulePreload: false, target: 'safari14' },
});
