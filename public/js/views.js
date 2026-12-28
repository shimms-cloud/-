import * as c from './calc.js';
import { esc, venn, line, six, bar, icon } from './ui.js';
import { cardDeduction, saved, compare } from './tax.js';

const { won, man, sum } = c;
export const ASSET_CATS = { '집·보증금': '#8f6bb8', 투자: '#ff7a59', 예적금: '#2fb99d', 연금: '#ffd15c', 기타: '#a79bb3', 대출: '' };
export const KINDS = { income: '수입', saving: '저축', fixed: '고정비', budget: '변동비 예산' };
export const SIDE = { side: '부수입', saved: '아낀 돈', cost: '든 비용' };
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

export function helpers(s) {
  const [A, B] = s.couple.members, partner = s.couple.members.find((m) => m !== s.uid);
  const who = [A, B, 'joint'].filter(Boolean);
  const name = (w) => (w === 'joint' ? '공동' : s.couple.names[w] ?? '상대');
  const cls = (w) => (w === 'joint' ? 'J' : w === A ? 'A' : 'B');
  return { A, B, partner, who, name, cls, color: (w) => `var(--${cls(w).toLowerCase()})` };
}
const lock = (x) => (x.private ? '<span class="lock">나만 보기</span>' : '');
const mon = (m) => `${m.slice(0, 4)}년 ${Number(m.slice(5))}월`;
const monthNav = (m) => `<div class="month"><button data-act="month" data-v="-1" aria-label="이전 달">${icon('prev')}</button><span>${mon(m)}</span><button data-act="month" data-v="1" aria-label="다음 달">${icon('next')}</button></div>`;
const row = (act, id, main, sub, right) => `<li><button class="row" data-act="${act}" data-id="${esc(id)}"><span>${main}<small>${sub}</small></span><b>${right}</b></button></li>`;
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const empty = (t) => `<p class="note mute" style="margin-top:6px">${t}</p>`;

function transfer(s, h, m, ratio) {
  if (!h.B) return '';
  const t = c.settle(s.tx, s.plans, m, [h.A, h.B], ratio), done = s.closes[m]?.sent;
  if (!t.amount) return '';
  return `<button class="transfer" data-act="close"><span><small>${done ? '송금까지 끝났어요' : `공동으로 쓴 돈 ${won(t.joint)} 정산`}</small><b>${esc(h.name(t.from))}님이 ${esc(h.name(t.to))}님에게 ${won(t.amount)}</b></span></button>`;
}

