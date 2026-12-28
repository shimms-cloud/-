// 앱에 기본으로 든 목록이에요(가격 없음). 새 목록(loadEtfs)을 못 받아도 이걸로 검색돼요.
// 배수는 2026-12-22에 운용사·ETF 정보 사이트 검색 결과로 확인했어요. 확인 못 한 종목은 넣지 않았어요.
// [티커, 이름, 배수] — 배수가 음수면 인버스
const BASE = [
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
  ['NVDU', 'Direxion Daily NVDA Bull 2X', 2], ['AAPU', 'Direxion Daily AAPL Bull 2X', 2],
  ['MSFU', 'Direxion Daily MSFT Bull 2X', 2], ['AMZU', 'Direxion Daily AMZN Bull 2X', 2],
  ['GGLL', 'Direxion Daily GOOGL Bull 2X', 2], ['METU', 'Direxion Daily META Bull 2X', 2],
  ['PLTU', 'Direxion Daily PLTR Bull 2X', 2], ['MUU', 'Direxion Daily MU Bull 2X', 2],
  ['AVL', 'Direxion Daily AVGO Bull 2X', 2], ['TSMX', 'Direxion Daily TSM Bull 2X', 2],
  ['ERX', 'Direxion Daily Energy Bull 2X', 2], ['NUGT', 'Direxion Daily Gold Miners Bull 2X', 2],
  ['JNUG', 'Direxion Daily Junior Gold Miners Bull 2X', 2], ['GUSH', 'Direxion Daily S&P Oil & Gas Bull 2X', 2],
  ['CWEB', 'Direxion Daily CSI China Internet Bull 2X', 2], ['NVDX', 'T-REX 2X Long NVIDIA Daily', 2],
  ['TSLT', 'T-REX 2X Long Tesla Daily', 2], ['MSTU', 'T-REX 2X Long MSTR Daily', 2],
  ['TSLR', 'GraniteShares 2x Long TSLA Daily', 2], ['FBL', 'GraniteShares 2x Long META Daily', 2],
  ['AMDL', 'GraniteShares 2x Long AMD Daily', 2], ['CONL', 'GraniteShares 2x Long COIN Daily', 2],
  ['PTIR', 'GraniteShares 2x Long PLTR Daily', 2], ['BABX', 'GraniteShares 2x Long BABA Daily', 2],
  ['MSTX', 'Defiance Daily Target 2X Long MSTR', 2], ['SMCX', 'Defiance Daily Target 2X Long SMCI', 2],
  ['IONX', 'Defiance Daily Target 2X Long IONQ', 2], ['AVGX', 'Defiance Daily Target 2X Long AVGO', 2],
  ['ETHU', '2x Ether ETF', 2], ['BITU', 'ProShares Ultra Bitcoin', 2],
  ['UCO', 'ProShares Ultra Crude Oil', 2], ['BOIL', 'ProShares Ultra Natural Gas', 2],
  ['AGQ', 'ProShares Ultra Silver', 2], ['UGL', 'ProShares Ultra Gold', 2],
  ['UWM', 'ProShares Ultra Russell2000', 2], ['ROM', 'ProShares Ultra Technology', 2],
  ['DDM', 'ProShares Ultra Dow30', 2], ['UBT', 'ProShares Ultra 20+ Year Treasury', 2],
  ['NVD', 'GraniteShares 2x Short NVDA Daily', -2], ['NVDQ', 'T-REX 2X Inverse NVIDIA Daily', -2],
  ['TSLQ', 'Tradr 2X Short TSLA Daily', -2], ['TSLZ', 'T-REX 2X Inverse Tesla Daily', -2],
  ['MSTZ', 'T-REX 2X Inverse MSTR Daily', -2], ['ERY', 'Direxion Daily Energy Bear 2X', -2],
  ['DUST', 'Direxion Daily Gold Miners Bear 2X', -2], ['JDST', 'Direxion Daily Junior Gold Miners Bear 2X', -2],
  ['DRIP', 'Direxion Daily S&P Oil & Gas Bear 2X', -2], ['SBIT', 'ProShares UltraShort Bitcoin', -2],
  ['SCO', 'ProShares UltraShort Crude Oil', -2], ['KOLD', 'ProShares UltraShort Natural Gas', -2],
  ['ZSL', 'ProShares UltraShort Silver', -2], ['GLL', 'ProShares UltraShort Gold', -2],
  ['TWM', 'ProShares UltraShort Russell2000', -2], ['DXD', 'ProShares UltraShort Dow30', -2],
  ['TBT', 'ProShares UltraShort 20+ Year Treasury', -2], ['NVDD', 'Direxion Daily NVDA Bear 1X', -1],
  ['TSLS', 'Direxion Daily TSLA Bear 1X', -1], ['AAPD', 'Direxion Daily AAPL Bear 1X', -1],
  ['MSFD', 'Direxion Daily MSFT Bear 1X', -1], ['AMZD', 'Direxion Daily AMZN Bear 1X', -1],
  ['GGLS', 'Direxion Daily GOOGL Bear 1X', -1], ['METD', 'Direxion Daily META Bear 1X', -1],
  ['PLTD', 'Direxion Daily PLTR Bear 1X', -1], ['BITI', 'ProShares Short Bitcoin', -1],
  ['DOG', 'ProShares Short Dow30', -1], ['RWM', 'ProShares Short Russell2000', -1],
  ['TBF', 'ProShares Short 20+ Year Treasury', -1], ['DPST', 'Direxion Daily Regional Banks Bull 3X', 3],
  ['NAIL', 'Direxion Daily Homebuilders Bull 3X', 3], ['CURE', 'Direxion Daily Healthcare Bull 3X', 3],
  ['DFEN', 'Direxion Daily Aerospace & Defense Bull 3X', 3], ['WEBL', 'Direxion Daily Dow Jones Internet Bull 3X', 3],
  ['DRN', 'Direxion Daily Real Estate Bull 3X', 3], ['RETL', 'Direxion Daily Retail Bull 3X', 3],
  ['UTSL', 'Direxion Daily Utilities Bull 3X', 3], ['HIBL', 'Direxion Daily S&P 500 High Beta Bull 3X', 3],
  ['EDC', 'Direxion Daily Emerging Markets Bull 3X', 3], ['KORU', 'Direxion Daily MSCI South Korea Bull 3X', 3],
  ['TYD', 'Direxion Daily 7-10 Year Treasury Bull 3X', 3], ['WEBS', 'Direxion Daily Dow Jones Internet Bear 3X', -3],
  ['DRV', 'Direxion Daily Real Estate Bear 3X', -3], ['TYO', 'Direxion Daily 7-10 Year Treasury Bear 3X', -3],
  ['URTY', 'ProShares UltraPro Russell2000', 3], ['SRTY', 'ProShares UltraPro Short Russell2000', -3],
  ['122630', 'KODEX 레버리지', 2], ['114800', 'KODEX 인버스', -1], ['252670', 'KODEX 200선물인버스2X', -2],
  ['123320', 'TIGER 레버리지', 2], ['123310', 'TIGER 인버스', -1], ['252710', 'TIGER 200선물인버스2X', -2],
  ['233740', 'KODEX 코스닥150레버리지', 2], ['251340', 'KODEX 코스닥150선물인버스', -1],
  ['233160', 'TIGER 코스닥150레버리지', 2],
  // 2026-05-27 상장한 단일종목 상품 포함. TIGER 단일종목은 자료마다 코드가 달라서 비워 뒀어요
  ['409820', 'KODEX 미국나스닥100레버리지(합성 H)', 2], ['418660', 'TIGER 미국나스닥100레버리지(합성)', 2],
  ['423920', 'TIGER 미국필라델피아반도체레버리지(합성)', 2], ['0193W0', 'KODEX 삼성전자단일종목레버리지', 2],
  ['0193T0', 'KODEX SK하이닉스단일종목레버리지', 2], ['', 'TIGER 삼성전자단일종목레버리지', 2],
  ['', 'TIGER SK하이닉스단일종목레버리지', 2], ['0194N0', 'KIWOOM 삼성전자선물단일종목레버리지', 2],
  ['0194R0', 'KIWOOM SK하이닉스선물단일종목레버리지', 2], ['0193L0', 'PLUS 삼성전자선물단일종목인버스2X', -2],
  ['0197X0', 'SOL SK하이닉스선물단일종목인버스2X', -2],
].map(([ticker, name, L]) => ({ ticker: String(ticker), name: String(name), L: Number(L) }));

