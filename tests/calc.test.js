import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../public/js/calc.js';

const M = ['a', 'b'];
const spend = (o) => ({ type: 'spend', date: '2026-12-05', who: 'a', payer: 'a', amount: 1000, ...o });

test('월 이동은 해를 넘긴다', () => {
  assert.equal(c.addMonth('2026-12', 1), '2027-01');
  assert.equal(c.addMonth('2026-01', -1), '2025-12');
});
test('공동 비용을 반반 정산한다', () => {
  const r = c.settle([spend({ who: 'joint', amount: 30000 }), spend({ who: 'joint', payer: 'b', amount: 10000 })], [], '2026-12', M, 50);
  assert.deepEqual(r, { from: 'b', to: 'a', amount: 10000, joint: 40000 });
});
test('비율 정산과 대신 내준 돈을 함께 계산한다', () => {
  const r = c.settle([spend({ who: 'joint', amount: 10000 }), spend({ who: 'a', payer: 'b', amount: 9000 })], [], '2026-12', M, 60);
  assert.deepEqual(r, { from: 'a', to: 'b', amount: 5000, joint: 10000 });
});
test('공동 통장 지출과 지난달 지출은 송금에서 빠진다', () => {
  const r = c.settle([spend({ who: 'joint', payer: 'joint' }), spend({ who: 'joint', date: '2026-11-30' })], [], '2026-12', M, 50);
  assert.equal(r.amount, 0); assert.equal(r.joint, 1000);
});
test('공동 고정비도 정산하고 수입은 정산하지 않는다', () => {
  const p = { kind: 'fixed', who: 'joint', payer: 'a', amount: 20000, start: '2026-01', end: null };
  assert.equal(c.settle([], [p, { ...p, kind: 'income' }], '2026-12', M, 50).amount, 10000);
});
test('남는 돈: 정산 전은 예산, 초과하면 실제 지출', () => {
  const P = (kind, amount) => ({ kind, amount, who: 'a', start: '2026-01', end: null });
  const plans = [P('income', 100), P('saving', 20), P('fixed', 10), P('budget', 30)];
  assert.equal(c.summary([spend({ amount: 5 })], plans, '2026-12', false).left, 40);
  assert.equal(c.summary([spend({ amount: 35 })], plans, '2026-12', false).left, 35);
  assert.equal(c.summary([spend({ amount: 5 })], plans, '2026-12', true).left, 65);
  assert.equal(c.summary([spend({ amount: 5, type: 'irregular' })], plans, '2026-12', true).left, 65);
});
test('반복 항목 수정은 지난달을 바꾸지 않는다', () => {
  const old = { id: 'x', kind: 'fixed', amount: 10, start: '2026-01', end: null };
  const apply = (ops) => { const m = new Map([['x', old]]); ops.forEach((o, i) => o.data ? m.set(o.id ?? 'n' + i, o.data) : m.delete(o.id)); return [...m.values()]; };
  const total = (ps, m) => c.plansIn(ps, m).reduce((s, p) => s + p.amount, 0);
  const on = apply(c.editPlan(old, '2026-12', { amount: 20 }, false));
  assert.deepEqual(['2026-11', '2026-12', '2027-01'].map(m => total(on, m)), [10, 20, 20]);
  const once = apply(c.editPlan(old, '2026-12', { amount: 20 }, true));
  assert.deepEqual(['2026-11', '2026-12', '2027-01'].map(m => total(once, m)), [10, 20, 10]);
  const gone = apply(c.editPlan(old, '2026-12', null, false));
  assert.deepEqual(['2026-11', '2026-12'].map(m => total(gone, m)), [10, 0]);
  const skip = apply(c.editPlan(old, '2026-12', null, true));
  assert.deepEqual(['2026-11', '2026-12', '2027-01'].map(m => total(skip, m)), [10, 0, 10]);
  assert.equal(apply(c.editPlan({ ...old, start: '2026-12' }, '2026-12', { amount: 5 }, false)).length, 1);
});
test('자산은 마지막 입력값을 이어 쓰고 빚을 뺀다', () => {
  const as = [{ cat: '예적금', values: { '2026-10': 100, '2026-12': 150 } }, { cat: '대출', values: { '2026-11': 30 } }];
  assert.deepEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-03'].map(m => c.netWorth(as, m).net), [0, 100, 70, 120, 120]);
});
test('이번 주는 월요일부터, 해를 넘겨도 센다', () => {
  const t = [spend({ date: '2026-12-28', avoid: true }), spend({ date: '2026-12-27', avoid: true }), spend({ date: '2027-01-01', avoid: true }), spend({ date: '2027-01-01' })];
  assert.deepEqual(c.weekAvoid(t, '2027-01-02'), { total: 2000, count: 2 });
});
test('하루 쓸 돈은 오늘을 포함해 나눈다', () => {
  assert.equal(c.daysLeft('2026-12', '2026-12-30'), 2);
  assert.equal(c.daysLeft('2026-11', '2026-12-30'), 0);
});
test('금액 표기', () => {
  assert.equal(c.man(395100000), '3억 9,510만원');
  assert.equal(c.man(300000000), '3억원');
  assert.equal(c.man(-1800000), '-180만원');
  assert.equal(c.man(9999), '9,999원');
});
