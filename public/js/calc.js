// 화면·서버와 무관한 돈 계산. 달은 'YYYY-MM', 날짜는 'YYYY-MM-DD' 문자열이다.
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthOf = (date) => date.slice(0, 7);
export const sum = (list, f = (x) => x.amount) => list.reduce((s, x) => s + f(x), 0);

export function addMonth(m, n) {
  const [y, mo] = m.split('-').map(Number);
  const k = y * 12 + mo - 1 + n;
  return `${Math.floor(k / 12)}-${pad((k % 12) + 1)}`;
}
export const lastMonths = (m, n) => Array.from({ length: n }, (_, i) => addMonth(m, i - n + 1));

export function daysLeft(m, today) {
  const [y, mo] = m.split('-').map(Number);
  const total = new Date(y, mo, 0).getDate();
  if (monthOf(today) > m) return 0;
  if (monthOf(today) < m) return total;
  return total - Number(today.slice(8)) + 1;
}

export const monthsOf = (y) => Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`);
export const plansIn = (plans, m) => plans.filter((p) => p.start <= m && (!p.end || p.end >= m));
// m은 달('2026-12')이나 해('2026')
export const txIn = (tx, m, ...types) => tx.filter((t) => t.date.startsWith(m) && (!types.length || types.includes(t.type)));

export function summary(tx, plans, m, closed) {
  const P = plansIn(plans, m);
  const k = (kind) => sum(P.filter((p) => p.kind === kind));
  const income = k('income'), saving = k('saving'), fixed = k('fixed'), budget = k('budget'), carried = sum(P.filter((p) => p.carry));
  const spent = sum(txIn(tx, m, 'spend')), irregular = sum(txIn(tx, m, 'irregular'));
  const variable = closed ? spent : Math.max(budget - carried, spent); // 넘겨받은 돈은 지난달 수입이라 이번 달 수입에서 또 빼지 않는다
  return { income, saving, fixed, budget, spent, irregular, variable, left: income - saving - fixed - variable - irregular };
}

// 지난달 주머니에 남은 돈. 숨긴 예산이나 기록이 섞여 있으면 결과도 숨겨야 한다.
export function leftover(tx, plans, m, who) {
  const p = addMonth(m, -1), has = plansIn(plans, p).filter((x) => x.kind === 'budget' && x.who === who), out = txIn(tx, p, 'spend').filter((t) => t.who === who);
  return { amount: Math.max(0, sum(has) - sum(out)), private: [...has, ...out].some((x) => x.private) };
}
// 할부가 이 달에 몇 번째인지. 중간에 고쳐 기간이 잘려도 처음 달(from)부터 센다.
export const nth = (p, m) => (Number(m.slice(0, 4)) - Number(p.from.slice(0, 4))) * 12 + Number(m.slice(5)) - Number(p.from.slice(5)) + 1;

// 낸 사람은 더하고 부담할 사람은 뺀다. 공동 통장(payer=joint)으로 낸 돈은 주고받을 게 없다.
export function settle(tx, plans, m, [a, b], ratioA) {
  const items = [...txIn(tx, m, 'spend', 'irregular'), ...plansIn(plans, m).filter((p) => p.kind === 'fixed')];
  let balA = 0, joint = 0;
  for (const it of items) {
    const payer = it.payer ?? it.who;
    if (it.who === 'joint') joint += it.amount;
    if (payer === 'joint') continue;
    const shareA = it.who === 'joint' ? (it.amount * ratioA) / 100 : it.who === a ? it.amount : 0;
    balA += (payer === a ? it.amount : 0) - shareA;
  }
  balA = Math.round(balA);
  return balA >= 0 ? { from: b, to: a, amount: balA, joint } : { from: a, to: b, amount: -balA, joint };
}

// 반복 항목 수정/삭제(patch=null). 지난달 기록이 남도록 기간을 잘라 새 항목으로 잇는다.
export function editPlan(old, m, patch, onlyThis) {
  const { id, ...base } = old;
  const ops = [];
  const before = base.start < m;
  const after = onlyThis && (!base.end || base.end > m);
  if (before) ops.push({ id, data: { ...base, end: addMonth(m, -1) } });
  if (patch) ops.push({ id: before ? undefined : id, data: { ...base, ...patch, start: m, end: onlyThis ? m : base.end } });
  if (after) ops.push({ id: before || patch ? undefined : id, data: { ...base, start: addMonth(m, 1) } });
  if (!ops.length) ops.push({ id, data: null });
  return ops;
}

export function assetValue(asset, m) {
  const key = Object.keys(asset.values).filter((k) => k <= m).sort().pop();
  return key ? asset.values[key] : 0;
}
export function netWorth(assets, m) {
  const gross = sum(assets.filter((a) => a.cat !== '대출'), (a) => assetValue(a, m));
  const debt = sum(assets.filter((a) => a.cat === '대출'), (a) => assetValue(a, m));
  return { gross, debt, net: gross - debt };
}

export function weekStart(today) {
  const [y, m, d] = today.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  return ymd(t);
}
export function weekAvoid(tx, today) {
  const from = weekStart(today);
  const list = tx.filter((t) => t.type === 'spend' && t.avoid && t.date >= from && t.date <= today);
  return { total: sum(list), count: list.length };
}

// 같이 모으는 주머니. 넣은 돈은 한 건씩 따로 저장해 둘이 동시에 넣어도 사라지지 않는다. 꺼낸 돈은 음수다.
// shortcut: 주머니를 지우면 넣은 기록은 보이지 않게 남는다(되살릴 때 필요). 가계부를 지울 때 함께 지워진다. 쌓여서 느려지면 그때 같이 지운다.
export const pocketsOf = (list) => list.filter((x) => !x.into).map((p) => { const adds = list.filter((x) => x.into === p.id).sort((a, b) => b.date.localeCompare(a.date)); return { ...p, adds, saved: sum(adds) }; }).sort((a, b) => a.date.localeCompare(b.date));

export const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
export function man(n) {
  const sign = n < 0 ? '-' : '', v = Math.abs(Math.round(n));
  if (v < 10000) return `${sign}${v.toLocaleString('ko-KR')}원`;
  const all = Math.floor(v / 10000), eok = Math.floor(all / 10000), rest = all % 10000;
  return sign + [eok && `${eok.toLocaleString('ko-KR')}억`, rest && `${rest.toLocaleString('ko-KR')}만`].filter(Boolean).join(' ') + '원';
}

// 나가는 날(day)을 적은 고정비를 그 달의 날짜로 바꾼다. 31일은 짧은 달의 마지막 날로 본다.
export function bills(plans, m) {
  const [y, mo] = m.split('-').map(Number), last = new Date(y, mo, 0).getDate();
  return plansIn(plans, m).filter((p) => p.kind === 'fixed' && p.day).map((p) => ({ ...p, date: `${m}-${pad(Math.min(p.day, last))}` }));
}
// 처음 날을 1일로 센다. 100일은 99일 뒤다.
const utc = (d) => Date.parse(`${d}T00:00Z`);
export const dayCount = (from, to) => Math.round((utc(to) - utc(from)) / 864e5) + 1;
// 그 달의 일정. 해마다 오는 날은 그 해 날짜로, 처음 만난 날은 주년과 100일 단위까지 펼친다.
export function eventsIn(events, m) {
  const [y, mo] = m.split('-').map(Number), last = new Date(y, mo, 0).getDate();
  return events.flatMap((e) => {
    if (!e.every) return monthOf(e.date) === m ? [e] : [];
    if (m < monthOf(e.date)) return [];
    const out = [], n = y - Number(e.date.slice(0, 4));
    if (e.date.slice(5, 7) === m.slice(5)) out.push({ ...e, date: `${m}-${pad(Math.min(Number(e.date.slice(8)), last))}`, title: e.every === 'first' && n ? `${e.title} ${n}주년` : e.title });
    if (e.every === 'first') for (let d = Math.ceil(Math.max(1, dayCount(e.date, `${m}-01`)) / 100) * 100; d <= dayCount(e.date, `${m}-${last}`); d += 100) out.push({ ...e, date: new Date(utc(e.date) + (d - 1) * 864e5).toISOString().slice(0, 10), title: `${e.title} ${d.toLocaleString('ko-KR')}일` });
    return out;
  });
}
export function upcoming(plans, events, today, days = 7) {
  const [y, m, d] = today.split('-').map(Number), end = ymd(new Date(y, m - 1, d + days)), now = monthOf(today);
  return [...eventsIn(events, now), ...eventsIn(events, addMonth(now, 1)), ...bills(plans, now), ...bills(plans, addMonth(now, 1))]
    .filter((x) => x.date >= today && x.date <= end).sort((a, b) => a.date.localeCompare(b.date));
}

// 이 달 결산. 두 사람 화면과 공유 카드가 같도록 공동으로 쓴 돈만 본다.
export function recap(tx, plans, m) {
  const l = txIn(tx, m, 'spend').filter((t) => t.who === 'joint' && !t.private), cats = new Map();
  for (const t of l) cats.set(t.cat, (cats.get(t.cat) ?? 0) + t.amount);
  const budget = sum(plansIn(plans, m).filter((p) => p.kind === 'budget' && p.who === 'joint')), spent = sum(l);
  return { budget, spent, rate: budget ? Math.round((spent / budget) * 100) : null, top: [...cats].sort((a, b) => b[1] - a[1])[0] ?? null };
}
// 말이 많이 오간 기록, 사진이나 한 줄이 있는 기록 순서로 하이라이트를 고른다.
export const heat = (t) => ((t.comments?.length ?? 0) + Object.values(t.react ?? {}).filter(Boolean).length) * 10 + !!t.photo + !!t.note;
// 한 달이나 한 해를 추억으로 읽는다. 숨긴 기록은 두 사람 화면이 달라지지 않게 뺀다.
export function memory(tx, m) {
  const l = txIn(tx, m, 'spend', 'irregular').filter((t) => t.who === 'joint' && !t.private);
  const seen = new Map();
  for (const t of l) (seen.get(t.name) ?? seen.set(t.name, new Set()).get(t.name)).add(t.date);
  const [place, days] = [...seen].sort((a, b) => b[1].size - a[1].size)[0] ?? [];
  return { days: new Set(l.map((t) => t.date)).size, total: sum(l), big: l.reduce((a, t) => (!a || heat(t) - heat(a) > 0 || (heat(t) === heat(a) && t.amount > a.amount) ? t : a), null), place: days?.size > 1 ? place : null, visits: days?.size ?? 0 };
}
// 한 달 전과 1년 전 오늘. 사진이나 한 줄이 있는 기록만 꺼낸다.
// 받침에 맞춘 이에요/예요
export const ieyo = (w) => { const k = String(w).charCodeAt(String(w).length - 1) - 0xac00; return k >= 0 && k < 11172 && k % 28 === 0 ? '예요' : '이에요'; };
export function onThisDay(tx, today) {
  const d = today.slice(8), at = (m) => `${m}-${d}`;
  return [['1년 전 오늘', at(addMonth(monthOf(today), -12))], ['한 달 전 오늘', at(addMonth(monthOf(today), -1))]]
    .flatMap(([ago, date]) => tx.filter((t) => t.date === date && (t.photo || t.note)).map((t) => ({ ago, t })));
}
