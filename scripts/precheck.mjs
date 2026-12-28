// 출시 전 셀프 점검(CLAUDE.md §8 중 기계로 볼 수 있는 것만). npm run build 다음에 npm run check.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const dist = files('dist').filter((f) => /\.(js|html|css)$/.test(f));
const all = dist.map((f) => [f, readFileSync(f, 'utf8')]);
const fails = [];
const has = (re) => all.filter(([, s]) => re.test(s)).map(([f]) => f);

if (has(/ait-ad-test/).length) fails.push('테스트 광고 ID가 남아 있어요 → VITE_AD_BANNER_ID=<콘솔 광고 ID> npm run build');
// 번들 라이브러리는 주소 문자열을 많이 품고 있어서 우리 코드의 fetch/WebSocket 호출만 봐요
const appSrc = files('src').map((f) => readFileSync(f, 'utf8')).join('\n');
if (/fetch\(\s*['"`]http:|new WebSocket\(\s*['"`]ws:/.test(appSrc)) fails.push('http:// 또는 ws:// 요청이 있어요(HTTPS·wss만)');
if (/\beval\(/.test(appSrc)) fails.push('src에 eval( 이 있어요');
const html = readFileSync('dist/index.html', 'utf8');
if (!/user-scalable=no/.test(html)) fails.push('index.html에 핀치 줌 끄기(user-scalable=no)가 없어요');
if (/<iframe/i.test(appSrc)) fails.push('iframe이 있어요');
const cfg = readFileSync('apps-in-toss.config.ts', 'utf8');
if (!/appName:\s*'yeongcha-gaemi'/.test(cfg)) fails.push('appName이 yeongcha-gaemi가 아니에요');

const ait = readdirSync('.').find((f) => f.endsWith('.ait'));
if (!ait) fails.push('.ait 파일이 없어요 → npm run build');
else console.log(`${ait}: ${(statSync(ait).size / 1024 / 1024).toFixed(2)}MB (압축 해제 기준 100MB 이하여야 해요)`);

if (fails.length) { console.log('✗ 고칠 것\n- ' + fails.join('\n- ')); process.exit(1); }
if (!process.env.VITE_AD_BANNER_ID) console.log('! 광고 ID 없이 확인했어요. 광고를 넣으려면 VITE_AD_BANNER_ID=<콘솔 광고 ID>로 빌드해요.');
console.log('✓ 기계 점검 통과. 뒤로가기·문구·스크린샷은 토스앱 테스트에서 직접 확인해요.');
