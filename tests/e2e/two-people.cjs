// 두 사람이 실제로 쓰는 순서대로 눌러본다. 실행 방법은 README의 테스트 항목에 있다.
const { chromium } = require('playwright'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const U = 'http://localhost:5055/', PIC = path.join(__dirname, '../../public/icon-512.png'), DB = 'http://127.0.0.1:8080';
const adm = (p, o = {}) => fetch(`${DB}/v1/projects/demo-two-pockets/databases/(default)/documents${p}`, { ...o, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' } }).then((r) => r.json());
const text = (p) => p.innerText('#view'), go = (p, h) => p.evaluate((x) => { location.hash = x; }, h);
const has = (p, t) => p.waitForFunction((x) => document.querySelector('#view').innerText.includes(x), t).catch(async () => { throw Error(`없음: ${t} / ${(await text(p)).slice(0, 300)}`); });
const gone = (p, t) => p.waitForFunction((x) => !document.querySelector('#view').innerText.includes(x), t);
const day = async (p, t) => { await go(p, 'cal'); await has(p, t); }; // 홈에서는 작은 지출이 한 줄로 접힌다
const PART = process.argv[2]; // main, merge. 둘을 동시에 돌릴 수 있다
const say = (t) => console.log('ok', t);

(async () => {
  // 규칙이 빠진 서버에서 시험하면 뚫린 곳도 통과해버린다.
  assert.equal((await fetch(`${DB}/v1/projects/demo-two-pockets/databases/(default)/documents/app/count`)).status, 403, '에뮬레이터에 firestore.rules가 없음');
  const b = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks'] }), html = fs.readFileSync(path.join(__dirname, '../../public/index.html'), 'utf8').replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:9099 http://127.0.0.1:8080");
  const ctx = async (id) => {
    const c = await b.newContext({ viewport: { width: 375, height: 780 }, permissions: ['clipboard-read', 'clipboard-write'] });
    await c.route('**/__/firebase/init.json', (r) => r.fulfill({ json: { apiKey: 'x', projectId: 'demo-two-pockets', appId: '1:1:web:1', emulators: id } }));
    await c.route(U, (r) => r.fulfill({ contentType: 'text/html', body: html })); await c.route(/fonts\.g/, (r) => r.abort());
    return c;
  };
  const page = async (c, id, hash = '') => {
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => console.log(id, 'ERR', e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET|unavailable/.test(m.text()) && console.log(id, m.text().slice(0, 200)));
    await p.goto(U + hash); await p.click('text=구글로 시작하기'); return p;
  };
  const open = async (id, hash) => page(await ctx(id), id, hash);
  const shot = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : null);
  const saveCode = async (p) => {
    await p.waitForSelector('text=복구 코드를'); const r = await p.innerText('.codebox');
    await p.click('text=시작하기'); await p.waitForSelector('#err'); await p.check('[name=ok]'); await p.click('text=시작하기'); await p.waitForSelector('#tabs:not([hidden])'); return r;
  };
  const make = async (id, n) => { const p = await open(id); await p.fill('#join-name', n); await p.click('#make'); const code = await saveCode(p); await has(p, '아직 혼자'); return [p, code]; };
  const book = (p) => p.evaluate(() => Object.keys(JSON.parse(localStorage[Object.keys(localStorage).find((k) => k.startsWith('vault'))]).c)[0]);
  const shut = (p) => p.click('#sheet >> text=닫기');
  const link = async (p) => { await go(p, 'home'); await p.click('text=초대하기'); await p.click('text=초대 링크 보내기'); const l = await p.evaluate(() => navigator.clipboard.readText()); await shut(p); return l; };
  const add = async (p, name, won, o = {}) => {
    await go(p, 'home'); await p.click('[aria-label="쓴 돈 적기"]'); await p.fill('[name=amount]', String(won)); await p.fill('[name=name]', name);
    if (o.hide) { await p.click('summary'); await p.check('[name=private]'); } else await p.click('#sheet label:has-text("공동") >> nth=0');
    await p.click('text=저장하기');
    if (!o.pic) return p.waitForSelector('#sheet', { state: 'hidden' });
    await p.click('#toast button'); await p.setInputFiles('[data-photo=tx]', PIC); await p.waitForSelector('#shot img'); await p.fill('[name=note]', `${name} 한 줄`); await p.click('text=저장하기'); await p.waitForSelector(`.rc:has-text("${name}") img`);
  };

  const merge = async () => {
    // 따로 가입한 둘 합치기, 상한
    const [[P], [Q]] = await Promise.all([make('userp', '피'), make('userq', '큐')]); await add(P, '피의커피', 5000); await add(Q, '큐의빵', 4000, { pic: true }); await add(Q, '큐비밀', 9000, { hide: true });
    assert(!/피의커피/.test(await text(Q))); const qid = await book(Q), l3 = await link(P);
    await P.click('text=초대받은 링크 넣기'); await P.fill('[name=link]', l3); await P.check('[name=sure]'); await P.click('#sheet >> text=들어가기 신청'); await P.waitForSelector('#toast:has-text("내가 만든 링크")'); await shut(P);
    await Q.goto('about:blank'); await Q.goto(U + `#${l3.split('#')[1]}`); await Q.waitForSelector('#sheet [name=link]'); await Q.click('#sheet .btn'); await Q.waitForSelector('#err'); await Q.check('[name=sure]'); await Q.click('#sheet .btn'); await has(Q, '상대방이 승인하면');
    await P.click('#sheet >> text=맞아요'); await has(Q, '피의커피'); assert(!/큐의빵|큐비밀/.test(await text(Q))); let left; for (let i = 0; i < 40; i++) { left = await adm(`/couples/${qid}`); if (left.error) break; await new Promise((x) => setTimeout(x, 200)); }
    assert(left.error); for (const k of ['tx', 'photos']) assert(!(await adm(`/couples/${qid}/${k}`)).documents, k); await add(Q, '같이먹은떡', 7000); await has(P, '12,000원'); say('합치기, 옛 가계부 삭제');
    await adm('/app/count?updateMask.fieldPaths=n', { method: 'PATCH', body: JSON.stringify({ fields: { n: { integerValue: '50' } } }) });
    const Z = await open('userz'); await Z.fill('#join-name', '지'); await Z.click('#make'); await Z.waitForSelector('#toast:has-text("자리가 모두")'); assert(await Z.isVisible('#join-name')); say('가득 찼을 때 안내');

    // 앱 잠금
    const type = (p, t) => t.split('').reduce((q, x) => q.then(() => p.click(`#lock [data-v="${x}"]`)).then(() => p.waitForTimeout(40)), Promise.resolve());
    await go(P, 'more'); await P.click('text=앱 잠금'); await type(P, '1234'); await type(P, '1235'); await P.waitForSelector('#lock >> text=달라요'); await type(P, '1234'); await type(P, '1234'); await P.waitForSelector('#lock:not([open])', { state: 'attached' });
    await P.reload(); await P.waitForSelector('#lock[open]'); await shot(P, 'lock'); await P.keyboard.press('Escape'); await P.keyboard.press('Escape'); await P.waitForTimeout(100); assert(await P.isVisible('#lock') && !await P.isVisible('#view')); await type(P, '9999'); await P.waitForSelector('#lock >> text=비밀번호가 달라요'); await type(P, '1234'); await P.waitForSelector('#lock:not([open])', { state: 'attached' }); await day(P, '피의커피'); say('앱 잠금');
  };
  if (PART === 'merge') { await merge(); return b.close(); }
  const [A, codeA] = await make('usera', '민'); await add(A, '저녁', 30000); await add(A, '비밀선물', 77000, { hide: true }); await add(A, '붕어빵', 8000, { pic: true });
  say('가입, 복구 코드 확인, 기록');

  // 초대 취소, 신청, 거절, 승인
  const l0 = await link(A); await A.click('text=초대하기'); await A.click('text=링크 취소하기'); await A.waitForSelector('#toast:has-text("취소했어요")');
  const B = await open('userb', `#${l0.split('#')[1]}`); await B.waitForSelector('#join-link'); assert(!B.url().includes('join-'), '주소창에 열쇠가 남음');
  await B.fill('#join-name', '지'); await B.click('text=들어가기 신청'); await B.waitForSelector('#toast:has-text("취소됐거나")');
  const l1 = await link(A); await B.fill('#join-link', l1); await B.click('text=들어가기 신청'); await has(B, '기다리고 있어요'); await shot(B, 'waiting');
  await A.waitForSelector('#sheet:has-text("userb@example.com")'); await shot(A, 'approve'); await A.click('text=거절하기'); await B.waitForSelector('#toast:has-text("거절했거나")');
  const l2 = await link(A); await B.waitForSelector('#join-name'); if (!await B.isVisible('#join-link')) await B.click('text=초대 링크를 받았어요'); await B.fill('#join-name', '지'); await B.fill('#join-link', l2); await B.click('text=들어가기 신청');
  await A.click('#sheet >> text=맞아요'); const codeB = await saveCode(B); await has(B, '38,000원'); assert(!/선물|77,000/.test(await text(B))); await gone(A, '아직 혼자');
  await B.waitForSelector('.rc:has-text("붕어빵") img'); say('초대 취소, 거절, 승인, 숨긴 기록은 안 보임');

  // 댓글과 반응, 채팅, 달 사진
  await B.click('.rc:has-text("붕어빵")'); await B.click('#talk >> text=최고'); await has(A, '최고'); await B.fill('#say', '맛있었어'); await B.click('text=보내기'); await has(A, '맛있었어'); await shut(B);
  await A.click('.rc:has-text("붕어빵")'); await A.fill('[name=amount]', '9000'); await A.click('text=저장하기'); await has(B, '9,000원'); await has(B, '맛있었어'); say('댓글이 기록을 고쳐도 남음');
  await go(A, 'chat'); await A.fill('#msg', '오늘 뭐 먹지'); await A.press('#msg', 'Enter'); await B.waitForSelector('#tabs a[href="#chat"] em'); await go(B, 'chat'); await B.waitForSelector('#msgs >> text=오늘 뭐 먹지'); await A.waitForSelector('#msgs >> text=읽음');
  await A.setInputFiles('[data-photo=chat]', PIC); await B.waitForSelector('#msgs .you img'); await go(B, 'home');
  await go(A, 'cal'); await A.click('[data-act=photos]'); await A.setInputFiles('#slots [data-photo^="20"]', PIC); await go(B, 'cal'); await B.waitForSelector('img.cover'); say('채팅, 사진');

  // 서버에 읽을 수 있는 글이 남지 않았는지
  const id = await book(A); let all = JSON.stringify(await adm(`/couples/${id}`)) + JSON.stringify(await adm('/users'));
  for (const k of ['tx', 'photos', 'chat', 'plans', 'closes']) all += JSON.stringify(await adm(`/couples/${id}/${k}`));
  const bytes = [...all.matchAll(/"bytesValue":"([^"]+)"/g)].map((m) => Buffer.from(m[1], 'base64')), dump = all + Buffer.concat(bytes).toString('latin1') + Buffer.concat(bytes).toString();
  for (const w of ['저녁', '비밀선물', '77000', '30000', '붕어빵', '맛있었어', '오늘 뭐', '최고', codeA, codeA.replaceAll(' ', ''), l2.split('-').pop(), 'JFIF']) assert(!dump.includes(w), `서버에 보임: ${w}`);
  assert(bytes.length > 8); say(`서버에는 잠긴 값만 ${bytes.length}개`);

  // 휴지통
  await A.click('#slots [data-act=dropPhoto]'); await A.waitForSelector('#slots:not(:has(img))'); await shut(A); await B.waitForSelector('img.cover', { state: 'detached' });
  await go(A, 'home'); await A.click('.rc:has-text("붕어빵")'); await A.click('text=지우기'); await A.click('text=한 번 더 누르면'); await gone(B, '붕어빵');
  await go(B, 'trash'); await has(B, '붕어빵'); await has(B, '월 사진'); await B.waitForFunction(() => document.querySelectorAll('.thumb[src]').length === 2); await shot(B, 'trash');
  await B.click('[aria-label="붕어빵 되살리기"]'); await go(A, 'home'); await A.waitForSelector('.rc:has-text("붕어빵") img'); await has(A, '맛있었어'); await B.click('[aria-label$="사진 되살리기"]'); await has(B, '지운 기록이 없어요'); await go(A, 'cal'); await A.waitForSelector('img.cover'); say('휴지통에서 기록과 사진 되살리기');

  // 결제 문자 붙여넣기, 한도, 일정, 숨김 전환, 부부 앨범
  await go(A, 'home'); await A.click('[aria-label="쓴 돈 적기"]'); await A.click('text=여러 개·결제 문자'); const d = new Date(), md = `${d.getMonth() + 1}/${d.getDate()}`;
  await A.fill('#draft', `[Web발신]\n신한카드(1234)승인 민* 12,000원 ${md} 12:30 스타벅스 누적1,000원`); await A.click('text=나눠서 적기'); await has(A, '확인할 결제'); assert.equal(await A.locator('.pay').count(), 1); await A.click('.pay >> text=공동'); await has(A, '모두 확인'); await day(B, '스타벅스');
  await go(A, 'money'); await A.click('text=한도 정하기'); await A.fill('[name=l0]', '20000'); await A.click('text=저장하기'); await go(B, 'money'); await has(B, '한도보다');
  await go(A, 'cal'); await A.click('text=일정 넣기'); await A.fill('[name=title]', '영화'); await A.click('text=저장하기'); await go(B, 'cal'); await has(B, '영화');
  await go(A, 'home'); await go(B, 'home'); await A.click('.rc:has-text("붕어빵")'); await A.click('#sheet label:has-text("민") >> nth=0'); await A.check('[name=private]'); await A.click('text=저장하기'); await gone(B, '붕어빵'); await A.waitForSelector('.rc:has-text("붕어빵") img');
  await go(A, 'more'); await A.click('text=앨범 설정'); await A.click('#sheet label:has-text("부부 앨범")'); await A.click('text=저장하기'); await go(B, 'money'); await has(B, '바꾸자고'); await B.click('text=바꾸기'); await has(B, '우리 자산');
  await go(A, 'assets'); await A.click('text=추가하기'); await A.fill('[name=name]', '통장'); await A.fill('[name=amount]', '5000000'); await A.click('text=저장하기'); await go(B, 'assets'); await has(B, '500만원');
  await go(A, 'tax'); await A.fill('[data-tax=salary] >> nth=0', '50000000'); await A.waitForTimeout(400); say('붙여넣기, 한도, 일정, 숨김, 자산');

  // 인터넷이 없을 때
  await A.context().setOffline(true); await add(A, '편의점', 3300); await go(A, 'cal'); await has(A, '편의점'); await A.context().setOffline(false); await go(B, 'cal'); await has(B, '편의점'); say('오프라인 기록');

  // 새 기기: 복구 코드, 상대방 도움
  const A2 = await open('usera'); await has(A2, '기록 열기'); await shot(A2, 'restore'); await A2.fill('#code', 'WRON GWRO NGWR ONGW RONG'); await A2.click('button:text("기록 열기")'); await A2.waitForSelector('#toast:has-text("맞지 않아요")');
  await A2.fill('#code', codeA.toLowerCase()); await A2.click('button:text("기록 열기")'); await day(A2, '비밀선물'); await go(A2, 'tax'); await A2.waitForFunction(() => document.querySelector('[data-tax=salary]')?.value === '50,000,000'); say('복구 코드로 새 기기에서 열기');
  await go(B, 'more'); await B.click('text=상대방 기록 열어주기'); await B.click('text=링크 보내기'); const r = await B.evaluate(() => navigator.clipboard.readText()); await shut(B);
  const A3 = await open('usera', `#${r.split('#')[1]}`); await A3.waitForSelector('#rescue-link'); await A3.click('text=링크로 열기'); const codeA3 = await saveCode(A3); assert.notEqual(codeA3, codeA); await day(A3, '스타벅스'); assert(!/비밀선물/.test(await text(A3))); await A3.waitForTimeout(300);
  await add(A3, '새비밀', 5000, { hide: true }); await day(A3, '새비밀'); say('상대방 도움으로 열기, 옛 숨긴 기록은 안 열림');

  // 로그아웃
  await go(B, 'more'); await B.click('text=로그아웃'); await B.click('#sheet >> text=로그아웃하기'); await B.waitForSelector('#err'); await B.check('[name=ok]'); await B.click('#sheet >> text=로그아웃하기'); await B.waitForSelector('text=구글로 시작하기');
  assert.equal(await B.evaluate(() => Object.keys(localStorage).filter((k) => /vault|join|pin/.test(k) && localStorage[k]).length), 0); await B.click('text=구글로 시작하기'); await B.fill('#code', codeB); await B.click('button:text("기록 열기")'); await day(B, '스타벅스'); say('로그아웃하면 열쇠가 지워지고, 복구 코드로 다시 열림');

  await b.close();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 700)); process.exit(1); });