export function home(s, ui) {
  const h = helpers(s), m = ui.month, close = s.closes[m], r = c.summary(s.tx, s.plans, m, !!close);
  const spent = c.txIn(s.tx, m, 'spend'), of = (w) => sum(spent.filter((t) => t.who === w));
  const cats = Object.entries(Object.groupBy ? Object.groupBy(spent, (t) => t.cat) : spent.reduce((o, t) => ((o[t.cat] ??= []).push(t), o), {}))
    .map(([k, v]) => [k, sum(v)]).sort((a, b) => b[1] - a[1]);
  const fixed = c.plansIn(s.plans, m).filter((p) => p.kind === 'fixed').sort((a, b) => b.amount - a.amount);
  const irr = c.txIn(s.tx, m, 'irregular').sort(byDate), year = sum(s.tx.filter((t) => t.type === 'irregular' && t.year === m.slice(0, 4)));
  const fp = pct(r.fixed, r.income), bp = pct(r.spent, r.budget);
  return `<div class="hero">${monthNav(m)}
    <p class="mute">${close ? '정산을 마친 이번 달 남은 돈' : '계획대로 쓰면 남는 돈'}</p><p class="big">${man(r.left)}</p>
    <small>수입 ${man(r.income)}에서 저축 ${man(r.saving)}, 고정비 ${man(r.fixed)}, 변동비 ${man(r.variable)}${r.irregular ? `, 비정기 ${man(r.irregular)}` : ''}을 뺐어요</small>
    <div class="venn">${venn(of(h.A), of(h.B), of('joint'))}<ul class="legend">${h.who.map((w) => `<li><span class="dot mute ${h.cls(w)}">${esc(h.name(w))}</span><b>${won(of(w))}</b></li>`).join('')}</ul></div></div>
    <section class="acts"><a class="btn" href="#log">쓴 돈 적기</a><button class="btn sub" data-act="plans">예산·고정비 짜기</button><button class="btn sub" data-act="close">${close ? '정산 보기' : `${Number(m.slice(5))}월 정산하기`}</button></section>
    ${h.B ? `<section class="tight">${transfer(s, h, m, close?.ratio ?? s.couple.ratio)}</section>` : `<section><div class="note"><h2>아직 혼자예요</h2><p class="mute">초대 코드를 보내면 같은 가계부를 함께 써요.</p><button class="btn" data-act="invite" style="margin-top:12px">초대 코드 만들기</button></div></section>`}
    <div class="cols"><section><div class="head"><h2>예산 대비 지출</h2><b class="${bp > 100 ? 'bad' : ''}">${r.budget ? `${bp}%` : ''}</b></div>
      ${r.budget ? `${bar([[Math.min(r.spent, r.budget), bp > 100 ? 'var(--bad)' : 'var(--b)'], [Math.max(0, r.budget - r.spent), 'transparent']])}<small>${man(r.budget)} 중 ${won(r.spent)}을 썼어요</small>` : ''}
      ${cats.length ? `<ul class="cats">${cats.map(([k, v]) => `<li><span>${esc(k)}</span><i style="--w:${(v / cats[0][1]) * 100}%"></i><b>${won(v)}</b></li>`).join('')}</ul>` : empty('이번 달 소비 기록이 없어요. 기록 탭에서 적으면 여기에 나뉘어 보여요.')}</section>
    <section><div class="head"><h2>고정비 점검</h2><b>${r.income ? `수입의 ${fp}%` : ''}</b></div>
      ${r.income && fixed.length ? `<small>${fp > 50 ? '수입의 절반을 넘어요. 큰 항목부터 줄일 수 있는지 살펴보세요.' : '수입의 절반 안에 있어요.'}</small>` : ''}
      ${fixed.length ? `<ul class="rows">${fixed.map((p) => row('plan', p.id, esc(p.name) + lock(p), `${esc(h.name(p.who))}${r.income ? `, 수입의 ${((p.amount / r.income) * 100).toFixed(1)}%` : ''}`, won(p.amount))).join('')}</ul>` : empty('월세, 보험, 통신비처럼 매달 나가는 돈을 예산·고정비에 넣어보세요.')}</section>
    <section><div class="head"><h2>비정기 지출</h2><button class="link" data-act="addTx" data-v="irregular">추가하기</button></div><small>경조사, 여행, 세금처럼 가끔 나가는 큰돈이에요. 올해 ${won(year)}</small>
      ${irr.length ? `<ul class="rows">${irr.map((t) => txRow(h, t)).join('')}</ul>` : ''}</section></div>`;
}

const txRow = (h, t) => row('tx', t.id, esc(t.name) + lock(t),
  [h.name(t.who), t.cat, t.payer !== t.who && `${h.name(t.payer)} 결제`, t.avoid && '아낄 수 있었어요'].filter(Boolean).map(esc).join(', '), won(t.amount));

function dayList(h, list) {
  const days = new Map();
  for (const t of [...list].sort(byDate)) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  return [...days].map(([d, l]) => `<div class="day"><span>${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일</span><span>${won(sum(l))}</span></div><ul class="rows">${l.map((t) => txRow(h, t)).join('')}</ul>`).join('');
}

