# 본전 계산기 (yeongcha-gaemi)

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
- 광고: `src/Banner.tsx` (`VITE_AD_BANNER_ID` 없이 빌드하면 광고 자리가 없어요)
- ETF 목록 갱신: `.github/workflows/etfs.yml`이 평일마다 `scripts/update-etfs.mjs`를 돌려 `data` 가지의 `etf.json`에 올리고, 앱이 켜질 때 읽어요. 저장소 비밀값 `DATA_GO_KR_KEY`(필수), `SEC_CONTACT`(선택)가 있어야 하고, 워크플로 파일이 기본 가지(`main`)에 있어야 예약대로 돌아요.
- 작업 규칙은 `CLAUDE.md`, 진행 상황과 남은 일은 `docs/handoff.md`에 있어요.
