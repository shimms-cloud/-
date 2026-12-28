import assert from 'node:assert/strict';
import { checkSize, krLeverage, krRows, parseCsv, usLeverage, usRows } from './update-etfs.mjs';
import { ETFS } from '../src/etfs.js';

for (const e of ETFS) {
  const kr = !/^[A-Z]+$/.test(e.ticker);
  const L = (kr ? krLeverage : usLeverage)(e.name);
  assert.equal(L, e.L, `${e.ticker} ${e.name}`);
}
for (const n of ['KODEX 200', 'TIGER 미국S&P500배당귀족', 'RISE 미국테크100데일리고정커버드콜', 'KODEX 1.5X레버리지']) assert.equal(krLeverage(n), null, n);
assert.equal(krLeverage('TIGER 미국S&P500레버리지(합성 H)'), 2);
for (const n of ['iShares Ultra Short-Term Bond ETF', 'JPMorgan Ultra-Short Income ETF', 'Invesco BulletShares 2027 Corporate Bond ETF', 'Vanguard Long-Term Bond ETF', 'Direxion Daily 1.5X Long X', 'Tradr 1.75X Long NVDA Weekly ETF',
  'Roundhill 1.2X WeeklyPay ETF', 'ProShares Ultra VIX Short-Term Futures ETF', 'Some Long/Short Equity ETF', 'Pair 2X Long Gold 1X Short Dollar ETF', 'Tradr 2X Long SPY Monthly ETF', 'Dual 1X Long ETF']) assert.equal(usLeverage(n), null, n);

const item = (basDt, srtnCd, itmsNm, clpr) => ({ basDt, srtnCd, itmsNm, clpr });
assert.deepEqual(krRows([item('20261223', '122630', 'KODEX 레버리지', '100'), item('20261224', '122630', 'KODEX 레버리지', '20345'), item('20261224', '122630', 'KODEX 레버리지', '20345'),
  item('20261224', '0193W0', 'KODEX 삼성전자단일종목레버리지', 9000), item('20261224', '069500', 'KODEX 200', '1'), item('20261224', '114800', 'KODEX 인버스', '0')]),
  { asOf: '20261224', rows: [['122630', 'KODEX 레버리지', 2, 20345], ['0193W0', 'KODEX 삼성전자단일종목레버리지', 2, 9000]] });
assert.deepEqual(krRows([]), { asOf: '', rows: [] });

const csv = '\uFEFF"CIK Number","Series Name","Class Ticker"\r\n1,"ProShares UltraPro QQQ",TQQQ\r\n2,"Fund, ""A"" 2X Long NVDA Daily ETF",NVDX\r\n3,ProFunds UltraBull 2X Long,ULPIX\r\n4,Plain Fund,\r\n';
assert.equal(parseCsv(csv).length, 5);
assert.deepEqual(usRows(csv), [['TQQQ', 'ProShares UltraPro QQQ', 3], ['NVDX', 'Fund, "A" 2X Long NVDA Daily', 2]]);
assert.throws(() => usRows('a,b\n1,2\n'), /series name/);

const many = (n) => Array(n).fill([]);
assert.throws(() => checkSize('국내', [], [], 50));
assert.throws(() => checkSize('국내', many(60), many(100), 50));
assert.equal(checkSize('국내', many(90), many(100), 50).length, 90);
console.log('ok');
