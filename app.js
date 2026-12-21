import { recovery, parseLeverage, scene, lossAfter } from './calc.js';

// shortcut: 대표 종목 몇 개와 '샘플 현재가'(p)만 넣었다. 실제 시세가 아니다. 시세 계약(KRX·미국 업체)이 되면 시세 API로 교체한다.
const ETFS = [
  ['TQQQ', 'ProShares UltraPro QQQ', 50], ['SQQQ', 'ProShares UltraPro Short QQQ', 20],
  ['QLD', 'ProShares Ultra QQQ', 100], ['QID', 'ProShares UltraShort QQQ', 25],
  ['SOXL', 'Direxion Daily Semiconductor Bull 3X Shares', 25], ['SOXS', 'Direxion Daily Semiconductor Bear 3X Shares', 15],
  ['UPRO', 'ProShares UltraPro S&P500', 80], ['SPXU', 'ProShares UltraPro Short S&P500', 15],
  ['122630', 'KODEX 레버리지', 20000], ['114800', 'KODEX 인버스', 4000], ['252670', 'KODEX 200선물인버스2X', 2000],
].map(([ticker, name, p]) => ({ ticker, name, p }));

const $ = (id) => document.getElementById(id);
const store = (k, v) => (v === undefined ? JSON.parse(localStorage.getItem(k) || 'null') : localStorage.setItem(k, JSON.stringify(v)));
const pct = (x) => (Math.abs(x) * 100).toFixed(1);

const COMFORT = [
  ['괜찮아요.', '같이 숫자부터 차근차근 확인해 봐요.'],
  ['많이 속상했죠.', '따뜻한 차 한 잔 건넬게요. 천천히 봐요.'],
  ['옆에 조용히 있을게요.', '오늘도 수고했어요.'],
  ['숫자가 무거운 날이에요.', '지금은 그냥 곁에 있을게요.'],
];
const CHEER = ['짝짝짝!', '영차영차!', '불꽃 영차영차!', '다 같이 영차영차!'];

if (!store('seen')) { $('intro').showModal(); $('ok').onclick = () => { store('seen', true); $('intro').close(); }; }

// ---------- 종목 검색 · 현재가 자동 입력 ----------
let selected = null, curTouched = false;
function autofill() {
  if (!selected || curTouched) return;
  $('cur').value = selected.p;
  $('curHint').textContent = '샘플 현재가가 들어갔어요. 실제 시세가 아니니 직접 바꿔 주세요.';
}
$('q').oninput = () => {
  const q = $('q').value.trim().toLowerCase();
  const hits = q ? ETFS.filter((e) => (e.ticker + e.name).toLowerCase().includes(q)).slice(0, 6) : [];
  $('hits').replaceChildren(...hits.map((e) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.append(`${e.ticker} `, Object.assign(document.createElement('small'), { textContent: e.name }));
    b.onclick = () => { $('q').value = `${e.ticker} ${e.name}`; $('hits').replaceChildren(); selected = e; curTouched = false; setLeverage(e.name); autofill(); };
    return b;
  }));
  selected = null;
  setLeverage($('q').value);
};
function setLeverage(name) {
  const L = parseLeverage(name);
  $('L').value = L !== null && $('L').querySelector(`[value="${L}"]`) ? String(L) : '';
}
$('buy').oninput = autofill;
$('cur').oninput = () => { curTouched = true; $('curHint').textContent = ''; };

