import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gifts, selectGifts } from './gifts.ts';

test('답례품 자료가 올바르다', () => {
  assert.equal(new Set(gifts.map((g) => g.id)).size, gifts.length);
  for (const g of gifts) {
    assert.match(new URL(g.url).hostname, /^(www\.)?ilovegohyang\.go\.kr$/, g.id);
    assert.equal(new URL(g.url).protocol, 'https:', g.id);
    assert.ok(g.points === null || g.points > 0, g.id);
    assert.equal(g.soldOut === null, g.checkedOn === null, `${g.id}: 품절 여부와 확인한 날은 함께 적어요`);
    if (g.checkedOn) assert.match(g.checkedOn, /^\d{4}-\d\d-\d\d$/, g.id);
  }
});

test('인기순은 판매액이 큰 순서이고, 모르는 값은 맨 뒤다', () => {
  const ids = selectGifts(gifts, { sort: 'gift' }).map((g) => g.id);
  assert.deepEqual(ids.slice(0, 3), ['namgu-hanwoo', 'yeongju-apple', 'jeju-set']);
  assert.equal(ids.length, gifts.length);
});

test('지역순은 기부액이 큰 지역부터이고, 모르는 지역은 맨 뒤다', () => {
  const regions = selectGifts(gifts, { sort: 'region' }).map((g) => g.region);
  assert.equal(regions[0], '제주');
  assert.deepEqual(new Set(regions.slice(-2)), new Set(['경기 안성시', '대전 중구']));
});

test('종류·지역·포인트·품절로 거른다', () => {
  assert.deepEqual(selectGifts(gifts, { kind: '상품권', sort: 'gift' }).map((g) => g.id), ['junggu-sungsimdang']);
  assert.equal(selectGifts(gifts, { kind: '상품권', region: '제주', sort: 'gift' }).length, 0);
  assert.deepEqual(selectGifts(gifts, { affordable: true, sort: 'gift' }).map((g) => g.id), ['yeongju-steak']);
  const [a, b, c] = gifts;
  const list = [{ ...a, soldOut: true }, { ...b, soldOut: false }, { ...c, soldOut: null }];
  assert.deepEqual(selectGifts(list, { inStock: true, sort: 'gift' }).map((g) => g.id), [b.id]);
});
