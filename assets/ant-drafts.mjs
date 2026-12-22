// 개미 시안 5종(고르는 중, 앱에는 아직 안 써요). src/scene.js 의 ant()와 같은 약속: 발 가운데 (0,0), 키 약 96, pose·face 이름도 같아요.
const L = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const E = (x, y, rx, ry, c, ex = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" ${ex}/>`;
const F = (d, c, ex = '') => `<path d="${d}" fill="${c}" ${ex}/>`;
const both = (f) => f(-1) + f(1);
const TEAR = '#5DB4FF', ACC = '#FF5A3C';
const drop = (x, y, k = 1) => F(`M${x} ${y} q${4 * k} ${6 * k} 0 ${9 * k} q${-4 * k} ${-3 * k} 0 ${-9 * k}z`, TEAR);

// 팔: 동작마다 손 위치만 달라요. sx,sy 어깨 / R 머리 반폭(팔이 얼굴을 가리지 않게 바깥으로 돌아가요)
function arms(pose, { sx = 12, sy = -29, R = 29, c, w = 7.5, hand }) {
  const h = (x, y) => (hand ? E(x, y, 5.4, 5.4, hand) : '');
  const a = {
    cheer: (o) => [`M${sx * o} ${sy} Q${(R + 6) * o} ${sy + 1} ${(R + 9) * o} ${sy - 29}`, (R + 9) * o, sy - 29],
    lift: (o) => [`M${sx * o} ${sy} C${(R + 10) * o} ${sy - 2} ${(R + 10) * o} -60 ${(R + 2) * o} -84`, (R + 2) * o, -84],
    down: (o) => [`M${sx * o} ${sy} Q${(sx + 9) * o} ${sy + 5} ${(sx + 8) * o} ${sy + 16}`, (sx + 8) * o, sy + 16],
    out: (o) => [`M${sx * o} ${sy} Q${(sx + 14) * o} ${sy + 3} ${(R + 9) * o} ${sy - 5}`, (R + 9) * o, sy - 5],
    knee: (o) => [`M${sx * o} ${sy + 2} Q${(sx + 8) * o} ${sy + 12} ${(sx - 4) * o} ${sy + 16}`, (sx - 4) * o, sy + 16],
  };
  const [l, r] = { cheer: ['cheer', 'cheer'], lift: ['lift', 'lift'], slump: ['down', 'down'], pat: ['down', 'out'], sit: ['knee', 'knee'], umbrella: ['down', 'out'] }[pose];
  return [[l, -1], [r, 1]].map(([k, o]) => { const [d, x, y] = a[k](o); return L(d, c, w) + h(x, y); }).join('');
}
const raised = (pose) => pose === 'cheer' || pose === 'lift';
const legs = (pose, c, w = 8, shoe = c) => pose === 'sit'
  ? both((o) => L(`M${8 * o} -9 L${19 * o} -5`, c, w) + E(22 * o, -5, 5, 6, shoe))
  : both((o) => L(`M${7 * o} -10 V-4`, c, w) + E(8.5 * o, -3, 7, 3.8, shoe));
const umbrella = (pose, x = 38, y = -34) => pose === 'umbrella'
  ? L(`M${x} ${y} V-104`, '#2B2F38', 2.6) + F(`M${x - 42} -100 Q${x - 4} -142 ${x + 34} -100 Q${x + 25} -106 ${x + 15} -100 Q${x + 5} -106 ${x - 4} -100 Q${x - 13} -106 ${x - 23} -100 Q${x - 33} -106 ${x - 42} -100Z`, '#3182F6') : '';
const place = (x, y, { s = 1, flip }, inner) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${inner}</g>`;
const low = (pose) => pose === 'sit' || pose === 'slump';

// 밝은 얼굴용 표정(어두운 잉크)
function face(f, { y = -52, g = 12, ink, r = 4.2, blush = '#FF9C94', mouth = '#D8434E' }) {
  const ch = both((o) => E((g + 7.5) * o, y + 7.5, 4.6, 3, blush, 'opacity=".8"'));
  const dot = (o, dy = 0) => E(g * o, y + dy, r, r * 1.18, ink) + E(g * o + 1.4, y + dy - 1.9, r * 0.36, r * 0.36, '#fff');
  if (f === 'happy') return ch + both((o) => dot(o)) + F(`M-6.5 ${y + 4.5} Q0 ${y + 6} 6.5 ${y + 4.5} Q6 ${y + 14} 0 ${y + 14} Q-6 ${y + 14} -6.5 ${y + 4.5}Z`, ink) + F(`M-3.8 ${y + 11.4} Q0 ${y + 8.6} 3.8 ${y + 11.4} Q2 ${y + 13.4} 0 ${y + 13.4} Q-2 ${y + 13.4} -3.8 ${y + 11.4}Z`, mouth);
  if (f === 'fight') return ch + both((o) => L(`M${(g + 4) * o} ${y - 4.5} L${(g - 4) * o} ${y} L${(g + 4) * o} ${y + 3.5}`, ink, 3)) + L(`M-5.5 ${y + 10} q2.75 -4 5.5 0 q2.75 4 5.5 0`, ink, 2.6);
  if (f === 'worry') return ch + both((o) => dot(o, 1) + L(`M${(g + 5) * o} ${y - 7} L${(g - 3) * o} ${y - 10.5}`, ink, 2.4)) + L(`M-4 ${y + 11} q4 -4 8 0`, ink, 2.6) + drop(g + 13, y - 16);
  return ch + both((o) => L(`M${(g - 5) * o} ${y + 0.5} Q${g * o} ${y + 5} ${(g + 5) * o} ${y + 1.5}`, ink, 2.9) + L(`M${(g + 5) * o} ${y - 6} L${(g - 3) * o} ${y - 9.5}`, ink, 2.4) + drop((g + 1) * o, y + 5, 0.95)) + L(`M-4.5 ${y + 13} q4.5 -5 9 0`, ink, 2.6);
}
const band = (yTop, R, sad) => {
  if (sad) return F(`M${-R + 1} ${yTop + 5} q-9 5 -9 17 q5 1 8 -3 q0 -7 5 -10z`, ACC) + F(`M${-R} ${yTop + 4} Q0 ${yTop - 6} ${R} ${yTop + 4} L${R + 0.6} ${yTop + 11} Q0 ${yTop + 1} ${-R - 0.6} ${yTop + 11}Z`, ACC);
  const t = [-7, -2];
  return F(`M${-R + 1} ${yTop + 3} q-9 ${t[0]} -15 ${t[1]} q3 6 15 4z M${-R + 1} ${yTop + 5} q-7 4 -11 11 q7 0 12 -8z`, ACC)
    + F(`M${-R} ${yTop + 4} Q0 ${yTop - 6} ${R} ${yTop + 4} L${R + 0.6} ${yTop + 11} Q0 ${yTop + 1} ${-R - 0.6} ${yTop + 11}Z`, ACC);
};
const antennae = (c, tip, sad, { x = 9, y = -78, w = 3.6, r = 4 } = {}) => both((o) => sad
  ? L(`M${x * o} ${y} Q${(x + 7) * o} ${y - 14} ${(x + 17) * o} ${y - 5}`, c, w) + E((x + 17) * o, y - 4, r, r, tip)
  : L(`M${x * o} ${y} Q${(x + 1) * o} ${y - 13} ${(x + 10) * o} ${y - 15}`, c, w) + E((x + 11) * o, y - 15, r, r, tip));

// 1 찹쌀떡: 크고 말랑한 머리, 크림색 얼굴
function mochi(x, y, o = {}) {
  const { pose = 'cheer', face: f = 'happy' } = o, C = '#7A3550', D = '#5C2339', sad = low(pose), dy = pose === 'sit' ? 9 : pose === 'slump' ? 4 : 0;
  return place(x, y, o, legs(pose, D) + (raised(pose) ? arms(pose, { c: D, R: 31 }) : '') + E(0, -20, 17, 16, C) + L('M-15 -20 Q0 -14 15 -20 M-14 -12 Q0 -6 14 -12', '#A85D79', 2.8)
    + `<g transform="translate(0 ${dy})">` + antennae(D, ACC, sad)
    + F('M0 -83 C20 -83 31 -72 31 -56 C31 -40 19 -33 0 -33 C-19 -33 -31 -40 -31 -56 C-31 -72 -20 -83 0 -83Z', C)
    + F('M0 -69 C16 -69 25 -61 25 -51 C25 -40 14 -36 0 -36 C-14 -36 -25 -40 -25 -51 C-25 -61 -16 -69 0 -69Z', '#FFF0E6')
    + band(-75, 27, sad) + face(f, { y: -53, g: 11.5, ink: '#33141F' }) + '</g>'
    + (raised(pose) ? '' : arms(pose, { c: D, R: 31 })) + umbrella(pose, 40));
}

// 2 옆모습 일개미: 머리·가슴·배가 옆으로 이어지는 진짜 개미 모양
function side(x, y, o = {}) {
  const { pose = 'cheer', face: f = 'happy' } = o, C = '#A63D2F', D = '#7E2A20', S = '#C9604F', sad = low(pose), sit = pose === 'sit';
  const up = pose === 'lift', ch = pose === 'cheer', hy = sad ? 9 : up ? -1 : -3;
  const lg = (x0, x1, x2, c) => L(`M${x0} -20 L${x1} -13 L${x2} -2.5`, c, 5.2);
  const hind = lg(-6, -15, -19, D) + lg(4, 13, 14, D) + lg(-3, -7, -7, D);
  const front = up ? L('M4 -30 C-6 -48 -8 -68 0 -85', D, 5.4) + L('M12 -26 C52 -20 60 -58 53 -85', D, 5.4)
    : ch ? L('M4 -28 Q-8 -42 -8 -62', D, 5.4) + L('M12 -24 Q50 -14 55 -40', D, 5.4)
      : pose === 'pat' || pose === 'umbrella' ? L('M12 -22 Q30 -14 44 -26', D, 5) : L('M12 -20 L22 -14 L25 -2', D, 4.6);
  const ex = 27, ey = -47;
  const lidless = (cx, w) => E(cx, ey, w, 7.4, '#fff') + E(cx + 1.6, ey + (sad ? 2.2 : 0.4), w * 0.58, 4.6, '#2A1512') + E(cx + 2.8, ey - 1.6, 1.5, 1.5, '#fff');
  const eyes = f === 'happy' ? lidless(21, 6) + lidless(35, 4.8)
    : f === 'fight' ? L('M16 -52 L25 -47 L16 -43 M40 -52 L32 -47 L40 -43', '#fff', 3)
      : f === 'worry' ? lidless(21, 6) + lidless(35, 4.8) + L('M14 -56 L24 -60 M41 -56 L33 -60', '#fff', 2.4) + drop(8, -66)
        : L('M15 -47 Q21 -42 26 -46 M31 -46 Q35 -42 40 -46', '#fff', 2.8) + L('M14 -53 L23 -57 M41 -53 L33 -57', '#fff', 2.4) + drop(20, -42, 0.95) + drop(36, -42, 0.95);
  const mouth = f === 'happy' ? F('M23 -39 Q28 -38 34 -39 Q33 -31.5 28.5 -31.5 Q24 -31.5 23 -39Z', '#FFD9D2') : f === 'fight' ? L('M23 -35 q2.5 -3.5 5 0 q2.5 3.5 5 0', '#fff', 2.4) : L('M24 -33 q4 -4 8 0', '#fff', 2.4);
  o = { ...o, s: (o.s ?? 1) * 0.9 };
  return place(x - 6 * o.s, y, o, '<g>' + `<g transform="rotate(${ch ? -7 : 0} -10 0)">`
    + hind + (raised(pose) ? front : '') + E(-26, -30, 21, 17, C, 'transform="rotate(12 -26 -30)"') + L('M-29 -45 Q-22 -31 -29 -16 M-39 -41 Q-34 -31 -39 -21', S, 3) + E(2, -27, 12, 10.5, C)
    + `<g transform="translate(0 ${hy})">` + (sad ? L('M16 -64 Q10 -78 2 -70 M34 -64 Q42 -78 51 -68', D, 3.6) + E(1, -69, 3.8, 3.8, D) + E(52, -67, 3.8, 3.8, D) : L('M20 -66 L19 -80 L28 -87 M33 -66 L38 -78 L48 -81', D, 3.6) + E(29, -88, 3.8, 3.8, D) + E(49, -81, 3.8, 3.8, D))
    + E(26, -47, 25, 22.5, C) + E(12, -39, 4, 2.8, '#FF9C8C', 'opacity=".8"') + E(43, -39, 3, 2.4, '#FF9C8C', 'opacity=".8"') + eyes + mouth + '</g>' + (raised(pose) ? '' : front) + '</g></g>' + umbrella(pose, 44, -26));
}

// 3 안전모 일개미: 노란 안전모가 멀리서도 보이고, 우울하면 모자를 푹 눌러써요
function helmet(x, y, o = {}) {
  const { pose = 'cheer', face: f = 'happy' } = o, C = '#E0A066', D = '#A9693A', Y = '#FFC21F', YD = '#E89F00', sad = low(pose), dy = pose === 'sit' ? 9 : pose === 'slump' ? 4 : 0;
  const hat = `<g transform="${sad ? 'translate(-1 1) rotate(-9 0 -66)' : f === 'fight' ? 'translate(0 1)' : ''}">`
    + both((k) => L(`M${11 * k} -84 Q${12 * k} -95 ${20 * k} -96`, D, 3.6) + E(21 * k, -96, 4, 4, D))
    + F('M-27 -65 C-27 -83 -15 -91 0 -91 C15 -91 27 -83 27 -65Z', Y) + F('M-6 -65 V-89.8 Q0 -92 6 -89.8 V-65Z', YD, 'opacity=".45"')
    + `<rect x="-33" y="-68" width="66" height="7.5" rx="3.75" fill="${YD}"/>` + E(0, -76, 7.5, 7.5, '#fff') + F('M0 -81 L4.8 -73 H-4.8Z', '#F04452') + '</g>';
  const hands = arms(pose, { c: D, R: 30, hand: '#fff' }).replace(/fill="#fff"/g, 'fill="#fff" stroke="#A9693A" stroke-width="1.6"');
  return place(x, y, o, legs(pose, '#4A5160', 8.5, '#363C48') + (raised(pose) ? hands : '') + F('M-15 -31 Q0 -37 15 -31 L18 -9 Q0 -3 -18 -9Z', ACC) + F('M-17 -21 Q0 -16 17 -21 L17.6 -15.5 Q0 -10.5 -17.6 -15.5Z', '#FFE58A')
    + (raised(pose) ? '' : hands)
    + `<g transform="translate(0 ${dy})">` + E(0, -56, 28, 24, C) + face(f, { y: -50, g: 11.5, ink: '#40230F', blush: '#FF8A75' }) + hat + '</g>' + umbrella(pose, 39));
}

// 4 빨강·파랑 개미: 오르면 빨강, 힘들면 파랑. 몸 색이 곧 기분이에요
function duo(x, y, o = {}) {
  const { pose = 'cheer', face: f = 'happy' } = o, blue = f === 'sad' || (f === 'worry' && pose !== 'pat' && pose !== 'umbrella');
  const [C, D, H] = blue ? ['#4A93FA', '#2468D6', '#8DBDFF'] : ['#FA5560', '#CF2C3B', '#FF9AA0'], sad = low(pose), dy = pose === 'sit' ? 9 : pose === 'slump' ? 4 : 0;
  const Yc = -57, eye = (k, dyy = 0) => E(11.5 * k, Yc, 8.6, 10, '#fff') + E(10 * k, Yc + 1.4 + dyy, 4.7, 5.6, '#1F2430') + E(10 * k + 1.7, Yc - 1 + dyy, 1.8, 1.8, '#fff');
  const lid = (k) => F(`M${22 * k} ${Yc + 1} L${1.5 * k} ${Yc - 8} L${1.5 * k} ${Yc - 13} H${22 * k}Z`, C);
  const fc = f === 'happy' ? both((k) => eye(k)) + F('M-7 -43.5 Q0 -42 7 -43.5 Q6 -34.5 0 -34.5 Q-6 -34.5 -7 -43.5Z', '#6B0F1C') + F('M-4 -37 Q0 -40 4 -37 Q2 -35 0 -35 Q-2 -35 -4 -37Z', '#FFB3B8')
    : f === 'fight' ? both((k) => L(`M${16.5 * k} -63 L${7 * k} -57 L${16.5 * k} -51`, '#fff', 3.8)) + L('M-6 -41.5 q3 -4 6 0 q3 4 6 0', '#fff', 3)
      : both((k) => eye(k, 1.6) + lid(k)) + L('M-5 -39 q5 -5 10 0', '#fff', 3) + (f === 'sad' ? both((k) => drop(14 * k, -49, 1.1).replace(TEAR, '#D7EBFF')) : '');
  return place(x, y, o, legs(pose, D) + (raised(pose) ? arms(pose, { c: D, R: 30, w: 8 }) : '') + E(0, -19, 17.5, 16, C) + L('M-14 -17 Q0 -11 14 -17', H, 2.8) + `<g transform="translate(0 ${dy})">` + antennae(D, D, sad, { w: 4.4, r: 4.8 })
    + E(0, -57, 29, 25.5, C) + E(-15, -74, 6.5, 3.2, H, 'transform="rotate(-28 -15 -74)"') + both((k) => E(22 * k, -46, 4.4, 2.8, H, 'opacity=".85"')) + fc + '</g>' + (raised(pose) ? '' : arms(pose, { c: D, R: 30, w: 8 })) + umbrella(pose, 40));
}

// 5 직장인 개미: 까만 개미에 큰 흰 눈, 와이셔츠. 신나면 넥타이를 머리에 둘러요
function office(x, y, o = {}) {
  const { pose = 'cheer', face: f = 'happy' } = o, C = '#35313D', T = ACC, sad = low(pose), dy = pose === 'sit' ? 9 : pose === 'slump' ? 4 : 0, party = f === 'happy' || f === 'fight';
  const Yc = -54, eye = (k, dyy = 0) => E(10.5 * k, Yc, 10, 11.5, '#fff') + E(8.2 * k, Yc + 1.5 + dyy, 4.8, 5.8, '#1D1A24') + E(8.2 * k + 1.7, Yc - 0.8 + dyy, 1.8, 1.8, '#fff');
  const lid = (k) => F(`M${22 * k} ${Yc + 1} L${0.4 * k} ${Yc - 9} L${0.4 * k} ${Yc - 14} H${22 * k}Z`, C);
  const ch = both((k) => E(22 * k, -43, 4.2, 2.8, '#FF8C98', 'opacity=".9"'));
  const fc = f === 'happy' ? both((k) => eye(k)) + F('M-6.5 -40.5 Q0 -39 6.5 -40.5 Q6 -33 0 -33 Q-6 -33 -6.5 -40.5Z', '#FF7A8A')
    : f === 'fight' ? both((k) => L(`M${16.5 * k} -60 L${6.5 * k} -54 L${16.5 * k} -48`, '#fff', 3.8)) + L('M-6 -39 q3 -4 6 0 q3 4 6 0', '#fff', 3)
      : both((k) => eye(k, 1.8) + lid(k)) + L('M-5 -37 q5 -4.5 10 0', '#fff', 2.8) + (f === 'sad' ? both((k) => drop(14 * k, -45, 1.1)) : '');
  const tieHead = F('M-28 -66 Q0 -80 28 -66 L28.4 -59.5 Q0 -73 -28.4 -59.5Z', T) + F('M24 -68 L33 -66 L31 -59 L25 -60Z', '#D93E22') + F('M31 -65 L39 -50 L35 -42 L29 -47 L28 -61Z', T) + L('M31 -55 L36 -51', '#FFD2C7', 2.2);
  const tieNeck = `<g transform="translate(${sad ? 2 : 0} ${sad ? 2 : 0}) rotate(${sad ? 9 : 0} 0 -32)">` + F('M-3.6 -33 H3.6 L2.6 -28 H-2.6Z', '#D93E22') + F('M-2.6 -28 H2.6 L5 -14 L0 -9 L-5 -14Z', T) + '</g>';
  const sleeves = arms(pose, { c: '#fff', R: 30, w: 6.4, hand: C }).replace(/<path d="([^"]+)" stroke="#fff"/g, '<path d="$1" stroke="#C9D1DC" stroke-width="9" fill="none" stroke-linecap="round"/><path d="$1" stroke="#fff"');
  return place(x, y, o, legs(pose, '#3E5C8F', 9, '#1F1C26') + (raised(pose) ? sleeves : '') + F('M-15 -32 Q0 -38 15 -32 L17.5 -10 Q0 -5 -17.5 -10Z', '#fff', 'stroke="#C9D1DC" stroke-width="1.6"') + L('M0 -30 V-9', '#D5DBE4', 1.4)
    + (party ? '' : tieNeck) + (raised(pose) ? '' : sleeves)
    + `<g transform="translate(0 ${dy})">` + antennae(C, C, sad, { w: 4 }) + E(0, -56, 28.5, 24.5, C) + ch + fc + (party ? tieHead : '') + '</g>' + umbrella(pose, 40));
}

export const DRAFTS = [
  ['찹쌀떡 개미', mochi], ['옆모습 일개미', side], ['안전모 일개미', helmet], ['빨강·파랑 개미', duo], ['직장인 개미', office],
];
