import test from 'node:test';
import assert from 'node:assert/strict';
import { cardDeduction, saved, compare } from '../public/js/tax.js';
const d = (o) => cardDeduction({ salary: 4e7, credit: 0, debit: 0, transit: 0, year: 2026, ...o });
test('총급여 25%까지는 공제가 없다', () => assert.equal(d({ credit: 1e7 }), 0));
test('넘은 금액에 신용 15%, 체크 30%', () => {
  assert.equal(d({ credit: 1.2e7 }), 300000);
  assert.equal(d({ credit: 1e7, debit: 2e6 }), 600000);
});
test('문턱은 공제율 낮은 카드부터 채운다', () => assert.equal(d({ credit: 5e6, debit: 7e6 }), 600000));
test('기본 한도와 대중교통 추가 한도', () => {
  assert.equal(d({ credit: 1e8 }), 3e6);
  assert.equal(d({ salary: 8e7, credit: 1e8 }), 2.5e6);
  assert.equal(d({ credit: 1e8, transit: 1e6 }), 3.4e6);
});
test('절세액은 공제액보다 작고 음수가 아니다', () => {
  const s = saved({ salary: 4e7, credit: 1.2e7, debit: 0, transit: 0, year: 2026 });
  assert.ok(s > 0 && s < 300000);
  assert.equal(saved({ salary: 5e6, credit: 9e6, debit: 0, transit: 0, year: 2026 }), 0);
});
test('앞으로 쓸 돈의 네 가지 선택을 비교한다', () => {
  const r = compare([{ salary: 4e7, credit: 1e7, debit: 0, transit: 0 }, { salary: 6e7, credit: 0, debit: 0, transit: 0 }], 2e6, 2026);
  assert.equal(r.length, 4);
  assert.deepEqual([r[0].person, r[0].card], [0, 'debit']);
  assert.equal(r.filter(x => x.person === 1).every(x => x.gain === 0), true);
});
