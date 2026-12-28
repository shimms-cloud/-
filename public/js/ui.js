import { lastMonths } from './calc.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const lens = (r, R, d) => {
  if (d >= r + R) return 0;
  if (d <= Math.abs(r - R)) return Math.PI * Math.min(r, R) ** 2;
  const a = Math.acos((d * d + r * r - R * R) / (2 * d * r)), b = Math.acos((d * d + R * R - r * r) / (2 * d * R));
  return r * r * (a - Math.sin(2 * a) / 2) + R * R * (b - Math.sin(2 * b) / 2);
};
// 원 넓이 = 각자 쓴 돈 + 공동, 겹친 넓이 = 공동. 셋의 비율이 실제 금액과 같다.
export function venn(a, b, j) {
  const none = a + b + j <= 0; // 쓴 돈이 없으면 흐린 밑그림만 보여준다
  if (none) [a, b, j] = [3, 3, 1.4];
  const r = Math.sqrt((a + j) / Math.PI) || 0.001, R = Math.sqrt((b + j) / Math.PI) || 0.001;
  let lo = Math.abs(r - R), hi = r + R;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (lens(r, R, m) > j) lo = m; else hi = m; }
  const gap = j ? 0 : 0.06 * (r + R), d = hi + gap;
  const x0 = Math.min(-r, d - R), x1 = Math.max(r, d + R), h = Math.max(r, R);
  return `<svg viewBox="${x0} ${-h} ${x1 - x0} ${2 * h}" style="max-height:190px${none ? ';opacity:.3' : ''}" aria-hidden="true"><defs><clipPath id="vc"><circle r="${r}"/></clipPath></defs>
    <circle r="${r}" fill="var(--a)"/><circle cx="${d}" r="${R}" fill="var(--b)"/>${j ? `<circle cx="${d}" r="${R}" fill="var(--j)" clip-path="url(#vc)"/>` : ''}</svg>`;
}

export function line(points, months, label) {
  const W = 340, H = 150, lo = Math.min(...points), hi = Math.max(...points), span = hi - lo || 1;
  const x = (i) => 22 + (i * (W - 44)) / (points.length - 1), y = (v) => 112 - ((v - lo) / span) * 78;
  const last = points.length - 1;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(months.map((m, i) => `${m} ${label(points[i])}`).join(', '))}" style="width:100%;display:block">
    <polyline points="${points.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="var(--b)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${points.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === last ? 6 : 3.5}" fill="var(--b)"/><text x="${x(i)}" y="140" text-anchor="middle">${Number(months[i].slice(5))}월</text>`).join('')}
    <text x="${x(0) - 14}" y="${y(points[0]) - 12}">${label(points[0])}</text><text x="${x(last) + 14}" y="${y(points[last]) - 14}" text-anchor="end" style="fill:var(--ink);font-weight:700">${label(points[last])}</text></svg>`;
}
export const six = (m) => lastMonths(m, 6);

export const bar = (parts) => `<div class="bar" aria-hidden="true">${parts.filter((p) => p[0] > 0).map(([v, c]) => `<i style="flex:${v} 0 0;--c:${c}"></i>`).join('')}</div>`;

const P = {
  home: 'M4 11l8-7 8 7v9h-6v-6h-4v6H4z', log: 'M5 4h14v16l-3-2-4 2-4-2-3 2zM9 9h6M9 13h6',
  side: 'M4 19h16M7 15v-4M12 15V6M17 15V9', assets: 'M4 7h16v12H4zM4 7l3-3h10M15 13h2', more: 'M5 7h14M5 12h14M5 17h14', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
};
export const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