export function log(s, ui) {
  const h = helpers(s), m = ui.month, w = ui.who ?? s.uid, avoid = c.weekAvoid(s.tx, ui.today);
  const mine = c.txIn(s.tx, m, 'spend').filter((t) => t.who === w), spent = sum(mine);
  const budget = sum(c.plansIn(s.plans, m).filter((p) => p.kind === 'budget' && p.who === w)), left = budget - spent, days = c.daysLeft(m, ui.today);
  return `<div class="hero"><h1>뭐에 썼나요?</h1><p class="mute" style="margin:4px 0 12px">여러 개를 한 번에 적어도 나눠서 정리해요.</p>
    <textarea id="draft" aria-label="쓴 돈 적기" style="color:var(--ink)" placeholder="점심 9000, 커피 4500&#10;택시 1만2천원">${esc(ui.draft)}</textarea>
    <div class="two" style="margin-top:10px;${ui.voice ? '' : 'grid-template-columns:1fr'}">${ui.voice ? `<button class="btn sub" data-act="voice">${ui.listening ? '듣는 중, 누르면 끝' : '말로 적기'}</button>` : ''}<button class="btn" data-act="split" style="background:var(--j);color:#28183a">나눠서 기록하기</button></div></div>
    <section>${avoid.count ? `<div class="note"><small>이번 주에 아낄 수 있었던 돈, ${avoid.count}건</small><h1>${won(avoid.total)}</h1><small>매주 이만큼 모으면 1년에 ${man(avoid.total * 52)}, 10년이면 ${man(avoid.total * 520)}이에요. 이자는 빼고 계산했어요.</small></div>` : ''}</section>
    <section><div class="month" style="margin:0">${monthNav(m).replace('<div class="month">', '').replace(/<\/div>$/, '')}</div>
      <div class="seg" role="group" aria-label="누구 기록">${h.who.map((x) => `<button data-act="who" data-v="${esc(x)}" aria-pressed="${x === w}">${esc(h.name(x))}</button>`).join('')}</div>
      <div class="note" style="margin-top:12px"><small>${Number(m.slice(5))}월에 쓴 돈, ${mine.length}건</small><h1>${won(spent)}</h1>
      ${budget ? `${bar([[Math.min(spent, budget), left < 0 ? 'var(--bad)' : h.color(w)], [Math.max(0, left), 'transparent']])}<p>${man(budget)} 중 <b class="${left < 0 ? 'bad' : 'good'}">${left < 0 ? `${won(-left)} 넘었어요` : `${won(left)} 남았어요`}</b></p>${left > 0 && days ? `<small>남은 ${days}일, 하루 ${won(Math.floor(left / days / 100) * 100)}씩 쓰면 돼요</small>` : ''}` : '<small>예산을 정하면 하루에 얼마씩 쓰면 되는지 알려드려요.</small>'}</div>
      ${dayList(h, mine)}</section>`;
}

export function side(s, ui) {
  const h = helpers(s), m = ui.month, y = m.slice(0, 4), all = s.tx.filter((t) => t.year === y && SIDE[t.type]);
  const tot = (l, k) => sum(l.filter((t) => t.type === k)), now = c.txIn(all, m), months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
  const v = months.map((x) => tot(c.txIn(all, x), 'side')), top = Math.max(...v, 1), i = Number(m.slice(5)) - 1;
  const net = (l) => tot(l, 'side') + tot(l, 'saved') - tot(l, 'cost');
  return `<div class="hero">${monthNav(m)}<p class="mute">부수입에 아낀 돈을 더하고 비용을 뺐어요</p><p class="big">${won(net(now))}</p>
      <div class="keys" style="margin-top:10px">${Object.entries(SIDE).map(([k, n]) => `<span><span class="mute">${n}</span> <b>${won(tot(now, k))}</b></span>`).join('')}</div>
      <div class="keys" style="margin-top:6px">${h.who.map((w) => `<span class="dot ${h.cls(w)}">${esc(h.name(w))} <b>${won(net(now.filter((t) => t.who === w)))}</b></span>`).join('')}</div></div>
    <section><button class="btn" data-act="addTx" data-v="side">부수입 적기</button></section>
    <div class="cols"><section><div class="head"><h2>${y}년 부수입</h2><b>${won(tot(all, 'side'))}</b></div>
      <div class="chart" role="img" aria-label="${v.map((x, k) => `${k + 1}월 ${won(x)}`).join(', ')}">${v.map((x, k) => `<div class="${k === i ? 'on' : ''}"><i style="height:${(x / top) * 100}%"></i>${k + 1}</div>`).join('')}</div>
      <small>올해 아낀 돈 ${won(tot(all, 'saved'))}, 든 비용 ${won(tot(all, 'cost'))}</small></section>
    <section><h2>${Number(m.slice(5))}월 내역</h2>${now.length ? `<ul class="rows">${now.sort(byDate).map((t) => row('tx', t.id, esc(t.name) + lock(t), `${Number(t.date.slice(5, 7))}월 ${Number(t.date.slice(8))}일, ${esc(h.name(t.who))}, ${SIDE[t.type]}`, (t.type === 'cost' ? '-' : '') + won(t.amount))).join('')}</ul>` : empty('앱테크, 블로그, 중고 판매처럼 월급 말고 들어온 돈을 적어보세요.')}</section></div>`;
}

