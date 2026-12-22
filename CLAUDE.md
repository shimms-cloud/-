# 앱인토스(Apps in Toss) 미니앱 개발 가이드 — Claude Code용

> 이 파일은 프로젝트 루트에 `CLAUDE.md`로 두고 쓰는 작업 지침이에요.
> 출처: 앱인토스 개발자센터 공식 문서(developers-apps-in-toss.toss.im), 2026-12-21에 읽은 내용 기준.
> 문서는 자주 바뀌므로, 아래 "최신 문서 확인" 방법으로 작업 전에 다시 확인할 것.

---

## 0. 먼저 할 일 (Claude Code 작업 원칙)

1. **최신 문서 확인**: 구현 전에 관련 문서를 다시 읽는다.
   - 전체 문서 색인: https://developers-apps-in-toss.toss.im/llms.txt
   - 아무 문서 URL 끝에 `.md`를 붙이면 마크다운 원문을 받을 수 있다.
   - 문서 MCP 서버: https://developers-apps-in-toss.toss.im/~gitbook/mcp
2. **공식 Claude Code 플러그인(권장)**: 토스가 공식 문서에서 안내하는 플러그인이 있다. 사용자가 터미널에서 직접 실행한다.
   ```bash
   claude plugin marketplace add toss/apps-in-toss-harness
   claude plugin install ait@apps-in-toss -y
   claude
   ```
   - Claude 대화창에서 `/mcp` → `ait-console` 로그인(사용자 본인이 직접).
   - `/ait:welcome` 으로 설치 확인.
3. **기본 선택**: 특별한 이유가 없으면 **WebView SDK 3.x + React + Vite + TDS Mobile** 조합으로 만든다. 네이티브 수준 성능·제스처가 꼭 필요할 때만 React Native(Granite)를 쓴다.
4. **사용자가 직접 할 단계는 대신하지 않는다**: 콘솔 가입·로그인, 약관 동의, 사업자 등록, 검토 요청, 출시 버튼, API 키 발급은 사용자가 한다. 코드·설정·번들·등록 문구 초안까지만 준비한다.
5. **API 키·비밀값을 코드나 저장소에 넣지 않는다**: `.env`/CI 시크릿으로만 다룬다.
6. **스킬·플러그인은 검사 먼저, 설치는 나중**(업데이트도 같다):
   1. 설치하지 말고 스크래치 폴더에 원본만 받는다. 안에 든 스크립트는 실행하지 않는다.
   2. `python3 -I scripts/scan-skills.py <받은 폴더>` 로 검사하고, 자동 실행되는 파일(hooks, `.mcp.json`, 설치 스크립트)과 걸린 줄은 직접 읽는다.
   3. 결과(위험·주의·확인 못 한 것)를 사용자에게 쉬운 말로 보여 주고 **허락을 받은 뒤** 검사한 그 버전을 설치한다.
   4. 플러그인은 `.claude/settings.json` 의 `ref`(커밋 번호)로 검사한 버전에 고정해 둔다. 업데이트할 때는 새 버전을 검사하고 허락받은 뒤 `ref` 를 바꾼다.

---

## 1. 전체 흐름 한눈에

| 단계 | 누가 | 내용 |
|---|---|---|
| 1. 콘솔 가입 | 사용자 | https://apps-in-toss.toss.im → 토스 비즈니스 계정으로 로그인. 만 19세 이상, 본인 명의 토스 앱 필요 |
| 2. 워크스페이스 생성 | 사용자 | 제작자 이름 입력(규칙은 §6.1). 만든 사람이 대표관리자가 되어 서비스 약관에 동의 |
| 3. 앱 등록 | 사용자(초안은 Claude) | 앱 이름, **appName**, 앱 유형(게임/비게임) 3가지만 필수 |
| 4. 개발 | Claude | SDK 설치, 설정 파일, 화면 구현, 로컬/샌드박스 테스트 |
| 5. 빌드 | Claude | `npm run build` → 프로젝트 루트에 `<서비스명>.ait` |
| 6. 번들 업로드·토스앱 테스트 | 사용자(또는 CLI) | 콘솔 업로드 또는 `npx ait deploy`. **토스앱 테스트를 1회 이상 해야 검토 요청 가능** |
| 7. 앱 정보 입력 | 사용자(문구·이미지 초안은 Claude) | 부제, 상세 설명, 카테고리, 로고, 스크린샷, 고객문의 이메일 등 |
| 8. 검토 요청 | 사용자 | 영업일 기준 3~7일, 결과는 콘솔·이메일 |
| 9. 출시 | 사용자 | 버전 내역의 [출시하기]. 약 1시간 뒤 토스 미니앱 목록 반영 |

