import { lastMonths } from './calc.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const P = {
  home: 'M5 4h14v11a7 7 0 0 1-14 0zM5 8.5h14', chat: 'M4 5h16v11H11l-5 4v-4H4z', memory: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', cal: 'M4 6h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4', money: 'M4 20h16M6 20v-6h4v6M10 20V9h4v11M14 20V4h4v16',
  plus: 'M12 5v14M5 12h14', gear: 'M5 7h14M5 12h14M5 17h14', find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
};
export const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;

// 주머니. 지폐는 남은 예산만큼 위로 나와 있다.
export const pocket = (cls, left, body, attr = '') => `<button class="pocket ${cls}" style="--left:${Math.round(Math.max(0, Math.min(1, left)) * 100) / 100}" ${attr}>
  <span class="bills" aria-hidden="true"><i></i><i></i></span><span class="cloth">${body}</span></button>`;

// 위에서부터 쌓은 띠. 높이가 금액에 비례하고, 작은 띠도 글자는 보인다.
export const stack = (parts) => {
  const total = parts.reduce((s, p) => s + p.v, 0) || 1;
  return `<ul class="stack">${parts.filter((p) => p.v > 0).map((p) => `<li style="--c:${p.c};--h:${(p.v / total).toFixed(3)}"><span>${p.t}</span><b>${p.r}</b></li>`).join('')}</ul>`;
};

export function area(points, months, label) {
  const W = 360, H = 170, lo = Math.min(...points), hi = Math.max(...points), span = hi - lo || 1, last = points.length - 1;
  const x = (i) => 14 + (i * (W - 28)) / last, y = (v) => 118 - ((v - lo) / span) * 72;
  const top = points.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(months.map((m, i) => `${m} ${label(points[i])}`).join(', '))}"><polygon points="${x(0)},142 ${top} ${x(last)},142" fill="var(--j)"/>
    <polyline points="${top}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(last)}" cy="${y(points[last])}" r="6" fill="var(--a)" stroke="var(--ink)" stroke-width="2.5"/>
    ${months.map((m, i) => `<text x="${x(i)}" y="162" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${Number(m.slice(5))}월</text>`).join('')}
    <text class="v" x="${x(0)}" y="${points[last] > points[0] ? 136 : y(points[0]) - 12}">${label(points[0])}</text><text class="v" x="${x(last)}" y="${y(points[last]) - 16}" text-anchor="end">${label(points[last])}</text></svg>`;
}
export const six = (m) => lastMonths(m, 6);