export function assets(s, ui) {
  const h = helpers(s), m = ui.month, f = ui.owner ?? 'all', list = s.assets.filter((a) => f === 'all' || a.who === f);
  const n = c.netWorth(list, m), prev = c.netWorth(list, c.addMonth(m, -1)).net, diff = n.net - prev;
  const cats = Object.keys(ASSET_CATS).filter((k) => k !== '대출').map((k) => [k, sum(list.filter((a) => a.cat === k), (a) => c.assetValue(a, m))]).filter((x) => x[1]);
  const ms = six(m), pts = ms.map((x) => c.netWorth(list, x).net), own = h.who.map((w) => [w, c.netWorth(s.assets.filter((a) => a.who === w), m).gross]), total = sum(own, (x) => x[1]);
  return `<div class="hero">${monthNav(m)}<p class="mute">${f === 'all' ? '둘이 합친 순자산' : `${esc(h.name(f))} 순자산`}</p><p class="big">${man(n.net)}</p>
      <small>${diff ? `지난달보다 ${diff > 0 ? '+' : ''}${man(diff)}` : '지난달과 같아요'}${n.debt ? `, 자산 ${man(n.gross)}에서 대출 ${man(n.debt)}을 뺐어요` : ''}</small></div>
    <section class="seg" role="group" aria-label="누구 자산">${['all', ...h.who].map((w) => `<button data-act="owner" data-v="${esc(w)}" aria-pressed="${w === f}">${w === 'all' ? '합계' : esc(h.name(w))}</button>`).join('')}</section>
    <div class="cols"><div>${cats.length ? `<section><h2>무엇으로 갖고 있나</h2>${bar(cats.map(([k, v]) => [v, ASSET_CATS[k]]))}<div class="keys">${cats.map(([k, v]) => `<span class="dot" style="--c:${ASSET_CATS[k]}">${k} <b>${pct(v, n.gross)}%</b></span>`).join('')}</div></section>` : ''}
    ${total && f === 'all' ? `<section><h2>누구 이름으로</h2>${bar(own.map(([w, v]) => [v, h.color(w)]))}<div class="keys">${own.map(([w, v]) => `<span class="dot ${h.cls(w)}">${esc(h.name(w))} <b>${man(v)}</b></span>`).join('')}</div><small>대출을 빼기 전 금액이에요</small></section>` : ''}
    ${list.length ? `<section><h2>여섯 달 흐름</h2>${line(pts, ms, man)}</section>` : ''}</div>
    <section><div class="head"><h2>자산과 대출</h2><button class="link" data-act="addAsset">추가하기</button></div>
      ${list.length ? `<ul class="rows">${list.map((a) => [a, c.assetValue(a, m)]).sort((a, b) => b[1] - a[1]).map(([a, v]) => row('asset', a.id, esc(a.name) + lock(a), `${a.cat}, ${esc(h.name(a.who))}`, (a.cat === '대출' && v ? '-' : '') + man(v))).join('')}</ul><small>금액이 바뀐 달에만 고치면 돼요. 고치지 않은 달은 이전 금액을 이어 써요.</small>` : empty('통장, 주식, 보증금을 하나씩 넣으면 순자산과 흐름을 볼 수 있어요.')}</section></div>`;
}

