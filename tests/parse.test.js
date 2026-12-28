import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, categorize, learnKey } from '../public/js/parse.js';
const p = (s) => parse(s).map(x => [x.name, x.amount]);
const cases = {
  '점심 9000, 커피 4500': [['점심', 9000], ['커피', 4500]],
  '점심 9,000원 커피 4,500원': [['점심', 9000], ['커피', 4500]],
  '택시 1만2천원': [['택시', 12000]],
  '택시 1만 2천원 간식 3천': [['택시', 12000], ['간식', 3000]],
  '장보기 12만3400원': [['장보기', 123400]],
  '신발 1.5만': [['신발', 15000]],
  '택시 만이천원': [['택시', 12000]],
  '점심 구천 원 커피 사천오백원': [['점심', 9000], ['커피', 4500]],
  '과일 만원': [['과일', 10000]],
  '커피 2잔 9000': [['커피 2잔', 9000]],
  '편의점 1+1 3000': [['편의점 1+1', 3000]],
  '9000원 점심\n4500 커피': [['점심', 9000], ['커피', 4500]],
  '9000원 점심 4500원 커피': [['점심', 9000], ['커피', 4500]],
  '월세 500000': [['월세', 500000]],
  '점심': [], '': [],
};
for (const [s, want] of Object.entries(cases)) test(`읽기: ${s.replace('\n', ' / ')}`, () => assert.deepEqual(p(s), want));
test('분류하고, 고친 분류를 우선한다', () => {
  assert.equal(categorize('스타벅스 커피'), '카페');
  assert.equal(categorize('택시'), '교통');
  assert.equal(categorize('이상한것'), '기타');
  assert.equal(categorize('커피 원두', { [learnKey('커피 원두')]: '생활' }), '생활');
});
