// 결과 바텀시트의 개미 장면이에요. 라이브러리 없이 SVG 내장 애니메이션(SMIL)만 써요.
// 순서: 0~0.9초 폭락선 → 0.9초 충격(흔들림·파동·손실 숫자) → 1.1~2.2초 회복선 → 2.2초 본전 깃발.
// 값은 모두 숫자로 계산해서 넣어요. 사용자 입력 문자열은 들어가지 않아요(innerHTML 안전).
const ANT = '#2B2F38', ROBE = '#FFFFFF', EDGE = '#D1D6DD', RED = '#F04452', BLUE = '#3182F6', ACC = '#FF5A3C';
const pct = (x) => (Math.abs(x) * 100).toFixed(1);
const EASE_OUT = 'calcMode="spline" keySplines="0.23 1 0.32 1"';
// 한 번 나타나는 등장(크기 0 → 살짝 크게 → 제자리)
const pop = (begin) =>
  `<animateTransform attributeName="transform" type="scale" values="0;1.25;1" keyTimes="0;.6;1" dur=".45s" begin="${begin}s" fill="freeze" calcMode="spline" keySplines=".2 .8 .3 1;.4 0 .6 1"/>`;
const hidden = (begin) => `<set attributeName="opacity" to="1" begin="${begin}s" fill="freeze"/>`;

