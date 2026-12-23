# 영차개미 (yeongcha-gaemi)

레버리지·인버스 ETF 손실에서 본전까지, 본주(기초지수)가 얼마나 움직여야 하는지 계산하는 앱인토스 미니앱이에요.

```bash
npm install
npm run dev        # http://localhost:5173 (오른쪽 아래 AIT devtools)
npm test           # 계산 공식 테스트
VITE_AD_BANNER_ID=<콘솔 배너 광고 ID> npm run build   # yeongcha-gaemi.ait 생성
npm run share      # 로그인 없이 브라우저로 여는 공유용 HTML 만들기 (docs/index.html)
npm run check      # 출시 전 기계 점검 (테스트 광고 ID, http, eval, 핀치 줌, 용량)
```

- 화면: `src/App.tsx` (TDS Mobile)
- 계산: `src/calc.js`
- 종목 목록: `src/etfs.js`
- 개미 그림: `src/scene.js`
- 광고: `src/Banner.tsx`
- 작업 규칙은 `CLAUDE.md`, 진행 상황은 `docs/duet-handoff.md`에 있어요.
