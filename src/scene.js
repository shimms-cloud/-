// 결과 바텀시트의 개미 장면이에요. 라이브러리 없이 SVG 내장 애니메이션(SMIL)만 써요.
// 차트 순서: 0~0.9초 폭락선 → 0.9초 충격(흔들림·파동·손실 숫자) → 1.1초부터 회복선 → 본전 깃발.
// 분위기는 손실 크기를 따라가요: 30% 미만 신남 → 60% 미만 버팀 → 85% 미만 우울 → 그 이상 주저앉음.
// 값은 모두 숫자로 계산해서 넣어요. 사용자 입력 문자열은 들어가지 않아요(innerHTML 안전).
const BLACK = '#35313D', SEAM = '#9FB0C8', INK = '#2B2F38', EDGE = '#D1D6DD', RED = '#F04452', BLUE = '#3182F6', ACC = '#FF5A3C', GREY = '#8B95A1', TEAR = '#7CC4FF';
export const pct = (x, d = 1) => (Math.abs(x) * 100).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const EASE_OUT = 'calcMode="spline" keySplines="0.23 1 0.32 1"';
const pop = (begin) =>
  `<animateTransform attributeName="transform" type="scale" values="0;1.25;1" keyTimes="0;.6;1" dur=".45s" begin="${begin}s" fill="freeze" calcMode="spline" keySplines=".2 .8 .3 1;.4 0 .6 1"/>`;
const hidden = (begin) => `<set attributeName="opacity" to="1" begin="${begin}s" fill="freeze"/>`;

export function mood(loss) {
  return loss < 0.3 ? 'happy' : loss < 0.6 ? 'strain' : loss < 0.85 ? 'gloomy' : 'down';
}

