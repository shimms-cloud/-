import { addMonth, ymd } from './calc.js';
import { demoPhotos } from './demo-photos.js';
const BIN = ['tx', 'plans', 'assets', 'events', 'pockets'];
const KEY = 'two-pockets-demo-7';

// 서버 없이 눌러보는 예시. 숨긴 항목은 실제 규칙과 똑같이 걸러서 보여준다.
export function demoStore(emit, type) {
  const today = ymd(new Date()), M = today.slice(0, 7);
  const back = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
  let uid = 'a', seq = 0, d;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장소가 막힌 브라우저 */ }
  d ??= sample();
  if (type) d.couple.type = type;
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
      photos: { [M]: { url: demoPhotos.cover, private: false, by: 'a' }, [addMonth(M, -1)]: { url: demoPhotos.sea, private: false, by: 'b' }, ...Object.fromEntries(['pasta', 'movie', 'market', 'cafe'].map((n) => [n, { url: demoPhotos[n], private: false, by: 'a' }])) },
      chat: [{ id: 'c0', by: 'b', at: at(1, 21, 40), text: '파스타 사진 잘 나왔다' }, { id: 'c1', by: 'a', at: at(1, 21, 42), text: '이번 달 사진은 이걸로 할까?' }, { id: 'c2', by: 'b', at: at(1, 21, 43), text: '눈 오는 날 몽이 사진으로 하자!' }],
      events: [E(back(411), '', '사귄 날', { every: 'first' }), E(next(2), '19:00', '전시 보고 저녁'), E(next(6), '', '보리 부모님 생신', { by: 'b' }), E(back(4), '15:00', '같이 장보기')],
      pockets: [{ id: 'w0', name: '제주 여행', goal: 600000, date: back(60), who: 'joint', by: 'a', private: false }, { id: 'w1', name: '결혼기념일 선물', goal: 300000, date: back(20), who: 'joint', by: 'b', private: false },
        ...[['w0', 150000, 'a', 55], ['w0', 150000, 'b', 40], ['w0', 80000, 'a', 10], ['w1', 70000, 'b', 12]].map(([into, amount, by, n]) => ({ id: `w${k++}-`, into, amount, by, date: back(n), who: 'joint', private: false }))],
      couple: { id: 'demo', members: ['a', 'b'], names: { a: '하루', b: '보리' }, ratio: 50, type: 'couple', color: 'white', read: { a: at(1, 21, 42), b: at(1, 21, 43) }, limits: { 식비: 400000, 카페: 60000, 쇼핑: 80000 } }, me: { a: {}, b: {} }, closes: {},
      tx: [
        T('spend', back(0), '점심 김치찌개', 9500, '식비', 'a'), T('spend', back(0), '라떼', 5200, '카페', 'a', { avoid: true }),
        T('spend', back(1), '저녁 파스타', 46000, '식비', 'joint', { payer: 'a', photo: 'pasta', note: '비 피하려고 들어갔는데 인생 파스타', react: { b: '최고' }, comments: [{ by: 'b', text: '여기 또 가자', at: Date.now() - 36e5 }] }), T('spend', back(1), '택시', 13800, '교통', 'b', { avoid: true, pay: 'debit' }),
        T('spend', back(3), '영화 두 장', 30000, '문화', 'joint', { payer: 'b', photo: 'movie', note: '둘 다 울었음' }), T('spend', back(4), '장보기', 62400, '생활', 'joint', { payer: 'a', photo: 'market', note: '귤 너무 많이 삼' }),
        T('spend', back(5), '겨울 신발', 89000, '쇼핑', 'b'), T('spend', back(6), '깜짝 선물', 128000, '선물', 'a', { private: true }),
        T('spend', back(8), '헬스장', 55000, '건강', 'a', { pay: 'debit' }), T('spend', back(11), '삼겹살', 58000, '식비', 'joint', { payer: 'b' }),
        T('spend', back(12), '브런치', 27000, '식비', 'b'), T('spend', back(15), '버스 충전', 50000, '교통', 'b', { pay: 'debit' }),
        T('irregular', back(9), '친구 결혼식 축의금', 100000, '경조사', 'a', { pay: 'etc' }),
        T('irregular', `${addMonth(M, -2)}-14`, '가을 여행 숙소', 240000, '여행', 'joint', { payer: 'b' }),
        T('spend', `${addMonth(M, -1)}-${today.slice(8)}`, '바다 앞 카페', 14000, '카페', 'joint', { payer: 'b', photo: 'cafe', note: '파도 소리 들으면서 멍때리기' }),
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
    const all = d; d = Object.fromEntries(Object.entries(all).map(([k, l]) => [k, BIN.includes(k) ? l.filter((x) => !x.gone) : l])); d.trash = BIN.flatMap((col) => all[col].filter((x) => x.gone && see(x)).map((x) => ({ ...x, col })));
    emit({ phase: 'ready', uid, couple: d.couple, me: d.me[uid], closes: d.closes, tx: d.tx.filter(see), plans: d.plans.filter(see), assets: d.assets.filter(see), events: d.events.filter(see), pockets: d.pockets.filter(see), trash: d.trash, invite: null, wait: null, chat: d.chat, photos: Object.fromEntries(Object.entries(d.photos).filter(([, p]) => see(p))
      .map(([k, p]) => [k, p.url])) });
    d = all;
  }
  setTimeout(() => push(false));
  return {
    demo: true, needMonths() {}, needPhotos() {},
    savePhoto: (pid, blob, meta) => new Promise((done, no) => {
      const f = new FileReader(); f.onerror = no;
      f.onload = () => { d.photos[pid] = { url: f.result, private: false, by: uid, who: 'joint', ...meta }; push(); done(); };
      f.readAsDataURL(blob);
    }),
    async signIn() {}, stopWait() {},
    async dropPhoto(slot, name, date) { const p = id(); d.photos[p] = d.photos[slot]; delete d.photos[slot]; d.tx.push({ id: id(), type: 'photo', name, amount: 0, date, year: date.slice(0, 4), who: 'joint', by: uid, private: false, photo: p, slot, gone: Date.now() }); push(); },
    async restore(x, date) {
      const o = d[x.col].find((y) => y.id === x.id);
      if (x.type === 'photo') { const pic = d.photos[x.photo]; if (d.photos[x.slot]) await this.dropPhoto(x.slot, x.name, date); d.photos[x.slot] = pic; o.type = 'restored'; } else delete o.gone;
      push();
    },
    async signOut() { location.hash = ''; location.reload(); },
    write(ops) {
      if (d.couple.ended) throw new Error('frozen');
      for (const o of ops) {
        if (o.col === 'photos') { if (o.patch) Object.assign(d.photos[o.id] ?? {}, o.patch); else delete d.photos[o.id]; continue; }
        if (!o.data && BIN.includes(o.col) && !o.patch && !o.comment && o.react === undefined) { d[o.col].find((y) => y.id === o.id).gone = Date.now(); continue; }
        if (o.react !== undefined || o.comment) {
          const x = d[o.col].find((y) => y.id === o.id);
          if (o.comment) x.comments = [...(x.comments ?? []), { ...o.comment, by: uid }];
          if (o.react !== undefined) x.react = { ...x.react, [uid]: o.react };
          continue;
        }
        if (o.col === 'closes') { if (o.data) d.closes[o.id] = o.data; else delete d.closes[o.id]; continue; }
        d[o.col] = d[o.col].filter((x) => x.id !== o.id);
        if (o.data) d[o.col].push({ ...o.data, id: o.id ?? id() });
      }
      push();
    },
    async end() { Object.assign(d.couple, { ended: Date.now(), endedBy: uid }); push(); },
    async askBack(on) { d.couple.back = on ? uid : undefined; push(); },
    async undoEnd() { for (const k of ['ended', 'endedBy', 'back']) delete d.couple[k]; push(); },
    async restart() { this.reset(); },
    async archive() {
      const photos = await Promise.all(Object.entries(d.photos).map(async ([k, p]) => [k, Uint8Array.from(p.url.includes(';base64,') ? atob(p.url.split(',')[1]) : decodeURIComponent(p.url.slice(p.url.indexOf(',') + 1)), (x) => x.charCodeAt(0))]));
      return { tx: d.tx.filter((t) => !t.gone && (!t.private || t.by === uid)), chat: d.chat, photos, missed: 0 };
    },
    setCouple(p) { for (const [k, x] of Object.entries(p)) { const [a, b] = k.split('.'); d.couple[a] = b ? { ...d.couple[a], [b]: x } : x; } push(); },
    setMe(p) { Object.assign(d.me[uid], p); push(); },
    swap() { uid = uid === 'a' ? 'b' : 'a'; push(false); },
    reset() { const t = d.couple.type; d = sample(); d.couple.type = t; push(); },
  };
}
