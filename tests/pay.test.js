import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePay, splitPays, looksPay, group } from '../public/js/pay.js';
const T = '2026-12-28';
const cases = [
  ['신한 신용', '[Web발신]\n신한카드(1234)승인 홍*동 12,000원(일시불)12/28 12:30 스타벅스 누적1,234,000원', { name: '스타벅스', amount: 12000, date: '2026-12-28', time: '12:30', pay: 'credit', cancel: false }],
  ['현대', '[Web발신]\n[현대카드] 승인\n홍*동\n9,500원 일시불\n12/27 12:30\n김밥천국\n누적 350,000원', { name: '김밥천국', amount: 9500, date: '2026-12-27', pay: 'credit' }],
  ['국민 체크', 'KB국민체크(1234)\n홍*동님\n12/28 18:20\n23,800원\n이마트 성수점\n잔액 512,300원', { name: '이마트 성수점', amount: 23800, pay: 'debit' }],
  ['삼성, 날짜가 뒤', '삼성1234승인 홍*동\n45,000원 3개월\n12/28 13:00 GS25 역삼점\n누적800,000원', { name: 'GS25 역삼점', amount: 45000 }],
  ['취소', '[Web발신]\n신한카드(1234)취소 홍*동 12,000원 12/28 14:00 스타벅스', { name: '스타벅스', amount: 12000, cancel: true }],
  ['앱 알림', '토스뱅크 체크카드\n9,500원 결제\n스타벅스 강남점\n잔액 120,000원', { name: '스타벅스 강남점', amount: 9500, pay: 'debit', date: T, time: '' }],
  ['문장형 알림', '스타벅스에서 5,000원 결제했어요', { name: '스타벅스', amount: 5000 }],
  ['지난해 결제', '하나카드 승인 1,000원 12/31 23:59 씨유', { date: '2025-12-31' }, '2026-01-01'],
  ['월일 표기', '롯데카드 승인 30,000원 12월 25일 19:00 메가박스', { name: '메가박스', date: '2026-12-25' }],
];
for (const [n, text, want, today = T] of cases) test(`결제 읽기: ${n}`, () => {
  const r = parsePay(text, today);
  for (const [k, v] of Object.entries(want)) assert.equal(r[k], v, k);
});
test('결제가 아닌 문자는 거른다', () => {
  for (const t of ['[Web발신] 인증번호 123456 타인에게 알려주지 마세요', '(광고) 신한카드 10,000원 할인 결제 혜택', '홍*동님 300,000원 입금 잔액 500,000원', '현대카드 승인거절 12,000원 한도초과 12/28']) assert.equal(parsePay(t, T).skip, true, t);
});
test('읽지 못한 결제는 버리지 않고 남긴다', () => {
  const r = parsePay('현대카드 해외승인 USD 12.00 AMAZON 12/28', T);
  assert.equal(r.skip, false); assert.equal(r.amount, 0);
});
test('여러 문자를 나눈다', () => {
  assert.equal(splitPays(`${cases[0][1]}\n${cases[1][1]}`).length, 2);
  assert.equal(splitPays(`${cases[2][1]}\n\n${cases[5][1]}`).length, 2);
});
test('손으로 적은 글과 결제 문자를 구분한다', () => {
  assert.equal(looksPay('점심 9000, 커피 4500'), false);
  assert.equal(looksPay('점심 9,000원 커피 4,500원'), false);
  for (const c of cases) assert.equal(looksPay(c[1]), true, c[0]);
});
test('문자와 알림으로 두 번 온 결제만 묶는다', () => {
  const I = (id, text) => ({ id, text });
  const sms = '신한카드(1234)승인 12,000원 12/28 12:30 스타벅스', app = '신한카드 12,000원 결제 스타벅스';
  assert.deepEqual(group([I('1', sms), I('2', app)], T).map((x) => x.ids), [['1', '2']]);
  assert.equal(group([I('1', sms), I('2', sms.replace('12:30', '15:00'))], T).length, 2);
  assert.equal(group([I('1', app), I('2', app)], T).length, 2);
  assert.equal(group([I('1', sms), I('2', sms.replace('승인', '취소'))], T).length, 2);
});
