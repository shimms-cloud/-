// 매일 리셋되는 레버리지 ETF의 가격 ≈ 본주^배수 (변동성 0인 "꾸준한 경로" 기준).
// 그래서 본전까지 필요한 본주 변화 = (매수가/현재가)^(1/배수) - 1. 변동성이 있으면 실제로는 더 필요하다.
export function recovery(buy, cur, L) {
  if (!(buy > 0 && cur > 0) || !L) return null;
  if (cur >= buy) return { recovered: true };
  return { loss: 1 - cur / buy, etf: buy / cur - 1, under: (buy / cur) ** (1 / L) - 1 };
}

// 종목명에서 배수 추정. 못 읽으면 null (화면에서 사용자가 직접 고른다).
export function parseLeverage(name) {
  const m = /(\d(?:\.\d)?)\s*(?:x|배)/i.exec(name);
  const inv = /인버스|inverse|short|bear/i.test(name);
  let n = null;
  if (m) n = Number(m[1]);
  else if (/ultrapro/i.test(name)) n = 3;
  else if (/ultra/i.test(name)) n = 2;
  else if (/레버리지|leverage|bull|long/i.test(name)) n = 2;
  else if (inv) n = 1;
  return n === null ? null : inv ? -n : n;
}

// 위로는 손실률, 응원 모션 세기는 필요한 변화 폭으로 정한다. cheer -1 = 응원 모션 없음(위로만).
export function scene(loss, under) {
  const mag = Math.abs(under) * 100;
  const comfort = loss < 0.3 ? 0 : loss < 0.6 ? 1 : loss < 0.9 ? 2 : 3;
  const base = mag <= 10 ? 0 : mag <= 25 ? 1 : mag <= 50 ? 2 : 3;
  // 손실 -60~-90%는 응원을 작게(최대 1단계), -90% 이상이나 필요 변화 300% 이상은 위로만.
  const cheer = comfort === 3 || mag >= 300 ? -1 : comfort === 2 ? Math.min(base, 1) : base;
  return { comfort, cheer };
}

// 본주가 x(예: 0.1 = +10%)만큼 움직인 뒤 매수가 대비 손익. recovery()와 같은 '꾸준한 경로' 기준이라 x = under면 0이 된다.
export function lossAfter(buy, cur, L, x) {
  if (!(buy > 0 && cur > 0) || !L || !(x > -1)) return null;
  return (cur * (1 + x) ** L) / buy - 1;
}

// 오늘 ETF가 d(예: 0.032 = +3.2%)만큼 올랐을 때, 같은 상승이 몇 번 더 있어야 매수가에 닿는지. 오르지 않았거나 이미 본전이면 null.
export function timesLike(buy, cur, d) {
  if (!(buy > cur && cur > 0 && d > 0)) return null;
  return Math.ceil(Math.log(buy / cur) / Math.log(1 + d) - 1e-9);
}

// 지금 가격에 add주를 더 사면: 새 평단, 본전까지 필요한 본주 변화(before→after), 본주가 반대로 10% 더 가면 손실 금액(riskBefore→riskAfter).
// 좋아지는 숫자만 보여 주면 매수 권유처럼 읽혀서 위험도 항상 함께 돌려줘요. 손실 중이 아니거나 수량이 없으면 null.
export function addMore(buy, cur, L, have, add) {
  if (!(buy > cur && cur > 0 && have > 0 && add > 0) || !L) return null;
  const avg = (buy * have + cur * add) / (have + add);
  const worse = cur * (L > 0 ? 0.9 : 1.1) ** L;
  return {
    avg,
    before: (buy / cur) ** (1 / L) - 1,
    after: (avg / cur) ** (1 / L) - 1,
    riskBefore: (buy - worse) * have,
    riskAfter: (avg - worse) * (have + add),
  };
}
