import assert from 'node:assert/strict';
import { test } from 'node:test';
import { donationFor, donations, gifts, selectGifts, taxCredit, won } from './gifts.ts';

test('답례품 자료가 올바르다', () => {
  assert.equal(new Set(gifts.map((g) => g.id)).size, gifts.length);
  for (const g of gifts) {
    assert.match(new URL(g.url).hostname, /^(www\.)?ilovegohyang\.go\.kr$/, g.id);
    assert.equal(new URL(g.url).protocol, 'https:', g.id);
    assert.ok(['농축산물', '수산물', '가공식품', '생활용품', '관광·체험', '상품권'].includes(g.kind), g.id);
    assert.ok(g.points === null || g.points > 0, g.id);
    assert.equal(g.soldOut === null, g.checkedOn === null, `${g.id}: 품절 여부와 확인한 날은 함께 적어요`);
    if (g.checkedOn) assert.match(g.checkedOn, /^\d{4}-\d\d-\d\d$/, g.id);
  }
});

test('필요한 기부금과 세액공제를 계산한다', () => {
  assert.equal(donationFor(30000), 100000);
  assert.equal(donationFor(60000), 200000);
  assert.equal(donationFor(26000), 87000);
  assert.equal(taxCredit(87000), 87000);
  assert.equal(taxCredit(100000), 100000);
  assert.equal(taxCredit(200000), 144000);
  assert.equal(taxCredit(500000), 193500);
  assert.deepEqual([0, 5000, 87000, 100000, 1170000].map(won), ['0원', '5,000원', '8만 7,000원', '10만원', '117만원']);
});

test('추천순은 10만원 이하로 받는 것 중 포인트가 큰 순서다', () => {
  const list = selectGifts(gifts, { sort: 'pick' });
  assert.equal(list[0].points, 30000);
  const over = list.findIndex((g) => g.points === null || g.points > 30000);
  assert.ok(list.slice(over).every((g) => g.points === null || g.points > 30000));
});

test('인기순은 판매액이 큰 순서이고, 모르는 값은 맨 뒤다', () => {
  const list = selectGifts(gifts, { sort: 'gift' });
  assert.deepEqual(list.slice(0, 6).map((g) => g.sales), [8.3, 7.7, 7.7, 5.7, 4.8, 4.5]);
  assert.equal(list.length, gifts.length);
});

test('지역순은 기부액이 큰 지역부터이고, 모르는 지역은 맨 뒤다', () => {
  const regions = selectGifts(gifts, { sort: 'region' }).map((g) => g.region);
  assert.equal(regions[0], '제주');
  assert.ok(!(regions.at(-1)! in donations));
});

test('검색은 띄어쓰기와 상관없이 이름·지역·종류에서 찾는다', () => {
  const names = (query: string) => selectGifts(gifts, { query, sort: 'pick' }).map((g) => g.name);
  assert.ok(names('돌 미역').includes('돌미역 2올'));
  assert.ok(names('울릉 나물').length >= 2);
  assert.equal(names('  ').length, gifts.length);
  assert.equal(names('없는답례품').length, 0);
});

test('종류·지역·기부금·품절로 거른다', () => {
  assert.ok(selectGifts(gifts, { kind: '상품권', sort: 'gift' }).every((g) => g.kind === '상품권'));
  assert.equal(selectGifts(gifts, { kind: '상품권', region: '제주', sort: 'gift' }).length, 0);
  assert.ok(selectGifts(gifts, { affordable: true, sort: 'gift' }).every((g) => g.points! <= 30000));
  const [a, b, c] = gifts;
  const list = [{ ...a, soldOut: true }, { ...b, soldOut: false }, { ...c, soldOut: null }];
  assert.deepEqual(selectGifts(list, { inStock: true, sort: 'gift' }).map((g) => g.id), [b.id]);
});
