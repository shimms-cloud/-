// 신용카드 등 소득공제 추정. 2026년 귀속 기준이며 2027년 추가 한도는 개정 예정 내용이다.
// 다른 공제(부양가족, 월세, 의료비 등)는 넣지 않는다.
const RULES = {
  2025: { pension: 0.045, extra: [3e6, 2e6] },
  2026: { pension: 0.0475, extra: [3e6, 2e6] },
  2027: { pension: 0.05, extra: [2e6, 1e6] },
};
const ruleOf = (y) => RULES[y] ?? RULES[y > 2027 ? 2027 : 2025];
const PENSION_CAP = 6.59e6 * 12;

export function cardDeduction({ salary, credit, debit, transit, year }) {
  let rest = salary * 0.25, d = 0;
  for (const [amount, rate] of [[credit, 0.15], [debit, 0.3], [transit, 0.4]]) {
    const over = Math.max(0, amount - rest);
    rest = Math.max(0, rest - amount);
    d += over * rate;
  }
  const high = salary > 7e7 ? 1 : 0, limit = high ? 2.5e6 : 3e6;
  const extra = Math.min(Math.max(0, d - limit), transit * 0.4, ruleOf(year).extra[high]);
  return Math.round(Math.min(d, limit) + extra);
}

const earned = (s) => Math.min(2e7,
  s <= 5e6 ? s * 0.7 : s <= 1.5e7 ? 3.5e6 + (s - 5e6) * 0.4 : s <= 4.5e7 ? 7.5e6 + (s - 1.5e7) * 0.15
    : s <= 1e8 ? 1.2e7 + (s - 4.5e7) * 0.05 : 1.475e7 + (s - 1e8) * 0.02);
const BRACKETS = [[1.4e7, 0.06, 0], [5e7, 0.15, 1.26e6], [8.8e7, 0.24, 5.76e6], [1.5e8, 0.35, 1.544e7], [3e8, 0.38, 1.994e7],
  [5e8, 0.4, 2.594e7], [1e9, 0.42, 3.594e7], [Infinity, 0.45, 6.594e7]];

function tax(salary, card, year) {
  const insurance = Math.min(salary, PENSION_CAP) * ruleOf(year).pension + salary * (0.03595 * 1.1314 + 0.009);
  const base = Math.max(0, salary - earned(salary) - 1.5e6 - insurance - card);
  const [, rate, minus] = BRACKETS.find(([top]) => base <= top);
  const t = base * rate - minus;
  const cap = salary <= 3.3e7 ? 7.4e5 : salary <= 7e7 ? Math.max(6.6e5, 7.4e5 - (salary - 3.3e7) * 0.008)
    : salary <= 1.2e8 ? Math.max(5e5, 6.6e5 - (salary - 7e7) * 0.5) : Math.max(2e5, 5e5 - (salary - 1.2e8) * 0.5);
  const credit = Math.min(cap, t <= 1.3e6 ? t * 0.55 : 7.15e5 + (t - 1.3e6) * 0.3);
  return Math.max(0, t - credit) * 1.1; // 지방소득세 10% 포함
}
export const saved = (p) => Math.round(tax(p.salary, 0, p.year) - tax(p.salary, cardDeduction(p), p.year));

export function compare(people, amount, year) {
  return people.flatMap((p, person) => ['debit', 'credit'].map((card) => ({
    person, card, gain: saved({ ...p, year, [card]: p[card] + amount }) - saved({ ...p, year }),
  }))).sort((a, b) => b.gain - a.gain);
}
