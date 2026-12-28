import { closeOf, ETFS, knownLeverage, knownUnit, searchEtfs, useEtfs } from './etfs.js';
import assert from 'node:assert/strict';
import { recovery, parseLeverage, scene, lossAfter, timesLike, addMore, swing, swingKeep } from './calc.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

// 2배 레버리지 -50% → ETF는 +100%, 본주는 +41.4%
const r = recovery(100, 50, 2);
near(r.etf, 1); near(r.under, Math.SQRT2 - 1); near(r.loss, 0.5);
// -1배 인버스 -50% → 본주가 50% 내려야 본전
near(recovery(100, 50, -1).under, -0.5);
assert.equal(recovery(100, 120, 2).recovered, true);
assert.equal(recovery(0, 50, 2), null);
assert.equal(recovery(100, 50, 0), null);

const names = {
  'KODEX 레버리지': 2,
  'KODEX 인버스': -1,
  'KODEX 200선물인버스2X': -2,
  'ProShares UltraPro QQQ': 3,
  'ProShares UltraPro Short QQQ': -3,
  'ProShares UltraShort QQQ': -2,
  'Direxion Daily Semiconductor Bull 3X Shares': 3,
  'Direxion Daily Semiconductor Bear 3X Shares': -3,
  'KODEX 200': null,
};
for (const [n, want] of Object.entries(names)) assert.equal(parseLeverage(n), want, n);

assert.deepEqual(scene(0.2, 0.05), { comfort: 0, cheer: 0 });
assert.deepEqual(scene(0.5, 0.26), { comfort: 1, cheer: 2 }); // TQQQ -50%: 불꽃 영차영차 + 차
assert.deepEqual(scene(0.4, 0.8), { comfort: 1, cheer: 3 });
assert.deepEqual(scene(0.75, 0.6), { comfort: 2, cheer: 1 }); // -60~-90%: 응원은 작게
assert.equal(scene(0.95, 0.2).cheer, -1); // 손실 -90% 이상: 위로만
assert.equal(scene(0.5, 4).cheer, -1); // 필요 변화 300% 이상: 위로만
// -99.5% 3배: 본주 +10%면 손실은 -99.33%로 0.17%p만 줄어든다
near(lossAfter(100, 0.5, 3, 0.1), 0.005 * 1.1 ** 3 - 1);
const deep = recovery(100, 0.5, 3);
near(lossAfter(100, 0.5, 3, deep.under), 0); // 필요 상승률만큼 오르면 정확히 본전
near(lossAfter(100, 50, -1, -0.5), 0);
assert.equal(lossAfter(100, 50, 2, -1), null);
// 50→100은 +10%씩 8번(1.1^7 = 1.95 < 2), +100% 한 번이면 딱 본전
assert.equal(timesLike(100, 50, 0.1), 8);
assert.equal(timesLike(100, 50, 1), 1);
assert.equal(timesLike(100, 50, -0.02), null);
assert.equal(timesLike(100, 120, 0.1), null);

// 물타기: 2배 ETF 50에 10주, 지금 25에 10주 더
const more = addMore(50, 25, 2, 10, 10);
near(more.avg, 37.5);
near(more.before, Math.SQRT2 - 1);
near(more.after, Math.sqrt(1.5) - 1);
near(more.riskBefore, 297.5);
near(more.riskAfter, 345);
const inv = addMore(50, 25, -1, 10, 10); // 인버스는 본주가 올라야 손실이 커져요
assert.ok(inv.after < 0 && inv.after > inv.before && inv.riskAfter > inv.riskBefore);
assert.equal(addMore(25, 50, 2, 10, 10), null);
assert.equal(addMore(50, 25, 2, 10, 0), null);
assert.equal(addMore(50, 25, 2, NaN, 10), null);

// 올랐다 내렸다: 본주 +10% → −10%는 −1%인데, L배 ETF는 −L²%예요
for (const L of [3, 2, -1, -2, -3]) {
  const w = swing(L, [0.1, -0.1]);
  near(w.under, -0.01);
  near(w.etf, -L * L * 0.01);
  assert.ok(w.steady > w.etf, `${L}배는 오르내리면 더 낮아야 해요`);
  const same = swing(L, [0.02, 0.02, 0.02]); // 고르게 움직이면 깎이지 않아요
  near(same.steady, same.etf);
  assert.ok(swingKeep(L, 0.02, 60) < 1 && swingKeep(L, 0, 60) === 1);
  // 본주가 오르내리면 recovery()가 말한 만큼 움직여도 본전에 못 닿아요 → 그래서 화면에 '최소'라고 써요
  const { under } = recovery(100, 70, L);
  const day = Math.sqrt(1 + under);
  assert.ok(70 * (1 + swing(L, [day * 1.05 - 1, day / 1.05 - 1]).etf) < 100);
}
near(swing(3, [-0.5, 0.5]).etf, -1); // 하루에 다 잃으면 되살아나지 않아요

