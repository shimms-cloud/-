# 두주머니

둘이 쓰는 가계부, 한 달이 지나면 추억 앨범. HTML/JS와 Firebase로 동작하고 빌드 과정이 없다.
지금 설계는 [영수증 앨범 개편안](docs/superpowers/specs/2026-12-28-memory-album-redesign.md), 저장 구조는 [처음 설계](docs/superpowers/specs/2026-12-28-couple-money-app-design.md)에 있다.

## 처음 설치하기

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트를 만든다. 무료(Spark) 요금제면 된다.
2. **Authentication → 시작하기 → Google**을 켠다.
3. **Firestore Database → 데이터베이스 만들기**. 위치는 서울(`asia-northeast3`), **프로덕션 모드**로 고른다.
4. **프로젝트 설정 → 내 앱 → 웹(`</>`)** 을 추가하고 "Firebase 호스팅도 설정"을 체크한다. 나오는 코드는 복사하지 않아도 된다.
5. PC 터미널이나 [Google Cloud Shell](https://shell.cloud.google.com)에서 실행한다. `프로젝트ID`는 내 것으로 바꾼다.

   ```sh
   git clone -b claude/magical-knuth-mlttwb https://github.com/shimms-cloud/-.git two-pockets
   cd two-pockets
   npx firebase-tools login --no-localhost
   npx firebase-tools deploy --only hosting,firestore:rules --project 프로젝트ID
   ```

6. `https://프로젝트ID.firebaseapp.com`에 로그인해 시작한다. 주소를 아는 사람은 누구나 가입해 자기 가계부를 만들 수 있다. 커플끼리는 서로의 기록을 볼 수 없다.
7. 가입하면 나오는 **복구 코드**를 꼭 저장한다. 새 기기에서 기록을 여는 유일한 방법이고, 운영자도 찾아줄 수 없다.
8. 홈에서 초대 링크를 만들어 상대방에게 보낸다. 상대방이 신청하면 이메일을 확인하고 승인한다. 링크는 하루 뒤에 닫힌다. 두 명이 차면 아무도 더 들어올 수 없다. 둘이 따로 가입했다면 한쪽이 **더보기 → 초대받은 링크 넣기**로 합친다. 이때 그 사람이 혼자 쓰던 가계부는 지워진다.
9. 휴대폰 브라우저의 공유 메뉴에서 "홈 화면에 추가"를 누르면 앱처럼 열린다.

코드를 고친 뒤에는 5번의 `deploy` 줄만 다시 실행한다.

## 알아둘 점

- 가계부는 50개까지만 만들 수 있다. 무료 사용량(하루 읽기 5만, 쓰기 2만)을 모든 가입자가 나눠 쓰기 때문이다. 늘리려면 `firestore.rules`의 `maxCouples` 숫자를 바꾸고 다시 배포한다. 지금 몇 개인지는 콘솔의 `app/count` 문서에 있다.
- 사진은 300KB 아래로 줄여 Firestore에 담는다. Firebase의 파일 저장소(Storage)는 유료 요금제에서만 쓸 수 있어서 쓰지 않는다. 무료 1GB에 줄어든 사진 약 3천 장이 들어간다.
- 금액, 내용, 한 줄, 댓글, 사진, 채팅, 자산은 기기에서 AES-GCM으로 잠가 저장한다(`public/js/vault.js`). 함께 쓰는 열쇠와 나만 보기 열쇠가 따로 있고, 서버에는 복구 코드로 잠근 열쇠 상자만 있다.
- 관리자에게 보이는 것: 로그인 이메일, 앱에서 쓰는 이름, 누구와 연결됐는지, 앨범 종류와 분담 비율, 기록한 달과 채팅 시각, 기록의 수와 크기, 숨긴 기록인지, 누구 것인지. 앱 코드를 바꿀 수 있는 사람은 열쇠도 빼낼 수 있으니 관리자 계정에 2단계 인증을 켠다.
- 열쇠는 각 기기의 브라우저 저장소에 있다. 로그아웃하거나 브라우저 데이터를 지우면 복구 코드가 있어야 다시 열린다.
- "나만 보기"는 `firestore.rules`와 따로 쓰는 열쇠가 함께 막는다.
- 지운 기록과 사진은 30일 동안 휴지통에 있다. 그 뒤에는 둘 중 한 명이 앱을 열 때 지워진다.
- 연결을 끊으면 두 사람 모두 30일 동안 보기와 내려받기만 된다. 둘 다 원하면 되돌리고, 둘 다 떠나면 바로 지운다. 탈퇴하면 계정과 내가 숨긴 기록은 바로 지워진다. 30일이 지난 가계부는 둘 중 한 명이 앱을 열 때 지워지므로, 아무도 열지 않으면 잠긴 채로 남는다.
- 무료 한도를 모두가 나눠 쓰므로 화면에 필요한 달의 기록만 읽고, 사진은 150KB 아래로 줄여 가계부마다 200장까지 받는다. 숫자는 `public/js/calc.js`의 `MAX_PHOTOS`와 `firestore.rules`(휴지통 몫 30장을 더한 230)를 함께 바꾼다.
- 일부러 기록이나 채팅을 끝없이 쓰고 읽는 것은 규칙만으로 막지 못한다. 가입자를 넓게 받기 전에 App Check를 켠다.
- 카톡 같은 앱 안에서는 구글 로그인이 막혀 밖에서 열도록 안내한다. 아이폰 브라우저에서는 로그인 전에 홈 화면에 추가하도록 안내한다.
- 결제 문자는 붙여넣기만 된다. 문자 원문은 서버에 보내지 않는다.
- 연말정산은 카드 공제만 넣은 추정치다. 세법이 바뀌면 `public/js/tax.js`의 `RULES`를 고친다.

## 테스트

```sh
npm install
npm test            # 계산, 문장과 결제 문자 읽기, 세금
npm run test:rules  # 보안 규칙 (Java 25 이상 필요)
npm run test:e2e    # 두 사람이 쓰는 순서대로 눌러보기. 아래 준비가 먼저 필요하다
npm run vendor      # Firebase SDK 버전을 올렸을 때만
```

`test:e2e`는 Playwright가 필요하고, 다른 터미널에서 `npx firebase emulators:start --only auth,firestore --project demo-two-pockets`와 `python3 -m http.server 5055 -d public`을 먼저 켜둔다.
