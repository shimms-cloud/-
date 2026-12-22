// shortcut: 이름·배수만 직접 정리한 목록이에요(가격 없음). 상장·폐지가 생기면 손으로 고쳐야 해요. 시세 계약이 되면 API로 바꿔요.
// [티커, 이름, 배수] — 배수가 음수면 인버스
export const ETFS = [
  ['TQQQ', 'ProShares UltraPro QQQ', 3], ['SQQQ', 'ProShares UltraPro Short QQQ', -3],
  ['QLD', 'ProShares Ultra QQQ', 2], ['QID', 'ProShares UltraShort QQQ', -2], ['PSQ', 'ProShares Short QQQ', -1],
  ['UPRO', 'ProShares UltraPro S&P500', 3], ['SPXU', 'ProShares UltraPro Short S&P500', -3],
  ['SSO', 'ProShares Ultra S&P500', 2], ['SDS', 'ProShares UltraShort S&P500', -2], ['SH', 'ProShares Short S&P500', -1],
  ['SPXL', 'Direxion Daily S&P 500 Bull 3X', 3], ['SPXS', 'Direxion Daily S&P 500 Bear 3X', -3],
  ['UDOW', 'ProShares UltraPro Dow30', 3], ['SDOW', 'ProShares UltraPro Short Dow30', -3],
  ['SOXL', 'Direxion Daily Semiconductor Bull 3X', 3], ['SOXS', 'Direxion Daily Semiconductor Bear 3X', -3],
  ['USD', 'ProShares Ultra Semiconductors', 2],
  ['TECL', 'Direxion Daily Technology Bull 3X', 3], ['TECS', 'Direxion Daily Technology Bear 3X', -3],
  ['TNA', 'Direxion Daily Small Cap Bull 3X', 3], ['TZA', 'Direxion Daily Small Cap Bear 3X', -3],
  ['LABU', 'Direxion Daily S&P Biotech Bull 3X', 3], ['LABD', 'Direxion Daily S&P Biotech Bear 3X', -3],
  ['FAS', 'Direxion Daily Financial Bull 3X', 3], ['FAZ', 'Direxion Daily Financial Bear 3X', -3],
  ['YINN', 'Direxion Daily FTSE China Bull 3X', 3], ['YANG', 'Direxion Daily FTSE China Bear 3X', -3],
  ['TMF', 'Direxion Daily 20+ Year Treasury Bull 3X', 3], ['TMV', 'Direxion Daily 20+ Year Treasury Bear 3X', -3],
  ['TSLL', 'Direxion Daily TSLA Bull 2X', 2], ['NVDL', 'GraniteShares 2x Long NVDA Daily', 2],
  ['BITX', '2x Bitcoin Strategy ETF', 2],
  ['122630', 'KODEX 레버리지', 2], ['114800', 'KODEX 인버스', -1], ['252670', 'KODEX 200선물인버스2X', -2],
  ['123320', 'TIGER 레버리지', 2], ['123310', 'TIGER 인버스', -1], ['252710', 'TIGER 200선물인버스2X', -2],
  ['233740', 'KODEX 코스닥150레버리지', 2], ['251340', 'KODEX 코스닥150선물인버스', -1],
  ['233160', 'TIGER 코스닥150레버리지', 2],
  ['', 'KODEX 미국나스닥100레버리지(합성 H)', 2], ['', 'TIGER 미국나스닥100레버리지(합성)', 2],
].map(([ticker, name, L]) => ({ ticker: String(ticker), name: String(name), L: Number(L) }));

// 투자자들이 부르는 별명 → 검색어
const ALIAS = { 곱버스: '200선물인버스2x', 티큐: 'tqqq', 속슬: 'soxl', 속스: 'soxs' };
const norm = (s) => s.toLowerCase().replace(/\s+/g, '');

export function searchEtfs(q, limit = 6) {
  const s = ALIAS[norm(q)] ?? norm(q);
  if (!s) return [];
  // 티커가 맞으면 그 종목만 보여요. 이름까지 찾으면 'TQQQ'에 'ShorT QQQ' 인버스가 섞여 나와요.
  const byTicker = ETFS.filter((e) => e.ticker.toLowerCase().startsWith(s));
  return (byTicker.length ? byTicker : ETFS.filter((e) => norm(e.ticker + e.name).includes(s))).slice(0, limit);
}

// 첫 단어가 티커나 별명과 정확히 같으면 그 배수. 아니면 null
export function knownLeverage(q) {
  const w = norm(q.trim().split(/\s+/)[0]);
  if (!w) return null;
  return (ALIAS[w] ? searchEtfs(w)[0] : ETFS.find((e) => e.ticker.toLowerCase() === w))?.L ?? null;
}
