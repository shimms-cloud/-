# 두주머니

둘이 함께 쓴 하루를 사진과 한 줄로 남기는 커플 가계부. HTML/JS와 Firebase로 동작하고 빌드 과정이 없다.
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

6. **배포하자마자 본인이 먼저** `https://프로젝트ID.firebaseapp.com`에 로그인해 시작한다. 처음 시작한 사람이 이 앱의 주인이 된다.
7. 홈에서 초대 코드를 만들어 상대방에게 보낸다. 두 명이 차면 아무도 더 들어올 수 없다.
8. 휴대폰 브라우저의 공유 메뉴에서 "홈 화면에 추가"를 누르면 앱처럼 열린다.

코드를 고친 뒤에는 5번의 `deploy` 줄만 다시 실행한다.

## 알아둘 점

- 사진은 300KB 아래로 줄여 Firestore에 담는다. Firebase의 파일 저장소(Storage)는 유료 요금제에서만 쓸 수 있어서 쓰지 않는다. 무료 1GB에 줄어든 사진 약 3천 장이 들어간다.
- 결제 자동 인식은 앱의 **더보기 → 결제 자동 인식**에서 각자 주소를 만들고, 휴대폰 자동화(아이폰 단축어, 갤럭시 MacroDroid)에 넣는다.
- "나만 보기"는 `firestore.rules`가 서버에서 막는다. 단, Firebase 프로젝트 관리자는 콘솔에서 모든 데이터를 볼 수 있다.
- 연말정산은 카드 공제만 넣은 추정치다. 세법이 바뀌면 `public/js/tax.js`의 `RULES`를 고친다.

## 테스트

```sh
npm install
npm test            # 계산, 문장과 결제 문자 읽기, 세금
npm run test:rules  # 보안 규칙 (Java 25 이상 필요)
npm run vendor      # Firebase SDK 버전을 올렸을 때만
```