사업자 등록은 **인앱 결제·정산이 필요할 때만** 필요하다. 없어도 출시할 수 있다.

---

## 2. 프로젝트 만들기 — WebView (권장, SDK 3.x)

### 2.1 새 프로젝트

```bash
npm create vite@latest <app-name> -- --template react-ts
cd <app-name>
npm install
npm install @apps-in-toss/web-framework
npx ait init
```
- `ait init` 이 `apps-in-toss.config.ts` 를 만든다.
- `<app-name>` 과 `appName` 은 **콘솔에 등록한 appName과 똑같이**, kebab-case(예: `my-mini-app`)로.

### 2.2 TDS(토스 디자인 시스템) 설치

```bash
npm install @toss/tds-mobile@2.4.1 @toss/tds-mobile-ait@2.4.1 @emotion/react@^11 react@^18 react-dom@^18
```
- SDK 3.x에서는 TDS를 2.4.1로 맞추라고 문서에 나와 있다.
- 컴포넌트 문서: 디자인 시스템 문서 https://developers-apps-in-toss.toss.im/design/components.md

### 2.3 devtools (로컬 브라우저 테스트)

CLI 3.0.2 이상으로 만들었으면 자동 설정된다. 아니면:
```bash
npm install -D @apps-in-toss/devtools
```
`vite.config.ts`:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { aitDevtools } from '@apps-in-toss/devtools/unplugin'; // 정확한 import 경로는 문서로 재확인

export default defineConfig({
  plugins: [react(), aitDevtools.vite()],
});
```
`npm run dev` 후 localhost를 열고 오른쪽 아래에 devtools(AIT 버튼)가 보이면 정상.
SDK 3.x는 샌드박스 앱이 없고 이 devtools로 개발한다.

### 2.4 설정 파일 `apps-in-toss.config.ts`

```ts
import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: '<app-name>',        // 콘솔 appName과 반드시 같게. 다르면 업로드 불가
  webView: {},
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,       // 비게임 전용
    withTitle: false,
    // initialAccessoryButton: { accessibilityLabel: '찜하기', icon: { name: 'icon-heart-mono' } },
  },
  permissions: [
    // 실제로 쓰는 권한만. 예: { name: 'photos', access: 'read' }, { name: 'microphone', access: 'access' }
  ],
  webBundleDir: 'dist',
});
```
- SDK 3.x 설정에는 `brand`(displayName, icon) 를 넣지 않는다. 앱 이름·로고는 콘솔에만 입력.
- 게임은 게임용 내비게이션 바 설정을 쓴다(문서 재확인).

### 2.5 `package.json` 스크립트

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build && ait build"
  }
}
```

### 2.6 기존 SDK 2.x 프로젝트라면

```bash
npx ait migrate v3
```
- `granite.config.ts` → `apps-in-toss.config.ts`, `brand` 삭제, `webViewProps` → `webView`(type 삭제), `outdir` → `webBundleDir`, `web` 블록 삭제 후 명령은 package.json으로.
- **3.x 번들을 출시하면 2.x로 되돌릴 수 없다.** QR 테스트를 충분히 한 뒤 출시.

---

## 3. 프로젝트 만들기 — React Native (필요할 때만)