export function more(s, ui) {
  const h = helpers(s), hidden = [...s.tx, ...s.plans, ...s.assets].filter((x) => x.private).length;
  const li = (act, t, sub) => `<li><button class="row" data-act="${act}"><span>${t}<small>${sub}</small></span></button></li>`;
  return `<div class="hero"><h1>더보기</h1></div>
    <section><ul class="rows"><li><a class="row" href="#tax" style="color:inherit;text-decoration:none"><span>연말정산 카드 비교<small>누구 카드로 쓰는 게 유리한지 봐요</small></span></a></li>
      ${li('names', '이름과 분담 비율', `${esc(h.name(h.A))} ${s.couple.ratio}%${h.B ? `, ${esc(h.name(h.B))} ${100 - s.couple.ratio}%` : ''}`)}
      ${h.B ? '' : li('invite', '상대방 초대하기', '코드는 7일 동안 쓸 수 있어요')}
      ${ui.demo ? '' : li('csv', '엑셀용 파일로 내보내기', `${ui.month.slice(0, 4)}년 기록을 CSV로 받아요`)}
      ${ui.demo ? li('reset', '예시 데이터 되돌리기', '눌러보며 바꾼 내용을 처음으로 돌려요') : li('signOut', '로그아웃', '이 기기에 저장된 사본도 지워요')}</ul></section>
    <section><h2>나만 보기</h2><p class="mute">내 항목 중 ${hidden}개를 숨겼어요. 숨긴 항목은 상대방 화면과 합계에서 빠져서 두 사람이 보는 숫자가 다를 수 있어요. 공동 항목은 숨길 수 없어요.</p></section>`;
}

