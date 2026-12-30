# 고향 답례품 찾기

고향사랑기부 답례품을 비교하고 고향사랑e음으로 연결하는 토스 미니앱이에요.

- 미리 보기: `npm install` 후 `npm run dev`
- 자료 검사: `npm test`
- 토스 콘솔에 올릴 파일 만들기: `npm run build` → `hometown-gifts.ait`

답례품은 `src/gifts.json`에서 고쳐요. 모르는 값은 `null`로 두고, `soldOut`(품절 여부)을 적을 때는 확인한 날 `checkedOn`도 함께 적어요. 모든 답례품에 품절 여부가 채워지면 '품절 제외'가 자동으로 나타나요. 필요한 기부금과 세액공제는 `points`로 계산하고, 세율이 바뀌면 `src/gifts.ts`의 `taxCredit`을 고쳐요.