```bash
npm create granite-app@"^1"     # 앱 이름 kebab-case, 코드 품질 도구 선택
cd <app-name> && npm install
npm install @apps-in-toss/framework
npx ait init                    # granite.config.ts 생성
npm install @toss/tds-react-native
npm run dev                     # Metro 실행 → 샌드박스 앱에서 intoss://<app-name>
npm run build                   # <서비스명>.ait 생성
```
`granite.config.ts`:
```ts
import { appsInToss } from '@apps-in-toss/framework/plugins';
import { defineConfig } from '@granite-js/react-native/config';

export default defineConfig({
  appName: '<app-name>',
  plugins: [
    appsInToss({
      brand: { displayName: '앱 이름', primaryColor: '#3182F6', icon: null },
      permissions: [],
    }),
  ],
});
```
- 파일 기반 라우팅: `pages/home.ts` → `intoss://<app-name>/home`
- TDS RN 컴포넌트는 로컬 브라우저에서 안 보이므로 샌드박스 앱에서 확인.
- Android 기기: `adb reverse tcp:8081 tcp:8081` , `adb reverse tcp:5173 tcp:5173`
- 예제 모음: https://github.com/toss/apps-in-toss-examples

---

## 4. 반드시 지킬 기술 규칙 (출시 검수 기준)

비게임 출시 가이드 원문: https://developers-apps-in-toss.toss.im/checklist/app-nongame.md
게임 출시 가이드 원문: https://developers-apps-in-toss.toss.im/checklist/app-game.md

### 4.1 렌더링·보안
- **SSR 금지.** CSR 또는 SSG만. (Next.js를 쓰면 `output: 'export'` 정적 빌드)
- API는 **HTTPS만**, WebSocket은 **wss:// 만**.
- `eval` 등 외부에서 받은 코드 실행 금지.
- 토스 도메인 밖 사이트로 이동하거나 그 콘텐츠를 렌더링하는 구조(히스토리 조작, WebView·iframe 중첩) 금지. iframe은 지도·유튜브만 예외.
- 로그인 정보·결제 내역 등 민감 정보는 암호화 저장.
- SDK API(앱 브릿지)를 과도·중복 호출하지 않기. 실패 재시도는 횟수와 간격을 제한.
- iOS 13.4+에서 서드파티 쿠키 차단 → **토큰 기반 인증** 사용.
- 서버 CORS 허용 Origin(SDK 3.1.0 이상):
  - `https://<appName>.apps.tossmini.com` (실서비스)
  - `https://<appName>.private-apps.tossmini.com` (콘솔 QR 테스트)
  - 3.0.x 번들과 섞일 수 있으면 `https://<appName>.web.tossmini.com`, `https://<appName>.private-web.tossmini.com` 도 추가.
- 번들은 압축 해제 기준 **100MB 이하**. 큰 리소스는 빌드와 분리.

### 4.2 내비게이션·뒤로가기 (반려 단골)
- 앱인토스 내비게이션 바를 사용한다. **자체 뒤로가기 버튼을 따로 만들지 않는다**(토스 뒤로가기와 중복 노출 금지).
- 뒤로가기·홈·더보기·닫기 버튼이 모두 의도대로 동작해야 한다.
- **첫 화면에서 뒤로가기 → 미니앱 종료.**
- Android 하드웨어 백버튼도 뒤로가기 또는 종료로 동작.
- 앱 이름·로고는 콘솔에 등록한 것만. 자체 로고를 내비게이션에 추가 금지.
- 기능 버튼(액세서리 버튼)은 최대 1개.

### 4.3 화면 동작
- **라이트 모드로 구현.**
- 핀치 줌 비활성화(지도 등 꼭 필요할 때만 예외): `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">`
- 터치 반응 지연 2초 이상 금지.
- 공유 링크는 `intoss://` 스킴 사용(`intoss-private://` 는 테스트용).
- 기기 권한(위치·알림 등)은 동의를 먼저 받고, 거부해도 나머지 기능은 동작.
- 네트워크·메모리 사용량 급증 금지.
- 사용자 식별키로 사용자를 구분하고, 재접속해도 기록·데이터 유지. 기기 변경까지 고려하면 Storage API 대신 외부 DB(Supabase, Firebase 등) 사용.

### 4.4 UX 금지 사항 (다크패턴)
- 진입 즉시 바텀시트(로그인, 알림 동의 등) 자동 노출 금지.
- 뒤로가기를 막는 바텀시트 금지. 거절 선택지 없는 구조 금지.
- 모든 화면에서 나가는 방법이 분명해야 함.
- CTA는 누르면 무슨 일이 생길지 예측 가능해야 함.
- 자사 앱 설치·자사 서비스 이동 유도 링크 금지.
- 예상 못 한 순간의 전면 광고, 광고 오인·강제 클릭 유도 금지.

