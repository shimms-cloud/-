import { addMonth, ymd } from './calc.js';
const KEY = 'two-pockets-demo-1';

// 서버 없이 눌러보는 예시. 숨긴 항목은 실제 규칙과 똑같이 걸러서 보여준다.
export function demoStore(emit) {
  const today = ymd(new Date()), M = today.slice(0, 7);
  const back = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
  let uid = 'a', seq = 0, d;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장소가 막힌 브라우저 */ }
  d ??= sample();
  const id = () => `n${Date.now()}${seq++}`;

  function sample() {
    let k = 0;
    const T = (type, date, name, amount, cat, who, o = {}) => ({
      id: `t${k++}`, type, date, year: date.slice(0, 4), name, amount, cat, who, payer: who, pay: 'credit', avoid: false, private: false, by: who === 'joint' ? 'a' : who, ...o });
    const P = (kind, name, amount, who, o = {}) => ({ id: `p${k++}`, kind, name, amount, who, payer: who, start: addMonth(M, -8), end: null, private: false, by: 'a', ...o });
    const V = (...v) => Object.fromEntries(v.map((x, i) => [addMonth(M, i - v.length + 1), x * 10000]));
    const A = (name, cat, who, values, o = {}) => ({ id: `s${k++}`, name, cat, who, values, private: false, by: who === 'b' ? 'b' : 'a', ...o });
    return {
      couple: { id: 'demo', members: ['a', 'b'], names: { a: '하루', b: '보리' }, ratio: 50 }, me: { a: {}, b: {} }, closes: {},
      tx: [
        T('spend', back(0), '점심 김치찌개', 9500, '식비', 'a'), T('spend', back(0), '라떼', 5200, '카페', 'a', { avoid: true }),
        T('spend', back(1), '저녁 파스타', 46000, '식비', 'joint', { payer: 'a' }), T('spend', back(1), '택시', 13800, '교통', 'b', { avoid: true, pay: 'debit' }),
        T('spend', back(3), '영화 두 장', 30000, '문화', 'joint', { payer: 'b' }), T('spend', back(4), '장보기', 62400, '생활', 'joint', { payer: 'a' }),
        T('spend', back(5), '겨울 신발', 89000, '쇼핑', 'b'), T('spend', back(6), '깜짝 선물', 128000, '선물', 'a', { private: true }),
        T('spend', back(8), '헬스장', 55000, '건강', 'a', { pay: 'debit' }), T('spend', back(11), '삼겹살', 58000, '식비', 'joint', { payer: 'b' }),
        T('spend', back(12), '브런치', 27000, '식비', 'b'), T('spend', back(15), '버스 충전', 50000, '교통', 'b', { pay: 'debit' }),
        T('irregular', back(9), '친구 결혼식 축의금', 100000, '경조사', 'a', { pay: 'etc' }),
        T('irregular', `${addMonth(M, -2)}-14`, '가을 여행 숙소', 240000, '여행', 'joint', { payer: 'b' }),
        ...[4, 3, 2, 1, 0].flatMap((n, i) => [T('side', `${addMonth(M, -n)}-01`, '블로그 광고', [18000, 32000, 47000, 61000, 84000][i], '', 'a'),
          T('side', `${addMonth(M, -n)}-01`, '앱테크', [9000, 12000, 11000, 16000, 21000][i], '', 'b')]),
        T('saved', back(2), '도시락 싸간 날', 9000, '', 'b'), T('cost', back(7), '블로그 도메인', 15000, '', 'a'),
      ].filter((t) => t.date <= today),
      plans: [P('income', '월급', 3100000, 'a'), P('income', '월급', 2800000, 'b', { by: 'b' }), P('saving', '적금', 900000, 'a'), P('saving', '청약·적금', 800000, 'b', { by: 'b' }),
        P('fixed', '월세', 550000, 'a'), P('fixed', '보험', 98000, 'b', { by: 'b' }), P('fixed', '통신비', 62000, 'a'), P('fixed', '같이 보는 OTT', 17000, 'joint', { payer: 'a' }),
        P('budget', '생활비·용돈', 700000, 'a'), P('budget', '생활비·용돈', 650000, 'b', { by: 'b' }), P('budget', '데이트 비용', 400000, 'joint')],
      assets: [A('전세 보증금', '집·보증금', 'a', V(5000, 5000, 5000, 5000, 5000, 5000)), A('주식 계좌', '투자', 'a', V(820, 870, 850, 930, 990, 1060)), A('ETF', '투자', 'b', V(560, 600, 640, 655, 700, 745)),
        A('적금', '예적금', 'a', V(900, 990, 1080, 1170, 1260, 1350)), A('예금', '예적금', 'b', V(1700, 1780, 1860, 1940, 2020, 2100)),
        A('여행 통장', '예적금', 'joint', V(60, 90, 120, 95, 125, 155)), A('연금저축', '연금', 'b', V(310, 340, 370, 400, 430, 460)), A('보증금 대출', '대출', 'a', V(3000, 2950, 2900, 2850, 2800, 2750))],
    };
  }
  function push(save = true) {
    if (save) try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 이번 화면에서만 유지 */ }
    const see = (x) => !x.private || x.by === uid;
    emit({ phase: 'ready', uid, couple: d.couple, me: d.me[uid], closes: d.closes, tx: d.tx.filter(see), plans: d.plans.filter(see), assets: d.assets.filter(see) });
  }
  setTimeout(() => push(false));
  return {
    demo: true, needYears() {}, async signIn() {}, async invite() { return 'EXAMPLE234'; },
    async signOut() { location.hash = ''; location.reload(); },
    write(ops) {
      for (const o of ops) {
        if (o.col === 'closes') { if (o.data) d.closes[o.id] = o.data; else delete d.closes[o.id]; continue; }
        d[o.col] = d[o.col].filter((x) => x.id !== o.id);
        if (o.data) d[o.col].push({ ...o.data, id: o.id ?? id() });
      }
      push();
    },
    setCouple(p) { Object.assign(d.couple, p); push(); },
    setMe(p) { Object.assign(d.me[uid], p); push(); },
    swap() { uid = uid === 'a' ? 'b' : 'a'; push(false); },
    reset() { d = sample(); push(); },
  };
}
