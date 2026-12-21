// 결과 바텀시트의 개미 장면이에요. 라이브러리 없이 SVG 내장 애니메이션(SMIL)만 써요.
// 차트 순서: 0~0.9초 폭락선 → 0.9초 충격(흔들림·파동·손실 숫자) → 1.1초부터 회복선 → 본전 깃발.
// 분위기는 손실 크기를 따라가요: 30% 미만 신남 → 60% 미만 버팀 → 85% 미만 우울 → 그 이상 주저앉음.
// 값은 모두 숫자로 계산해서 넣어요. 사용자 입력 문자열은 들어가지 않아요(innerHTML 안전).
const ANT = '#2B2F38', ROBE = '#FFFFFF', EDGE = '#D1D6DD', RED = '#F04452', BLUE = '#3182F6', ACC = '#FF5A3C', GREY = '#8B95A1', TEAR = '#7CC4FF';
const pct = (x) => (Math.abs(x) * 100).toFixed(1);
const EASE_OUT = 'calcMode="spline" keySplines="0.23 1 0.32 1"';
const pop = (begin) =>
  `<animateTransform attributeName="transform" type="scale" values="0;1.25;1" keyTimes="0;.6;1" dur=".45s" begin="${begin}s" fill="freeze" calcMode="spline" keySplines=".2 .8 .3 1;.4 0 .6 1"/>`;
const hidden = (begin) => `<set attributeName="opacity" to="1" begin="${begin}s" fill="freeze"/>`;

export function mood(loss) {
  return loss < 0.3 ? 'happy' : loss < 0.6 ? 'strain' : loss < 0.85 ? 'gloomy' : 'down';
}

// 얼굴: happy 웃는 눈, fight 결연한 눈썹, worry 처진 눈썹·땀, sad 처진 눈썹·눈물
function face(f, b) {
  const pupils = (dy) => `<ellipse cx="-6" cy="-60" rx="3" ry="3.4" fill="#fff"/><ellipse cx="6" cy="-60" rx="3" ry="3.4" fill="#fff"/><circle cx="-6" cy="${-60 + dy}" r="1.7" fill="${ANT}"/><circle cx="6" cy="${-60 + dy}" r="1.7" fill="${ANT}"/>`;
  if (f === 'happy')
    return `<path d="M-10 -59 q4 -5 8 0 M2 -59 q4 -5 8 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M-5 -53 Q0 -52 5 -53 Q5 -46 0 -45.5 Q-5 -46 -5 -53Z" fill="#fff"/>`;
  if (f === 'fight')
    return `${pupils(0)}<path d="M-11 -68 L-3 -65 M11 -68 L3 -65" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      <path d="M-4 -50 H4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
  const sweat = `<path d="M18 -72 q3 5 0 7 q-3 -2 0 -7z" fill="${TEAR}" opacity="0"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.2;.7;1" dur="1.6s" begin="${b}s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;1 8" dur="1.6s" begin="${b}s" repeatCount="indefinite"/></path>`;
  const brows = `<path d="M-11 -65 L-3 -68 M11 -65 L3 -68" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
  if (f === 'worry')
    return `${pupils(1.2)}${brows}<path d="M-5 -50 q2.5 -2 5 0 q2.5 2 5 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>${sweat}`;
  // sad: 눈물 두 줄기가 번갈아 흘러요
  const tear = (x, d) => `<path d="M${x} -56 q2.4 4 0 6 q-2.4 -2 0 -6z" fill="${TEAR}" opacity="0">
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.75;1" dur="1.4s" begin="${b + d}s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;0 14" dur="1.4s" begin="${b + d}s" repeatCount="indefinite"/></path>`;
  return `${pupils(1.6)}<path d="M-12 -64 L-3 -68.5 M12 -64 L3 -68.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    <path d="M-5 -48 q5 -5 10 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>${tear(-7, 0)}${tear(7, 0.7)}`;
}

