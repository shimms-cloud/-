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
export type Sort = 'gift' | 'region';

export const gifts: Gift[] = data.gifts;
/** 2025년 지역 기부액(억원) */
export const donations: Record<string, number> = data.donations;

export function selectGifts(list: Gift[], by: { kind?: string; region?: string; affordable?: boolean; inStock?: boolean; sort: Sort }) {
  const score = (g: Gift) => (by.sort === 'gift' ? g.sales : donations[g.region]) ?? -1;
  return list
    .filter((g) => (!by.kind || g.kind === by.kind) && (!by.region || g.region === by.region))
    .filter((g) => (!by.affordable || (g.points !== null && g.points <= 30000)) && (!by.inStock || g.soldOut === false))
    .sort((a, b) => score(b) - score(a));
}
