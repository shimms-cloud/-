import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { daysLeft, donationFor, donations, gifts, homes, isData, isHome, pointsFor, regionCodes, selectGifts, won, type Sort } from './gifts.ts';

const data = JSON.parse(readFileSync(new URL('./gifts.json', import.meta.url), 'utf8'));

test('답례품 자료가 올바르다', () => {
  assert.ok(isData(data));
});

test('이상한 자료는 받지 않는다', () => {
  const [g] = data.gifts;
  assert.ok(isData({ ...data, gifts: [g] }));
  for (const bad of [{ url: 'https://ilovegohyang.go.kr.evil.com/' }, { url: 'javascript:alert(1)' }, { region: '없는 곳' }, { kind: '기타' }, { points: 0 }, { soldOut: true, checkedOn: null }, { name: null }])
    assert.equal(isData({ ...data, gifts: [{ ...g, ...bad }] }), false, JSON.stringify(bad));
  for (const bad of [null, {}, [], { ...data, updated: undefined }, { ...data, gifts: [] }, { ...data, gifts: [g, g] }]) assert.equal(isData(bad), false);
});

test('전국 지자체 243곳의 코드가 겹치지 않는다', () => {
  assert.equal(Object.keys(regionCodes).length, 243);
  assert.equal(new Set(Object.values(regionCodes)).size, 243);
  assert.deepEqual(['경북 영주시', '전남 담양군', '광주 남구', '인천 검단구'].map((r) => regionCodes[r]), ['47210', '12710', '12270', '28290']);
});

test('필요한 기부금과 포인트를 계산한다', () => {
  assert.equal(donationFor(30000), 100000);
  assert.equal(donationFor(60000), 200000);
  assert.equal(donationFor(26000), 87000);
  assert.deepEqual([50_000, 100_000, 200_000].map(pointsFor), [15000, 30000, 60000]);
  assert.deepEqual([0, 5000, 87000, 100000, 1170000].map(won), ['0원', '5,000원', '8만 7,000원', '10만원', '117만원']);
});

const select = (list: typeof gifts, by: Partial<Parameters<typeof selectGifts>[1]> & { sort: Sort }) => selectGifts(list, { budget: 100_000, ...by });

test('추천순은 기부금 안에서 포인트가 큰 순서이고, 포인트를 모르면 맨 뒤다', () => {
  for (const [budget, best] of [[100_000, 30000], [200_000, 60000]]) {
    const list = select(gifts, { budget, sort: 'pick' });
    assert.equal(list[0].points, best);
    const unknown = list.findIndex((g) => g.points === null);
    assert.ok(unknown > 0 && list.slice(unknown).every((g) => g.points === null));
  }
});

test('인기순은 판매액이 큰 순서이고, 모르는 값은 맨 뒤다', () => {
  const list = select(gifts, { sort: 'gift' });
  assert.deepEqual(list.slice(0, 6).map((g) => g.sales), [8.3, 7.7, 7.7, 5.7, 4.8, 4.5]);
  assert.equal(list.length, gifts.length);
});

test('지역순은 기부액이 큰 지역부터이고, 모르는 지역은 맨 뒤다', () => {
  const regions = select(gifts, { sort: 'region' }).map((g) => g.region);
  assert.equal(regions[0], '제주');
  assert.ok(!(regions.at(-1)! in donations));
});

test('검색은 띄어쓰기와 상관없이 이름·지역·종류에서 찾는다', () => {
  const names = (query: string) => select(gifts, { query, sort: 'pick' }).map((g) => g.name);
  assert.ok(names('돌 미역').includes('돌미역 2올'));
  assert.ok(names('울릉 나물').length >= 2);
  assert.equal(names('  ').length, gifts.length);
  assert.equal(names('없는답례품').length, 0);
});

test('종류·지역·기부금·찜·품절로 거른다', () => {
  assert.ok(select(gifts, { kind: '상품권', sort: 'gift' }).every((g) => g.kind === '상품권'));
  assert.equal(select(gifts, { kind: '상품권', region: '제주', sort: 'gift' }).length, 0);
  assert.ok(select(gifts, { within: true, sort: 'gift' }).every((g) => g.points !== null && g.points <= 30000));
  assert.deepEqual(select(gifts, { only: [gifts[1].id], sort: 'gift' }), [gifts[1]]);
  assert.equal(select(gifts, { only: [], sort: 'gift' }).length, 0);
  const [a, b, c] = gifts;
  const list = [{ ...a, soldOut: true }, { ...b, soldOut: false }, { ...c, soldOut: null }];
  assert.deepEqual(select(list, { inStock: true, sort: 'gift' }).map((g) => g.id), [b.id]);
});

test('사는 시·군·구와 그 시·도의 답례품을 뺀다', () => {
  assert.ok(isHome('경기 안성시', '경기 안성시') && isHome('경기도', '경기 안성시'));
  assert.ok(!isHome('경기 수원시', '경기 안성시') && !isHome('경기도', ''));
  assert.ok(isHome('전남광주통합특별시', '광주 남구') && !isHome('전남 담양군', '광주 남구'));
  assert.ok(select(gifts, { home: '충남 예산군', sort: 'gift' }).every((g) => g.region !== '충남 예산군' && g.region !== '충청남도'));
  assert.ok(homes.includes('제주') && homes.includes('세종특별자치시') && !homes.includes('경기도'));
});

test('올해 남은 날은 11~12월에만 한국 시간으로 센다', () => {
  assert.equal(daysLeft(new Date('2027-10-31T14:59:00Z')), null);
  assert.equal(daysLeft(new Date('2027-10-31T15:00:00Z')), 60);
  assert.equal(daysLeft(new Date('2027-12-31T14:59:00Z')), 0);
  assert.equal(daysLeft(new Date('2027-12-31T15:00:00Z')), null);
});
