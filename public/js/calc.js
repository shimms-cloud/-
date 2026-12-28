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

export const plansIn = (plans, m) => plans.filter((p) => p.start <= m && (!p.end || p.end >= m));
export const txIn = (tx, m, ...types) => tx.filter((t) => monthOf(t.date) === m && (!types.length || types.includes(t.type)));

export function summary(tx, plans, m, closed) {
  const P = plansIn(plans, m);
  const k = (kind) => sum(P.filter((p) => p.kind === kind));
  const income = k('income'), saving = k('saving'), fixed = k('fixed'), budget = k('budget');
  const spent = sum(txIn(tx, m, 'spend')), irregular = sum(txIn(tx, m, 'irregular'));
  const variable = closed ? spent : Math.max(budget, spent);
  return { income, saving, fixed, budget, spent, irregular, variable, left: income - saving - fixed - variable - irregular };
}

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

export const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
export function man(n) {
  const sign = n < 0 ? '-' : '', v = Math.abs(Math.round(n));
  if (v < 10000) return `${sign}${v.toLocaleString('ko-KR')}원`;
  const all = Math.floor(v / 10000), eok = Math.floor(all / 10000), rest = all % 10000;
  return sign + [eok && `${eok.toLocaleString('ko-KR')}억`, rest && `${rest.toLocaleString('ko-KR')}만`].filter(Boolean).join(' ') + '원';
}
