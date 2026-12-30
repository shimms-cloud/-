import data from './gifts.json' with { type: 'json' };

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
  url: string;
  source: string;
};
export type Sort = 'pick' | 'gift' | 'region';

export const gifts: Gift[] = data.gifts;
/** 2025년 지역 기부액(억원) */
export const donations: Record<string, number> = data.donations;

/** 답례품을 받는 데 필요한 기부금(원). 포인트를 법정 상한인 30%로 받을 때 기준이고, 1,000원 단위로 올려요. */
export const donationFor = (points: number) => Math.ceil((points * 10) / 3 / 1000) * 1000;

/** 2026년 기부분 세액공제(원, 지방소득세 포함): 10만원까지 전액, 20만원까지 44%, 그 위는 16.5% */
export const taxCredit = (won: number) =>
  Math.floor(Math.min(won, 100_000) + (Math.min(Math.max(won - 100_000, 0), 100_000) * 44) / 100 + (Math.max(won - 200_000, 0) * 165) / 1000);

export function won(n: number) {
  const man = Math.floor(n / 10_000), rest = n % 10_000;
  return `${[man && `${man.toLocaleString()}만`, rest && rest.toLocaleString()].filter(Boolean).join(' ') || 0}원`;
}

const plain = (s: string) => s.replace(/\s/g, '').toLowerCase();

export function selectGifts(
  list: Gift[],
  by: { query?: string; kind?: string; region?: string; affordable?: boolean; inStock?: boolean; sort: Sort },
) {
  const words = (by.query ?? '').split(/\s+/).map(plain).filter(Boolean);
  // 10만원까지는 전액 공제라, 그 안에서 포인트가 큰 답례품을 추천해요.
  const pick = (g: Gift) => (g.points !== null && donationFor(g.points) <= 100_000 ? g.points : -1);
  const popular = (g: Gift) => g.sales ?? -1;
  const region = (g: Gift) => donations[g.region] ?? -1;
  const keys = { pick: [pick, popular, region], gift: [popular, region], region: [region, popular] }[by.sort];
  return list
    .filter((g) => words.every((w) => plain(g.name + g.region + g.kind).includes(w)))
    .filter((g) => (!by.kind || g.kind === by.kind) && (!by.region || g.region === by.region))
    .filter((g) => (!by.affordable || pick(g) > 0) && (!by.inStock || g.soldOut === false))
    .sort((a, b) => keys.reduce((r, k) => r || k(b) - k(a), 0));
}
