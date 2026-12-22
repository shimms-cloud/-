// 결과 바텀시트의 개미 장면이에요. 라이브러리 없이 SVG 내장 애니메이션(SMIL)만 써요.
// 차트 순서: 0~0.9초 폭락선 → 0.9초 충격(흔들림·파동·손실 숫자) → 1.1초부터 회복선 → 본전 깃발.
// 분위기는 손실 크기를 따라가요: 30% 미만 신남 → 60% 미만 버팀 → 85% 미만 우울 → 그 이상 주저앉음.
// 값은 모두 숫자로 계산해서 넣어요. 사용자 입력 문자열은 들어가지 않아요(innerHTML 안전).
const ANT = '#3A302C', INK = '#2B2F38', SHINE = '#5E4F48', EDGE = '#D1D6DD', RED = '#F04452', BLUE = '#3182F6', ACC = '#FF5A3C', GREY = '#8B95A1', TEAR = '#7CC4FF';
export const pct = (x, d = 1) => (Math.abs(x) * 100).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const EASE_OUT = 'calcMode="spline" keySplines="0.23 1 0.32 1"';
const pop = (begin) =>
  `<animateTransform attributeName="transform" type="scale" values="0;1.25;1" keyTimes="0;.6;1" dur=".45s" begin="${begin}s" fill="freeze" calcMode="spline" keySplines=".2 .8 .3 1;.4 0 .6 1"/>`;
const hidden = (begin) => `<set attributeName="opacity" to="1" begin="${begin}s" fill="freeze"/>`;

export function mood(loss) {
  return loss < 0.3 ? 'happy' : loss < 0.6 ? 'strain' : loss < 0.85 ? 'gloomy' : 'down';
}

// 얼굴: 흰 눈 위에 눈꺼풀(몸 색) 각도로 표정을 만들어요. happy 웃는 눈 · fight 결연 · worry 걱정·땀 · sad 처진 눈·눈물
function face(f, b) {
  const blink = (x, inner) => `<g transform="translate(${x} -61)"><g>
      <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 .1;1 1" keyTimes="0;.93;.965;1" dur="${(3 + (b % 1) * 1.4).toFixed(2)}s" begin="${b}s" repeatCount="indefinite"/>
      <g transform="translate(${-x} 61)">${inner}</g></g></g>`;
  const eye = (x, lid, dy = 0) => blink(x, `<ellipse cx="${x}" cy="-61" rx="5" ry="6" fill="#fff"/>
    <circle cx="${x + (x < 0 ? 0.8 : -0.8)}" cy="${-60 + dy}" r="3" fill="${INK}"/><circle cx="${x + (x < 0 ? 1.8 : 0.2)}" cy="${-61.5 + dy}" r="1.1" fill="#fff"/>
    ${lid ? `<path d="${lid}" fill="${ANT}"/>` : ''}`);
  // 눈꺼풀: 안쪽(in)이나 바깥쪽(out)이 내려와 눈을 덮어요
  const lid = (x, side) => {
    const o = x < 0 ? -1 : 1, yIn = side === 'in' ? -62 : -67, yOut = side === 'in' ? -67 : -62.5;
    return `M${x - 7 * o} ${yIn} L${x + 7 * o} ${yOut} V-70 H${x - 7 * o}Z`;
  };
  const cheek = `<ellipse cx="-11" cy="-52" rx="3.2" ry="2" fill="#FF8C98" opacity=".75"/><ellipse cx="11" cy="-52" rx="3.2" ry="2" fill="#FF8C98" opacity=".75"/>`;
  if (f === 'happy')
    return `<path d="M-11 -60 q4 -6 8 0 M3 -60 q4 -6 8 0" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M-5.5 -52 Q0 -51 5.5 -52 Q5 -44.5 0 -44 Q-5 -44.5 -5.5 -52Z" fill="#FF7A8A" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>${cheek}`;
  if (f === 'fight')
    return `${eye(-7, lid(-7, 'in'))}${eye(7, lid(7, 'in'))}<path d="M-4 -49.5 H4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>${cheek}`;
  const sweat = `<path d="M17 -74 q3.5 5.5 0 8 q-3.5 -2.5 0 -8z" fill="${TEAR}" opacity="0"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.2;.7;1" dur="1.6s" begin="${b}s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;1 8" dur="1.6s" begin="${b}s" repeatCount="indefinite"/></path>`;
  if (f === 'worry')
    return `${eye(-7, lid(-7, 'out'), 1)}${eye(7, lid(7, 'out'), 1)}<path d="M-5 -49.5 q2.5 -2 5 0 q2.5 2 5 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>${sweat}`;
  // sad: 눈물 두 줄기가 번갈아 흘러요
  const tear = (x, d) => `<path d="M${x} -55 q2.6 4.2 0 6.4 q-2.6 -2.2 0 -6.4z" fill="${TEAR}" opacity="0">
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.75;1" dur="1.4s" begin="${b + d}s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;0 16" dur="1.4s" begin="${b + d}s" repeatCount="indefinite"/></path>`;
  return `${eye(-7, lid(-7, 'out'), 1.6)}${eye(7, lid(7, 'out'), 1.6)}
    <path d="M-4.5 -47.5 q4.5 -4.5 9 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>${tear(-8, 0)}${tear(8, 0.7)}`;
}