// ---------- 개미 장면 (SVG) ----------
const ANT = '#3a3d45', ROBE = '#fbfbf8', EDGE = '#cfd4dc';
function ant(x, y, { calm = false, delay = 0, dur = '.6s', amp = '8px', s = 1, pat = false } = {}) {
  const arm = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${EDGE}" stroke-width="9" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${ROBE}" stroke-width="6" stroke-linecap="round"/><circle cx="${x2}" cy="${y2 + (y2 > y1 ? 1 : -3)}" r="${calm ? 4 : 5}" fill="${ANT}"/>`;
  const right = calm
    ? (pat ? `<g class="pat" style="animation-delay:${delay}s">${arm(41, 42, 54, 40)}</g>` : arm(41, 42, 48, 58))
    : `<g class="pump" style="--dur:${dur};animation-delay:${delay}s">${arm(41, 42, 49, 24)}</g>`;
  const eyes = calm
    ? `<path d="M22 26 q3 3 6 0 M32 26 q3 3 6 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="25" cy="26" rx="3.2" ry="3.8" fill="#fff"/><ellipse cx="35" cy="26" rx="3.2" ry="3.8" fill="#fff"/><circle cx="25.6" cy="26.8" r="1.8" fill="#1e2129"/><circle cx="35.6" cy="26.8" r="1.8" fill="#1e2129"/>`;
  const mouth = calm ? `<path d="M27 32 q3 2 6 0" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : `<path d="M26.5 31 Q30 36.5 33.5 31 Z" fill="#fff"/>`;
  return `<g transform="translate(${x - 30 * s} ${y - 80 * s}) scale(${s})"><g class="${calm ? 'breathe' : 'hop'}" style="--dur:${dur};--amp:${amp};animation-delay:${delay}s">
    <path d="M24 12 Q18 0 9 3 M36 12 Q42 0 51 3" stroke="${ANT}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <circle cx="9" cy="3" r="2.5" fill="${ANT}"/><circle cx="51" cy="3" r="2.5" fill="${ANT}"/>
    <rect x="21" y="68" width="6" height="12" rx="3" fill="${ANT}"/><rect x="33" y="68" width="6" height="12" rx="3" fill="${ANT}"/>
    <path d="M19 38 H41 L47 72 H13 Z" fill="${ROBE}" stroke="${EDGE}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M24 38 L30 49 L36 38" fill="none" stroke="${EDGE}" stroke-width="1.5"/>
    <path d="M30 49 l-6 8 M30 49 l5 9" stroke="#f04452" stroke-width="2.5" stroke-linecap="round"/>
    ${arm(19, 42, 12, 58)}${right}
    <circle cx="30" cy="24" r="14" fill="${ANT}"/>
    <g class="tail" style="animation-delay:${delay}s"><path d="M43 16 q9 -3 14 1 q-7 2 -14 2 z M43 18 q8 2 12 8 q-7 -3 -12 -5 z" fill="#fff" stroke="${EDGE}"/></g>
    <rect x="15.5" y="13.5" width="29" height="6.5" rx="3.2" fill="#fff"/><path d="M16.5 16.8 H43.5" stroke="#f04452" stroke-width="1.6"/>
    ${eyes}<circle cx="20.5" cy="31" r="2.2" fill="#ff9aa5" opacity=".8"/><circle cx="39.5" cy="31" r="2.2" fill="#ff9aa5" opacity=".8"/>${mouth}
  </g></g>`;
}
const flame = (x, y) => `<g transform="translate(${x} ${y})"><g class="flame"><path d="M0 0 C-11 -6 -7 -20 0 -32 C3 -21 13 -16 9 -3 C7 0 3 1 0 0Z" fill="#ff7a30"/><path d="M1 -2 C-5 -6 -3 -13 1 -19 C3 -12 7 -9 5 -3Z" fill="#ffd23f"/></g></g>`;
const tea = (x, y) => `<g transform="translate(${x} ${y})"><path class="steam" d="M5 -4 q-3 -4 0 -8 q3 -4 0 -8" stroke="#aab2bf" stroke-width="1.5" fill="none"/><path class="steam b" d="M10 -4 q-3 -4 0 -8 q3 -4 0 -8" stroke="#aab2bf" stroke-width="1.5" fill="none"/><path d="M0 0 h16 l-2 11 h-12 z" fill="#fff" stroke="${EDGE}" stroke-width="1.5"/><path d="M16 2 q5 0 4 4 q-1 3 -5 3" fill="none" stroke="${EDGE}" stroke-width="1.5"/></g>`;
const word = (x, y, t, b = '') => `<text class="pop ${b}" x="${x}" y="${y}" text-anchor="middle" font-size="17" font-weight="800" fill="#f04452" stroke="#fff" stroke-width="4" paint-order="stroke">${t}</text>`;

function stage(loss, cheer, comfort) {
  const y0 = 34, yl = y0 + Math.min(loss, 0.97) * 118, xl = 168, g = 250;
  // 매수가에서 현재가까지 흔들리며 떨어지는 선 (모양만 표현, 실제 시세 아님)
  const pts = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, x = 16 + t * (xl - 16);
    const y = y0 + (yl - y0) * t ** 1.3 + (i % 8 ? (i % 2 ? -7 : 5) : 0);
    return `${x.toFixed(0)},${y.toFixed(0)}`;
  }).join(' ');
  let fig = '';
  if (cheer < 0) fig = ant(140, g, { calm: true }) + ant(204, g, { calm: true, pat: true, delay: 0.4, s: 0.85 }) + `<text class="heart" x="172" y="${g - 96}" font-size="18" text-anchor="middle">💗</text>`;
  else if (cheer === 0) fig = ant(160, g, { dur: '.8s', amp: '6px' }) + word(160, g - 96, '짝짝!');
  else if (cheer === 1) fig = ant(130, g) + ant(190, g, { delay: 0.3 }) + word(130, g - 94, '영차') + word(190, g - 94, '영차', 'b');
  else if (cheer === 2) fig = flame(78, g) + flame(242, g) + ant(130, g, { dur: '.5s', amp: '11px' }) + ant(190, g, { dur: '.5s', amp: '11px', delay: 0.25 }) + word(160, g - 98, '영차영차!');
  else fig = ant(90, g, { dur: '.42s', amp: '12px' }) + ant(150, g, { dur: '.42s', amp: '12px', delay: 0.14 }) + ant(210, g, { dur: '.42s', amp: '12px', delay: 0.28 })
    + `<g transform="translate(262 ${g - 18})"><g class="roll"><circle r="18" fill="#9aa1ad"/><path d="M-8 -6 l6 3 M4 6 l6 -4 M-2 10 l3 -5" stroke="#6f7682" stroke-width="2" stroke-linecap="round"/></g></g>`
    + flame(34, g) + word(150, g - 100, '다 같이 영차!');
  if (cheer >= 0 && comfort >= 1) fig += tea(cheer === 3 ? 288 : 30, g - 11);

  return `<svg class="stage" viewBox="0 0 320 ${g + 6}" role="img" aria-label="매수가에서 떨어진 가격선과 본전 깃발, 그리고 응원하는 개미">
    <path d="M0 ${g} H320" stroke="#dde2ea" stroke-width="2"/>
    <path d="M16 ${y0} H300" stroke="#c9ced6" stroke-dasharray="4 4"/>
    <text x="16" y="${y0 - 8}" font-size="11" fill="#6b7684">내 매수가</text>
    <polyline class="draw" points="${pts}" fill="none" stroke="#3182f6" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${xl}" cy="${yl.toFixed(0)}" r="4.5" fill="#3182f6"/>
    <text x="${xl}" y="${(yl + 18).toFixed(0)}" font-size="11" fill="#3182f6" text-anchor="middle">지금 −${pct(loss)}%</text>
    <path class="draw later" d="M${xl} ${yl.toFixed(0)} Q248 ${yl.toFixed(0)} 296 ${y0}" fill="none" stroke="#f04452" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    <g transform="translate(296 ${y0})"><path d="M0 0 V-26" stroke="#1e2129" stroke-width="2"/><path d="M0 -26 h-22 l5 6 -5 6 h22 z" fill="#f2b33d"/><text x="-11" y="-16" font-size="9" font-weight="700" text-anchor="middle" fill="#1e2129">본전</text></g>
    <g class="ants">${fig}</g>
  </svg>`;
}

// ---------- 계산 ----------
function renderRecent() {
  $('recent').replaceChildren(...(store('recent') || []).map((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${p.name.split(' ')[0]} ${p.buy}→${p.cur}`;
    b.onclick = () => { $('q').value = p.name; $('L').value = p.L; $('buy').value = p.buy; $('cur').value = p.cur; curTouched = true; $('form').requestSubmit(); };
    return b;
  }));
}