/** @type {{ ticker: string, name: string, L: number, close?: number }[]} */
export let ETFS = BASE;
let closeDay = ''; // 종가 기준일. 예: '12월 24일'

// scripts/update-etfs.mjs가 평일마다 만드는 파일이에요. 앞 주소가 안 되면 뒤 주소로 받아요.
const FEEDS = ['https://cdn.jsdelivr.net/gh/shimms-cloud/-@data/etf.json', 'https://raw.githubusercontent.com/shimms-cloud/-/data/etf.json'];
export async function loadEtfs() {
  for (const url of FEEDS) {
    try {
      const res = await fetch(url, { cache: 'no-cache' }); // jsDelivr는 7일 저장하라고 해서, 켤 때마다 새 파일인지 물어봐요
      if (res.ok && useEtfs(await res.json())) return true;
    } catch {
      // 못 받으면 기본 목록과 직접 입력으로 그대로 써요
    }
  }
  return false;
}

const isUs = (e) => /^[A-Z]+$/.test(e.ticker);
export function useEtfs({ asOf, kr, us }, now = Date.now()) {
  const read = (rows) =>
    (Array.isArray(rows) ? rows : [])
      .filter((r) => typeof r?.[0] === 'string' && typeof r[1] === 'string' && [3, 2, -1, -2, -3].includes(r[2]))
      .map(([ticker, name, L, close]) => ({ ticker, name, L, close: close > 0 ? Number(close) : undefined }));
  const fresh = [...read(us), ...read(kr)];
  if (!fresh.length) return false;
  const have = new Set(fresh.map((e) => e.ticker));
  const krFresh = fresh.some((e) => !isUs(e));
  // 국내 목록은 전체를 받으니 통째로 바꾸고, 미국은 SEC 목록에 없는 종목(원자재 등)이 있어서 기본 목록에 더해요
  ETFS = [...BASE.filter((e) => !have.has(e.ticker) && (isUs(e) || !krFresh)), ...fresh];
  const [, y, m, d] = /^(\d{4})(\d\d)(\d\d)$/.exec(asOf) ?? [];
  const age = now - Date.parse(`${y}-${m}-${d}T00:00:00+09:00`);
  closeDay = age >= 0 && age < 10 * 864e5 ? `${Number(m)}월 ${Number(d)}일` : ''; // 갱신이 멈춰 오래된 가격은 쓰지 않아요
  return true;
}

