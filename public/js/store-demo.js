import { addMonth, ymd } from './calc.js';
import { demoPhotos } from './demo-photos.js';
const KEY = 'two-pockets-demo-2';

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
    const next = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return ymd(x); };
    const E = (date, time, title, o = {}) => ({ id: `e${k++}`, date, time, title, who: 'joint', by: 'a', private: false, ...o });
    const at = (n, h, m) => { const x = new Date(); x.setDate(x.getDate() - n); x.setHours(h, m, 0, 0); return x.getTime(); };
    return {
      photos: { [M]: { url: demoPhotos.cover, private: false, by: 'a' }, ...Object.fromEntries(['pasta', 'movie', 'market'].map((n) => [n, { url: demoPhotos[n], private: false, by: 'a' }])) },
      chat: [{ id: 'c0', by: 'b', at: at(1, 21, 40), text: '파스타 사진 잘 나왔다' }, { id: 'c1', by: 'a', at: at(1, 21, 42), text: '이번 달 사진은 이걸로 할까?' }, { id: 'c2', by: 'b', at: at(1, 21, 43), text: '눈 오는 날 찍은 걸로 하자!' }],
      events: [E(next(2), '19:00', '전시 보고 저녁'), E(next(6), '', '보리 부모님 생신', { by: 'b' }), E(back(4), '15:00', '같이 장보기')],
      inbox: { a: [{ id: 'i1', text: `[Web발신]\n신한카드(1234)승인 하*루 18,500원(일시불)${today.slice(5).replace('-', '/')} 12:30 김밥천국 누적432,000원` }, { id: 'i2', text: '신한카드 18,500원 결제 김밥천국' },
        { id: 'i3', text: `KB국민체크(5678) 하*루님 ${back(1).slice(5).replace('-', '/')} 18:20 23,800원 이마트 성수점 잔액 512,300원` }], b: [] },
      couple: { id: 'demo', members: ['a', 'b'], names: { a: '하루', b: '보리' }, ratio: 50, read: { a: at(1, 21, 42), b: at(1, 21, 43) }, limits: { 식비: 400000, 카페: 60000, 쇼핑: 80000 } }, me: { a: {}, b: {} }, closes: {},
      tx: [
        T('spend', back(0), '점심 김치찌개', 9500, '식비', 'a'), T('spend', back(0), '라떼', 5200, '카페', 'a', { avoid: true }),
        T('spend', back(1), '저녁 파스타', 46000, '식비', 'joint', { payer: 'a', photo: 'pasta', note: '비 피하려고 들어갔는데 인생 파스타', react: { b: '최고' }, comments: [{ by: 'b', text: '여기 또 가자', at: Date.now() - 36e5 }] }), T('spend', back(1), '택시', 13800, '교통', 'b', { avoid: true, pay: 'debit' }),
        T('spend', back(3), '영화 두 장', 30000, '문화', 'joint', { payer: 'b', photo: 'movie', note: '둘 다 울었음' }), T('spend', back(4), '장보기', 62400, '생활', 'joint', { payer: 'a', photo: 'market', note: '귤 너무 많이 삼' }),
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
        P('fixed', '월세', 550000, 'a', { day: 1 }), P('fixed', '보험', 98000, 'b', { by: 'b' }), P('fixed', '통신비', 62000, 'a', { day: 25 }), P('fixed', '같이 보는 OTT', 17000, 'joint', { payer: 'a' }),
        P('budget', '생활비·용돈', 700000, 'a'), P('budget', '생활비·용돈', 650000, 'b', { by: 'b' }), P('budget', '데이트 비용', 400000, 'joint')],
      assets: [A('전세 보증금', '집·보증금', 'a', V(5000, 5000, 5000, 5000, 5000, 5000)), A('주식 계좌', '투자', 'a', V(820, 870, 850, 930, 990, 1060)), A('ETF', '투자', 'b', V(560, 600, 640, 655, 700, 745)),
        A('적금', '예적금', 'a', V(900, 990, 1080, 1170, 1260, 1350)), A('예금', '예적금', 'b', V(1700, 1780, 1860, 1940, 2020, 2100)),
        A('여행 통장', '예적금', 'joint', V(60, 90, 120, 95, 125, 155)), A('연금저축', '연금', 'b', V(310, 340, 370, 400, 430, 460)), A('보증금 대출', '대출', 'a', V(3000, 2950, 2900, 2850, 2800, 2750))],
    };
  }
  function push(save = true) {
    if (save) try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 이번 화면에서만 유지 */ }
    const see = (x) => !x.private || x.by === uid;
    emit({ phase: 'ready', uid, couple: d.couple, me: d.me[uid], closes: d.closes, tx: d.tx.filter(see), plans: d.plans.filter(see), assets: d.assets.filter(see), events: d.events.filter(see), inbox: d.inbox[uid], chat: d.chat, photos: Object.fromEntries(Object.entries(d.photos).filter(([, p]) => see(p)).map(([k, p]) => [k, p.url])) });
  }
  setTimeout(() => push(false));
  return {
    demo: true, needYears() {}, needPhotos() {},
    savePhoto: (pid, blob, meta) => new Promise((done, no) => {
      const f = new FileReader(); f.onerror = no;
      f.onload = () => { d.photos[pid] = { url: f.result, private: false, by: uid, who: 'joint', ...meta }; push(); done(); };
      f.readAsDataURL(blob);
    }),
    async signIn() {}, async invite() { return 'EXAMPLE234'; },
    async signOut() { location.hash = ''; location.reload(); },
    write(ops) {
      for (const o of ops) {
        if (o.col === 'photos') { if (o.patch) Object.assign(d.photos[o.id] ?? {}, o.patch); else delete d.photos[o.id]; continue; }
        if (o.col === 'inbox') { d.inbox[uid] = d.inbox[uid].filter((x) => x.id !== o.id); continue; }
        if (o.patch || o.comment) {
          const x = d[o.col].find((y) => y.id === o.id);
          if (o.comment) x.comments = [...(x.comments ?? []), o.comment];
          for (const [path, val] of Object.entries(o.patch ?? {})) { const [a, b] = path.split('.'); if (b) x[a] = { ...x[a], [b]: val }; else x[a] = val; }
          continue;
        }
        if (o.col === 'closes') { if (o.data) d.closes[o.id] = o.data; else delete d.closes[o.id]; continue; }
        d[o.col] = d[o.col].filter((x) => x.id !== o.id);
        if (o.data) d[o.col].push({ ...o.data, id: o.id ?? id() });
      }
      push();
    },
    async newInbox() {}, inboxUrl: () => null,
    async receive(texts) { d.inbox[uid].push(...texts.map((text) => ({ id: id(), text }))); push(); },
    setCouple(p) { for (const [k, x] of Object.entries(p)) { const [a, b] = k.split('.'); d.couple[a] = b ? { ...d.couple[a], [b]: x } : x; } push(); },
    setMe(p) { Object.assign(d.me[uid], p); push(); },
    swap() { uid = uid === 'a' ? 'b' : 'a'; push(false); },
    reset() { d = sample(); push(); },
  };
}
