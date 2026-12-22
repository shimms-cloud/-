import { knownLeverage, searchEtfs } from './etfs.js';
import assert from 'node:assert/strict';
import { recovery, parseLeverage, scene, lossAfter, timesLike } from './calc.js';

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
console.log('ok');