// 티커로 고른 국내 종목의 최근 종가. 없거나 오래됐으면 null
export function closeOf(q) {
  const w = firstWord(q);
  const e = closeDay && w && ETFS.find((x) => x.ticker.toLowerCase() === w);
  return e?.close ? { price: e.close.toLocaleString('en-US'), day: closeDay } : null;
}

// 투자자들이 부르는 별명 → 검색어
const ALIAS = { 곱버스: '200선물인버스2x', 티큐: 'tqqq', 속슬: 'soxl', 속스: 'soxs',
  엔비디아: 'nvd', 테슬라: 'tsl', 애플: 'aap', 마이크로소프트: 'msf', 아마존: 'amz', 구글: 'ggl', 메타: 'met', 팔란티어: 'pltr',
  마이크로스트래티지: 'mst', 비트코인: 'bitcoin', 이더리움: 'ethu', 금광: 'goldminers', 은: 'silver', 천연가스: 'naturalgas', 원유: 'crudeoil' };
const norm = (s) => s.toLowerCase().replace(/\s+/g, '');

export function searchEtfs(q, limit = 30) {
  const s = ALIAS[norm(q)] ?? norm(q);
  if (!s) return [];
  // 티커가 맞으면 그 종목만 보여요. 이름까지 찾으면 'TQQQ'에 'ShorT QQQ' 인버스가 섞여 나와요.
  const byTicker = ETFS.filter((e) => e.ticker.toLowerCase().startsWith(s));
  byTicker.sort((a, b) => a.ticker.length - b.ticker.length); // 정확히 같은 티커가 맨 위로
  return (byTicker.length ? byTicker : ETFS.filter((e) => norm(e.ticker + e.name).includes(s))).slice(0, limit);
}

// 첫 단어가 티커나 별명과 정확히 같으면 그 배수. 별명에 걸린 종목들의 배수가 서로 다르면(엔비디아 2배·−2배) 고르지 않고 null
export function knownLeverage(q) {
  const hits = known(firstWord(q));
  return hits.length && hits.every((e) => e.L === hits[0].L) ? hits[0].L : null;
}
const firstWord = (q) => norm(q.trim().split(/\s+/)[0]);
const known = (w) => (ALIAS[w] ? searchEtfs(w, Infinity) : ETFS.filter((e) => w && e.ticker.toLowerCase() === w));

// 미국 ETF는 '$', 국내 ETF는 '원'. 티커·별명이 아니면 이름 첫 단어(KODEX, ProShares 등)로 찾고, 그래도 모르면 null
export function knownUnit(q) {
  const w = firstWord(q);
  let hits = known(w);
  if (!hits.length && w.length > 2) hits = ETFS.filter((e) => norm(e.name).startsWith(w));
  const units = new Set(hits.map((e) => (isUs(e) ? '$' : '원')));
  return units.size === 1 ? [...units][0] : null;
}
