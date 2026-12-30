import bundled from './gifts.json' with { type: 'json' };
import codes from './regions.json' with { type: 'json' };

export type Gift = {
  id: string;
  name: string;
  region: string;
  kind: string;
  emoji: string;
  points: number | null;
  /** 2025년 판매액(억원). 발표된 것만 적어요. */
  sales: number | null;
  note: string;
  soldOut: boolean | null;
  /** 품절 여부를 확인한 날(YYYY-MM-DD). soldOut을 적으면 꼭 함께 적어요. */
  checkedOn: string | null;
  /** 답례품 상세 주소. 모르면 null이고, 지역 답례품 목록으로 연결해요. */
  url: string | null;
  source: string;
};
export type Sort = 'pick' | 'gift' | 'region';

export type Data = { updated: string; donations: Record<string, number>; gifts: Gift[] };

/** 기부할 수 있는 전국 지자체 243곳과 고향사랑e음 지역 코드(2026년 7월 개편 기준) */
export const regionCodes: Record<string, string> = codes;
export const kinds = ['농축산물', '수산물', '가공식품', '생활용품', '관광·체험', '상품권'];

/** 내려받은 목록은 화면에 쓰기 전에 검사해요. 하나라도 이상하면 통째로 버리고 앱에 든 목록을 써요. */
export function isData(d: any): d is Data {
  try {
    return /^\d{4}-\d\d-\d\d$/.test(d.updated) && d.gifts.length > 0
      && Object.values(d.donations).every((v) => typeof v === 'number')
      && new Set(d.gifts.map((g: Gift) => g.id)).size === d.gifts.length
      && d.gifts.every((g: Gift) => [g.id, g.name, g.emoji, g.note].every((v) => typeof v === 'string')
        && g.region in regionCodes && kinds.includes(g.kind)
        && (g.points === null || g.points > 0) && (g.sales === null || g.sales > 0)
        && (g.soldOut === null ? g.checkedOn === null : typeof g.soldOut === 'boolean' && /^\d{4}-\d\d-\d\d$/.test(g.checkedOn!))
        && (g.url === null || /^https:\/\/(www\.)?ilovegohyang\.go\.kr\//.test(g.url)));
  } catch { return false; }
}

const LATEST = 'https://raw.githubusercontent.com/shimms-cloud/-/main/hometown-gifts/src/gifts.json';
const SAVED = 'gifts';

function saved(): Data | null {
  try {
    const d = JSON.parse(localStorage.getItem(SAVED)!);
    return isData(d) && d.updated > bundled.updated ? d : null;
  } catch { return null; }
}

/** 최신 목록을 받아 둬요. 보던 화면이 바뀌지 않게 다음에 앱을 켤 때부터 써요. 실패하면 지금 목록을 그대로 써요. */
export async function saveLatest() {
  try {
    const d = await (await fetch(LATEST)).json();
    if (isData(d)) localStorage.setItem(SAVED, JSON.stringify(d));
  } catch { /* 인터넷이 끊겼거나 저장 공간이 없어요 */ }
}

const data: Data = saved() ?? bundled;
export const updated = data.updated;
export const gifts: Gift[] = data.gifts;
/** 2025년 지역 기부액(억원) */
export const donations: Record<string, number> = data.donations;

export const regionUrl = (region: string) => `https://ilovegohyang.go.kr/goods/searchGoods.html?type=L&locgov=${regionCodes[region]}`;

/** 답례품을 받는 데 필요한 기부금(원). 포인트를 법정 상한인 30%로 받을 때 기준이고, 1,000원 단위로 올려요. */
export const donationFor = (points: number) => Math.ceil((points * 10) / 3 / 1000) * 1000;

/** 여기까지는 어느 지역에 기부해도 전액 공제돼요. 넘는 금액의 공제율은 2027년부터 지역마다 달라져서, 확정될 때까지 금액을 계산하지 않아요. */
export const FULL_CREDIT = 100_000;
/** 한 사람이 1년에 기부할 수 있는 금액 */
export const YEAR_LIMIT = 20_000_000;

/** 기부금으로 받을 수 있는 포인트(법정 상한 30%) */
export const pointsFor = (won: number) => Math.floor((won * 3) / 10);

/** 사는 시·군·구뿐 아니라 그곳이 속한 시·도에도 기부할 수 없어요. */
export const isHome = (region: string, home: string) =>
  home !== '' && [regionCodes[home], `${regionCodes[home].slice(0, 2)}000`].includes(regionCodes[region]);
/** 사는 지역으로 고를 수 있는 곳. 시·군·구가 있는 시·도는 빼요. */
export const homes = Object.keys(regionCodes).filter((r) =>
  !regionCodes[r].endsWith('000') || Object.values(regionCodes).filter((c) => c.startsWith(regionCodes[r].slice(0, 2))).length === 1);

/** 11~12월에만 그해 마지막 날까지 남은 날수를 알려줘요. 한국 시간 기준이에요. */
export function daysLeft(now = new Date()): number | null {
  const [y, m, d] = new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10).split('-').map(Number);
  return m < 11 ? null : (Date.UTC(y, 11, 31) - Date.UTC(y, m - 1, d)) / 86400_000;
}

export function won(n: number) {
  const man = Math.floor(n / 10_000), rest = n % 10_000;
  return `${[man && `${man.toLocaleString()}만`, rest && rest.toLocaleString()].filter(Boolean).join(' ') || 0}원`;
}

export const plain = (s: string) => s.replace(/\s/g, '').toLowerCase();

export function selectGifts(
  list: Gift[],
  by: { query?: string; kind?: string; region?: string; budget: number; within?: boolean; only?: string[]; home?: string; inStock?: boolean; sort: Sort },
) {
  const words = (by.query ?? '').split(/\s+/).map(plain).filter(Boolean);
  const fits = (g: Gift) => g.points !== null && donationFor(g.points) <= by.budget;
  // 기부금으로 받을 수 있는 것 중 포인트가 큰 답례품을 추천해요.
  const pick = (g: Gift) => (fits(g) ? g.points! : -1);
  const known = (g: Gift) => (g.points === null ? 0 : 1);
  const popular = (g: Gift) => g.sales ?? -1;
  const region = (g: Gift) => donations[g.region] ?? -1;
  const keys = { pick: [pick, known, popular, region], gift: [popular, known, region], region: [region, known, popular] }[by.sort];
  return list
    .filter((g) => words.every((w) => plain(g.name + g.region + g.kind).includes(w)))
    .filter((g) => (!by.kind || g.kind === by.kind) && (!by.region || g.region === by.region))
    .filter((g) => (!by.within || fits(g)) && (!by.only || by.only.includes(g.id)) && !isHome(g.region, by.home ?? ''))
    .filter((g) => !by.inStock || g.soldOut === false)
    .sort((a, b) => keys.reduce((r, k) => r || k(b) - k(a), 0));
}