### 4.5 로그인·결제·광고를 넣는 경우
- **토스 로그인만** 사용(자체 로그인·다른 소셜 로그인 금지). 인트로에서 서비스 설명, 약관 URL 정상 노출, 연결 끊기 시 데이터 삭제.
  - 문서: https://developers-apps-in-toss.toss.im/guide/authentication/intro.md
- 결제는 인앱 결제 또는 토스페이만. 주문 금액 = 결제창 금액, 취소·실패 사유 처리, 결제 내역 확인, 결제 중 음악 일시정지. (사업자 등록 필요)
  - 문서: https://developers-apps-in-toss.toss.im/guide/monetization/in-app-payment.md , https://developers-apps-in-toss.toss.im/guide/monetization/toss-pay.md
- 광고: **테스트 광고 키를 그대로 출시하지 않는다**(반려 단골). 배너는 화면 상단 금지(하단 또는 스크롤 중간), 광고는 미리 로드, 광고 실패해도 기능 정상, 리워드는 끝까지 보면 지급.
  - 문서: https://developers-apps-in-toss.toss.im/guide/monetization/in-app-ad.md

---

## 5. 디자인·문구 규칙 (UI/UX 가이드)

원문: https://developers-apps-in-toss.toss.im/design/consumer-ux-guide.md

- 논리 해상도 하나로 설계(세로 약 360×640~420×740)하고 스케일링으로 대응. 기기별로 레이아웃 따로 만들지 않기.
- 노치·카메라 홀은 Safe Area 처리.
- 아이콘 24~40px, 화면당 핵심 그래픽 하나. 중요한 정보가 스크롤 아래로 밀리지 않게.
- 탭바는 선택. 쓰면 토스식 플로팅 형태, 탭 2~5개.
- 다이얼로그 왼쪽 버튼은 "닫기"(“취소” 쓰지 않음).
- 색은 중간 명도, 과한 그라데이션·파티클·손그림·만화풍 피하기. 오류가 아닌데 느낌표, 불필요한 로딩 애니메이션 금지.
- **UX 문구 톤**: 모든 문구 해요체, 능동형("되어요" → "돼요"), 긍정형("~하면 ~할 수 있어요"), 과한 경어(시겠어요, 계시다) 피하기, 명사 나열 대신 동사로 풀어 쓰기.

---

## 6. 콘솔 등록 정보 규칙 (초안 작성용)

### 6.1 워크스페이스 제작자 이름
- 공백 포함 10자 이내, 한글·영문·숫자만, 다른 제작자와 중복 불가(띄어쓰기만 달라도 중복).
- 토스·타사 브랜드 도용, 과장, 특수문자·이모지, 비속어, 성인·도박·불법 연상 금지.

### 6.2 앱 최초 등록 (필수 3가지)
- **앱 이름**: 나중에 수정 가능. 영문명은 15자 이내의 발음하기 쉬운 명사형 브랜드명. 명령문·동사구 금지, 단어 3개 이상·읽기 어려운 복합어 피하기. 특별한 이유 없으면 한글.
- **appName**: 고유 ID, `intoss://<appName>` 에 쓰임, **한 번 정하면 수정 불가**. kebab-case 영문 소문자 권장. 코드의 설정 파일 appName과 반드시 일치.
- **앱 유형**: 게임 / 비게임.

