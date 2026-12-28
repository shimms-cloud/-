import { lastMonths } from './calc.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// 앱 안에 딸린 브라우저. 구글이 이곳의 로그인을 막는다. 모르는 앱이면 null이라 평소처럼 로그인한다.
export const inApp = (ua) => (/KAKAOTALK/i.test(ua) ? 'kakao' : /Instagram|FBA[NV]|\bLine\/|NAVER\(inapp|DaumApps|; wv\)/i.test(ua) ? 'other' : null);
// 아이폰과 아이패드의 브라우저. 홈 화면에 추가한 앱으로 열었으면 아니다. 아이패드는 맥인 척한다.
export const iosTab = (n) => (/iPhone|iPad/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1)) && !n.standalone;

const P = {
  home: 'M5 4.5h14V14a7 6.5 0 0 1-14 0zM5 8.5h14', chat: 'M4 5h16v11H11l-5 4v-4H4z', memory: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', cal: 'M6 4h13.5v16H6zM10 4v16M13 8.5h3.5M4 8h2M4 12h2M4 16h2', money: 'M5 4h14v16H5zM9 4v16M12.5 9H16M12.5 13H16',
  plus: 'M12 5v14M5 12h14', gear: 'M5 7h14M5 12h14M5 17h14', find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
};
export const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;

export function area(points, months, label) {
  const W = 360, H = 170, lo = Math.min(...points), hi = Math.max(...points), span = hi - lo || 1, last = points.length - 1;
  const x = (i) => 14 + (i * (W - 28)) / last, y = (v) => 118 - ((v - lo) / span) * 72;
  const top = points.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(months.map((m, i) => `${m} ${label(points[i])}`).join(', '))}"><polygon points="${x(0)},142 ${top} ${x(last)},142" fill="var(--tint)"/>
    <polyline points="${top}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(last)}" cy="${y(points[last])}" r="6" fill="#fff" stroke="var(--ink)" stroke-width="2.5"/>
    ${months.map((m, i) => `<text x="${x(i)}" y="162" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${Number(m.slice(5))}월</text>`).join('')}
    <text class="v" x="${x(0)}" y="${points[last] > points[0] ? 136 : y(points[0]) - 12}">${label(points[0])}</text><text class="v" x="${x(last)}" y="${y(points[last]) - 16}" text-anchor="end">${label(points[last])}</text></svg>`;
}
export const six = (m) => lastMonths(m, 6);