// 종목 자동 파악
const tickers = (q) => searchEtfs(q).map((e) => e.ticker).join();
assert.equal(tickers('TQQQ'), 'TQQQ'); // 인버스(SQQQ 등)가 섞이면 안 돼요
assert.equal(tickers('곱버스'), '252670,252710');
assert.equal(tickers('kodex레버리지'), '122630');
assert.equal(knownLeverage(' sqqq '), -3);
assert.equal(knownLeverage('곱버스'), -2);
assert.equal(knownLeverage('TQQQ 적립'), 3);
assert.equal(knownLeverage(''), null);
assert.equal(knownLeverage('KODEX'), null);
assert.equal(knownLeverage('엔비디아'), null); // 2배·−2배·−1배가 다 있어서 사용자가 골라요
assert.ok(searchEtfs('엔비디아').length >= 6 && searchEtfs('테슬라').length >= 6);
for (const a of ['애플', '마이크로소프트', '아마존', '구글', '메타', '팔란티어', '마이크로스트래티지', '비트코인', '이더리움', '금광', '은', '천연가스', '원유', '하이닉스', '삼성전자'])
  assert.ok(searchEtfs(a).length, a);
assert.equal(searchEtfs('NVD')[0].ticker, 'NVD');
// 가격 단위: 미국은 달러, 국내는 원, 모르면 null
for (const [q, want] of Object.entries({ TQQQ: '$', '122630 KODEX 레버리지': '원', 'KODEX 레버리지': '원', 곱버스: '원', 엔비디아: '$', '0193W0': '원', 'TIGER 삼성전자단일종목레버리지': '원', so: null, 삼성전자: null, '': null }))
  assert.equal(knownUnit(q), want, q);
const codes = ETFS.map((e) => e.ticker).filter(Boolean);
assert.equal(new Set(codes).size, codes.length, '티커 중복');
for (const e of ETFS) {
  assert.ok([3, 2, -1, -2, -3].includes(e.L), e.name);
  const said = parseLeverage(e.name); // 이름이 말하는 배수와 목록이 어긋나면 오타예요
  if (said !== null) assert.equal(said, e.L, `${e.ticker} ${e.name}`);
}

// 새 목록 받기: 국내는 통째로 바꾸고, 미국은 더하고, 종가는 최근 것만 써요
const day = (s) => Date.parse(`${s}T15:00:00+09:00`);
const feed = { asOf: '20261224', kr: [['122630', 'KODEX 레버리지', 2, 20345], ['999990', '새 인버스', -1, 5000], ['bad', '이상한 배수', 7, 1]], us: [['NEWX', 'New 2X Long', 2], ['TQQQ', 'ProShares UltraPro QQQ', 3]] };
assert.equal(closeOf('122630'), null); // 받기 전에는 가격이 없어요
for (const broken of [{}, { kr: 'x' }, { kr: [], us: [] }]) assert.equal(useEtfs(broken), false);
assert.equal(useEtfs(feed, day('2026-12-28')), true);
assert.deepEqual(closeOf('122630 KODEX 레버리지'), { price: '20,345', day: '12월 24일' });
assert.equal(closeOf('TQQQ'), null); // 미국은 가격을 받지 않아요
assert.equal(closeOf(''), null);
assert.equal(tickers('999990'), '999990');
assert.equal(tickers('NEWX'), 'NEWX');
assert.equal(tickers('BOIL'), 'BOIL');
assert.equal(ETFS.filter((e) => e.ticker === 'TQQQ').length, 1);
assert.ok(!ETFS.some((e) => e.ticker === '114800' || e.L === 7)); // 새 목록에 없는 국내 종목은 상장폐지로 봐요
useEtfs(feed, day('2027-01-20'));
assert.equal(closeOf('122630'), null); // 오래된 종가는 쓰지 않아요
console.log('ok');
