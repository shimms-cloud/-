// 두 사람이 실제로 쓰는 순서대로 눌러본다. 실행 방법은 README의 테스트 항목에 있다.
const { chromium } = require('playwright'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const U = 'http://localhost:5055/', PIC = path.join(__dirname, '../../public/icon-512.png'), DB = 'http://127.0.0.1:8080';
const adm = (p, o = {}) => fetch(`${DB}/v1/projects/demo-two-pockets/databases/(default)/documents${p}`, { ...o, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' } }).then((r) => r.json());
const text = (p) => p.innerText('#view'), go = (p, h) => p.evaluate((x) => { location.hash = x; }, h);
const has = (p, t) => p.waitForFunction((x) => document.querySelector('#view').innerText.includes(x), t).catch(async () => { throw Error(`없음: ${t} / ${(await text(p)).slice(0, 300)}`); });
const gone = (p, t) => p.waitForFunction((x) => !document.querySelector('#view').innerText.includes(x), t);
const day = async (p, t) => { await go(p, 'cal'); await has(p, t); }; // 홈에서는 작은 지출이 한 줄로 접힌다
const PART = process.argv[2]; // 네 부분은 동시에 돌릴 수 있다
const say = (t) => console.log('ok', t);

(async () => {
  // 규칙이 빠진 서버에서 시험하면 뚫린 곳도 통과해버린다.
  assert.equal((await fetch(`${DB}/v1/projects/demo-two-pockets/databases/(default)/documents/app/count`)).status, 403, '에뮬레이터에 firestore.rules가 없음');
  const b = await chromium.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' }, args: ['--disable-features=LocalNetworkAccessChecks'] }), html = fs.readFileSync(path.join(__dirname, '../../public/index.html'), 'utf8').replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:9099 http://127.0.0.1:8080");
  const ctx = async (id, o = {}) => {
    const c = await b.newContext({ viewport: { width: 375, height: 780 }, ...o });
    // 진짜 클립보드는 동시에 도는 시험끼리 섞인다. 창마다 따로 둔다.
    await c.addInitScript(() => { let x = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (v) => { x = v; }, readText: async () => { while (!x) await new Promise((r) => setTimeout(r, 20)); const v = x; x = ''; return v; } } }); });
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
  const make = async (id, n) => { const p = await open(id); await p.fill('#join-name', n); await p.click('#make'); await p.waitForSelector('#err'); await p.check('[name=age]'); await p.click('#make'); const code = await saveCode(p); await has(p, '아직 혼자'); return [p, code]; };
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
    // 앱 잠금
    const type = (p, t) => t.split('').reduce((q, x) => q.then(() => p.click(`#lock [data-v="${x}"]`)).then(() => p.waitForTimeout(40)), Promise.resolve());
    await go(P, 'more'); await P.click('text=앱 잠금'); await type(P, '1234'); await type(P, '1235'); await P.waitForSelector('#lock >> text=달라요'); await type(P, '1234'); await type(P, '1234'); await P.waitForSelector('#lock:not([open])', { state: 'attached' });
    await P.reload(); await P.waitForSelector('#lock[open]'); await shot(P, 'lock'); await P.keyboard.press('Escape'); await P.keyboard.press('Escape'); await P.waitForTimeout(100); assert(await P.isVisible('#lock') && !await P.isVisible('#view')); await type(P, '9999'); await P.waitForSelector('#lock >> text=비밀번호가 달라요'); await type(P, '1234'); await P.waitForSelector('#lock:not([open])', { state: 'attached' }); await day(P, '피의커피'); say('앱 잠금');
  };
  const part = async () => {
    const pair = async (x, y) => {
      const [X, codeX] = await make(x, '하나'), l = await link(X), Y = await open(y, `#${l.split('#')[1]}`); await Y.fill('#join-name', '두리'); await Y.check('[name=age]'); await Y.click('text=들어가기 신청');
      await X.click('#sheet >> text=맞아요'); await saveCode(Y); await gone(X, '아직 혼자'); return [X, Y, codeX];
    };
    const sure = async (p, t) => { await p.click(`#sheet .btn:text("${t}")`); await p.waitForSelector('#err'); await p.check('[name=sure]'); await p.click(`#sheet .btn:text("${t}")`); };
    const [E, F, codeE] = await pair('usere', 'userf'), id = await book(E);
    await add(E, '붕어빵', 8000, { pic: true }); await add(E, '하나비밀', 7000, { hide: true }); await add(F, '두리비밀', 6000, { hide: true }); await F.waitForSelector('.rc:has-text("붕어빵") img');
    await go(E, 'chat'); await E.fill('#msg', '잘 지내'); await E.press('#msg', 'Enter'); await E.waitForSelector('#msgs >> text=잘 지내');
    // 100개가 넘는 대화도 거슬러 볼 수 있다
    for (let i = 0; i < 102; i++) { await E.fill('#msg', `말${i}.`); await E.press('#msg', 'Enter'); await E.waitForFunction(() => !document.querySelector('#msg').value); } await E.waitForSelector('#msgs >> text=말101.'); await E.waitForSelector('#msgs >> text=잘 지내', { state: 'detached' });
    await E.click('text=지난 대화 더 보기'); await E.waitForSelector('#msgs >> text=잘 지내'); await E.waitForSelector('text=지난 대화 더 보기', { state: 'detached' }); assert.equal(await E.locator('#msgs .me').count(), 103); say('지난 대화 더 보기');
    // 내려받은 파일을 다른 프로그램으로 풀어본다
    const zipOf = async (p) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=archive]')]); return JSON.parse(execFileSync('python3', ['-c', 'import sys,zipfile,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps({n:(z.read(n).decode("utf-8-sig") if n.endswith("csv") else z.read(n)[:3].hex()) for n in z.namelist()}))', await d.path()]).toString()); };
    await go(E, 'more'); const got = await zipOf(E), n = Object.keys(got).find((x) => x.startsWith('사진/')); assert(/붕어빵/.test(got['기록.csv']) && /하나비밀/.test(got['기록.csv']) && !/두리비밀/.test(got['기록.csv']) && /잘 지내/.test(got['채팅.csv']) && got[n] === 'ffd8ff' && got['기록.csv'].includes(n.slice(3)), JSON.stringify(got)); // 사진이 많으면 나눠 읽는다. 복사본은 암호가 맞지 않아 못 연 개수로 세어진다.
    const [p0] = (await adm(`/couples/${id}/photos`)).documents; await Promise.all(Array.from({ length: 95 }, (_, i) => adm(`/couples/${id}/photos/${i % 2 ? 'a' : 'z'}${i}`, { method: 'PATCH', body: JSON.stringify({ fields: p0.fields }) })));
    await Promise.all([E.waitForSelector('#toast:has-text("사진 1장을 담았어요. 95개는 열지 못해")'), zipOf(E)]); say('기록, 채팅, 사진 내려받기');
    // 끊기, 보기만, 되돌리기
    await E.click('text=연결 끊기'); await sure(E, '연결 끊기'); await has(E, '연결을 끊었어요.'); await go(F, 'home'); await has(F, '하나님이 연결을 끊었어요'); await has(F, '30일 뒤에'); await shot(F, 'ended');
    await F.click('[aria-label="쓴 돈 적기"]'); await F.waitForSelector('#toast:has-text("보기와 내려받기만")'); assert(!await F.isVisible('#sheet')); await F.click('.rc:has-text("붕어빵")'); await F.fill('[name=amount]', '1'); await F.click('text=저장하기'); await F.waitForSelector('#toast:has-text("보기와 내려받기만")'); await shut(F); await has(F, '8,000원');
    await go(F, 'chat'); await F.waitForSelector('text=지난 대화만'); assert(!await F.isVisible('#msg')); await go(F, 'home');
    await F.click('text=되돌리자고 하기'); await has(F, '되돌리자고 했어요'); await E.click('text=받아주기'); await gone(F, '연결을 끊었어요'); await add(F, '화해떡볶이', 9000); await has(E, '24,000원'); say('연결 끊기, 보기만, 둘이 되돌리기');
    // 탈퇴: 숨긴 것은 바로, 함께 쓴 것은 상대방에게 남는다
    await go(E, 'more'); await E.click('text=탈퇴하기'); await sure(E, '탈퇴하기'); await E.waitForSelector('text=구글로 시작하기', { timeout: 15000 }); await has(F, '떠나서 되돌릴 수 없어요'); await has(F, '붕어빵');
    const hidden = (await adm(`/couples/${id}/tx`)).documents.filter((d) => d.fields.private.booleanValue); assert.equal(hidden.length, 1); assert.equal((await adm('/users')).documents.filter((d) => JSON.stringify(d).includes(id)).length, 1); await day(F, '두리비밀');
    await E.click('text=구글로 시작하기'); await E.waitForSelector('#make'); assert.equal(await E.evaluate(() => Object.keys(localStorage).filter((k) => /vault|join/.test(k)).length), 0); say('탈퇴');
    // 남은 사람도 떠나면 바로 모두 지워지고 새로 시작한다
    const before = Number((await adm('/app/count')).fields.n.integerValue); await go(F, 'home'); await F.click('text=새로 시작하기'); await sure(F, '새로 시작하기'); await F.waitForSelector('#make', { timeout: 15000 });
    assert((await adm(`/couples/${id}`)).error); for (const k of ['tx', 'photos', 'chat']) assert(!(await adm(`/couples/${id}/${k}`)).documents, k); assert.equal(Number((await adm('/app/count')).fields.n.integerValue), before - 1);
    await F.fill('#join-name', '두리'); await F.check('[name=age]'); await F.click('#make'); await has(F, '아직 혼자'); await add(F, '새출발', 3000); say('둘 다 떠나면 지우고 새로 시작');
    // 30일이 지나면 앱을 열 때 지운다
    const [G, K] = await pair('userg', 'userk'), id2 = await book(G); await add(G, '옛날커피', 5000); await add(G, '숨긴선물', 4000, { hide: true }); await G.evaluate(() => { location.hash = 'more'; }); await G.click('text=연결 끊기'); await sure(G, '연결 끊기'); await has(K, '연결을 끊었어요'); await G.goto('about:blank');
    await adm(`/couples/${id2}?updateMask.fieldPaths=ended`, { method: 'PATCH', body: JSON.stringify({ fields: { ended: { timestampValue: new Date(Date.now() - 31 * 864e5).toISOString() } } }) });
    await K.waitForSelector('#make', { timeout: 15000 }); assert((await adm(`/couples/${id2}`)).error); assert(!(await adm(`/couples/${id2}/tx`)).documents); await G.goto(U); await G.waitForSelector('#make', { timeout: 15000 }); say('30일이 지나면 모두 지움');
  };
  const more = async () => {
    // 카톡과 아이폰에서 연 초대 링크
    const link0 = `join-ABCDEFGHJK-${'k'.repeat(43)}`, ip = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
    const see = async (ua) => { const p = await (await ctx('x', { userAgent: ua })).newPage(); p.setDefaultTimeout(8000); await p.goto(`${U}#${link0}`); return p; };
    const [ka, io] = await Promise.all([see(`${ip} KAKAOTALK 25.1.0`), see(ip)]), clip = (p) => p.evaluate(() => navigator.clipboard.readText());
    await has(ka, '카카오톡 안에서'); assert(ka.url().includes(link0), '밖에서 열 주소에 열쇠가 없음'); assert(decodeURIComponent(await ka.getAttribute('a.btn', 'href')).includes(link0)); assert(!await ka.isVisible('text=구글로 시작하기')); await ka.click('text=주소 복사하기'); assert.equal(await clip(ka), `${U}#${link0}`); await shot(ka, 'kakao');
    await has(io, '먼저 추가해주세요'); assert(!io.url().includes('join-')); await io.click('text=링크 복사하기'); assert.equal(await clip(io), `${U}#${link0}`); await shot(io, 'install'); await io.click('text=여기서 그냥'); await io.click('text=구글로 시작하기'); assert.equal(await io.inputValue('#join-link'), `${U}#${link0}`); say('카톡과 아이폰 안내');
    // 기념일
    const [M] = await make('userm', '모'), d = new Date(), ymd = (n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    await go(M, 'more'); await M.click('text=기념일 넣기'); await M.fill('[name=date]', ymd(-97)); await M.click('text=저장하기'); await go(M, 'home'); await has(M, '98일째'); await go(M, 'cal'); await has(M, '사귄 날 100일'); say('기념일');
    // 필요한 달만 읽고, 그 달로 가면 읽는다
    await add(M, '붕어빵', 8000, { pic: true }); await go(M, 'home'); await M.click('[aria-label="쓴 돈 적기"]'); await M.fill('[name=amount]', '5000'); await M.fill('[name=name]', '옛날국밥'); await M.click('summary'); const old = new Date(d.getFullYear(), d.getMonth() - 4, 15), om = `${old.getFullYear()}-${String(old.getMonth() + 1).padStart(2, '0')}`; await M.fill('[name=date]', `${om}-15`); await M.click('text=저장하기'); await has(M, '옛날국밥');
    await M.reload(); await M.waitForSelector('.feed'); await has(M, '붕어빵'); for (let i = 0; i < 4; i++) await M.click('[aria-label="이전 달"]'); await has(M, '옛날국밥'); await M.reload(); await has(M, '붕어빵');
    if (old.getFullYear() === d.getFullYear()) { await M.click('text=기록 찾기'); await M.fill('#q', '국밥'); await has(M, '1건, 모두 5,000원'); await M.click('[aria-label="찾기 닫기"]'); }
    // 지난해 기록까지 찾기
    const ly = d.getFullYear() - 1; await M.click('[aria-label="쓴 돈 적기"]'); await M.fill('[name=amount]', '7000'); await M.fill('[name=name]', '작년호떡'); await M.click('summary'); await M.fill('[name=date]', `${ly}-03-05`); await M.click('text=저장하기'); await has(M, '작년호떡'); await M.reload(); await M.waitForSelector('.feed');
    await M.click('text=기록 찾기'); await M.fill('#q', '호떡'); await has(M, '찾는 기록이 없어요'); await M.click(`text=${ly}년 기록도 찾기`); await has(M, '1건, 모두 7,000원'); await M.click('[aria-label="찾기 닫기"]'); say('지난해 기록 찾기');
    // 한 해 결산
    await M.click(`text=${d.getFullYear()}년 결산`); await M.waitForFunction(() => { const x = document.querySelector('#cardout'); return document.querySelector('#cardwait').textContent === '' && ((c) => c[3] === 255 && c.slice(0, 3).join() !== '255,255,255')(x.getContext('2d').getImageData(540, 300, 1, 1).data); }); await M.waitForTimeout(300); await shot(M, 'year');
    const [dl] = await Promise.all([M.waitForEvent('download'), M.click('text=이미지로 내보내기')]); assert.equal(dl.suggestedFilename(), `두주머니-${d.getFullYear()}.jpg`); if (process.env.SHOTS) await dl.saveAs(`${process.env.SHOTS}/year.jpg`); await shut(M); say('필요한 달만 읽기, 한 해 결산');
    // 다른 달을 보면서 되살려도 그 달에 걸린 사진을 잃지 않는다
    const id = await book(M), pics = async () => ((await adm(`/couples/${id}/photos`)).documents ?? []).length, until = async (n) => { for (let i = 0; i < 40 && await pics() !== n; i++) await M.waitForTimeout(100); assert.equal(await pics(), n); };
    const put = async () => { await M.setInputFiles('#slots [data-photo^="20"]', PIC); await M.waitForSelector('#toast:has-text("화면에 걸었어요")'); };
    await go(M, 'cal'); await M.click('[data-act=photos]'); await put(); await M.waitForSelector('#slots img'); await until(2); await put(); await until(3); await shut(M); await M.reload(); await M.waitForSelector('.cal'); await M.click('[aria-label="이전 달"]'); await M.reload(); await go(M, 'trash'); await M.click('[aria-label$="사진 되살리기"]'); await until(4); await has(M, '월 사진'); say('되살릴 때 걸린 사진 지키기');
  };
  if (PART === 'more') { await more(); return b.close(); }
  if (PART === 'part') { await part(); return b.close(); }
  if (PART === 'merge') { await merge(); return b.close(); }
  const [A, codeA] = await make('usera', '민'); await add(A, '저녁', 30000); await add(A, '비밀선물', 77000, { hide: true }); await add(A, '붕어빵', 8000, { pic: true });
  say('가입, 복구 코드 확인, 기록');

  // 초대 취소, 신청, 거절, 승인
  const l0 = await link(A); await A.click('text=초대하기'); await A.click('text=링크 취소하기'); await A.waitForSelector('#toast:has-text("취소했어요")');
  const B = await open('userb', `#${l0.split('#')[1]}`); await B.waitForSelector('#join-link'); assert(!B.url().includes('join-'), '주소창에 열쇠가 남음');
  await B.fill('#join-name', '지'); await B.check('[name=age]'); await B.click('text=들어가기 신청'); await B.waitForSelector('#toast:has-text("취소됐거나")');
  const l1 = await link(A); await B.fill('#join-link', l1); await B.check('[name=age]'); await B.click('text=들어가기 신청'); await has(B, '기다리고 있어요'); await shot(B, 'waiting');
  await A.waitForSelector('#sheet:has-text("userb@example.com")'); await shot(A, 'approve'); await A.click('text=거절하기'); await B.waitForSelector('#toast:has-text("거절했거나")');
  const l2 = await link(A); await B.waitForSelector('#join-name'); if (!await B.isVisible('#join-link')) await B.click('text=초대 링크를 받았어요'); await B.fill('#join-name', '지'); await B.fill('#join-link', l2); await B.check('[name=age]'); await B.click('text=들어가기 신청');
  await A.click('#sheet >> text=맞아요'); const codeB = await saveCode(B); await has(B, '38,000원'); assert(!/비밀선물|77,000/.test(await text(B))); await gone(A, '아직 혼자');
  await B.waitForSelector('.rc:has-text("붕어빵") img'); say('초대 취소, 거절, 승인, 숨긴 기록은 안 보임');

  // 댓글과 반응, 채팅, 달 사진
  await B.click('.rc:has-text("붕어빵")'); await B.click('#talk >> text=최고'); await has(A, '최고'); await B.fill('#say', '맛있었어'); await B.click('text=보내기'); await has(A, '맛있었어'); await shut(B);
  await A.click('.rc:has-text("붕어빵")'); await A.fill('[name=amount]', '9000'); await A.click('text=저장하기'); await has(B, '9,000원'); await has(B, '맛있었어'); say('댓글이 기록을 고쳐도 남음');
  await go(A, 'chat'); await A.fill('#msg', '오늘 뭐 먹지'); await A.press('#msg', 'Enter'); await B.waitForSelector('#tabs a[href="#chat"] em'); await go(B, 'chat'); await B.waitForSelector('#msgs >> text=오늘 뭐 먹지'); await A.waitForSelector('#msgs >> text=읽음');
  await A.setInputFiles('[data-photo=chat]', PIC); await B.waitForSelector('#msgs .you img'); await go(B, 'home');
  await go(A, 'cal'); await A.click('[data-act=photos]'); await A.setInputFiles('#slots [data-photo^="20"]', PIC); await go(B, 'cal'); await B.waitForSelector('.cover img'); say('채팅, 사진');

  // 서버에 읽을 수 있는 글이 남지 않았는지
  const id = await book(A); let all = JSON.stringify(await adm(`/couples/${id}`)) + JSON.stringify(await adm('/users'));
  for (const k of ['tx', 'photos', 'chat', 'plans', 'closes']) all += JSON.stringify(await adm(`/couples/${id}/${k}`));
  const bytes = [...all.matchAll(/"bytesValue":"([^"]+)"/g)].map((m) => Buffer.from(m[1], 'base64')), dump = all + Buffer.concat(bytes).toString('latin1') + Buffer.concat(bytes).toString();
  for (const w of ['저녁', '비밀선물', '77000', '30000', '붕어빵', '맛있었어', '오늘 뭐', '최고', codeA, codeA.replaceAll(' ', ''), l2.slice(-43), 'JFIF']) assert(!dump.includes(w), `서버에 보임: ${w}`);
  assert(bytes.length > 8); say(`서버에는 잠긴 값만 ${bytes.length}개`);

  // 휴지통
  await A.click('#slots [data-act=dropPhoto]'); await A.waitForSelector('#slots:not(:has(img))'); await shut(A); await B.waitForSelector('.cover img', { state: 'detached' });
  await go(A, 'home'); await A.click('.rc:has-text("붕어빵")'); await A.click('text=지우기'); await A.click('text=한 번 더 누르면'); await gone(B, '붕어빵');
  await go(B, 'trash'); await has(B, '붕어빵'); await has(B, '월 사진'); await B.waitForFunction(() => document.querySelectorAll('.thumb[src]').length === 2); await shot(B, 'trash');
  await B.click('[aria-label="붕어빵 되살리기"]'); await go(A, 'home'); await A.waitForSelector('.rc:has-text("붕어빵") img'); await has(A, '맛있었어'); await B.click('[aria-label$="사진 되살리기"]'); await has(B, '지운 기록이 없어요'); await go(A, 'cal'); await A.waitForSelector('.cover img'); say('휴지통에서 기록과 사진 되살리기');

  await go(A, 'album'); await A.waitForSelector('.shots >> text=붕어빵'); await A.waitForSelector('.cover img'); await shot(A, 'album');

  // 같이 모으는 주머니와 직접 만든 분류
  await go(A, 'home'); await go(B, 'home'); await A.click('text=새 주머니'); await A.fill('[name=name]', '제주바다'); await A.fill('[name=goal]', '100000'); await A.click('text=저장하기'); await A.waitForSelector('.jar >> text=제주바다'); await B.click('.jar >> text=제주바다');
  await B.fill('[name=amount]', '40000'); await B.click('#sheet button:text-is("적기")'); await A.waitForSelector('.jar >> text=40%'); await A.click('.jar'); await A.click('#sheet label:has-text("꺼내기")'); await A.fill('[name=amount]', '50000'); await A.click('#sheet button:text-is("적기")'); await A.waitForSelector('#err');
  await A.fill('[name=amount]', '10000'); await A.click('#sheet button:text-is("적기")'); await B.waitForSelector('.jar >> text=30%'); await shot(B, 'pocket');
  await B.click('.jar'); await B.click('[data-act=dropPut] >> nth=0'); await A.waitForFunction(() => /[24]0%|0%/.test(document.querySelector('.jar').innerText) && !document.querySelector('.jar').innerText.includes('30%')); await go(B, 'trash'); await B.click('[aria-label="주머니에 넣은 돈 되살리기"]'); await A.waitForSelector('.jar >> text=30%'); say('주머니에 넣고 꺼내기, 되살리기');
  await go(A, 'money'); await A.click('text=분류와 한도'); await A.fill('[name=fresh]', '고양이'); await A.click('text=저장하기'); await B.waitForTimeout(300); await go(B, 'home'); await B.click('[aria-label="쓴 돈 적기"]'); await B.click('summary'); await B.waitForSelector('#sheet option:text-is("고양이")', { state: 'attached' }); await shut(B); say('직접 만든 분류');
  await go(A, 'money'); await A.click('[data-act=addInst]'); await A.fill('[name=name]', '냉장고'); await A.fill('[name=amount]', '900000'); await A.click('text=저장하기'); await go(B, 'money'); await has(B, '3개월 중 1번째'); await has(B, '300,000원'); await B.click('[aria-label="다음 달"]'); await has(B, '3개월 중 2번째'); await B.click('[aria-label="이전 달"]');
  await A.click('[aria-label="이전 달"]'); await A.click('text=예산 짜기'); await A.click('[data-act=addPlan][data-v=budget]'); await A.fill('[name=amount]', '70000'); await A.click('#sheet label:has-text("공동")'); await A.click('#sheet label:has-text("이번 달만")'); await A.click('text=저장하기'); await shut(A); await A.click('[aria-label="다음 달"]'); await B.click('[data-act=carry]'); await A.waitForSelector('[data-act=carry]', { state: 'detached' }); await go(A, 'home'); await go(B, 'home'); await A.waitForFunction(() => !/예산 정하기/.test(document.querySelector('.pks .pk').innerText)); say('할부, 남은 돈 이월');
  { const raw = JSON.stringify(await adm(`/couples/${id}`)) + JSON.stringify(await adm(`/couples/${id}/pockets`)), un = Buffer.concat([...raw.matchAll(/"bytesValue":"([^"]+)"/g)].map((m) => Buffer.from(m[1], 'base64'))).toString(); assert(un.length > 200); for (const w of ['제주바다', '고양이']) assert(!(raw + un).includes(w), `서버에 보임: ${w}`); }

  // 결제 문자 붙여넣기, 한도, 일정, 숨김 전환, 부부 앨범
  await go(A, 'home'); await A.click('[aria-label="쓴 돈 적기"]'); await A.click('text=여러 개·결제 문자'); const d = new Date(), md = `${d.getMonth() + 1}/${d.getDate()}`;
  await A.fill('#draft', `[Web발신]\n신한카드(1234)승인 민* 12,000원 ${md} 12:30 스타벅스 누적1,000원`); await A.click('text=나눠서 적기'); await has(A, '확인할 결제'); assert.equal(await A.locator('.pay').count(), 1); await A.click('.pay >> text=공동'); await has(A, '모두 확인'); await day(B, '스타벅스');
  await go(A, 'money'); await A.click('text=분류와 한도'); await A.fill('[name=l0]', '20000'); await A.click('text=저장하기'); await go(B, 'money'); await has(B, '한도보다');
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