// 개미 한 마리. 발 가운데가 (0,0), 키는 약 96. 머리·가슴·배 세 마디와 꺾인 더듬이, 여섯 다리(팔 둘·작은 가운뎃다리 둘·다리 둘)예요.
// pose: lift 머리 위로 선 받쳐 들기 · cheer 만세 점프 · push 바위 밀기 · slump 어깨 처짐 · pat 토닥이기 · sit 무릎 안고 앉기 · umbrella 우산 씌워 주기
function ant(x, y, { pose = 'cheer', face: f = 'happy', delay = 0, s = 1, flip = false, speed = 0.55 } = {}) {
  const t0 = 1.1 + delay, b = t0.toFixed(2);
  const limb = (d, w = 3.6) => `<path d="${d}" stroke="${ANT}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  // 팔: 어깨에서 팔꿈치가 살짝 굽은 선 + 둥근 손
  const arm = (sx, rest, swing, phase, dur = speed) =>
    `<g transform="translate(${sx} -42)"><g transform="rotate(${rest})">
      ${swing ? `<animateTransform attributeName="transform" type="rotate" values="${rest - swing};${rest + swing};${rest - swing}" dur="${dur}s" begin="${(t0 + phase).toFixed(2)}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>` : ''}
      ${limb(`M0 0 L${sx < 0 ? -3 : 3} -10 L0 -19`)}<circle cx="0" cy="-21" r="4" fill="${ANT}"/><circle cx="${sx < 0 ? -1 : 1}" cy="-22.2" r="1.3" fill="${SHINE}"/></g></g>`;
  const arms = {
    cheer: arm(-8, -28, 18, 0) + arm(8, 28, 18, speed / 2),
    lift: arm(-8, -14, 5, 0, speed * 2) + arm(8, 14, 5, speed, speed * 2),
    push: arm(-6, 78, 8, 0) + arm(6, 88, 8, speed / 2),
    slump: arm(-8, 196, 0, 0) + arm(8, 164, 0, 0),
    pat: arm(-8, 196, 0, 0) + arm(8, 98, 14, 0, 0.9),
    sit: arm(-8, 132, 0, 0) + arm(8, 120, 0, 0),
    umbrella: arm(-8, 196, 0, 0) + arm(8, 14, 0, 0),
  }[pose];
  const foot = (fx) => `<ellipse cx="${fx}" cy="-1.5" rx="4.5" ry="2.6" fill="${ANT}"/>`;
  const leg = (o) => `${limb(`M${4 * o} -30 L${13 * o} -15 L${9 * o} -2`)}${foot(10 * o)}`;
  const legs = pose === 'sit'
    ? `${limb('M-4 -30 L-14 -20 L-20 -14')}${limb('M4 -30 L16 -22 L24 -15')}<ellipse cx="-21" cy="-13" rx="4" ry="4.5" fill="${ANT}"/><ellipse cx="25" cy="-14" rx="4" ry="4.5" fill="${ANT}"/>`
    : pose === 'push'
      ? `<g><animateTransform attributeName="transform" type="translate" values="0 0;2 -2;0 0" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>${leg(-1)}</g>
         <g><animateTransform attributeName="transform" type="translate" values="2 -2;0 0;2 -2" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>${leg(1)}</g>`
      : leg(-1) + leg(1);
  // 작은 가운뎃다리: 개미다운 실루엣을 만들어요
  const mid = `${limb('M-6 -37 L-15 -33 L-18 -27', 2.6)}${limb('M6 -37 L15 -33 L18 -27', 2.6)}`;
  // 몸 전체 움직임: 응원은 찌그러졌다 튀어 오르고, 밀기는 들썩이고, 우울은 느리게 숨만 쉬어요
  const sway = (amp, dur) =>
    `<animateTransform attributeName="transform" type="translate" values="0 0;0 ${amp};0 0" dur="${dur}s" begin="${b}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>`;
  const motion =
    pose === 'cheer'
      ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -16;0 0;0 0" keyTimes="0;.42;.84;1" dur="${speed}s" begin="${b}s" repeatCount="indefinite" calcMode="spline" keySplines=".2 .8 .3 1;.6 0 .9 .4;0 0 1 1"/>`
      : pose === 'push'
        ? `<animateTransform attributeName="transform" type="translate" values="0 0;3 -1;0 0" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>`
        : pose === 'lift' ? sway(2.5, speed * 2) : sway(pose === 'sit' ? 1.5 : 2, pose === 'sit' ? 3.2 : 2.6);
  const squash = pose === 'lift'
    ? `<animateTransform attributeName="transform" type="scale" values="1 1;1.07 .88;.97 1.04;1 1" keyTimes="0;.45;.8;1" dur=".5s" begin="${(t0 - 0.35).toFixed(2)}s" fill="freeze" calcMode="spline" keySplines=".4 0 .6 1;.2 .8 .3 1;.4 0 .6 1"/>`
    : pose === 'cheer'
    ? `<animateTransform attributeName="transform" type="scale" values="1.08 .9;.95 1.07;1 1;1.08 .9" keyTimes="0;.3;.8;1" dur="${speed}s" begin="${b}s" repeatCount="indefinite"/>`
    : '';
  const lean = pose === 'push' ? 16 : 0;
  const sitDrop = pose === 'sit' ? 'translate(0 12)' : '';
  // 우울한 자세는 고개를 숙여요
  const headTilt = pose === 'slump' || pose === 'sit' ? 'translate(0 5) rotate(-6 0 -60)' : pose === 'pat' || pose === 'umbrella' ? 'rotate(8 0 -60)' : '';
  const flutter = f === 'happy' || f === 'fight';
  const umbrella = pose === 'umbrella'
    ? `<g transform="translate(16 -62)"><path d="M0 2 V-46" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
       <path d="M-30 -44 Q8 -84 46 -44 Q37 -49 27 -44 Q17 -49 8 -44 Q-1 -49 -11 -44 Q-21 -49 -30 -44Z" fill="${BLUE}" opacity=".9"/></g>`
    : '';
  // 꺾인(ㄱ자) 더듬이, 끝은 동그랗게
  const antenna = (o) => `${limb(`M${5 * o} -77 L${8 * o} -90 L${17 * o} -95`, 2.6)}<circle cx="${17 * o}" cy="-95" r="3" fill="${ANT}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"><g transform="rotate(${lean}) ${sitDrop}"><g>${motion}<g>${squash}
    ${legs}${mid}
    <ellipse cx="0" cy="-22" rx="13" ry="12" fill="${ANT}"/>
    <path d="M-10 -25 Q0 -21 10 -25 M-11 -18 Q0 -14 11 -18" stroke="${SHINE}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="-39" rx="8" ry="7" fill="${ANT}"/>
    ${umbrella}${arms}
    <g transform="${headTilt}">
      ${antenna(-1)}${antenna(1)}
      <ellipse cx="0" cy="-61" rx="19" ry="17.5" fill="${ANT}"/>
      <ellipse cx="-8" cy="-71" rx="5" ry="2.6" fill="${SHINE}" transform="rotate(-20 -8 -71)"/>
      <g transform="translate(-17 -70)"><path d="M0 0 q-9 ${flutter ? -3 : 4} -13 ${flutter ? 1 : 9} q6 0 13 2z M0 2 q-8 3 -11 ${flutter ? 8 : 12} q6 -4 11 -6z" fill="${ACC}">
        ${flutter ? `<animateTransform attributeName="transform" type="rotate" values="-8;10;-8" dur=".4s" begin="${b}s" repeatCount="indefinite"/>` : ''}</path></g>
      <path d="M-18 -70 Q0 -76 18 -70 L18 -65 Q0 -71 -18 -65Z" fill="${ACC}"/>
      ${face(f, t0)}
    </g>
  </g></g></g></g>`;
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

// opts: variant 연출 번호(기운 날 때 0 영차 들기 · 1 개미 행렬 · 2 목말 탑 · 3 통통 점프 / 우울할 때 0 비 · 1 담요와 차 · 2 달밤 · 3 안아 주기), need 본전까지 필요한 본주 변화(인버스면 음수), up 본주가 올라야 하면 true, buy·cur 실제 가격, L 배수
// 차트는 실제 숫자로 그려요: 세로축은 매수가~지금 가격 범위, 오른쪽 회복선은 ETF = 지금가 × (1 + 본주 변화)^배수 공식이에요.
// 개미는 차트 위에 있어요: 기운 나는 장면은 회복선 끝(그리는 펜 끝)을 타고 오르고, 우울한 장면은 바닥(지금 가격)에 머물러요.
// shortcut: 하락선의 출렁임과 회복선의 굴곡(wave)은 보기 좋게 넣은 모양이에요(과거 시세가 없어서). 시작·끝점과 큰 흐름은 공식 그대로예요.
export function stage(loss, cheer, comfort, { need = 0, up = true, buy = 100, cur = 100 * (1 - loss), L = up ? 2 : -2, variant = 0 } = {}) {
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
  const verb = up ? '오르면' : '내리면';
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
  const S = 0.66, H = 88 * S; // H: 발에서 치켜든 손까지 높이. 이만큼 내려 서면 선이 이마를 가리지 않아요
  const under = (inner) => `<g transform="translate(0 ${H.toFixed(1)})">${inner}</g>`;
  if (recovered) {
    fig = ant(150, BOT - 6, { s: S }) + ant(196, BOT - 6, { s: S, delay: 0.27 }) + word(173, BOT - 70, '짝짝짝!', 1.2, { loop: 0.55, size: 16 });
  } else if (m === 'happy' || m === 'strain') {
    const happy = m === 'happy';
    const boost = happy && cheer >= 2 ? `<g transform="translate(-16 ${H - 4}) rotate(-60)">${flame(0, 0, 1.15, 0.55)}</g>` : '';
    const say = happy ? (cheer > 0 ? '영차!' : '') : '영차…';
    let [lead, tail, dur] = happy ? [0.7, 0.58, recDur] : [0.42, 0.32, recDur];
    // 본주 10% 점 바로 밑에서 멈추면 점과 머리가 겹쳐요: 점보다 조금 앞에서 멈춰요
    if (Math.abs(need) > 0.15 && tickT > 0.28 && tickT < lead + 0.1) [lead, tail] = [tickT - 0.1, tickT - 0.21];
    const opt = (f, d, sc = S, pose = 'lift') => ({ pose, face: f, s: sc, delay: d, speed: happy ? 0.5 : 0.8 });
    const fA = happy ? 'happy' : 'fight', fB = happy ? 'happy' : 'worry';
    const shout = (t, x, y, anchor = 'start') => (t ? word(x, y, t, 1.3, { color: happy ? RED : '#4E5968', size: 15, loop: happy ? 1.1 : 1.4, anchor }) : '');
    // 올라가는 연출 4가지. 계산할 때마다 바뀌어요(variant). 모두 회복선 아래라 기준선·글자와 겹치지 않아요.
    const carry = () =>
      ride(under(boost + ant(0, 0, opt(fB, 0.25, S * 0.94))), 0.08, tail, dur)
      + ride(under(boost + ant(0, 0, opt(fA, 0))) + shout(say, 20, H * 0.55), 0.18, lead, dur);
    // 개미 행렬: 작은 개미들이 줄지어 선을 들어요. 멈출 자리가 선 시작점보다 왼쪽인 개미는 빼요('지금' 글자와 겹쳐요)
    const parade = () => {
      const sc = S * 0.78, h = 88 * sc;
      return [0, 1, 2, 3].filter((i) => lead - (3 - i) * 0.08 > 0.08).map((i) => ride(`<g transform="translate(0 ${h.toFixed(1)})">${ant(0, 0, opt(i % 2 ? fB : fA, i * 0.18, sc))}</g>${i === 2 ? shout(happy ? '영차 영차' : '끄응 영차', -6, h + 14) : ''}`,
        0.04 + i * 0.07, lead - (3 - i) * 0.08, dur)).join('');
    };
    // 목말 탑: 아래 개미가 위 개미 발을 받치고, 위 개미가 머리로 선을 받쳐요. 선 밑 공간이 모자라면 영차 들기로 바꿔요.
    const tower = () => {
      // 선 밑 공간에 맞춰 크기를 골라요(보통 → 조금 작게). 그래도 모자라면 영차 들기로 바꿔요.
      for (const sc of [S, S * 0.8, S * 0.68]) {
        const h = 88 * sc, from = Array.from({ length: 50 }, (_, i) => i / 50).find((t) => at(t)[1] + 2 * h - 4 <= BOT);
        if (from === undefined || from > lead - 0.12) continue;
        return `<g opacity="0">${hidden(1.1 + dur * 0.15)}${ride(`<g transform="translate(0 ${(2 * h - 4).toFixed(1)})">${ant(0, 0, opt(fB, 0.2, sc))}</g><g transform="translate(0 ${h.toFixed(1)})">${ant(0, 0, opt(fA, 0, sc))}</g>${shout(happy ? '하나 둘!' : '조금만 더…', 20, h)}`, from, lead, dur)}</g>`;
      }
      return carry();
    };
    // 통통 점프: 선 밑에서 뛰어올라 머리로 선을 튕겨요(점프 높이만큼 더 내려 서요)
    const hop = () => {
      const j = (inner) => `<g transform="translate(0 ${(H + 16 * S).toFixed(1)})">${inner}</g>`;
      return ride(j(ant(0, 0, opt(fB, 0.27, S * 0.94, 'cheer'))), 0.08, tail, dur)
        + ride(j(ant(0, 0, opt(fA, 0, S, 'cheer'))) + shout(happy ? '통통!' : '영차…', 20, H * 0.7), 0.18, lead, dur);
    };
    back = [carry, parade, tower, hop][((variant % 4) + 4) % 4]();
  } else {
    // 차트 바닥(회복선 아래 빈 자리)에 머물러요. 위로 장면 4가지, 계산할 때마다 바뀌어요(variant).
    // 회복선이 높아지는 오른쪽 바닥이라 선·기준선·글자와 겹치지 않아요. 말은 개미 왼쪽 바닥 높이에 둬요.
    const G = BOT - 2, [ax, ay] = [228, G], [bx, by] = [262, G];
    const say = (t, begin, size = 14) => word(ax - 20, ay - 22, t, begin, { color: GREY, size, anchor: 'end' });
    const down = m === 'down', fSad = down ? 'sad' : 'worry';
    const skyY = ay - 88; // 머리 위 소품 높이
    const rainy = () => {
      const cloud = `<g transform="translate(${ax + 18} ${skyY}) scale(.6) translate(${-(ax + 18)} ${-skyY})">${rain(ax + 18, skyY, down)}</g>`;
      return down
        ? cloud + ant(ax, ay, { pose: 'umbrella', face: 'worry', s: S }) + ant(bx - 6, by, { pose: 'sit', face: 'sad', s: S }) + heart(bx + 26, ay - 50, 3.6)
        : cloud + ant(ax, ay, { pose: 'slump', face: 'worry', s: S }) + ant(bx, by, { pose: 'pat', face: 'worry', s: S * 0.92, flip: true, delay: 0.3 })
          + say('끙…', 1.5);
    };
    // 담요와 차: 담요 두른 개미 옆에 다른 개미가 따뜻한 차를 놓아 줘요
    const blanket = () => {
      const quilt = `<g transform="translate(${ax.toFixed(1)} ${ay.toFixed(1)}) scale(${S})"><g opacity="0">${hidden(1.4)}
        <path d="M-25 -34 Q0 -42 25 -34 L31 0 H-31 Z" fill="#FFD9A8" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M-27 -22 H28 M-29 -11 H30" stroke="#F5B97A" stroke-width="3" stroke-dasharray="5 4"/></g></g>`;
      return ant(ax, ay, { pose: 'sit', face: fSad, s: S }) + quilt
        + ant(bx + 8, by, { pose: 'pat', face: 'worry', s: S * 0.92, flip: true, delay: 0.4 })
        + `<g opacity="0">${hidden(2)}${tea(ax + 14, ay - 11)}</g>` + say(down ? '호—' : '따뜻하게…', 2.2);
    };
    // 달밤: 나란히 앉아 초승달과 반짝이는 별을 봐요
    const night = () => {
      const star = (x, y, d) => `<path d="M${x} ${y - 4} L${x + 1.2} ${y - 1.2} L${x + 4} ${y} L${x + 1.2} ${y + 1.2} L${x} ${y + 4} L${x - 1.2} ${y + 1.2} L${x - 4} ${y} L${x - 1.2} ${y - 1.2}Z" fill="#FFC531" opacity="0">
        <animate attributeName="opacity" values="0;1;.3;1" keyTimes="0;.2;.6;1" dur="2.2s" begin="${d}s" repeatCount="indefinite"/></path>`;
      return `<g opacity="0"><animate attributeName="opacity" values="0;1" dur="1s" begin="1.2s" fill="freeze"/>
          <path transform="translate(${bx + 26} ${skyY + 8})" d="M0 -11 A11 11 0 1 0 0 11 A14 14 0 0 1 0 -11Z" fill="#FFC531"/></g>`
        + star(ax - 12, skyY + 14, 1.6) + star(ax + 12, skyY + 6, 2.1) + star(bx + 2, skyY + 18, 2.5) + star(ax - 36, skyY + 28, 1.9)
        + ant(ax, ay, { pose: 'sit', face: fSad, s: S }) + ant(bx + 4, by, { pose: 'sit', face: 'worry', s: S * 0.94, delay: 0.5 })
        + say(down ? '내일은 괜찮을 거야' : '오늘은 쉬자', 2.4, 13);
    };
    // 꼬옥 안아 주기: 어깨를 감싸 안고, 작은 하트가 둥실둥실 올라가요
    const hug = () => {
      const floatHeart = (x, d) => `<g transform="translate(${x} ${ay - 40})" opacity="0">
        <animate attributeName="opacity" values="0;.9;0" dur="2.4s" begin="${d}s" repeatCount="indefinite"/>
        <g><animateTransform attributeName="transform" type="translate" values="0 0;-3 -26" dur="2.4s" begin="${d}s" repeatCount="indefinite"/>
        <path d="M0 3 C-7 -2 -6 -9 -1.5 -8 C0 -8 0 -6.5 0 -6 C0 -6.5 0 -8 1.5 -8 C6 -9 7 -2 0 3Z" fill="${RED}"/></g></g>`;
      return ant(ax + 4, ay, { pose: 'slump', face: fSad, s: S }) + ant(ax + 22, ay - 1, { pose: 'pat', face: 'worry', s: S * 0.95, flip: true, delay: 0.2 })
        + floatHeart(ax + 14, 1.8) + floatHeart(ax + 30, 2.6) + floatHeart(ax - 2, 3.4)
        + say('토닥토닥', 1.9);
    };
    fig = [rainy, blanket, night, hug][((variant % 4) + 4) % 4]();
  }

  return `<svg viewBox="0 0 320 ${g}" font-family="Jua, 'Toss Product Sans', sans-serif" style="display:block;width:100%" role="img" aria-label="${recovered ? `매수가 ${fmt(buy)}보다 지금 가격 ${fmt(cur)}이 높아요` : `매수가 ${fmt(buy)}에서 ${fmt(cur)}로 ${pct(loss)}% 떨어졌고, 본주가 ${pct(need)}% ${verb} 본전이에요`}">
  ${sad ? `<rect width="320" height="${g}" rx="16" fill="${m === 'down' ? '#E5E8EB' : '#F2F4F6'}" opacity="0"><animate attributeName="opacity" values="0;1" dur="1s" begin="1s" fill="freeze"/></rect>` : ''}
  ${recovered ? '' : `<g>
    <rect x="${X0}" y="6" width="${up ? 232 : 220}" height="22" rx="11" fill="${up ? '#FFEEEE' : '#E8F3FF'}"/>
    <text x="${X0 + 10}" y="21.5" font-size="12" fill="${needColor}">${up ? '레버리지 · 본주가 ▲ 올라야 내 ETF가 올라요' : '인버스 · 본주가 ▼ 내려야 내 ETF가 올라요'}</text></g>
  <g opacity="0">${hidden(1.1 + recDur * 0.5)}<text x="${X0}" y="54" font-size="18" fill="#333D4B">본주가 <tspan fill="${needColor}">${up ? '▲' : '▼'} ${pct(need)}%</tspan> ${verb} 본전</text></g>`}
  <g>
    <animateTransform attributeName="transform" type="translate" values="0 0;-4 2;4 -2;-2 1;0 0" dur=".32s" begin=".7s" fill="freeze"/>
    <path d="M${X0} ${yb.toFixed(1)} H${X1}" stroke="#C9CED6" stroke-width="1.5" stroke-dasharray="4 4"/>
    <text x="${X0}" y="${(yb - 8).toFixed(1)}" font-size="12.5" fill="#6B7684">매수가 ${fmt(buy)}</text>
    <polyline points="${dropPts}" fill="none" stroke="${recovered ? RED : BLUE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
      <animate attributeName="stroke-dashoffset" values="1;0" dur=".7s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".55 0 .9 .4"/></polyline>
    <circle cx="${XM}" cy="${yc.toFixed(1)}" r="5" fill="${recovered ? RED : BLUE}" stroke="#fff" stroke-width="2" opacity="0">${hidden(0.68)}</circle>
    ${recovered ? word(XM + 10, yc + 4, `지금 ${fmt(cur)} · +${pct(cur / buy - 1)}%`, 0.7, { color: RED, size: 13, anchor: 'start' }) : `
    <circle cx="${XM}" cy="${yc.toFixed(1)}" r="5" fill="none" stroke="${BLUE}" stroke-width="2" opacity="0">
      <animate attributeName="r" values="5;20" dur=".6s" begin=".7s" ${EASE_OUT} keyTimes="0;1"/>
      <animate attributeName="opacity" values=".7;0" dur=".6s" begin=".7s"/></circle>
    ${word(XM - 7, yc + 13, `지금 ${fmt(cur)}`, 0.7, { color: BLUE, size: 13, anchor: 'end' })}
    ${word(XM - 7, yc + 28, `−${pct(loss)}%`, 0.75, { color: BLUE, size: 13, anchor: 'end' })}
    ${back}
    <path d="${recPath} L${X1} ${BOT} L${XM} ${BOT}Z" fill="${RED}" opacity="0"><animate attributeName="opacity" values="0;${sad ? 0.04 : 0.07}" dur=".8s" begin="${1.1 + recDur * 0.5}s" fill="freeze"/></path>
    <g opacity="${recOpacity}">
      <polyline points="${rec}" fill="none" stroke="${RED}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0"><animate attributeName="opacity" values="0;.12" dur=".6s" begin="${1.1 + recDur / 2}s" fill="freeze"/></polyline>
      <polyline points="${rec}" fill="none" stroke="${RED}" stroke-width="${sad ? 2.5 : 3.5}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
        <animate attributeName="stroke-dashoffset" values="${stepP.map((q) => 1 - q).join(';')}" keyTimes="${stepKT.join(';')}" dur="${recDur}s" begin="1.1s" fill="freeze" calcMode="spline" keySplines="${stepKS.join(';')}"/></polyline>
      ${stepDots}
    </g>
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

// 첫 화면 제목 옆에 서 있는 개미. 로고와 같은 모습이고, 배터리를 아끼려고 움직임은 빼요.
export const MASCOT = `<svg viewBox="-34 -102 88 106" font-family="Jua, sans-serif" aria-hidden="true" style="display:block"><path d="M27 0 V-94" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <path d="M28 -93 H54 L50 -84 L54 -75 H28Z" fill="${ACC}"/><text x="39.5" y="-80.5" font-size="10.5" text-anchor="middle" fill="#fff">영차</text>${ant(0, 0, { pose: 'cheer' })}</svg>`.replace(/<animate\w*[^>]*\/>/g, '');