// 개미 한 마리. 발 가운데가 (0,0), 키는 약 92.
function ant(x, y, { pose = 'cheer', delay = 0, s = 1, flip = false, speed = 0.55 } = {}) {
  const b = (1.1 + delay).toFixed(2);
  const half = (speed / 2).toFixed(2);
  const arm = (sx, rest, swing, phase) =>
    `<g transform="translate(${sx} -42)"><g transform="rotate(${rest})">
      ${swing ? `<animateTransform attributeName="transform" type="rotate" values="${rest - swing};${rest + swing};${rest - swing}" dur="${speed}s" begin="${(1.1 + delay + phase).toFixed(2)}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>` : ''}
      <path d="M0 0 V-20" stroke="${EDGE}" stroke-width="9" stroke-linecap="round"/><path d="M0 0 V-20" stroke="${ROBE}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="0" cy="-22" r="5" fill="${ANT}"/></g></g>`;
  const calm = pose === 'calm';
  const eyes = calm
    ? `<path d="M-9 -61 q3 3 6 0 M3 -61 q3 3 6 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<path d="M-10 -64 l5 3 l-5 3 M10 -64 l-5 3 l5 3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const mouth = calm
    ? `<path d="M-3 -53 q3 2 6 0" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    : `<path d="M-5 -55 Q0 -54 5 -55 Q5 -48 0 -47.5 Q-5 -48 -5 -55Z" fill="#fff"/>`;
  // 자세별 팔: 응원은 두 팔을 번갈아 흔들고, 밀기는 앞으로 뻗고, 위로는 한 팔로 토닥여요
  const arms =
    pose === 'push' ? arm(-8, 75, 8, 0) + arm(8, 85, 8, speed / 2)
    : calm ? arm(-12, 160, 0, 0) + arm(12, 95, 14, 0)
    : arm(-12, -18, 20, 0) + arm(12, 18, 20, speed / 2);
  const legs = pose === 'push'
    ? `<g><animateTransform attributeName="transform" type="translate" values="0 0;2 -2;0 0" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/><rect x="-9" y="-16" width="6" height="16" rx="3" fill="${ANT}"/></g>
       <g><animateTransform attributeName="transform" type="translate" values="2 -2;0 0;2 -2" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/><rect x="3" y="-16" width="6" height="16" rx="3" fill="${ANT}"/></g>`
    : `<rect x="-9" y="-16" width="6" height="16" rx="3" fill="${ANT}"/><rect x="3" y="-16" width="6" height="16" rx="3" fill="${ANT}"/>`;
  // 몸 전체 움직임: 응원은 찌그러졌다 튀어 오르는 점프, 밀기는 앞으로 기울인 채 들썩, 위로는 숨쉬기
  const motion =
    pose === 'cheer'
      ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -16;0 0;0 0" keyTimes="0;.42;.84;1" dur="${speed}s" begin="${b}s" repeatCount="indefinite" calcMode="spline" keySplines=".2 .8 .3 1;.6 0 .9 .4;0 0 1 1"/>`
      : pose === 'push'
        ? `<animateTransform attributeName="transform" type="translate" values="0 0;3 -1;0 0" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>`
        : `<animateTransform attributeName="transform" type="translate" values="0 0;0 -2;0 0" dur="2.4s" begin="${b}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>`;
  const squash =
    pose === 'cheer'
      ? `<animateTransform attributeName="transform" type="scale" values="1.1 .88;.94 1.08;1 1;1.1 .88" keyTimes="0;.3;.8;1" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>`
      : '';
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"><g transform="rotate(${pose === 'push' ? 16 : 0})"><g>${motion}<g>${squash}
    ${legs}
    <path d="M-13 -44 H13 L18 -14 H-18 Z" fill="${ROBE}" stroke="${EDGE}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M0 -36 l-4 6 M0 -36 l4 7" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/>
    ${arms}
    <path d="M-6 -76 Q-10 -88 -17 -90 M6 -76 Q10 -88 17 -90" stroke="${ANT}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <circle cx="-17" cy="-90" r="2.6" fill="${ANT}"/><circle cx="17" cy="-90" r="2.6" fill="${ANT}"/>
    <circle cx="0" cy="-60" r="17" fill="${ANT}"/>
    <g transform="translate(-16 -69)"><path d="M0 0 q-9 -3 -13 1 q6 1 13 2z M0 2 q-8 3 -11 8 q6 -4 11 -6z" fill="#fff" stroke="${EDGE}" stroke-width=".8">
      <animateTransform attributeName="transform" type="rotate" values="-8;10;-8" dur=".4s" begin="${b}s" repeatCount="indefinite"/></path></g>
    <rect x="-17" y="-72" width="34" height="6" rx="3" fill="#fff"/><path d="M-16 -69 H16" stroke="${ACC}" stroke-width="1.6"/>
    ${eyes}<circle cx="-11" cy="-54" r="2.4" fill="#FF9AA5" opacity=".85"/><circle cx="11" cy="-54" r="2.4" fill="#FF9AA5" opacity=".85"/>${mouth}
  </g></g></g></g>`;
}

const flame = (x, y, begin, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="0">${hidden(begin)}<g>
  <animateTransform attributeName="transform" type="scale" values="1 1;.9 1.18;1.05 .92;1 1" dur=".36s" begin="${begin}s" repeatCount="indefinite"/>
  <path d="M0 0 C-12 -6 -8 -22 0 -36 C3 -24 14 -18 10 -3 C8 0 3 1 0 0Z" fill="#FF7A30"/><path d="M1 -2 C-5 -6 -3 -14 1 -21 C3 -13 8 -10 5 -3Z" fill="#FFD23F"/></g></g>`;

const word = (x, y, t, begin, { color = RED, size = 18, loop = 0 } = {}) => `<g transform="translate(${x} ${y})"><g transform="scale(0)">${pop(begin)}
  ${loop ? `<g><animateTransform attributeName="transform" type="scale" values="1;1.18;1" dur="${loop}s" begin="${begin + 0.45}s" repeatCount="indefinite"/>` : '<g>'}
  <text text-anchor="middle" dominant-baseline="middle" font-size="${size}" font-weight="900" fill="${color}" stroke="#fff" stroke-width="4" paint-order="stroke">${t}</text></g></g></g>`;

const tea = (x, y) => `<g transform="translate(${x} ${y})">
  ${[5, 11].map((sx, i) => `<path d="M${sx} -4 q-3 -4 0 -8 q3 -4 0 -8" stroke="#AAB2BF" stroke-width="1.5" fill="none" opacity="0">
    <animate attributeName="opacity" values="0;.9;0" dur="2s" begin="${1.1 + i * 0.7}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="0 2;0 -6" dur="2s" begin="${1.1 + i * 0.7}s" repeatCount="indefinite"/></path>`).join('')}
  <path d="M0 0 h17 l-2 12 h-13 z" fill="#fff" stroke="${EDGE}" stroke-width="1.5"/><path d="M17 2 q5 0 4 4 q-1 3 -5 3" fill="none" stroke="${EDGE}" stroke-width="1.5"/></g>`;

const heart = (x, y) => `<g transform="translate(${x} ${y})"><g transform="scale(0)">${pop(1.6)}<g>
  <animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="1.8s" begin="2s" repeatCount="indefinite"/>
  <path d="M0 4 C-10 -3 -8 -12 -2 -11 C0 -11 0 -9 0 -8 C0 -9 0 -11 2 -11 C8 -12 10 -3 0 4Z" fill="${RED}" opacity=".85"/></g></g></g>`;

const boulder = (x, y) => `<g transform="translate(${x} ${y})"><g>
  <animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="2.2s" begin="1.1s" repeatCount="indefinite"/>
  <circle r="24" fill="#9AA1AD"/><path d="M-10 -8 l8 4 M5 8 l8 -5 M-3 13 l4 -7 M2 -16 l-3 7" stroke="#6F7682" stroke-width="2.5" stroke-linecap="round"/></g></g>`;

// opts.need: 본전까지 필요한 본주 변화(0~), opts.up: 본주가 올라야 하면 true(인버스면 false)
export function stage(loss, cheer, comfort, { need = 0, up = true } = {}) {
  const recovered = loss <= 0;
  const y0 = 40, yl = y0 + Math.min(Math.max(loss, 0.04), 0.97) * 118, xl = 172, g = 312;
  // 폭락선: 처음엔 잔물결, 끝으로 갈수록 가파르게 꺾여요(모양만 표현, 실제 시세 아님)
  const pts = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9, x = 18 + t * (xl - 18);
    const wig = i && i < 9 ? (i % 2 ? -1 : 1) * 9 * (1 - t * 0.6) : 0;
    const y = recovered ? y0 + 26 - t * 34 + wig * 0.6 : y0 + (yl - y0) * t ** 2.3 + wig;
    return [x, y];
  });
  const [ex, ey] = pts[9];
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `M18 ${y0} L${line.replace(/ /g, ' L')} L${ex.toFixed(1)} 186 L18 186 Z`;
  const needColor = up ? RED : BLUE;
  const rec = `M${xl} ${yl.toFixed(1)} C${xl + 52} ${yl.toFixed(1)} ${xl + 70} ${y0 + 22} ${296} ${y0}`;

  let fig = '';
  if (cheer < 0) fig = ant(132, g, { pose: 'calm', s: 0.92 }) + ant(196, g, { pose: 'calm', s: 0.8, flip: true, delay: 0.3 }) + heart(164, g - 104) + tea(236, g - 12);
  else if (cheer === 0) fig = ant(160, g, { s: 0.95 }) + word(160, g - 108, recovered ? '짝짝짝!' : '짝짝!', 1.2, { loop: 0.55 });
  else if (cheer === 1) fig = ant(132, g) + ant(196, g, { delay: 0.27 }) + word(132, g - 110, '영차', 1.2, { loop: 1.1 }) + word(196, g - 110, '영차', 1.75, { loop: 1.1 });
  else if (cheer === 2)
    fig = flame(62, g, 1.3) + flame(258, g, 1.45) + ant(110, g, { speed: 0.42, s: 0.9 }) + ant(160, g, { speed: 0.42, s: 0.9, delay: 0.14 }) + ant(210, g, { speed: 0.42, s: 0.9, delay: 0.28 })
      + word(160, g - 108, '영차영차!', 1.2, { size: 21, loop: 0.42 });
  else
    fig = flame(36, g, 1.3, 1.15) + ant(110, g, { pose: 'push', speed: 0.5 }) + ant(160, g, { pose: 'push', speed: 0.5, delay: 0.17 }) + ant(206, g, { pose: 'push', speed: 0.5, delay: 0.34 })
      + boulder(262, g - 24) + word(160, g - 112, '다 같이 영차!', 1.2, { size: 21, loop: 0.5 });
  if (cheer >= 0 && comfort >= 1 && cheer < 3) fig += tea(cheer === 2 ? 278 : 268, g - 12);

  return `<svg viewBox="0 0 320 ${g + 6}" role="img" aria-label="${recovered ? '가격선이 매수가 위로 올라와 본전 깃발에 닿았어요' : `가격이 매수가에서 ${pct(loss)}% 떨어졌고, 본주가 ${pct(need)}% ${up ? '오르면' : '내리면'} 본전 깃발에 닿아요`}">
  <defs>
    <linearGradient id="crashFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BLUE}" stop-opacity=".22"/><stop offset="1" stop-color="${BLUE}" stop-opacity="0"/></linearGradient>
  </defs>
  <g>
    <animateTransform attributeName="transform" type="translate" values="0 0;-5 2;5 -2;-3 1;2 0;0 0" dur=".36s" begin=".9s" fill="freeze"/>
    <path d="M18 ${y0} H300" stroke="#C9CED6" stroke-width="1.5" stroke-dasharray="4 4"/>
    <text x="18" y="${y0 - 9}" font-size="11" fill="#6B7684">내 매수가</text>
    <path d="${area}" fill="url(#crashFill)" opacity="0"><animate attributeName="opacity" values="0;1" dur=".5s" begin=".7s" fill="freeze"/></path>
    <polyline points="${line}" fill="none" stroke="${BLUE}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
      <animate attributeName="stroke-dashoffset" values="1;0" dur=".9s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".55 0 .9 .4"/></polyline>
    ${recovered ? '' : `
    <circle cx="${xl}" cy="${yl.toFixed(1)}" r="6" fill="none" stroke="${BLUE}" stroke-width="2" opacity="0">
      <animate attributeName="r" values="6;26" dur=".7s" begin=".9s;1.6s" ${EASE_OUT} keyTimes="0;1"/>
      <animate attributeName="opacity" values=".7;0" dur=".7s" begin=".9s;1.6s"/></circle>
    <path d="${rec}" fill="none" stroke="${needColor}" stroke-width="12" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;.14" dur=".6s" begin="1.6s" fill="freeze"/></path>
    <path d="${rec}" fill="none" stroke="${needColor}" stroke-width="4" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
      <animate attributeName="stroke-dashoffset" values="1;0" dur="1.1s" begin="1.1s" fill="freeze" ${EASE_OUT} keyTimes="0;1"/></path>
    ${word(xl - 30, yl + 16, `−${pct(loss)}%`, 0.9, { color: BLUE, size: 17 })}
    <g transform="translate(${xl} ${yl.toFixed(1)})" opacity="0">${hidden(0.9)}<animate attributeName="opacity" values="1;0" dur=".5s" begin="1.15s" fill="freeze"/>
      <g transform="scale(.4)"><animateTransform attributeName="transform" type="scale" values=".4;1.15" dur=".45s" begin=".9s" fill="freeze" ${EASE_OUT} keyTimes="0;1"/>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0 -12 V-21" transform="rotate(${a})" stroke="${BLUE}" stroke-width="3" stroke-linecap="round"/>`).join('')}</g></g>
    ${word(234, (y0 + yl) / 2 - 4, `${up ? '+' : '−'}${pct(need)}%`, 1.7, { color: needColor, size: 24 })}`}
    <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5.5" fill="${BLUE}" stroke="#fff" stroke-width="2" opacity="0">${hidden(0.85)}</circle>
    <g transform="translate(296 ${y0})"><g transform="scale(0)">${pop(recovered ? 0.9 : 2.15)}
      <path d="M0 4 V-30" stroke="${ANT}" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M1 -30 C-8 -33 -14 -26 -26 -29 V-13 C-14 -10 -8 -17 1 -14 Z" fill="#F2B33D">
        <animate attributeName="d" values="M1 -30 C-8 -33 -14 -26 -26 -29 V-13 C-14 -10 -8 -17 1 -14 Z;M1 -30 C-8 -26 -14 -33 -26 -28 V-12 C-14 -17 -8 -10 1 -14 Z;M1 -30 C-8 -33 -14 -26 -26 -29 V-13 C-14 -10 -8 -17 1 -14 Z" dur=".9s" begin="2.4s" repeatCount="indefinite"/></path>
      <text x="-12.5" y="-18" font-size="9" font-weight="800" text-anchor="middle" fill="${ANT}">본전</text></g></g>
  </g>
  <path d="M0 ${g} H320" stroke="#E5E8EB" stroke-width="2"/>
  ${fig}
</svg>`;
}