$('form').onsubmit = (e) => {
  e.preventDefault();
  const L = Number($('L').value), buy = Number($('buy').value), cur = Number($('cur').value);
  const r = recovery(buy, cur, L);
  if (!r) return;

  let big, say, sub, svg;
  if (r.recovered) {
    big = '이미 본전 이상이에요';
    say = '수고했어요!'; sub = '내 매수가보다 현재가가 높아요.';
    svg = stage(0, 0, 0);
    $('detail').textContent = '';
  } else {
    const { comfort, cheer } = scene(r.loss, r.under);
    big = L > 0 ? `본주가 +${pct(r.under)}% 오르면 본전` : `본주가 −${pct(r.under)}% 내리면 본전`;
    say = COMFORT[comfort][0];
    sub = cheer < 0 ? COMFORT[comfort][1] : `${COMFORT[comfort][1]} ${CHEER[cheer]}`;
    svg = stage(r.loss, cheer, comfort);
    $('detail').textContent = `현재 손실 −${pct(r.loss)}%. ETF 자체는 +${pct(r.etf)}% 올라야 해요. 본주가 흔들림 없이 꾸준히 움직인다고 가정한 최소 기준이라, 변동성이 크면 더 필요해요.`;
  }
  for (const id of ['big', 'sceneBig']) { $(id).textContent = big; $(id).className = `big ${L > 0 ? 'up' : 'down'}`; }
  $('result').hidden = false;
  if (!last || Math.sign(last.L) !== Math.sign(L)) $('move').value = L > 0 ? 10 : -10; // 인버스는 본주가 내려야 회복
  last = { buy, cur, L }; simulate();
  $('sceneSay').replaceChildren(say, Object.assign(document.createElement('span'), { textContent: sub }));
  $('stage').innerHTML = svg;
  $('scene').showModal();

  const rec = { name: $('q').value || '직접 입력', L: $('L').value, buy, cur };
  store('recent', [rec, ...(store('recent') || []).filter((p) => p.name !== rec.name || p.buy !== buy || p.cur !== cur)].slice(0, 5));
  renderRecent();
};
// ---------- 본주가 X% 움직이면 내 손익은? ----------
let last = null;
const signed = (x) => `${x >= 0 ? '+' : '−'}${(Math.abs(x) * 100).toFixed(2)}%`;
function simulate() {
  if (!last) return;
  const x = Number($('move').value) / 100;
  const after = lossAfter(last.buy, last.cur, last.L, x);
  const out = $('simOut');
  if (after === null) { out.textContent = '본주 변화는 −100%보다 커야 해요.'; return; }
  const now = last.cur / last.buy - 1, gap = (after - now) * 100;
  out.replaceChildren(`내 손익 ${signed(now)} → ${signed(after)}`,
    Object.assign(document.createElement('small'), { textContent: `매수가 기준 ${gap >= 0 ? '+' : '−'}${Math.abs(gap).toFixed(2)}%p 변해요. ETF 자체는 ${signed((1 + x) ** last.L - 1)} 움직여요. 꾸준한 경로 기준이에요.` }));
}
$('move').oninput = simulate;

$('close').onclick = () => $('scene').close();
renderRecent();