export const taxInput = (s, ui, w) => ({ salary: 0, credit: 0, debit: 0, transit: 0, ...s.me.tax?.[ui.taxYear]?.[w] });
export function taxResult(s, ui) {
  const h = helpers(s), ppl = [h.A, h.B].filter(Boolean), data = ppl.map((w) => taxInput(s, ui, w)), ready = data.filter((d) => d.salary);
  if (!ready.length) return empty('연봉을 넣으면 바로 계산해요.');
  const cards = ppl.map((w, i) => {
    const d = { ...data[i], year: ui.taxYear }; if (!d.salary) return '';
    const used = d.credit + d.debit + d.transit, line25 = d.salary * 0.25;
    return `<div class="note" style="margin-top:10px"><b class="dot ${h.cls(w)}">${esc(h.name(w))}</b>${bar([[Math.min(used, line25), h.color(w)], [Math.max(0, line25 - used), 'transparent']])}
      <p>${used < line25 ? `${man(line25 - used)} 더 써야 공제가 시작돼요` : `공제액 ${man(cardDeduction(d))}, 줄어드는 세금 약 <b>${won(Math.round(saved(d) / 100) * 100)}</b>`}</p><small>연봉의 25%인 ${man(line25)}부터 공제해요</small></div>`;
  }).join('');
  if (ready.length < 2) return `${cards}<p class="mute" style="margin-top:12px">두 사람 연봉을 모두 넣으면 비교해드려요.</p>`;
  const amt = Number(s.me.tax?.[ui.taxYear]?.next ?? 1000000), r = compare(data, amt, ui.taxYear), best = r[0], tie = r.filter((x) => best.gain - x.gain < 1000).length > 1;
  const nm = (x) => `${esc(h.name(ppl[x.person]))} ${x.card === 'debit' ? '체크카드' : '신용카드'}`;
  return `<div class="note" style="background:var(--j);color:#28183a"><p>${man(amt)}을 더 쓴다면</p><h1>${best.gain < 1000 ? '어느 카드로 써도 세금은 그대로예요' : tie ? '유리한 카드가 여러 장이에요' : `${nm(best)}가 유리해요`}</h1></div>
    <ul class="rows">${r.map((x) => `<li class="row"><span>${nm(x)}</span><b class="${x.gain >= 1000 ? 'good' : ''}">${x.gain >= 1000 ? `세금 약 ${won(Math.round(x.gain / 100) * 100)} 감소` : '변화 없음'}</b></li>`).join('')}</ul>${cards}`;
}
export function tax(s, ui) {
  const h = helpers(s), n = Number(ui.today.slice(0, 4)), F = { salary: '연봉 (세전)', credit: '신용카드', debit: '체크카드·현금영수증', transit: '대중교통·전통시장' };
  const box = (w, k, label, v) => `<label class="f"><span>${label}</span><input class="num" inputmode="numeric" data-money data-tax="${k}" data-w="${esc(w)}" id="tax-${esc(w)}-${k}" value="${v ? Number(v).toLocaleString('ko-KR') : ''}" placeholder="0"></label>`;
  return `<div class="hero"><a href="#more" class="back">${icon('prev')}더보기</a><h1>연말정산, 누구 카드로 쓸까</h1><p class="mute">카드 공제는 부부여도 각자 계산해요. 그래서 누구 카드로 쓰는지에 따라 줄어드는 세금이 달라져요.</p></div>
    <section class="seg" role="group" aria-label="연도">${[n - 1, n].map((y) => `<button data-act="taxYear" data-v="${y}" aria-pressed="${y === ui.taxYear}">${y}년</button>`).join('')}</section>
    ${[h.A, h.B].filter(Boolean).map((w) => `<section><h2 class="dot ${h.cls(w)}" style="margin-bottom:8px">${esc(h.name(w))}</h2><div class="two">${Object.entries(F).map(([k, l]) => box(w, k, l, taxInput(s, ui, w)[k])).join('')}</div></section>`).join('')}
    <section><button class="btn sub" data-act="taxFill">앱에 적은 카드값 가져오기</button><small>고정비와 상대가 숨긴 지출은 빠져요. 정확한 금액은 카드사나 홈택스에서 확인하세요.</small></section>
    <section>${box('', 'next', '앞으로 쓸 돈', s.me.tax?.[ui.taxYear]?.next ?? 1000000)}</section>
    <section id="taxOut">${taxResult(s, ui)}</section>
    <section><small>카드 공제와 4대보험만 넣은 추정치예요. 부양가족, 월세, 의료비 공제에 따라 달라져요.${ui.taxYear >= 2027 ? ' 2027년 이후의 추가 한도는 개정 예정 내용으로 계산했어요.' : ''} 입력한 값은 상대방에게 보이지 않아요.</small></section>`;
}

export const tabs = (cur) => [['home', '홈'], ['log', '기록'], ['side', '부수입'], ['assets', '자산'], ['more', '더보기']]
  .map(([k, t]) => `<a href="#${k}" ${k === cur || (cur === 'tax' && k === 'more') ? 'aria-current="page"' : ''}>${icon(k)}${t}</a>`).join('');

export const intro = (ui) => `<div class="intro">${venn(3, 3, 1.4)}<div><h1>두주머니</h1><p class="mute">각자의 돈은 각자, 함께 쓴 돈은 함께 보는 둘만의 가계부</p></div>
  ${ui.real ? '<button class="btn" data-act="signIn">구글로 시작하기</button>' : ''}<button class="btn ${ui.real ? 'sub' : ''}" data-act="demo">예시로 둘러보기</button></div>`;
export const wait = (t, retry) => `<div class="intro"><p style="text-align:center">${t}</p>${retry ? '<button class="btn" data-act="reload">다시 시도</button>' : ''}</div>`;
export const start = (ui) => `<div class="intro"><h1>어떻게 불러드릴까요?</h1>
  <form data-form="join"><label class="f"><small>이름이나 애칭</small><input name="name" id="join-name" maxlength="12" required autocomplete="off"></label>
  <label class="f"><small>받은 초대 코드</small><input name="code" id="join-code" maxlength="12" value="${esc(ui.code)}" autocapitalize="characters" autocomplete="off" placeholder="없으면 비워두세요"></label>
  <button class="btn">시작하기</button></form><button class="btn sub" data-act="signOut">다른 계정으로 로그인</button></div>`;