### 6.3 출시용 앱 정보
| 항목 | 규칙 |
|---|---|
| 앱 번들(.ait) | 100MB 이하(압축 해제 기준), 토스앱 테스트 1회 이상 완료 |
| 부제 | 짧게, 비속어·느낌표 금지 |
| 상세 설명 | 실행 후 핵심 기능을 경험하기까지의 흐름을 구체적으로 |
| 사용 연령 | 현재 만 19세 이상 |
| 고객문의 이메일 | 필수 |
| 카테고리 | 비게임: 대·중·소분류 / 게임: 장르(웹보드면 체크) |
| 앱 로고 | 정사각형 PNG **600×600**, 배경색 필수(투명·둥근 모서리 금지), 사람 얼굴·토스 리소스 금지, 다크 모드에서도 잘 보이게 |
| 썸네일(게임) | PNG 1932×828 |
| 스크린샷(선택) | 세로 636×1048 PNG 최소 3장 또는 가로 1504×741 PNG 최소 1장 |
| 주요 기능(비게임, 선택) | 한국어 10자·영어 15자 이내(첫 글자 대문자), 특수문자는 `:` `.`만, `intoss://` 페이지 주소가 실제로 열려야 함 |
| 게임 등급분류 | 게임은 필수(자체등급분류 정보 또는 게임물관리위원회 증명서) |

Claude는 로고·스크린샷 이미지를 위 규격으로 만들 수 있게 준비하고(예: `store-assets/` 폴더), 부제·상세 설명 문구 초안을 `store-assets/listing.md` 에 써 둔다.

---

## 7. 빌드·업로드·테스트

```bash
npm run build                       # 루트에 <서비스명>.ait 생성
```
- 콘솔 업로드: 사용자가 콘솔의 앱 출시 메뉴에서 .ait 업로드 → 토스앱 테스트 QR로 실행.
- CLI 업로드(선택, SDK 1.4.0+): 사용자가 콘솔 워크스페이스 '키' 메뉴에서 API 키를 발급한 뒤
  ```bash
  npx ait token add                  # 키 등록(사용자가 직접 입력)
  npx ait deploy -m "출시 메모"
  # 또는 CI에서: AIT_API_KEY 환경변수(SDK 3.12.1+) 사용, 키는 시크릿으로
  ```
- 출시 전 테스트 스킴: `intoss-private://<appName>?_deploymentId=<업로드마다 새로 발급>` (쿼리는 URL 인코딩)
- 토스앱에서만 문제가 나면: 미니앱 우측 상단 더보기 → '웹 디버그 툴즈'(Log, System, Network, Element).
- iOS 흰 화면 → 리소스 용량 줄이기, 분할 로딩, 메모리 누수 점검. 통신 실패 → CORS Origin·HTTPS 확인.

---

## 8. 출시 전 셀프 점검 (Claude가 매번 확인)

- [ ] 설정 파일 `appName` = 콘솔 appName
- [ ] SSR 없음, 모든 요청 HTTPS/wss
- [ ] 자체 뒤로가기 버튼 없음, 첫 화면 뒤로가기 시 종료, Android 백버튼 동작
- [ ] 라이트 모드, 핀치 줌 비활성화
- [ ] 진입 즉시 뜨는 바텀시트·팝업 없음
- [ ] 권한은 쓰는 것만 선언, 거부해도 동작
- [ ] 테스트 광고 키·테스트 프로모션 키가 남아 있지 않음
- [ ] 외부 사이트 이동·iframe 중첩 없음(지도·유튜브 제외), `eval` 없음
- [ ] 문구가 해요체·능동형
- [ ] `npm run build` 성공, .ait 100MB 이하
- [ ] 로고 600×600 PNG(불투명 배경), 스크린샷 규격, 부제·상세 설명 초안 준비

---

## 9. 참고 문서

- 미니앱 등록하기: https://developers-apps-in-toss.toss.im/guide/operation/console-workspace.md
- 미니앱 테스트하기: https://developers-apps-in-toss.toss.im/guide/operation/toss.md
- 버전 관리·배포: https://developers-apps-in-toss.toss.im/guide/operation/deploy.md
- 사업자 등록: https://developers-apps-in-toss.toss.im/guide/operation/register-business
- 기존 웹 프로젝트 연동: https://developers-apps-in-toss.toss.im/ai-vibe-coding/tutorials/webview.md
- React Native 시작: https://developers-apps-in-toss.toss.im/ai-vibe-coding/tutorials/react-native.md
- SDK 3.x: https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x.md
- 내비게이션 바: https://developers-apps-in-toss.toss.im/documentation/common/navigationbar.md
- 권한: https://developers-apps-in-toss.toss.im/documentation/common/permission.md
- 노출 정책: https://developers-apps-in-toss.toss.im/guide/exposure