const both = (f) => f(-1) + f(1);
const limb = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const oval = (x, y, rx, ry, c, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" ${more}/>`;

// 얼굴. 안전모 개미는 밝은 얼굴에 짙은 눈, 직장인 개미는 까만 얼굴에 큰 흰 눈이에요.
// happy 활짝 · fight 질끈 감고 끄응 · worry 걱정·땀 · sad 눈물 · plead 눈물 그렁그렁하게 올려다보기(멈춘 그림용)
function face(office, f, b) {
  const ink = office ? '#fff' : '#40230F', y = office ? -54 : -50;
  const blink = (inner) => `<g transform="translate(0 ${y})"><g>
    <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 .1;1 1" keyTimes="0;.93;.965;1" dur="${(3 + (b % 1) * 1.4).toFixed(2)}s" begin="${b}s" repeatCount="indefinite"/>
    <g transform="translate(0 ${-y})">${inner}</g></g></g>`;
  const falling = (d, to, dur, begin) => `<path d="${d}" fill="${TEAR}" opacity="0">
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.75;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="0 0;${to}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></path>`;
  const sweat = falling('M25 -68 q4 6 0 9 q-4 -3 0 -9z', '1 8', 1.6, b);
  const tears = falling('M-14 -46 q4 6 0 9 q-4 -3 0 -9z', '0 13', 1.4, b) + falling('M14 -46 q4 6 0 9 q-4 -3 0 -9z', '0 13', 1.4, b + 0.7);
  const cheeks = both((o) => (office ? oval(22 * o, -43, 4.2, 2.8, '#FF8C98', 'opacity=".9"') : oval(19 * o, -42.5, 4.6, 3, '#FF8A75', 'opacity=".8"')));
  const low = f === 'worry' || f === 'sad';
  if (f === 'fight')
    return cheeks + both((o) => limb(`M${16 * o} ${y - 5} L${7 * o} ${y} L${16 * o} ${y + 5}`, ink, 3.4)) + limb(`M-6 ${y + 12} q3 -4 6 0 q3 4 6 0`, ink, 2.8);
  if (f === 'plead')
    return cheeks + both((o) => {
      const [x, rx, ry] = office ? [11.5, 10.5, 12] : [12, 8.2, 9.4];
      return oval(x * o, y, rx, ry, office ? '#fff' : ink) + (office ? oval(x * o, y - 1.6, 8, 9, '#1D1A24') : '')
        + oval(x * o - 2.4, y - 5, 3.3, 3.6, '#fff') + oval(x * o + 3, y - 0.5, 1.6, 1.8, '#fff')
        + `<path d="M${x * o - rx * 0.86} ${y + ry * 0.5} Q${x * o} ${y + ry * 0.12} ${x * o + rx * 0.86} ${y + ry * 0.5} Q${x * o} ${y + ry * 1.5} ${x * o - rx * 0.86} ${y + ry * 0.5}Z" fill="${TEAR}"/>`
        + `<path d="M${(x + rx * 0.62) * o} ${y + ry * 0.7} q4.6 7 0 10.5 q-4.6 -3.5 0 -10.5z" fill="${TEAR}"/>`
        + (office ? '' : limb(`M${19 * o} ${y - 9.5} L${8 * o} ${y - 13.5}`, ink, 2.6));
    }) + limb(`M-5.5 ${office ? -38 : -38.5} q2.75 -4.5 5.5 0 q2.75 4.5 5.5 0`, ink, 2.6);
  const eyes = office
    // 눈꺼풀이 바깥쪽으로 처지면 걱정스러운 눈이 돼요
    ? both((o) => oval(10.5 * o, y, 10, 11.5, '#fff') + oval(8.2 * o, y + (low ? 3.3 : 1.5), 4.8, 5.8, '#1D1A24') + oval(8.2 * o + 1.7, y + (low ? 1 : -0.8), 1.8, 1.8, '#fff')
      + (low ? `<path d="M${22 * o} ${y + 1} L${0.4 * o} ${y - 9} V${y - 14} H${22 * o}Z" fill="${BLACK}"/>` : ''))
    : both((o) => oval(11.5 * o, y + (low ? 1 : 0), 4.4, 5.2, ink) + oval(11.5 * o + 1.4, y - 1.9 + (low ? 1 : 0), 1.6, 1.6, '#fff'))
      + (low ? both((o) => limb(`M${16.5 * o} ${y - 6} L${8.5 * o} ${y - 9.5}`, ink, 2.4)) : '');
  const mouth = low
    ? limb(office ? 'M-5 -37 q5 -4.5 10 0' : 'M-4.5 -38 q4.5 -4.5 9 0', ink, 2.8)
    : office
      ? '<path d="M-6.5 -40.5 Q0 -39 6.5 -40.5 Q6 -33 0 -33 Q-6 -33 -6.5 -40.5Z" fill="#FF7A8A"/>'
      : `<path d="M-6.5 -45.5 Q0 -44 6.5 -45.5 Q6 -36 0 -36 Q-6 -36 -6.5 -45.5Z" fill="${ink}"/><path d="M-3.8 -38.6 Q0 -41.4 3.8 -38.6 Q2 -36.6 0 -36.6 Q-2 -36.6 -3.8 -38.6Z" fill="#FF7A6E"/>`;
  return cheeks + blink(eyes) + mouth + (f === 'worry' ? sweat : f === 'sad' ? tears : '');
}

// 개미 한 마리. 발 가운데가 (0,0), 치켜든 손까지 TALL. 큰 머리에 짧은 몸이라 작은 크기에서도 표정이 보여요.
// office 가 아니면 안전모 일개미, office 면 직장인 개미(신나면 넥타이를 머리에 두르고, 힘들면 목에 늘어뜨려요)
// pose: lift 머리 위로 선 받쳐 들기 · cheer 만세 점프 · slump 어깨 처짐 · pat 토닥이기 · sit 무릎 안고 앉기 · umbrella 우산 씌워 주기 · pray 무릎 꿇고 두 손 모으기
const TALL = 88;
function ant(x, y, { office = false, pose = 'cheer', face: f = 'happy', delay = 0, s = 1, flip = false, speed = 0.55 } = {}) {
  const t0 = 1.1 + delay, b = t0.toFixed(2);
  const raised = pose === 'cheer' || pose === 'lift', low = pose === 'sit' || pose === 'slump';
  const skin = office ? BLACK : '#E0A066', dark = office ? BLACK : '#A9693A';
  const loop = (type, values, dur, more = '') => `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${dur}s" begin="${b}s" repeatCount="indefinite" ${more}/>`;
  const EASE = 'calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"';
  // 팔: 어깨(±12, -29)를 축으로 흔들려요. [모양, 손 위치, 흔들림 각도]
  const arm = (o, [d, hx, hy, swing, ry = 5.2]) => `<g transform="translate(${12 * o} -29) scale(${o} 1)"><g>
      ${swing ? loop('rotate', `${-swing};${swing};${-swing}`, pose === 'pat' ? 0.9 : pose === 'lift' ? speed * 2 : speed, EASE) : ''}
      ${office ? limb(d, SEAM, 9.6) + limb(d, '#fff', 6) : limb(d, dark, 7.5)}
      ${office ? oval(hx, hy, 5.4, ry + 0.2, BLACK, ry > 6 ? `stroke="${SEAM}" stroke-width="1.4"` : '') : oval(hx, hy, 5.2, ry, '#fff', `stroke="${dark}" stroke-width="1.6"`)}</g></g>`;
  const UP = ['M0 0 Q24 1 27 -29', 27, -29, 8], LIFT = ['M0 0 C25 -2 25 -33 20 -54', 20, -54, 2], DOWN = ['M0 0 Q9 5 8 16', 8, 16, 0], OUT = ['M0 0 Q14 3 27 -5', 27, -5, 0], KNEE = ['M0 2 Q8 12 -4 16', -4, 16, 0], PRAY = ['M1 1 Q9 17 -5 13', -7.4, 5, 0, 8.6];
  const [left, right] = { cheer: [UP, UP], lift: [LIFT, LIFT], slump: [DOWN, DOWN], pat: [DOWN, [...OUT.slice(0, 3), 8]], sit: [KNEE, KNEE], umbrella: [DOWN, OUT], pray: [PRAY, PRAY] }[pose];
  const arms = arm(-1, left) + arm(1, right);
  const [pants, shoe] = office ? ['#3E5C8F', '#1F1C26'] : ['#4A5160', '#363C48'];
  const legs = both((o) => (pose === 'pray' ? oval(10 * o, -4, 9.5, 6, pants) : pose === 'sit'
    ? limb(`M${8 * o} -9 L${19 * o} -5`, pants, 8.5) + oval(22 * o, -5, 5, 6, shoe)
    : limb(`M${7 * o} -10 V-4`, pants, 8.5) + oval(8.5 * o, -3, 7, 3.8, shoe)));
  const tie = `<g transform="rotate(${low ? 9 : 0} 0 -32)"><path d="M-3.6 -33 H3.6 L2.6 -28 H-2.6Z" fill="#D93E22"/><path d="M-2.6 -28 H2.6 L5 -14 L0 -9 L-5 -14Z" fill="${ACC}"/></g>`;
  const party = f === 'happy' || f === 'fight' || f === 'plead';
  const body = office
    ? `<path d="M-15 -32 Q0 -38 15 -32 L17.5 -10 Q0 -5 -17.5 -10Z" fill="#fff" stroke="${SEAM}" stroke-width="1.8" stroke-linejoin="round"/>${party ? limb('M0 -30 V-9', SEAM, 1.2) : tie}`
    : `<path d="M-15 -31 Q0 -37 15 -31 L18 -9 Q0 -3 -18 -9Z" fill="${ACC}"/><path d="M-17 -21 Q0 -16 17 -21 L17.6 -15.5 Q0 -10.5 -17.6 -15.5Z" fill="#FFE58A"/>`;
  const antennae = (y0) => both((o) => (low
    ? limb(`M${9 * o} ${y0} Q${16 * o} ${y0 - 14} ${25 * o} ${y0 - 6}`, dark, 3.8) + oval(26 * o, y0 - 5, 4, 4, dark)
    : limb(`M${10 * o} ${y0} Q${11 * o} ${y0 - 12} ${19 * o} ${y0 - 13}`, dark, 3.8) + oval(20 * o, y0 - 13, 4, 4, dark)));
  // 안전모: 신나면 들썩이고, 풀이 죽으면 삐뚤어져요. 직장인은 신날 때만 넥타이 머리띠를 둘러요
  const top = office
    ? party ? `<path d="M-28 -66 Q0 -80 28 -66 L28.4 -59.5 Q0 -73 -28.4 -59.5Z" fill="${ACC}"/><path d="M24 -68 L33 -66 L31 -59 L25 -60Z" fill="#D93E22"/><path d="M31 -65 L39 -50 L35 -42 L29 -47 L28 -61Z" fill="${ACC}"/>` : ''
    : `<g transform="${low ? 'translate(-1 1) rotate(-9 0 -66)' : ''}"><g>${pose === 'cheer' ? loop('translate', '0 0;0 -5;0 0', speed, EASE) : ''}
        ${antennae(-83)}<path d="M-27 -65 C-27 -83 -15 -91 0 -91 C15 -91 27 -83 27 -65Z" fill="#FFC21F"/><path d="M-6 -65 V-89.8 Q0 -92 6 -89.8 V-65Z" fill="#F5AF10"/>
        <rect x="-33" y="-68" width="66" height="7.5" rx="3.75" fill="#E89F00"/><circle cy="-76" r="7.5" fill="#fff"/><path d="M0 -81 L4.8 -73 H-4.8Z" fill="${RED}"/></g></g>`;
  const head = (office ? antennae(-78) : '') + oval(0, -56, 28, 24, skin) + face(office, f, t0) + top;
  // 우산은 옆에 앉은 개미 쪽으로 기울여 씌워 줘요
  const umbrella = pose === 'umbrella'
    ? `${limb('M39 -34 L61 -112', INK, 2.6)}<path d="M18 -100 Q62 -146 106 -100 Q95 -106 84 -100 Q73 -106 62 -100 Q51 -106 40 -100 Q29 -106 18 -100Z" fill="${BLUE}" opacity=".9"/>`
    : '';
  // 몸 전체 움직임: 응원은 찌그러졌다 튀어 오르고, 우울은 느리게 숨만 쉬어요
  const motion = pose === 'cheer'
    ? loop('translate', '0 0;0 -16;0 0;0 0', speed, 'keyTimes="0;.42;.84;1" calcMode="spline" keySplines=".2 .8 .3 1;.6 0 .9 .4;0 0 1 1"')
    : loop('translate', `0 0;0 ${pose === 'lift' ? 2.5 : 1.8};0 0`, pose === 'lift' ? speed * 2 : pose === 'sit' ? 3.2 : 2.6, EASE);
  const squash = pose === 'lift'
    ? `<animateTransform attributeName="transform" type="scale" values="1 1;1.07 .88;.97 1.04;1 1" keyTimes="0;.45;.8;1" dur=".5s" begin="${(t0 - 0.35).toFixed(2)}s" fill="freeze" calcMode="spline" keySplines=".4 0 .6 1;.2 .8 .3 1;.4 0 .6 1"/>`
    : pose === 'cheer' ? loop('scale', '1.08 .9;.95 1.07;1 1;1.08 .9', speed, 'keyTimes="0;.3;.8;1"') : '';
  const headAt = pose === 'sit' ? 'translate(0 8)' : pose === 'slump' ? 'translate(0 4) rotate(-5 0 -40)' : pose === 'pat' || pose === 'umbrella' ? 'rotate(5 0 -40)' : '';
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"><g>${motion}<g>${squash}
    ${legs}${raised ? arms : ''}${body}<g transform="${headAt}">${head}</g>${raised ? '' : arms}${umbrella}</g></g></g>`;
}

const flame = (x, y, begin, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="0">${hidden(begin)}<g>
  <animateTransform attributeName="transform" type="scale" values="1 1;.9 1.18;1.05 .92;1 1" dur=".36s" begin="${begin}s" repeatCount="indefinite"/>
  <path d="M0 0 C-12 -6 -8 -22 0 -36 C3 -24 14 -18 10 -3 C8 0 3 1 0 0Z" fill="#FF7A30"/><path d="M1 -2 C-5 -6 -3 -14 1 -21 C3 -13 8 -10 5 -3Z" fill="#FFD23F"/></g></g>`;

const word = (x, y, t, begin, { color = RED, size = 18, loop = 0, anchor = 'middle' } = {}) => `<g transform="translate(${x} ${y})"><g transform="scale(0)">${pop(begin)}
  <g>${loop ? `<animateTransform attributeName="transform" type="scale" values="1;1.18;1" dur="${loop}s" begin="${begin + 0.45}s" repeatCount="indefinite"/>` : ''}
  <text text-anchor="${anchor}" dominant-baseline="middle" font-size="${size}" fill="${color}" stroke="#fff" stroke-width="4" paint-order="stroke">${t}</text></g></g></g>`;

const tea = (x, y) => `<g transform="translate(${x} ${y})">
  ${[5, 11].map((sx, i) => `<path d="M${sx} -4 q-3 -4 0 -8 q3 -4 0 -8" stroke="#AAB2BF" stroke-width="1.5" fill="none" opacity="0">
    <animate attributeName="opacity" values="0;.9;0" dur="2s" begin="${1.1 + i * 0.7}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="0 2;0 -6" dur="2s" begin="${1.1 + i * 0.7}s" repeatCount="indefinite"/></path>`).join('')}
  <path d="M0 0 h17 l-2 12 h-13 z" fill="#fff" stroke="${EDGE}" stroke-width="1.5"/><path d="M17 2 q5 0 4 4 q-1 3 -5 3" fill="none" stroke="${EDGE}" stroke-width="1.5"/></g>`;

const heart = (x, y, begin) => `<g transform="translate(${x} ${y})"><g transform="scale(0)">${pop(begin)}<g>
  <animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="1.8s" begin="${begin + 0.5}s" repeatCount="indefinite"/>
  <path d="M0 4 C-10 -3 -8 -12 -2 -11 C0 -11 0 -9 0 -8 C0 -9 0 -11 2 -11 C8 -12 10 -3 0 4Z" fill="${RED}" opacity=".85"/></g></g></g>`;

// 비구름: heavy면 더 어둡고 빗방울이 많아요
// heavy(우산 장면)면 비가 우산 양옆으로만 내려요
function rain(cx, top, heavy) {
  const drops = Array.from({ length: heavy ? 12 : 6 }, (_, i) => {
    const x = heavy ? cx + (i % 2 ? 1 : -1) * (54 + ((i * 7) % 22)) : cx - 70 + ((i * 47) % 140), d = ((i * 0.37) % 1).toFixed(2);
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

const num = (n, whole = 100) => new Intl.NumberFormat('ko-KR', { maximumFractionDigits: n >= whole ? 0 : 2 }).format(n);

// opts: variant 연출 번호(기운 날 때 0 영차 들기 · 1 개미 행렬 · 2 목말 탑 · 3 통통 점프 / 우울할 때 0 비 · 1 담요와 차 · 2 달밤 · 3 안아 주기), need 본전까지 필요한 본주 변화(인버스면 음수), up 본주가 올라야 하면 true, buy·cur 실제 가격, unit 가격 단위('$'·'원', 없으면 숫자만), L 배수
// 차트는 실제 숫자로 그려요: 세로축은 매수가~지금 가격 범위, 오른쪽 회복선은 ETF = 지금가 × (1 + 본주 변화)^배수 공식이에요.
// 개미는 차트 위에 있어요: 기운 나는 장면은 회복선 끝(그리는 펜 끝)을 타고 오르고, 우울한 장면은 바닥(지금 가격)에 머물러요.
// shortcut: 하락선의 출렁임과 회복선의 굴곡(wave)은 보기 좋게 넣은 모양이에요(과거 시세가 없어서). 시작·끝점과 큰 흐름은 공식 그대로예요.
export function stage(loss, cheer, comfort, { need = 0, up = true, buy = 100, cur = 100 * (1 - loss), L = up ? 2 : -2, variant = 0, unit = '' } = {}) {
  const fmt = (n) => (unit === '$' ? `$${num(n, 1000)}` : num(n) + (unit && '원'));
  const recovered = cur >= buy;
  const m = recovered ? 'happy' : mood(loss);
  const sad = m === 'gloomy' || m === 'down';
  const X0 = 16, XM = 78, X1 = 296, TOP = 100, BOT = 256, g = BOT + 68;
  // 세로축은 매수가~지금 가격 범위에 맞춰요: 손실이 작아도 골이 차트 높이를 채워요. 아래 56은 선 밑 개미 자리예요.
  const hiP = Math.max(buy, cur), loP = Math.min(buy, cur), span = hiP - loP || hiP * 0.05;
  const yOf = (pr) => TOP + 4 + ((hiP - pr) / span) * (BOT - 56 - TOP - 4);
  const yb = yOf(buy), yc = yOf(cur);
  const drop = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6, wig = i && i < 6 ? (i % 2 ? -1 : 1) * 3.5 : 0;
    return [X0 + t * (XM - X0), yb + (yc - yb) * t ** 1.5 + wig];
  });
  const dropPts = drop.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  // 회복선: 공식 곡선에 오르내림 굴곡을 얹어요. 양 끝(t=0, 1)에서는 굴곡이 0이라 지금가·매수가에 정확히 닿아요.
  const amp = Math.min(14, (yc - yb) * 0.3);
  const wave = (t) => amp * Math.sin(t * Math.PI * 5) * Math.sin(t * Math.PI) * t; // 처음엔 잔잔하다가 오를수록 출렁여요
  const at = (t) => [XM + t * (X1 - XM), Math.max(yb, yOf(cur * (1 + need * t) ** L) + wave(t))]; // 굴곡이 매수가 선을 넘지 않게
  const recXY = Array.from({ length: 61 }, (_, i) => at(i / 60));
  const rec = recXY.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const recPath = 'M' + recXY.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
  // 회복선은 '영차' 박자로 한 칸씩 올라가요: N칸, 칸마다 60% 동안 오르고 40% 동안 멈춰요. 우울할수록 느려요.
  const recDur = { happy: 3.2, strain: 4.2, gloomy: 4.6, down: 5 }[m], N = 5;
  const stepKT = [0], stepP = [0], stepKS = [];
  for (let k = 1; k <= N; k++) {
    stepKT.push((k - 0.4) / N, k / N); stepP.push(k / N, k / N);
    stepKS.push('0.23 1 0.32 1', '0 0 1 1');
  }
  // begin초 동안 시작점에 머물다가 위 박자대로 from→to 를 따라가는 keyPoints/keyTimes
  const stepped = (from, to, begin, dur) => ({
    pts: [from, ...stepP.map((q) => +(from + (to - from) * q).toFixed(4))].join(';'),
    kt: [0, ...stepKT.map((t) => +((begin + t * dur) / (begin + dur)).toFixed(4))].join(';'),
    ks: ['0 0 1 1', ...stepKS].join(';'),
  });
  // 칸마다 멈추는 자리에 찍히는 작은 점(마지막 칸은 깃발이 대신해요). 속이 빈 점은 '본주 10%' 표시라 모양을 달리해요
  const stepDots = Array.from({ length: N - 1 }, (_, i) => {
    const [x, y] = at((i + 1) / N);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${RED}" opacity="0">${hidden(1.1 + ((i + 0.6) / N) * recDur)}</circle>`;
  }).join('');
  const recOpacity = { happy: 1, strain: 0.95, gloomy: 0.6, down: 0.45 }[m];
  const flagAt = recovered ? 0.9 : 1.1 + recDur;
  // 본주가 오를지 내릴지 말로 적어요(“본주 −25%” 같은 부호만으로는 헷갈려요)
  const verb = up ? '오르면' : '내리면', must = up ? '올라야' : '내려야';
  const needColor = up ? RED : BLUE; // 본주가 움직일 방향 색. ETF 회복선은 늘 오르니 빨강이에요.
  // 본주 10% 지점 표시(본전까지 15%보다 멀 때만)
  const tickT = 0.1 / (Math.abs(need) || 1), tickPr = cur * (1 + (up ? 0.1 : -0.1)) ** L;
  const [tx, ty] = at(tickT);
  const tickMark = !recovered && Math.abs(need) > 0.15
    ? `<g opacity="0">${hidden(1.1 + recDur * 0.4)}
        <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="4" fill="#fff" stroke="${RED}" stroke-width="2"/>
        <circle cx="${XM + 4}" cy="${BOT + 55}" r="4" fill="#fff" stroke="${RED}" stroke-width="2"/>
        <text x="${XM + 13}" y="${BOT + 59}" font-size="12.5" fill="#4E5968">본주가 10% ${verb} 내 손익 ${(tickPr / buy - 1 >= 0 ? '+' : '−') + pct(tickPr / buy - 1)}%</text></g>`
    : '';
  // 회복선을 따라 움직이는 무리. from→to는 선 길이 비율, 펜 끝과 같은 박자로 움직여요.
  const ride = (inner, from, to, dur, begin = 1.1) => {
    const { pts, kt, ks } = stepped(from, to, begin, dur); // 0초부터 시작점에 서 있다가 begin부터 선과 같은 박자로 한 칸씩 올라가요
    return `<g><animateMotion path="${recPath}" keyPoints="${pts}" keyTimes="${kt}" dur="${begin + dur}s" fill="freeze" calcMode="spline" keySplines="${ks}"/>${inner}</g>`;
  };

  // 개미는 그림이 기준선·글자와 겹치지 않게 늘 회복선 아래에 있어요.
  // 기운 나는 장면: 회복선을 머리에 이고 '영차' 밀어 올리며 펜 끝을 따라가요. 우울한 장면: 바닥(지금 가격)에 머물러요.
  let fig = '', back = '';
  const S = 0.62, H = TALL * S; // H: 발에서 치켜든 손까지 높이. 이만큼 내려 서면 선이 이마를 가리지 않아요
  const under = (inner) => `<g transform="translate(0 ${H.toFixed(1)})">${inner}</g>`;
  if (recovered) {
    fig = ant(146, BOT + 46, { s: S }) + ant(202, BOT + 46, { office: true, s: S, delay: 0.27 }) + word(174, BOT - 38, '짝짝짝!', 1.2, { loop: 0.55, size: 16 });
  } else if (m === 'happy' || m === 'strain') {
    const happy = m === 'happy';
    const boost = happy && cheer >= 2 ? `<g transform="translate(-9 1) rotate(-60)">${flame(0, 0, 1.15, 0.55)}</g>` : '';
    const say = happy ? (cheer > 0 ? '영차!' : '') : '영차…';
    const dur = recDur;
    let [lead, tail] = happy ? [0.7, 0.45] : [0.44, 0.19];
    // 본주 10% 점 밑에서 멈추면 점과 머리가 겹쳐요: 점 양옆으로 비켜서고, 자리가 없으면 둘 다 한쪽에 서요
    if (Math.abs(need) > 0.15 && [lead, tail].some((t) => Math.abs(t - tickT) < 0.13))
      [lead, tail] = tickT < 0.24 ? [tickT + 0.38, tickT + 0.13] : tickT > 0.61 ? [tickT - 0.13, tickT - 0.38] : [tickT + 0.13, tickT - 0.13];
    const opt = (office, d, sc = S, pose = 'lift') => ({ office, pose, face: happy ? 'happy' : office ? 'worry' : 'fight', s: sc, delay: d, speed: happy ? 0.5 : 0.8 });
    const shout = (t, x, y, anchor = 'start') => (t ? word(x, y, t, 1.3, { color: happy ? RED : '#4E5968', size: 15, loop: happy ? 1.1 : 1.4, anchor }) : '');
    // 올라가는 연출 4가지. 계산할 때마다 바뀌어요(variant). 모두 회복선 아래라 기준선·글자와 겹치지 않아요.
    const carry = () =>
      ride(under(boost + ant(0, 0, opt(true, 0.25))), Math.min(0.14, tail), tail, dur)
      + ride(under(boost + ant(0, 0, opt(false, 0))) + shout(say, 28, H * 0.55), 0.38, lead, dur);
    // 개미 행렬: 작은 개미들이 줄지어 선을 들어요. 멈출 자리가 선 시작점보다 왼쪽이거나('지금' 글자와 겹쳐요) 본주 10% 점 밑인 개미는 빼요
    const parade = () => {
      const sc = S * 0.6, h = TALL * sc, onTick = (t) => Math.abs(need) > 0.15 && Math.abs(t - tickT) < 0.075;
      return [0, 1, 2, 3].filter((i) => lead - (3 - i) * 0.12 > 0.08).map((i) => ride(`<g transform="translate(0 ${h.toFixed(1)})">${onTick(lead - (3 - i) * 0.12) ? '' : ant(0, 0, opt(i % 2 === 0, i * 0.18, sc))}</g>${i === 2 ? shout(happy ? '영차 영차' : '끄응 영차', -6, h + 18) : ''}`,
        Math.min(0.09 + i * 0.12, lead - (3 - i) * 0.12), lead - (3 - i) * 0.12, dur)).join('');
    };
    // 목말 탑: 아래 개미가 위 개미 발을 받치고, 위 개미가 머리로 선을 받쳐요. 선 밑 공간이 모자라면 영차 들기로 바꿔요.
    const tower = () => {
      // 선 밑 공간에 맞춰 크기를 골라요(보통 → 조금 작게). 그래도 모자라면 영차 들기로 바꿔요.
      for (const sc of [S, S * 0.8, S * 0.68]) {
        const h = TALL * sc, from = Array.from({ length: 50 }, (_, i) => i / 50).find((t) => at(t)[1] + 2 * h - 4 <= BOT);
        if (from === undefined || from > lead - 0.17) continue;
        return `<g opacity="0">${hidden(1.1 + dur * 0.15)}${ride(`<g transform="translate(0 ${(2 * h - 4).toFixed(1)})">${ant(0, 0, opt(true, 0.2, sc))}</g><g transform="translate(0 ${h.toFixed(1)})">${ant(0, 0, opt(false, 0, sc))}</g>${shout(happy ? '하나 둘!' : '천천히…', 32, h)}`, from, lead - 0.05, dur)}</g>`;
      }
      return carry();
    };
    // 통통 점프: 선 밑에서 뛰어올라 머리로 선을 튕겨요(점프 높이만큼 더 내려 서요)
    const hop = () => {
      const j = (inner) => `<g transform="translate(0 ${(H + 16 * S).toFixed(1)})">${inner}</g>`;
      return ride(j(ant(0, 0, opt(true, 0.27, S, 'cheer'))), Math.min(0.14, tail), tail, dur)
        + ride(j(ant(0, 0, opt(false, 0, S, 'cheer'))) + shout(happy ? '통통!' : '영차…', 32, H * 0.7), 0.38, lead, dur);
    };
    back = [carry, parade, tower, hop][((variant % 4) + 4) % 4]();
  } else {
    // 차트 바닥(회복선 아래 빈 자리)에 머물러요. 위로 장면 4가지, 계산할 때마다 바뀌어요(variant).
    // 회복선이 높아지는 오른쪽 바닥이라 선·기준선·글자와 겹치지 않아요. 말은 개미 왼쪽 바닥 높이에 둬요.
    const G = BOT - 2, [ax, ay] = [216, G], [bx, by] = [262, G];
    const say = (t, begin, size = 14) => word(ax - 27, ay - 22, t, begin, { color: GREY, size, anchor: 'end' });
    const down = m === 'down', fSad = down ? 'sad' : 'worry';
    const skyY = ay - 88; // 머리 위 소품 높이
    const rainy = () => {
      const cx = ax + (down ? 36 : 18), cloud = `<g transform="translate(${cx} ${skyY}) scale(.6) translate(${-cx} ${-skyY})">${rain(cx, skyY, down)}</g>`;
      return down
        ? cloud + ant(bx + 2, by, { office: true, pose: 'sit', face: 'sad', s: S }) + ant(ax, ay, { pose: 'umbrella', face: 'worry', s: S }) + heart(bx + 30, ay - 52, 3.6)
        : cloud + ant(ax, ay, { office: true, pose: 'slump', face: 'worry', s: S }) + ant(bx, by, { pose: 'pat', face: 'worry', s: S, flip: true, delay: 0.3 })
          + say('끙…', 1.5);
    };
    // 담요와 차: 담요 두른 개미 옆에 다른 개미가 따뜻한 차를 놓아 줘요
    const blanket = () => {
      const quilt = `<g transform="translate(${ax.toFixed(1)} ${ay.toFixed(1)}) scale(${S})"><g opacity="0">${hidden(1.4)}
        <path d="M-23 -22 Q0 -27 23 -22 L31 1 H-31 Z" fill="#FFD9A8" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M-25 -14 H25 M-28 -6 H28" stroke="#F5B97A" stroke-width="3" stroke-dasharray="5 4"/></g></g>`;
      return ant(ax, ay, { office: true, pose: 'sit', face: fSad, s: S }) + quilt
        + ant(bx + 12, by, { pose: 'pat', face: 'worry', s: S, flip: true, delay: 0.4 })
        + `<g opacity="0">${hidden(2)}${tea(ax + 20, ay - 11)}</g>` + say(down ? '호—' : '따뜻하게…', 2.2);
    };
    // 달밤: 나란히 앉아 초승달과 반짝이는 별을 봐요
    const night = () => {
      const star = (x, y, d) => `<path d="M${x} ${y - 4} L${x + 1.2} ${y - 1.2} L${x + 4} ${y} L${x + 1.2} ${y + 1.2} L${x} ${y + 4} L${x - 1.2} ${y + 1.2} L${x - 4} ${y} L${x - 1.2} ${y - 1.2}Z" fill="#FFC531" opacity="0">
        <animate attributeName="opacity" values="0;1;.3;1" keyTimes="0;.2;.6;1" dur="2.2s" begin="${d}s" repeatCount="indefinite"/></path>`;
      return `<g opacity="0"><animate attributeName="opacity" values="0;1" dur="1s" begin="1.2s" fill="freeze"/>
          <path transform="translate(${bx + 26} ${skyY + 8})" d="M0 -11 A11 11 0 1 0 0 11 A14 14 0 0 1 0 -11Z" fill="#FFC531"/></g>`
        + star(ax - 12, skyY + 14, 1.6) + star(ax + 12, skyY + 6, 2.1) + star(bx + 2, skyY + 18, 2.5) + star(ax - 36, skyY + 28, 1.9)
        + ant(ax, ay, { office: true, pose: 'sit', face: fSad, s: S }) + ant(bx + 4, by, { pose: 'sit', face: 'worry', s: S, delay: 0.5 })
        + say(down ? '옆에 있을게' : '오늘은 쉬자', 2.4, 13);
    };
    // 꼬옥 안아 주기: 어깨를 감싸 안고, 작은 하트가 둥실둥실 올라가요
    const hug = () => {
      const floatHeart = (x, d) => `<g transform="translate(${x} ${ay - 40})" opacity="0">
        <animate attributeName="opacity" values="0;.9;0" dur="2.4s" begin="${d}s" repeatCount="indefinite"/>
        <g><animateTransform attributeName="transform" type="translate" values="0 0;-3 -26" dur="2.4s" begin="${d}s" repeatCount="indefinite"/>
        <path d="M0 3 C-7 -2 -6 -9 -1.5 -8 C0 -8 0 -6.5 0 -6 C0 -6.5 0 -8 1.5 -8 C6 -9 7 -2 0 3Z" fill="${RED}"/></g></g>`;
      return ant(ax + 4, ay, { office: true, pose: 'slump', face: fSad, s: S }) + ant(ax + 39, ay, { pose: 'pat', face: 'worry', s: S, flip: true, delay: 0.2 })
        + floatHeart(ax + 14, 1.8) + floatHeart(ax + 30, 2.6) + floatHeart(ax - 2, 3.4)
        + say('토닥토닥', 1.9);
    };
    fig = [rainy, blanket, night, hug][((variant % 4) + 4) % 4]();
  }

  return `<svg viewBox="0 ${recovered ? 76 : 0} 320 ${recovered ? g - 76 : g}" font-family="Jua, 'Toss Product Sans', sans-serif" style="display:block;width:100%" role="img" aria-label="${recovered ? `매수가 ${fmt(buy)}보다 지금 가격 ${fmt(cur)}이 높아요` : `매수가 ${fmt(buy)}에서 ${fmt(cur)}로 ${pct(loss)}% 떨어졌고, 본주가 최소 ${pct(need)}% ${must} 본전이에요`}">
  ${sad ? `<rect width="320" height="${g}" rx="16" fill="${m === 'down' ? '#E5E8EB' : '#F2F4F6'}" opacity="0"><animate attributeName="opacity" values="0;1" dur="1s" begin="1s" fill="freeze"/></rect>` : ''}
  ${recovered ? '' : `<g>
    <rect x="${X0}" y="6" width="${up ? 232 : 220}" height="22" rx="11" fill="${up ? '#FFEEEE' : '#E8F3FF'}"/>
    <text x="${X0 + 10}" y="21.5" font-size="12" fill="${needColor}">${up ? '레버리지 · 본주가 ▲ 올라야 내 ETF가 올라요' : '인버스 · 본주가 ▼ 내려야 내 ETF가 올라요'}</text></g>
  <g opacity="0">${hidden(1.1 + recDur * 0.5)}<text x="${X0}" y="54" font-size="18" fill="#333D4B">본주가 최소 <tspan fill="${needColor}">${up ? '▲' : '▼'} ${pct(need)}%</tspan> ${must} 본전</text></g>`}
  <g>
    <animateTransform attributeName="transform" type="translate" values="0 0;-4 2;4 -2;-2 1;0 0" dur=".32s" begin=".7s" fill="freeze"/>
    <path d="M${X0} ${yb.toFixed(1)} H${X1}" stroke="#C9CED6" stroke-width="1.5" stroke-dasharray="4 4"/>
    <text x="${X0}" y="${(recovered ? yb + 18 : yb - 8).toFixed(1)}" font-size="12.5" fill="#6B7684">매수가 ${fmt(buy)}</text>
    <polyline points="${dropPts}" fill="none" stroke="${recovered ? RED : BLUE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
      <animate attributeName="stroke-dashoffset" values="1;0" dur=".7s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".55 0 .9 .4"/></polyline>
    <circle cx="${XM}" cy="${yc.toFixed(1)}" r="5" fill="${recovered ? RED : BLUE}" stroke="#fff" stroke-width="2" opacity="0">${hidden(0.68)}</circle>
    ${recovered ? word(XM + 10, yc + 4, `지금 ${fmt(cur)} · +${pct(cur / buy - 1)}%`, 0.7, { color: RED, size: 13, anchor: 'start' }) : `
    <circle cx="${XM}" cy="${yc.toFixed(1)}" r="5" fill="none" stroke="${BLUE}" stroke-width="2" opacity="0">
      <animate attributeName="r" values="5;20" dur=".6s" begin=".7s" ${EASE_OUT} keyTimes="0;1"/>
      <animate attributeName="opacity" values=".7;0" dur=".6s" begin=".7s"/></circle>
    ${['지금', fmt(cur), `−${pct(loss)}%`].map((s, i) => word(XM - 7, yc + 13 + 15 * i, s, 0.7 + 0.05 * i, { color: BLUE, size: 13, anchor: 'end' })).join('')}
    <path d="${recPath} L${X1} ${BOT} L${XM} ${BOT}Z" fill="${RED}" opacity="0"><animate attributeName="opacity" values="0;${sad ? 0.04 : 0.07}" dur=".8s" begin="${1.1 + recDur * 0.5}s" fill="freeze"/></path>
    <g opacity="${recOpacity}">
      <polyline points="${rec}" fill="none" stroke="${RED}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0"><animate attributeName="opacity" values="0;.12" dur=".6s" begin="${1.1 + recDur / 2}s" fill="freeze"/></polyline>
      <polyline points="${rec}" fill="none" stroke="${RED}" stroke-width="${sad ? 2.5 : 3.5}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
        <animate attributeName="stroke-dashoffset" values="${stepP.map((q) => 1 - q).join(';')}" keyTimes="${stepKT.join(';')}" dur="${recDur}s" begin="1.1s" fill="freeze" calcMode="spline" keySplines="${stepKS.join(';')}"/></polyline>
      ${stepDots}
    </g>
    ${back}
    ${tickMark}
    <g font-size="12" fill="#6B7684" opacity="0">${hidden(1.1)}
      <path d="M${XM} ${BOT + 24} H${X1}" stroke="#E5E8EB" stroke-width="1.5"/>
      ${[0, 0.5, 1].map((t) => `<path d="M${(XM + t * (X1 - XM)).toFixed(1)} ${BOT + 21} v6" stroke="#C9CED6" stroke-width="1.5"/><text x="${(XM + t * (X1 - XM)).toFixed(1)}" y="${BOT + 39}" text-anchor="${t === 1 ? 'end' : t ? 'middle' : 'start'}">${t ? `<tspan fill="${needColor}">${up ? '▲' : '▼'}</tspan> ${pct(need * t)}%` : '본주 움직임'}</text>`).join('')}
    </g>`}
    <g transform="translate(${X1} ${yb.toFixed(1)})"><g transform="scale(0)">${pop(flagAt)}
      <path d="M0 4 V-36" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/><circle cy="-37" r="2.5" fill="${INK}"/>
      <g>${sad ? '' : `<animateTransform attributeName="transform" type="skewY" values="0;-5;0;4;0" dur="1.2s" begin="${flagAt + 0.3}s" repeatCount="indefinite"/>`}
        <path d="M-1 -35 H-38 L-33 -26.5 L-38 -18 H-1 Z" fill="${ACC}"/>
        <text x="-18" y="-22.5" font-size="11" text-anchor="middle" fill="#fff">본전</text></g></g></g>
  </g>
  ${fig}
</svg>`;
}

// "본전만 오면 다시는 안 할게요, 제발요" 하고 비는 두 개미. 첫 화면 제목 옆과 로고(assets/render_logo.cjs)에 써요. 배터리를 아끼려고 움직임은 빼요.
const PLEAD = { pose: 'pray', face: 'plead' };
export const MASCOT = `<svg viewBox="-65 -103 131 107" font-family="Jua, sans-serif" aria-hidden="true" style="display:block">
  ${ant(-32, 0, { office: true, ...PLEAD })}${ant(31, 0, PLEAD)}</svg>`.replace(/<animate\w*[^>]*\/>/g, '');
// 로고에만 붙이는 말풍선이에요. 앱에서는 작아서 읽히지 않으니 빼요
export const LOGO_BUBBLE = `<g transform="translate(0 -131)"><rect x="-50" y="-30" width="100" height="58" rx="20" fill="#fff"/><path d="M-8 26 L0 38 L8 26Z" fill="#fff"/>
  <text y="-6" font-size="25" text-anchor="middle" fill="#E03A1E">본전만</text><text y="20" font-size="25" text-anchor="middle" fill="${INK}">제발요</text></g>`;
