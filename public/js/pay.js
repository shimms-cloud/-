// 카드 결제 문자나 앱 알림에서 금액, 가게, 날짜를 읽는다.
const pad = (n) => String(n).padStart(2, '0');
const AMOUNT = /(\d{1,3}(?:,\d{3})+|\d+)\s*원/g;
const TOTAL = /(누적|잔액|한도|총액|합계|포인트|적립|할인|이용가능)[^\d\n]{0,8}[\d,]+\s*원?/g;
const CARD = /(신한|KB국민|국민|KB|현대|삼성|롯데|우리|하나|NH농협|농협|NH|비씨|BC|씨티|IBK기업|기업|IBK|카카오뱅크|카카오페이|카카오|토스뱅크|토스|케이뱅크|네이버페이|새마을|신협|우체국|수협)/;
const NOISE = [
  /\[[^\]\n]*\]/g, new RegExp(`${CARD.source}\\s*(신용|체크)?\\s*(카드|뱅크|은행)?\\s*(신용|체크)?\\s*(카드)?\\s*(\\([^)\\n]*\\)|\\d{4})?`, 'g'),
  /[가-힣]\*+[가-힣]*\s*님?/g, /\(?\d{1,2}\s*개월\)?|\(?일시불\)?/g, /\d{1,2}:\d{2}(:\d{2})?/g,
  /(\d{4}[./-])?\d{1,2}[./-]\d{1,2}(?!\d)|\d{1,2}월\s*\d{1,2}일/g,
  /(해외|국내|온라인)?\s*(승인|결제|사용|이용|출금|취소)\s*(취소|완료|금액|내역|안내)?\s*(했어요|되었어요|됐어요|되었습니다|하셨습니다|했습니다)?/g, /[()|:]/g,
];

export const looksPay = (t) => /\[Web발신\]|승인|일시불|결제|출금|누적|잔액/.test(t) && /\d\s*원|USD|승인/.test(t);
export const splitPays = (t) => t.split(/(?=\[Web발신\])|\n\s*\n/).map((x) => x.trim()).filter(Boolean);

function when(text, today) {
  const m = text.match(/(?<![\d,])(\d{1,2})[/.-](\d{1,2})(?![\d,])|(\d{1,2})월\s*(\d{1,2})일/);
  const mo = Number(m?.[1] ?? m?.[3]), d = Number(m?.[2] ?? m?.[4]);
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return today;
  const y = Number(today.slice(0, 4)), date = `${y}-${pad(mo)}-${pad(d)}`;
  return date > today ? `${y - 1}${date.slice(4)}` : date; // 1월에 온 12월 결제는 지난해 것
}

export function parsePay(text, today) {
  const cancel = /취소/.test(text);
  const skip = /인증번호|인증 번호|\(광고\)|거절|한도초과|잔액부족|실패/.test(text) || (/입금/.test(text) && !/승인|결제/.test(text));
  const body = text.replace(TOTAL, '\n');
  const amount = Number([...body.matchAll(AMOUNT)][0]?.[1].replaceAll(',', '') ?? 0);
  const rest = NOISE.reduce((s, re) => s.replace(re, '\n'), body.replace(AMOUNT, '\n'));
  const name = rest.split('\n').map((x) => x.replace(/^[\s,.\-/]+|[\s,.\-/]+$/g, '').replace(/에서$/, '')).filter((x) => /[가-힣A-Za-z]/.test(x)).pop();
  return {
    amount, name: (name ?? '이름 없음').slice(0, 40), date: when(text, today), time: text.match(/\d{1,2}:\d{2}/)?.[0] ?? '',
    pay: /체크|카카오뱅크|토스뱅크|케이뱅크/.test(text) ? 'debit' : /출금/.test(text) ? 'etc' : 'credit', card: text.match(CARD)?.[0] ?? '', cancel, skip,
  };
}

// 같은 결제가 문자와 앱 알림으로 두 번 오면 하나로 묶는다. 글자까지 같고 시각이 없으면 다른 결제일 수 있어 묶지 않는다.
export function group(items, today) {
  const out = [];
  for (const it of items) {
    const p = parsePay(it.text, today);
    const twin = p.amount && out.find((o) => o.amount === p.amount && o.cancel === p.cancel && o.date === p.date
      && (o.time && p.time ? o.time === p.time : o.text !== it.text));
    if (twin) { twin.ids.push(it.id); if (!twin.time && p.time) Object.assign(twin, { ...p, text: it.text }); } else out.push({ ...p, ids: [it.id], text: it.text });
  }
  return out;
}
