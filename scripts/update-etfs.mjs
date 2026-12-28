// 레버리지·인버스 ETF 목록을 공공 자료에서 받아 파일 하나로 만들어요. GitHub Actions가 평일마다 돌려요(.github/workflows/etfs.yml).
// 국내: 금융위원회_증권상품시세정보(공공데이터포털). 이름과 종가를 받아요. 미국: SEC 펀드 목록. 이름만 받고 가격은 없어요.
// DATA_GO_KR_KEY가 없으면 아무것도 바꾸지 않아요. SEC_CONTACT(SEC가 요구하는 연락처 이메일)가 없으면 미국 목록은 지난번 것을 그대로 써요.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const KR_API = 'https://apis.data.go.kr/1160100/GetSecuritiesProductInfoService_V3/getETFPriceInfo_V3';
const SEC_CSV = (y) => `https://www.sec.gov/files/investment/data/other/investment-company-series-class-information/investment-company-series-class-${y}.csv`;

export function krLeverage(name) {
  if (/커버드콜|\d\.\d\s*x/i.test(name)) return null;
  if (/인버스/.test(name)) return /2x/i.test(name) ? -2 : -1;
  return /레버리지/.test(name) ? 2 : null;
}

// 'Ultra-Short Income', 'Long-Term Bond', '1.5X'처럼 비슷하게 생긴 이름이 많아서, 확실한 모양만 받아요. 매일 배수를 맞추는 상품만 우리 공식이 맞아요.
export function usLeverage(name) {
  if (/weekly|monthly|quarterly|vix|covered call|income|short[- ]term/i.test(name)) return null;
  const x = /(?<![\d.])([123])(?:\.0+)?x\b/i.exec(name);
  if (x) {
    const down = /\b(short|bear|inverse)\b/i.test(name);
    if (down && /\b(long|bull)\b/i.test(name)) return null;
    return down ? -x[1] : x[1] === '1' ? null : Number(x[1]);
  }
  const p = /^ProShares (UltraPro Short|UltraShort|UltraPro|Ultra|Short)\b/i.exec(name);
  return p ? { 'ultrapro short': -3, ultrashort: -2, ultrapro: 3, ultra: 2, short: -1 }[p[1].toLowerCase()] : null;
}

// 여러 날짜가 섞여 와요. 가장 최근 날짜만 남겨요.
export function krRows(items) {
  const asOf = items.reduce((d, i) => (i.basDt > d ? i.basDt : d), '');
  const rows = new Map();
  for (const i of items) {
    const name = i.itmsNm?.trim(), L = name && krLeverage(name), close = Number(i.clpr);
    if (i.basDt === asOf && L && /^[0-9A-Z]{6}$/.test(i.srtnCd) && close > 0) rows.set(i.srtnCd, [i.srtnCd, name, L, close]);
  }
  return { asOf, rows: [...rows.values()] };
}

export function parseCsv(text) {
  const rows = [[]];
  for (const m of text.replace(/^\uFEFF/, '').matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push(m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]);
    if (m[3] === '') break;
    if (m[3] !== ',') rows.push([]);
  }
  return rows.filter((r) => r.length > 1);
}

export function usRows(csv) {
  const [head, ...rows] = parseCsv(csv);
  const col = (title) => {
    const i = head.findIndex((h) => h.trim().toLowerCase() === title);
    if (i < 0) throw new Error(`SEC 파일에 '${title}' 칸이 없어요`);
    return i;
  };
  const name = col('series name'), ticker = col('class ticker');
  const out = new Map();
  for (const r of rows) {
    const t = r[ticker]?.trim(), n = r[name]?.trim(), L = n && usLeverage(n);
    if (L && /^[A-Z]{2,4}$/.test(t)) out.set(t, [t, n.replace(/\s+(ETF|Shares|Fund)$/i, ''), L]); // 다섯 글자는 뮤추얼 펀드예요
  }
  return [...out.values()];
}

// 자료가 잠깐 비거나 형식이 바뀌었을 때 멀쩡한 목록을 덮어쓰지 않아요
export function checkSize(label, rows, prev = [], min) {
  if (rows.length < min || rows.length < prev.length * 0.8) throw new Error(`${label} 목록이 ${rows.length}개뿐이에요(지난번 ${prev.length}개). 바꾸지 않았어요.`);
  return rows;
}

async function get(url, headers) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
      const text = await res.text();
      if (res.ok) return text;
      throw new Error(`응답 ${res.status}: ${text.slice(0, 200)}`);
    } catch (e) {
      if (i === 3) throw e; // 주소에는 키가 들어 있어서 오류에 주소를 적지 않아요
      await new Promise((r) => setTimeout(r, i * 5000));
    }
  }
}

async function fetchKr(rawKey) {
  const key = /%[0-9A-F]{2}/i.test(rawKey) ? decodeURIComponent(rawKey) : rawKey; // Encoding 키를 넣어도 돼요
  const beginBasDt = new Date(Date.now() - 12 * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const items = [];
  for (const likeItmsNm of ['레버리지', '인버스']) {
    for (let pageNo = 1, total = 1; (pageNo - 1) * 1000 < total; pageNo++) {
      const text = await get(`${KR_API}?${new URLSearchParams({ serviceKey: key, resultType: 'json', numOfRows: '1000', pageNo: String(pageNo), beginBasDt, likeItmsNm })}`);
      let r;
      try {
        const j = JSON.parse(text);
        r = j.response ?? j; // 바깥 칸 이름이 문서에 분명하지 않아서 둘 다 받아요
      } catch {
        throw new Error(`공공데이터포털이 JSON이 아닌 답을 줬어요: ${text.replaceAll(key, '***').slice(0, 200)}`);
      }
      if (r?.header?.resultCode !== '00') throw new Error(`공공데이터포털 오류: ${r?.header?.resultCode} ${r?.header?.resultMsg}`);
      total = Number(r.body.totalCount);
      items.push(...[r.body.items?.item ?? []].flat());
    }
  }
  return krRows(items);
}

async function fetchUs(contact) {
  const headers = { 'User-Agent': `etf-name-list ${contact}` };
  const year = new Date().getUTCFullYear();
  return usRows(await get(SEC_CSV(year), headers).catch(() => get(SEC_CSV(year - 1), headers))); // 새해 파일은 늦게 올라와요
}

async function main(file) {
  const { DATA_GO_KR_KEY, SEC_CONTACT } = process.env;
  if (!DATA_GO_KR_KEY) return console.log('DATA_GO_KR_KEY가 없어서 아무것도 바꾸지 않았어요.');
  const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const prev = before ? JSON.parse(before) : {};
  const { asOf, rows } = await fetchKr(DATA_GO_KR_KEY.trim());
  const kr = checkSize('국내', rows, prev.kr, 50);
  let us = prev.us ?? [];
  try {
    if (SEC_CONTACT) us = checkSize('미국', await fetchUs(SEC_CONTACT.trim()), prev.us, 150);
  } catch (e) {
    console.log(`::warning::미국 목록은 지난번 것을 그대로 써요. ${e.message}`);
  }
  const source = '금융위원회·한국거래소(공공데이터포털 15094806. 공공누리 제1유형 출처표시, 제3자 권리 포함: 저작권 표시·동일조건 변경허락), U.S. SEC';
  writeFileSync(file, JSON.stringify({ asOf, source, kr, us }));
  console.log(`기준일 ${asOf}, 국내 ${kr.length}개, 미국 ${us.length}개`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2] ?? 'etf.json');