// 개미 한 마리. 발 가운데가 (0,0), 키는 약 92.
// pose: cheer 만세 점프 · push 바위 밀기 · slump 어깨 처짐 · pat 토닥이기 · sit 무릎 안고 앉기 · umbrella 우산 씌워 주기
function ant(x, y, { pose = 'cheer', face: f = 'happy', delay = 0, s = 1, flip = false, speed = 0.55 } = {}) {
  const t0 = 1.1 + delay, b = t0.toFixed(2);
  const arm = (sx, rest, swing, phase, dur = speed) =>
    `<g transform="translate(${sx} -42)"><g transform="rotate(${rest})">
      ${swing ? `<animateTransform attributeName="transform" type="rotate" values="${rest - swing};${rest + swing};${rest - swing}" dur="${dur}s" begin="${(t0 + phase).toFixed(2)}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>` : ''}
      <path d="M0 0 V-20" stroke="${EDGE}" stroke-width="9" stroke-linecap="round"/><path d="M0 0 V-20" stroke="${ROBE}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="0" cy="-22" r="5" fill="${ANT}"/></g></g>`;
  const arms = {
    cheer: arm(-12, -18, 20, 0) + arm(12, 18, 20, speed / 2),
    push: arm(-8, 75, 8, 0) + arm(8, 85, 8, speed / 2),
    slump: arm(-12, 192, 0, 0) + arm(12, 168, 0, 0),
    pat: arm(-12, 192, 0, 0) + arm(12, 100, 14, 0, 0.9),
    sit: arm(-11, 128, 0, 0) + arm(11, 118, 0, 0),
    umbrella: arm(-12, 192, 0, 0) + arm(12, 12, 0, 0),
  }[pose];
  const legs = pose === 'sit'
    ? `<ellipse cx="17" cy="-15" rx="7" ry="4" fill="${ANT}"/><ellipse cx="-12" cy="-15" rx="6" ry="4" fill="${ANT}"/>`
    : pose === 'push'
      ? `<g><animateTransform attributeName="transform" type="translate" values="0 0;2 -2;0 0" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/><rect x="-9" y="-16" width="6" height="16" rx="3" fill="${ANT}"/></g>
         <g><animateTransform attributeName="transform" type="translate" values="2 -2;0 0;2 -2" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/><rect x="3" y="-16" width="6" height="16" rx="3" fill="${ANT}"/></g>`
      : `<rect x="-9" y="-16" width="6" height="16" rx="3" fill="${ANT}"/><rect x="3" y="-16" width="6" height="16" rx="3" fill="${ANT}"/>`;
  // 몸 전체 움직임: 응원은 찌그러졌다 튀어 오르고, 밀기는 들썩이고, 우울은 느리게 숨만 쉬어요
  const sway = (amp, dur) =>
    `<animateTransform attributeName="transform" type="translate" values="0 0;0 ${amp};0 0" dur="${dur}s" begin="${b}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>`;
  const motion =
    pose === 'cheer'
      ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -16;0 0;0 0" keyTimes="0;.42;.84;1" dur="${speed}s" begin="${b}s" repeatCount="indefinite" calcMode="spline" keySplines=".2 .8 .3 1;.6 0 .9 .4;0 0 1 1"/>`
      : pose === 'push'
        ? `<animateTransform attributeName="transform" type="translate" values="0 0;3 -1;0 0" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>`
        : sway(pose === 'sit' ? 1.5 : 2, pose === 'sit' ? 3.2 : 2.6);
  const squash = pose === 'cheer'
    ? `<animateTransform attributeName="transform" type="scale" values="1.1 .88;.94 1.08;1 1;1.1 .88" keyTimes="0;.3;.8;1" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>`
    : '';
  const lean = pose === 'push' ? 16 : 0;
  const sitDrop = pose === 'sit' ? 'translate(0 14)' : '';
  // 우울한 자세는 고개를 숙여요
  const headTilt = pose === 'slump' || pose === 'sit' ? 'translate(0 5) rotate(-6 0 -60)' : pose === 'pat' || pose === 'umbrella' ? 'rotate(8 0 -60)' : '';
  const flutter = f === 'happy' || f === 'fight';
  const umbrella = pose === 'umbrella'
    ? `<g transform="translate(16 -62)"><path d="M0 2 V-46" stroke="${ANT}" stroke-width="2.5" stroke-linecap="round"/>
       <path d="M-30 -44 Q8 -84 46 -44 Q37 -49 27 -44 Q17 -49 8 -44 Q-1 -49 -11 -44 Q-21 -49 -30 -44Z" fill="${BLUE}" opacity=".9"/></g>`
    : '';
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"><g transform="rotate(${lean}) ${sitDrop}"><g>${motion}<g>${squash}
    ${legs}
    <path d="M-13 -44 H13 L18 -14 H-18 Z" fill="${ROBE}" stroke="${EDGE}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M0 -36 l-4 6 M0 -36 l4 7" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/>
    ${pose === 'sit' ? `<path d="M-4 -34 Q22 -38 24 -20 L22 -14 H-16 Z" fill="${ROBE}" stroke="${EDGE}" stroke-width="1.5" stroke-linejoin="round"/>` : ''}
    ${umbrella}${arms}
    <g transform="${headTilt}">
      <path d="M-6 -76 Q-10 -88 -17 -90 M6 -76 Q10 -88 17 -90" stroke="${ANT}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <circle cx="-17" cy="-90" r="2.6" fill="${ANT}"/><circle cx="17" cy="-90" r="2.6" fill="${ANT}"/>
      <circle cx="0" cy="-60" r="17" fill="${ANT}"/>
      <g transform="translate(-16 -69)"><path d="M0 0 q-9 ${flutter ? -3 : 4} -13 ${flutter ? 1 : 9} q6 0 13 2z M0 2 q-8 3 -11 ${flutter ? 8 : 12} q6 -4 11 -6z" fill="#fff" stroke="${EDGE}" stroke-width=".8">
        ${flutter ? `<animateTransform attributeName="transform" type="rotate" values="-8;10;-8" dur=".4s" begin="${b}s" repeatCount="indefinite"/>` : ''}</path></g>
      <rect x="-17" y="-72" width="34" height="6" rx="3" fill="#fff"/><path d="M-16 -69 H16" stroke="${ACC}" stroke-width="1.6"/>
      ${f === 'happy' || f === 'fight' ? `<circle cx="-11" cy="-53" r="2.4" fill="#FF9AA5" opacity=".85"/><circle cx="11" cy="-53" r="2.4" fill="#FF9AA5" opacity=".85"/>` : ''}
      ${face(f, t0)}
    </g>
  </g></g></g></g>`;
}

const flame = (x, y, begin, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="0">${hidden(begin)}<g>
  <animateTransform attributeName="transform" type="scale" values="1 1;.9 1.18;1.05 .92;1 1" dur=".36s" begin="${begin}s" repeatCount="indefinite"/>
  <path d="M0 0 C-12 -6 -8 -22 0 -36 C3 -24 14 -18 10 -3 C8 0 3 1 0 0Z" fill="#FF7A30"/><path d="M1 -2 C-5 -6 -3 -14 1 -21 C3 -13 8 -10 5 -3Z" fill="#FFD23F"/></g></g>`;

const word = (x, y, t, begin, { color = RED, size = 18, loop = 0, anchor = 'middle' } = {}) => `<g transform="translate(${x} ${y})"><g transform="scale(0)">${pop(begin)}
  <g>${loop ? `<animateTransform attributeName="transform" type="scale" values="1;1.18;1" dur="${loop}s" begin="${begin + 0.45}s" repeatCount="indefinite"/>` : ''}
  <text text-anchor="${anchor}" dominant-baseline="middle" font-size="${size}" font-weight="900" fill="${color}" stroke="#fff" stroke-width="4" paint-order="stroke">${t}</text></g></g></g>`;

const tea = (x, y) => `<g transform="translate(${x} ${y})">
  ${[5, 11].map((sx, i) => `<path d="M${sx} -4 q-3 -4 0 -8 q3 -4 0 -8" stroke="#AAB2BF" stroke-width="1.5" fill="none" opacity="0">
    <animate attributeName="opacity" values="0;.9;0" dur="2s" begin="${1.1 + i * 0.7}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="0 2;0 -6" dur="2s" begin="${1.1 + i * 0.7}s" repeatCount="indefinite"/></path>`).join('')}
  <path d="M0 0 h17 l-2 12 h-13 z" fill="#fff" stroke="${EDGE}" stroke-width="1.5"/><path d="M17 2 q5 0 4 4 q-1 3 -5 3" fill="none" stroke="${EDGE}" stroke-width="1.5"/></g>`;

const heart = (x, y, begin) => `<g transform="translate(${x} ${y})"><g transform="scale(0)">${pop(begin)}<g>
  <animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="1.8s" begin="${begin + 0.5}s" repeatCount="indefinite"/>
  <path d="M0 4 C-10 -3 -8 -12 -2 -11 C0 -11 0 -9 0 -8 C0 -9 0 -11 2 -11 C8 -12 10 -3 0 4Z" fill="${RED}" opacity=".85"/></g></g></g>`;

const boulder = (x, y) => `<g transform="translate(${x} ${y})"><g>
  <animateTransform attributeName="transform" type="rotate" values="0;-14;0" dur="1.1s" begin="1.1s" repeatCount="indefinite"/>
  <circle r="24" fill="#9AA1AD"/><path d="M-10 -8 l8 4 M5 8 l8 -5 M-3 13 l4 -7 M2 -16 l-3 7" stroke="#6F7682" stroke-width="2.5" stroke-linecap="round"/></g></g>`;

// 비구름: heavy면 더 어둡고 빗방울이 많아요
function rain(cx, top, heavy) {
  const drops = Array.from({ length: heavy ? 12 : 6 }, (_, i) => {
    const x = cx - 70 + ((i * 47) % 140), d = ((i * 0.37) % 1).toFixed(2);
    return `<path d="M${x} ${top + 18} l-2 8" stroke="${heavy ? '#8B95A1' : '#B0B8C1'}" stroke-width="2" stroke-linecap="round" opacity="0">
      <animate attributeName="opacity" values="0;.9;0" dur=".9s" begin="${(1.2 + Number(d)).toFixed(2)}s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;-6 ${heavy ? 70 : 60}" dur=".9s" begin="${(1.2 + Number(d)).toFixed(2)}s" repeatCount="indefinite"/></path>`;
  }).join('');
  const c = heavy ? '#8B95A1' : '#C5CBD3';
  return `<g opacity="0"><animate attributeName="opacity" values="0;1" dur=".8s" begin="1s" fill="freeze"/>
    <g><animateTransform attributeName="transform" type="translate" values="-4 0;4 0;-4 0" dur="6s" begin="1s" repeatCount="indefinite"/>
    <g fill="${c}"><circle cx="${cx - 30}" cy="${top + 6}" r="15"/><circle cx="${cx}" cy="${top - 2}" r="20"/><circle cx="${cx + 30}" cy="${top + 6}" r="15"/><rect x="${cx - 44}" y="${top + 4}" width="88" height="16" rx="8"/></g></g>
    ${drops}</g>`;
}

const fmt = (n) => new Intl.NumberFormat('ko-KR', { maximumFractionDigits: n >= 100 ? 0 : 2 }).format(n);

// opts: need 본전까지 필요한 본주 변화(0~), up 본주가 올라야 하면 true, buy·cur 실제 가격, L 배수
// 차트는 실제 숫자로 그려요: 세로축은 가격 비율 그대로, 오른쪽 회복선은 ETF = 지금가 × (1 + 본주 변화)^배수 공식이에요.
// shortcut: 왼쪽 하락 구간의 작은 출렁임만 모양이에요(과거 시세가 없어서). 시세 계약이 되면 실제 가격 기록으로 바꿔요.
export function stage(loss, cheer, comfort, { need = 0, up = true, buy = 100, cur = 100 * (1 - loss), L = up ? 2 : -2 } = {}) {
  const recovered = cur >= buy;
  const m = recovered ? 'happy' : mood(loss);
  const sad = m === 'gloomy' || m === 'down';
  const g = sad ? 410 : 372;
  const X0 = 18, XM = 92, X1 = 296, TOP = 48, BOT = 168;
  const hi = Math.max(buy, cur) * 1.04;
  const yOf = (pr) => TOP + ((hi - pr) / hi) * (BOT - TOP); // 세로축은 0원부터라 하락 높이가 실제 비율 그대로예요
  const yb = yOf(buy), yc = yOf(cur);
  const drop = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6, wig = i && i < 6 ? (i % 2 ? -1 : 1) * 3.5 : 0;
    return [X0 + t * (XM - X0), yb + (yc - yb) * t ** 1.5 + wig];
  });
  const dropPts = drop.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const sign = up ? 1 : -1;
  // 회복선: 본주가 0 → need 만큼 움직일 때의 실제 ETF 가격
  const rec = Array.from({ length: 31 }, (_, i) => {
    const t = i / 30, pr = cur * (1 + need * t) ** L; // need는 인버스면 음수예요
    return `${(XM + t * (X1 - XM)).toFixed(1)},${yOf(pr).toFixed(1)}`;
  }).join(' ');
  const needColor = up ? RED : BLUE;
  const recDur = { happy: 1.1, strain: 1.4, gloomy: 2, down: 2.6 }[m];
  const recOpacity = { happy: 1, strain: 0.9, gloomy: 0.65, down: 0.45 }[m];
  const flagAt = recovered ? 0.9 : 1.1 + recDur;
  const sp = (x) => `${sign > 0 ? '+' : '−'}${pct(x)}%`;
  // 본주 ±10% 지점 표시(본전까지 15%보다 멀 때만)
  const tickPr = cur * (1 + sign * 0.1) ** L, tickX = XM + (0.1 / (Math.abs(need) || 1)) * (X1 - XM);
  const tickMark = !recovered && Math.abs(need) > 0.15
    ? `<g opacity="0">${hidden(1.1 + recDur)}
        <circle cx="${tickX.toFixed(1)}" cy="${yOf(tickPr).toFixed(1)}" r="4" fill="#fff" stroke="${needColor}" stroke-width="2"/>
        <circle cx="${XM + 4}" cy="${BOT + 55}" r="4" fill="#fff" stroke="${needColor}" stroke-width="2"/>
        <text x="${XM + 13}" y="${BOT + 59}" font-size="11" fill="#4E5968">본주 ${sp(0.1)}면 내 손익 ${(tickPr / buy - 1 >= 0 ? '+' : '−') + pct(tickPr / buy - 1)}%</text></g>`
    : '';

  let fig = '';
  if (m === 'happy') {
    fig = cheer <= 0
      ? ant(160, g, { s: 0.95 }) + word(160, g - 108, recovered ? '짝짝짝!' : '짝짝!', 1.2, { loop: 0.55 })
      : ant(132, g) + ant(196, g, { delay: 0.27 }) + word(132, g - 110, '영차', 1.2, { loop: 1.1 }) + word(196, g - 110, '영차', 1.75, { loop: 1.1 });
  } else if (m === 'strain') {
    fig = ant(118, g, { pose: 'push', face: 'fight', speed: 0.7 }) + ant(170, g, { pose: 'push', face: 'worry', speed: 0.7, delay: 0.2 })
      + boulder(226, g - 24) + word(150, g - 112, '영차…', 1.3, { color: '#4E5968', size: 17, loop: 1.4 }) + tea(276, g - 12);
  } else if (m === 'gloomy') {
    fig = rain(164, g - 150, false) + ant(140, g, { pose: 'slump', face: 'worry', s: 0.95 }) + ant(192, g, { pose: 'pat', face: 'worry', s: 0.88, flip: true, delay: 0.3 })
      + word(166, g - 122, '끙…', 1.5, { color: GREY, size: 16 }) + tea(236, g - 12);
  } else {
    fig = rain(166, g - 150, true) + ant(142, g, { pose: 'umbrella', face: 'worry', s: 0.9 }) + ant(178, g, { pose: 'sit', face: 'sad', s: 0.9 })
      + heart(212, g - 96, 3.6);
  }
  if (m === 'happy' && cheer >= 2) fig = flame(70, g, 1.3) + flame(250, g, 1.45) + fig;

  return `<svg viewBox="0 0 320 ${g + 6}" role="img" aria-label="${recovered ? `매수가 ${fmt(buy)}보다 지금 가격 ${fmt(cur)}이 높아요` : `매수가 ${fmt(buy)}에서 ${fmt(cur)}로 ${pct(loss)}% 떨어졌고, 본주가 ${pct(need)}% ${up ? '오르면' : '내리면'} 본전이에요`}">
  ${sad ? `<rect x="0" y="240" width="320" height="${g - 240}" fill="${m === 'down' ? '#E5E8EB' : '#F2F4F6'}" opacity="0"><animate attributeName="opacity" values="0;1" dur="1s" begin="1s" fill="freeze"/></rect>` : ''}
  <g>
    <animateTransform attributeName="transform" type="translate" values="0 0;-4 2;4 -2;-2 1;0 0" dur=".32s" begin=".7s" fill="freeze"/>
    <path d="M${X0} ${yb.toFixed(1)} H${X1}" stroke="#C9CED6" stroke-width="1.5" stroke-dasharray="4 4"/>
    <text x="${X0}" y="${(yb - 8).toFixed(1)}" font-size="11" fill="#6B7684">매수가 ${fmt(buy)}</text>
    <polyline points="${dropPts}" fill="none" stroke="${recovered ? RED : BLUE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
      <animate attributeName="stroke-dashoffset" values="1;0" dur=".7s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".55 0 .9 .4"/></polyline>
    <circle cx="${XM}" cy="${yc.toFixed(1)}" r="5" fill="${recovered ? RED : BLUE}" stroke="#fff" stroke-width="2" opacity="0">${hidden(0.68)}</circle>
    ${recovered ? '' : `
    <circle cx="${XM}" cy="${yc.toFixed(1)}" r="5" fill="none" stroke="${BLUE}" stroke-width="2" opacity="0">
      <animate attributeName="r" values="5;20" dur=".6s" begin=".7s" ${EASE_OUT} keyTimes="0;1"/>
      <animate attributeName="opacity" values=".7;0" dur=".6s" begin=".7s"/></circle>
    ${word(XM, Math.min(yc + 20, BOT + 8), `지금 ${fmt(cur)} · −${pct(loss)}%`, 0.7, { color: BLUE, size: 13 })}
    <g opacity="${recOpacity}">
      <polyline points="${rec}" fill="none" stroke="${needColor}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0"><animate attributeName="opacity" values="0;.12" dur=".6s" begin="${1.1 + recDur / 2}s" fill="freeze"/></polyline>
      <polyline points="${rec}" fill="none" stroke="${needColor}" stroke-width="${sad ? 2.5 : 3.5}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
        <animate attributeName="stroke-dashoffset" values="1;0" dur="${recDur}s" begin="1.1s" fill="freeze" ${EASE_OUT} keyTimes="0;1"/></polyline>
    </g>
    ${tickMark}
    ${word(X1 - 32, yb - 16, `본주 ${sp(need)}면 본전`, 1.1 + recDur * 0.6, { color: needColor, size: 16, anchor: 'end' })}
    <g font-size="10" fill="#8B95A1" opacity="0">${hidden(1.1)}
      <path d="M${XM} ${BOT + 24} H${X1}" stroke="#E5E8EB" stroke-width="1.5"/>
      ${[0, 0.5, 1].map((t) => `<path d="M${(XM + t * (X1 - XM)).toFixed(1)} ${BOT + 21} v6" stroke="#C9CED6" stroke-width="1.5"/><text x="${(XM + t * (X1 - XM)).toFixed(1)}" y="${BOT + 38}" text-anchor="${t === 1 ? 'end' : t ? 'middle' : 'start'}">${t ? sp(need * t) : '본주 0%'}</text>`).join('')}
    </g>`}
    <g transform="translate(${X1} ${yb.toFixed(1)})"><g transform="scale(0)">${pop(flagAt)}
      <path d="M0 4 V-30" stroke="${ANT}" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M1 -30 C-8 -33 -14 -26 -26 -29 V-13 C-14 -10 -8 -17 1 -14 Z" fill="#F2B33D">
        ${sad ? '' : `<animate attributeName="d" values="M1 -30 C-8 -33 -14 -26 -26 -29 V-13 C-14 -10 -8 -17 1 -14 Z;M1 -30 C-8 -26 -14 -33 -26 -28 V-12 C-14 -17 -8 -10 1 -14 Z;M1 -30 C-8 -33 -14 -26 -26 -29 V-13 C-14 -10 -8 -17 1 -14 Z" dur=".9s" begin="${flagAt + 0.3}s" repeatCount="indefinite"/>`}</path>
      <text x="-12.5" y="-18" font-size="9" font-weight="800" text-anchor="middle" fill="${ANT}">본전</text></g></g>
  </g>
  <path d="M0 ${g} H320" stroke="#E5E8EB" stroke-width="2"/>
  ${fig}
</svg>`;
}
