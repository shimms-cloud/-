import * as c from './calc.js';
import { esc, area, six, icon } from './ui.js';
import { demoPhotos as D } from './demo-photos.js';
import { cardDeduction, saved, compare } from './tax.js';
import { group } from './pay.js';
import { categorize } from './parse.js';
import { showCode } from './vault.js';
export { showCode };

const { won, man, sum } = c;
export const ASSET_CATS = ['집·보증금', '투자', '예적금', '연금', '기타', '대출'];
export const KINDS = { income: '수입', saving: '저축', fixed: '고정비', budget: '변동비 예산' };
export const COLORS = [['white', '하양'], ['sky', '하늘'], ['lemon', '레몬'], ['mint', '민트']];
export const TYPES = [['couple', '커플 앨범'], ['married', '부부 앨범']];
export const REACT = ['좋아요', '최고', '웃겨요', '아껴요'];
export const married = (s) => s.couple.type === 'married';
const mo = (m) => `${Number(m.slice(5, 7))}월`, day = (d) => `${mo(d)} ${Number(d.slice(8))}일`, dot = (d) => `${Number(d.slice(5, 7))}.${Number(d.slice(8))}`;
const WEEK = '일월화수목금토';
const dow = (d) => WEEK[new Date(...d.split('-').map((n, i) => n - (i === 1))).getDay()];

export function helpers(s) {
  const [A, B] = s.couple.members;
  const name = (w) => (w === 'joint' ? '공동' : s.couple.names[w] ?? '상대');
  const cls = (w) => (w === 'joint' ? 'J' : w === A ? 'A' : 'B');
  return { A, B, partner: s.couple.members.find((m) => m !== s.uid), who: [A, B, 'joint'].filter(Boolean), name, cls, color: (w) => `var(--${cls(w).toLowerCase()})`, us: B ? `${name(A)}, ${name(B)}` : name(A) };
}
const lock = (x) => (x.private ? '<span class="lock">나만 보기</span>' : '');
// 둘이 나눈 말 중 아직 안 본 것
export const unread = (s) => s.chat.filter((x) => x.by !== s.uid && x.at > (s.couple.read?.[s.uid] ?? 0)).length;
export const photo = (s, id, alt, cls = '') => (s.photos[id] ? `<img class="${cls}" data-pic="${esc(id)}" src="${esc(s.photos[id])}" alt="${esc(alt)}">` : s.photos[id] === null ? '' : `<span class="ph ${cls}" data-ph="${esc(id)}"></span>`);
// 이 달의 사진이 있으면 그것을, 없으면 둘이 같이 쓰는 배경을 건다.
export const coverOf = (s, m) => (s.photos[m] ? m : s.photos.bg ? 'bg' : null);
const menu = `<a href="#more" aria-label="더보기">${icon('gear')}</a>`;
const top = (m, title, extra = '') => `<header class="top"><button data-act="month" data-v="-1" aria-label="이전 달">${icon('prev')}</button><h1>${mo(m)}${title}<small>${m.slice(0, 4)}</small></h1><button data-act="month" data-v="1" aria-label="다음 달">${icon('next')}</button><span class="gap"></span>${extra}${menu}</header>`;
const back = (t, to = 'more') => `<header class="top"><a href="#${to}" aria-label="뒤로">${icon('prev')}</a><h1>${t}</h1></header>`;
const empty = (t) => `<p class="empty">${t}</p>`;
const row = (act, id, main, sub, right) => `<li><button class="row" data-act="${act}" data-id="${esc(id)}"><span>${main}<small>${sub}</small></span><b>${right}</b></button></li>`;
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const tabsText = (list, cur, act, label) => `<div class="tabs" role="group" aria-label="${label}">${list.map(([k, t]) => `<button data-act="${act}" data-v="${esc(k)}" aria-pressed="${k === cur}">${esc(t)}</button>`).join('')}</div>`;
const paper = (inner) => `<div class="ledger">${inner}</div>`;
const bar = (x) => `<span class="bar"><i style="--w:${Math.max(0, Math.min(1, x || 0))}"></i></span>`;
// 주머니 하나. 그 돈으로 남긴 사진이 입구에서 살짝 나와 있다.
const pocket = (act, w, cls, pics, title, main, sub, rate) => `<button class="pk ${cls}" data-act="${act}" data-v="${esc(w)}">${pics ? `<span class="peek">${pics}</span>` : ''}<span class="cloth"><span>${title}</span><b>${main}</b>${rate === undefined ? '' : bar(rate)}<small>${sub}</small></span></button>`;
// 달력과 사진첩 맨 위의 이 달 사진. 사진이 없으면 글자만 나온다.
const banner = (s, id, sub, title, btn) => `<div class="cover ${id ? '' : 'bare'}">${id ? photo(s, id, '') : ''}<div class="cap"><p><small>${sub}</small><b>${title}</b></p><button class="pill" data-act="photos">${btn}</button></div></div>`;

// ---------- 영수증 ----------
// 사진을 크게 두고 그 아래에 내용과 금액을 적는다. 앱의 모든 추억이 이 모양이다.
export function receipt(s, h, t, tag = '') {
  const re = Object.entries(t.react ?? {}).filter(([, v]) => v), pay = t.payer !== t.who && t.payer !== 'joint' ? `, ${esc(h.name(t.payer))} 결제` : '';
  return `<button class="rc" data-act="tx" data-id="${esc(t.id)}">${tag ? `<span class="tag">${tag}</span>` : ''}${t.photo ? photo(s, t.photo, `${t.name} 사진`) : ''}<span class="paper">
    <span class="l"><b>${esc(t.name)}${lock(t)}</b><b>${won(t.amount)}</b></span><small>${dot(t.date)} ${dow(t.date)}, ${esc(t.who === 'joint' ? h.us : h.name(t.who))}${pay}</small>${t.note ? `<span class="note">${esc(t.note)}</span>` : ''}
    ${re.length || t.comments?.length ? `<span class="says">${re.map(([w, v]) => `<span><b>${esc(h.name(w))}</b> ${esc(v)}</span>`).join('')}${(t.comments ?? []).map((x) => `<span><b>${esc(h.name(x.by))}</b> ${esc(x.text)}</span>`).join('')}</span>` : ''}</span></button>`;
}
const isMemory = (s, t) => (t.photo && s.photos[t.photo] !== null) || !!t.note || !!t.comments?.length;
const mine = (t) => t.type === 'spend' || t.type === 'irregular';
export const small = (h, l) => `<ul class="list">${l.map((t) => row('tx', t.id, esc(t.name) + lock(t), [h.name(t.who), t.cat, t.avoid && '아낄 수 있었어요'].filter(Boolean).map(esc).join(', '), won(t.amount))).join('')}</ul>`;

// ---------- 홈 ----------
// 지난달에 남은 예산 넘겨받기. 지난달 기록을 다 받은 뒤에만 권한다. 덜 받은 채로 세면 남은 돈이 부풀려진다.
const carries = (s, ui) => (ui.month !== c.monthOf(ui.today) || s.pending || s.couple.ended ? '' : ['joint', s.uid].map((w) => {
  const x = c.plansIn(s.plans, ui.month).some((p) => p.carry && p.who === w) ? 0 : c.leftover(s.tx, s.plans, ui.month, w).amount;
  return x ? `<button class="tab" data-act="carry" data-v="${esc(w)}"><span>지난달 ${w === 'joint' ? '공동' : '내'} 주머니<small>누르면 남은 돈이 넘어와요</small></span><b>${won(x)}</b></button>` : '';
}).join(''));
// 맨 위: 이번 달에 쓴 돈과 두 주머니(공동, 내 것)에 남은 돈. 그 아래로 기록이 이어진다.
function book(s, ui, h) {
  const m = ui.month, all = c.txIn(s.tx, m).filter(mine), P = c.plansIn(s.plans, m).filter((p) => p.kind === 'budget'), left = c.daysLeft(m, ui.today);
  const pot = (w) => {
    const pics = all.filter((t) => t.who === w && t.photo && s.photos[t.photo] !== null).sort(byDate).slice(0, 3).map((t) => photo(s, t.photo, '')).join('');
    const has = sum(P.filter((p) => p.who === w)), out = sum(all.filter((t) => t.type === 'spend' && t.who === w)), rest = has - out, name = w === 'joint' ? '공동 주머니' : '내 주머니';
    if (!has) return pocket('plans', w, h.cls(w), pics, name, '예산 정하기', out ? `${won(out)} 썼어요` : '정하면 남은 돈이 보여요');
    return pocket('pot', w, h.cls(w), pics, `${name}${rest < 0 ? '' : '에 남은 돈'}`, won(Math.abs(rest)), rest < 0 ? '예산을 넘었어요' : `${man(has)} 중${left ? `, 하루 ${won(Math.floor(rest / left / 100) * 100)}씩 쓸 수 있어요` : ' 남았어요'}`, rest / has);
  };
  const cl = s.closes[m], t = h.B && c.settle(s.tx, s.plans, m, [h.A, h.B], cl?.ratio ?? s.couple.ratio);
  return `<section class="purse"><div class="line"><h2>${m === c.monthOf(ui.today) ? '이번 달' : mo(m)} 쓴 돈</h2><a class="link" href="#money">자세히</a></div><p class="huge">${won(sum(all))}</p><p><small>고정비를 빼고 ${h.B ? '둘이 합친' : '내가 쓴'} 금액이에요</small></p>
    <div class="pks">${pot('joint')}${pot(s.uid)}</div>${Number(ui.today.slice(8)) <= 7 ? carries(s, ui) : ''}
    ${t && t.amount ? `<button class="tab" data-act="close"><span>정산<small>${esc(h.name(t.from))}님이 ${esc(h.name(t.to))}님에게${cl?.sent ? ', 보냈어요' : ''}</small></span><b>${won(t.amount)}</b></button>` : ''}</section>`;
}
// 여행이나 선물을 위해 같이 모으는 주머니. 이번 달에 쓴 돈과는 따로 센다.
function jars(s) {
  const l = c.pocketsOf(s.pockets);
  return `<section class="jars"><div class="line"><h2>같이 모으는 주머니</h2><button class="link" data-act="addPocket">새 주머니</button></div>${l.length ? l.map((p) => `<button class="jar" data-act="pocket" data-id="${esc(p.id)}"><span class="l"><b>${esc(p.name)}</b><b>${won(p.saved)}</b></span>${bar(p.saved / p.goal)}<small>${p.saved >= p.goal ? '다 모았어요' : `${man(p.goal)} 중 ${Math.floor((p.saved / p.goal) * 100)}%`}</small></button>`).join('') : empty('여행이나 선물처럼 함께 모을 돈이 있으면 주머니를 만들어보세요.')}</section>`;
}
export function inboxList(ui) { return group(ui.pays, ui.today).filter((p) => !p.skip); }
export const cancelled = (s, p) => s.tx.filter((t) => mine(t) && t.payer === s.uid && t.amount === p.amount && t.date <= p.date).sort(byDate)[0];
const ask = (s, h) => (s.couple.want && s.couple.want !== s.uid && !married(s) ? `<section class="ask"><p>${esc(h.name(s.couple.want))}님이 부부 앨범으로 바꾸자고 했어요. 바꾸면 서로의 자산과 대출이 보여요.</p><div class="pills"><button class="pill on" data-act="marry" data-v="1">바꾸기</button><button class="pill" data-act="marry">그대로 두기</button></div></section>` : '');

// 연결을 끊은 뒤 30일. 보기와 내려받기만 된다.
export const daysTo = (at) => Math.max(1, Math.ceil((at + 30 * 864e5 - Date.now()) / 864e5));
export function endedBar(s) {
  const h = helpers(s), p = esc(h.name(h.partner)), away = s.couple.left?.includes(h.partner), back = s.couple.back;
  return `<section class="ask"><p><b>${s.couple.endedBy === s.uid ? '연결을 끊었어요.' : `${p}님이 연결을 끊었어요.`}</b> 지금은 보기와 내려받기만 돼요. ${daysTo(s.couple.ended)}일 뒤에 모두 지워져요.</p><p>${away ? `${p}님이 떠나서 되돌릴 수 없어요.` : back === s.uid ? `되돌리자고 했어요. ${p}님이 받아주면 이어서 써요.` : back ? `${p}님이 되돌리자고 했어요.` : '30일 안에 둘 다 원하면 되돌릴 수 있어요.'}</p>
    <div class="pills"><button class="pill on" data-act="archive">모두 내려받기</button>${away ? '' : back === s.uid ? '<button class="pill" data-act="askBack">되돌리기 취소</button>' : back ? '<button class="pill" data-act="undoEnd">받아주기</button>' : '<button class="pill" data-act="askBack" data-v="1">되돌리자고 하기</button>'}<button class="pill" data-act="restart">새로 시작하기</button></div></section>`;
}
// 초대받은 사람이 신청하면 이메일을 보고 승인한다.
export const asking = (s) => (s.invite?.req ? `<p>승인하면 함께 보는 기록을 모두 볼 수 있어요. 나만 보기 기록은 보이지 않아요.</p><p class="codebox mail">${esc(s.invite.req.email)}</p><p>내가 초대한 사람의 계정이 맞나요?</p><button type="button" class="btn" data-act="approve" data-id="${esc(s.invite.req.uid)}">맞아요, 들어오게 하기</button><button type="button" class="btn sub" data-act="refuse">아니에요, 거절하기</button>` : '');
const alone = (s) => (s.wait ? `<section class="ask"><p>상대방이 승인하면 그 가계부로 옮겨 가요. 혼자 쓰던 가계부는 그때 지워져요.</p><div class="pills"><button class="pill" data-act="stopWait">들어가기 취소</button></div></section>`
  : s.invite?.req ? `<section class="ask"><p><b>${esc(s.invite.req.name)}</b>님이 들어오려고 해요.</p><div class="pills"><button class="pill on" data-act="knock">확인하기</button></div></section>`
    : `<section class="ask"><p>아직 혼자 쓰는 가계부예요. 초대 링크를 보내면 둘이 함께 쓸 수 있어요.</p><div class="pills"><button class="pill on" data-act="invite">초대하기</button><button class="pill" data-act="moveIn">초대받은 링크 넣기</button></div></section>`);

export function home(s, ui) {
  const h = helpers(s), m = ui.month, days = new Map(), n = inboxList(ui).length;
  if (ui.search) return `<header class="top"><button data-act="find" aria-label="찾기 닫기">${icon('prev')}</button><h1>기록 찾기</h1></header><section class="find"><label class="f"><span>${ui.far ? `${m.slice(0, 4) - ui.far}년부터 ` : ''}${m.slice(0, 4)}년${ui.far ? '까지' : ''} 기록에서 찾기</span><input id="q" value="${esc(ui.q)}" placeholder="가게, 분류, 한 줄, 댓글" autocomplete="off"></label><div id="found">${found(s, ui)}</div></section>`;
  for (const t of c.txIn(s.tx, m).filter(mine).sort(byDate)) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  const past = m === c.monthOf(ui.today) ? c.onThisDay(s.tx, ui.today) : [];
  const feed = [...days].map(([d, l]) => {
    const big = l.filter((t) => isMemory(s, t)), rest = l.filter((t) => !isMemory(s, t)), open = ui.open.has(d);
    return big.map((t) => receipt(s, h, t)).join('') + (rest.length ? `<div class="fold"><button data-act="fold" data-v="${d}" aria-expanded="${open}"><span><b>${dot(d)} ${dow(d)}</b> ${esc(rest[0].name)}${rest.length > 1 ? ` 외 ${rest.length - 1}건` : ''}</span><b>${won(sum(rest))}</b></button>${open ? small(h, rest) : ''}</div>` : '');
  });
  // 지난 추억은 가장 최근 기록 바로 뒤에 끼워, 가계부를 먼저 보게 한다.
  feed.splice(1, 0, ...past.map((x) => receipt(s, h, x.t, x.ago)));
  const first = m === c.monthOf(ui.today) ? s.events.filter((e) => e.every === 'first' && e.date <= ui.today) : [];
  return `${top(m, '의 우리')}${first.map((e) => `<p class="sub">${esc(e.title)}부터 <b>${c.dayCount(e.date, ui.today).toLocaleString('ko-KR')}일째</b></p>`).join('')}
    ${s.couple.ended ? endedBar(s) : ask(s, h) + (h.B ? '' : alone(s))}
    ${ui.nag ? '<section class="ask"><p>사진과 기록을 휴대폰에도 받아두세요. 서버에 문제가 생겨도 추억이 남아요.</p><div class="pills"><button class="pill on" data-act="archive">모두 내려받기</button><button class="pill" data-act="later">나중에</button></div></section>' : ''}
    <div class="feed">${book(s, ui, h)}${n ? `<a class="todo" href="#inbox"><span>확인할 결제</span><b>${n}건</b></a>` : ''}
    ${m === c.monthOf(ui.today) ? jars(s) : ''}<h2>${mo(m)}의 기록</h2><div class="pills"><button class="pill" data-act="card">${mo(m)} 결산</button><button class="pill" data-act="card" data-v="${m.slice(0, 4)}">${m.slice(0, 4)}년 결산</button><button class="pill" data-act="find">기록 찾기</button></div>
    ${days.size ? '' : empty(`${mo(m)}에 쓴 돈이 아직 없어요. 가운데 + 버튼을 눌러 적어보세요.`)}${feed.join('')}</div>`;
}
export function found(s, ui) {
  const q = ui.q.trim().toLowerCase(), h = helpers(s), y = Number(ui.month.slice(0, 4)); if (!q) return '';
  const older = ui.far < 20 ? `<div class="pills"><button class="pill" data-act="farther">${y - ui.far - 1}년 기록도 찾기</button></div>` : '';
  const hit = s.tx.filter((t) => t.year <= y && t.year >= y - ui.far && mine(t) && [t.name, t.cat, t.note, ...(t.comments ?? []).map((x) => x.text)].join(' ').toLowerCase().includes(q)).sort(byDate).slice(0, 200);
  const big = hit.filter((t) => isMemory(s, t)), rest = hit.filter((t) => !isMemory(s, t));
  return (hit.length ? `<p class="count">${hit.length}건, 모두 ${won(sum(hit))}</p>${big.map((t) => receipt(s, h, t)).join('')}${rest.length ? small(h, rest) : ''}` : s.pending ? empty('기록을 불러오는 중이에요.') : empty('찾는 기록이 없어요.')) + older;
}

export function inbox(s, ui) {
  const h = helpers(s), list = inboxList(ui);
  return `${back('확인할 결제', 'home')}<p class="sub">누구 돈인지 고르면 가계부에 들어가요. 문자 내용은 저장하지 않아서, 앱을 닫으면 확인하지 않은 결제는 사라져요.</p><div class="feed">${list.map((p) => {
    const id = esc(p.ids.join(',')), b = (act, t, v = '', k = '') => `<button class="pill ${k}" data-act="${act}" data-id="${id}" data-v="${v}">${t}</button>`;
    const hit = p.cancel && cancelled(s, p), info = [p.card, p.ids.length > 1 && '두 번 온 알림을 하나로 묶었어요', !p.cancel && categorize(p.name, s.me.learned)].filter(Boolean).map(esc).join(', ');
    return `<div class="rc pay"><div class="paper"><p class="l"><b>${esc(p.name)}</b><span>${dot(p.date)} ${esc(p.time)}</span></p><p><small>${info}</small></p>
      ${p.cancel ? `<p>${hit ? `결제가 취소됐어요. ${day(hit.date)} "${esc(hit.name)}" 기록을 지울까요?` : '취소된 결제예요. 앱에 맞는 기록이 없어요.'}</p>` : ''}${p.amount ? '' : `<p class="raw">${esc(p.text)}</p>`}
      <p class="l"><span></span><b>${p.amount ? won(p.amount) : '금액을 못 읽었어요'}</b></p>
      <div class="pills">${p.cancel ? (hit ? b('inCancel', '기록 지우기', '', 'on') : '') : `${p.amount ? b('inSave', '공동', 'joint', 'on') + b('inSave', `${esc(h.name(s.uid))} 돈`, s.uid, 'on') : ''}${b('inEdit', '사진 넣기·고치기')}`}${b('inDrop', '빼기')}</div></div></div>`;
  }).join('') || empty('모두 확인했어요.')}</div>`;
}

// ---------- 앨범: 달력과 사진첩 ----------
const leafTabs = (cur) => `<div class="tabs" role="group" aria-label="앨범 보기">${[['cal', '달력'], ['album', '사진첩']].map(([k, t]) => `<a href="#${k}" ${k === cur ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
export function album(s, ui) {
  const m = ui.month, y = m.slice(0, 4), l = c.txIn(s.tx, m).filter((t) => mine(t) && t.photo && s.photos[t.photo] !== null).sort((a, b) => byDate(b, a));
  return `${top(m, '')}${leafTabs('album')}${banner(s, s.photos[m] ? m : null, `${mo(m)}의 사진`, `${l.length}장`, s.photos[m] ? '표지 바꾸기' : '표지 고르기')}
    ${l.length ? `<div class="shots">${l.map((t) => `<button data-act="tx" data-id="${esc(t.id)}">${photo(s, t.photo, '')}<b>${esc(t.name)}${lock(t)}</b><small>${dot(t.date)}, ${won(t.amount)}</small></button>`).join('')}</div>` : `<section>${empty('지출에 사진을 붙이면 여기에 모여요.')}</section>`}
    <section><h2>${y}년</h2><div class="year">${c.monthsOf(y).map((x) => `<button data-act="goMonth" data-v="${x}" aria-pressed="${x === m}" aria-label="${mo(x)} 사진첩">${photo(s, x, '')}<b>${mo(x)}</b></button>`).join('')}</div></section>`;
}
const short = (n) => (n >= 1e5 ? `${Math.round(n / 1e4)}만` : n >= 1e4 ? `${(n / 1e4).toFixed(1).replace('.0', '')}만` : `${Math.max(1, Math.round(n / 1e3))}천`);
export function cal(s, ui) {
  const h = helpers(s), m = ui.month, [y, mm] = m.split('-').map(Number), first = new Date(y, mm - 1, 1).getDay(), last = new Date(y, mm, 0).getDate(), pic = coverOf(s, m);
  const list = c.txIn(s.tx, m, 'spend', 'irregular'), due = c.bills(s.plans, m), ev = c.eventsIn(s.events, m);
  const pick = c.monthOf(ui.day ?? '') === m ? ui.day : c.monthOf(ui.today) === m ? ui.today : `${m}-01`;
  const cell = (_, i) => {
    const d = `${m}-${String(i + 1).padStart(2, '0')}`, l = list.filter((t) => t.date === d), t = sum(l), e = ev.filter((x) => x.date === d).length, b = due.filter((x) => x.date === d).length, p = l.find((x) => x.photo && s.photos[x.photo] !== null);
    return `<button data-act="day" data-v="${d}" aria-pressed="${d === pick}" ${d === ui.today ? 'aria-current="date"' : ''} aria-label="${day(d)}${t ? `, ${won(t)}` : ''}${p ? ', 사진 있음' : ''}${e ? `, 일정 ${e}개` : ''}${b ? `, 나갈 돈 ${b}건` : ''}"><b class="${e ? 'ev' : ''} ${b ? 'due' : ''}">${i + 1}</b>${p ? photo(s, p.photo, '') : t ? `<small>${short(t)}</small>` : ''}</button>`;
  };
  const dl = list.filter((t) => t.date === pick), items = [...ev.filter((e) => e.date === pick), ...due.filter((b) => b.date === pick)], rest = dl.filter((t) => !isMemory(s, t));
  const soon = m === c.monthOf(ui.today) ? c.upcoming([], s.events, ui.today).filter((x) => x.date !== pick) : [];
  const evRow = (x, withDay) => row('event', x.id, esc(x.title) + lock(x), [withDay && `${day(x.date)} ${dow(x.date)}요일`, esc(x.time) || (withDay ? '' : '하루 종일')].filter(Boolean).join(' '), esc(h.name(x.who)));
  return `${top(m, '')}${leafTabs('cal')}${banner(s, pic, `${mo(m)}에 쓴 돈`, won(sum(list)), pic ? '사진 바꾸기' : '사진 고르기')}
    <div class="cal">${[...WEEK].map((w) => `<i>${w}</i>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: last }, cell).join('')}</div><p class="keys"><span class="ev">일정</span><span class="due">나갈 돈</span></p>
    <section><div class="line"><h2>${day(pick)} ${dow(pick)}요일</h2><button class="pill" data-act="addEvent" data-v="${pick}">일정 넣기</button></div>
      ${items.length ? `<ul class="list">${items.map((x) => (x.title ? evRow(x) : row('plan', x.id, `${esc(x.name)} 나가는 날`, esc(h.name(x.payer ?? x.who)), won(x.amount)))).join('')}</ul>` : ''}
      ${dl.filter((t) => isMemory(s, t)).map((t) => receipt(s, h, t)).join('')}${rest.length ? small(h, rest) : ''}${dl.length || items.length ? '' : empty('이날은 비어 있어요.')}</section>
    ${soon.length ? `<section><h2>일주일 안에</h2><ul class="list">${soon.map((x) => evRow(x, true)).join('')}</ul></section>` : ''}`;
}

// ---------- 채팅 ----------
const clock = (at) => new Date(at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
export function msgs(s) {
  const h = helpers(s), seen = s.couple.read?.[h.partner] ?? 0, last = s.chat.filter((x) => x.by === s.uid && x.at <= seen).at(-1);
  if (!s.chat.length) return `<p class="empty hi">${esc(h.name(h.partner))}님에게 첫 메시지를 보내보세요.</p>`;
  let d = '';
  return (s.chatMore ? '<li class="sep"><button class="pill" data-act="moreChat">지난 대화 더 보기</button></li>' : '') + s.chat.map((x) => {
    const day0 = c.ymd(new Date(x.at)), head = day0 !== d ? `<li class="sep"><span>${day(day0)} ${dow(day0)}요일</span></li>` : ''; d = day0;
    const own = x.by === s.uid;
    return `${head}<li class="${own ? 'me' : 'you'}"><div class="msg ${h.cls(x.by)}">${x.photo ? photo(s, x.photo, '보낸 사진') : ''}${esc(x.text)}</div><small>${clock(x.at)}${x === last ? ', 읽음' : ''}${own ? `<button class="link" data-act="unsend" data-id="${esc(x.id)}" aria-label="메시지 지우기">지우기</button>` : ''}</small></li>`;
  }).join('');
}
export const chatBg = (s) => { const id = s.photos.bg ? 'bg' : null; return id ? photo(s, id, '') : ''; };
export const chat = (s) => (s.couple.members.length < 2 ? `<header class="top"><h1>채팅</h1><span class="gap"></span>${menu}</header><section class="ask"><p>상대방이 들어오면 여기서 이야기할 수 있어요.</p><div class="pills"><button class="pill on" data-act="invite">초대하기</button></div></section>` : `<div class="chat"><div id="chatbg">${chatBg(s)}</div>${`<header class="top"><a href="#home" aria-label="뒤로">${icon('prev')}</a><h1>${esc(helpers(s).name(helpers(s).partner))}</h1><span class="gap"></span><button data-act="photos" aria-label="배경 사진 바꾸기">${icon('memory')}</button></header>`}
  <ol id="msgs">${msgs(s)}</ol>${s.couple.ended ? '<p class="empty">연결을 끊어서 지난 대화만 볼 수 있어요.</p>' : `<form data-form="chat"><label class="file" aria-label="사진 보내기">${icon('memory')}<input type="file" accept="image/*" data-photo="chat"></label><input name="text" id="msg" aria-label="메시지" placeholder="메시지 쓰기" maxlength="1000" autocomplete="off" enterkeyhint="send"><button class="pill on btn-send">보내기</button></form>`}</div>`);

// ---------- 가계부 ----------
const L = (a, b, sub = '') => `<p class="l"><span>${a}${sub ? `<small>${sub}</small>` : ''}</span><b>${b}</b></p>`;
const B = (act, id, a, b, sub = '') => `<button class="l" data-act="${act}" data-id="${esc(id)}"><span>${a}${sub ? `<small>${sub}</small>` : ''}</span><b>${b}</b></button>`;
const part = (t, inner, btn = '') => `<div class="part"><div class="line"><h2>${t}</h2>${btn}</div>${inner}</div>`;
const more1 = (act, t, v = '') => `<button class="link" data-act="${act}" data-v="${v}">${t}</button>`;
export function money(s, ui) {
  const h = helpers(s), m = ui.month, cl = s.closes[m], r = c.summary(s.tx, s.plans, m, !!cl), spent = c.txIn(s.tx, m, 'spend'), lim = s.couple.limits ?? {}, av = c.weekAvoid(s.tx, ui.today), now = m === c.monthOf(ui.today), left = c.daysLeft(m, ui.today);
  const P = c.plansIn(s.plans, m), who = [s.uid, 'joint', h.partner].filter(Boolean);
  const pots = who.map((w) => { const has = sum(P.filter((p) => p.kind === 'budget' && p.who === w)), out = sum(spent.filter((t) => t.who === w)), rest = has - out; if (!has && !out) return ''; return has ? L(esc(h.name(w)), rest < 0 ? `<span class="bad">${won(rest)}</span>` : won(rest), rest < 0 ? '예산을 넘었어요' : left ? `남은 ${left}일, 하루 ${won(Math.floor(rest / left / 100) * 100)}` : `${won(has)} 중 ${won(out)} 썼어요`) : L(esc(h.name(w)), won(out), '예산 없이 쓴 돈'); }).join('');
  const t = h.B && c.settle(s.tx, s.plans, m, [h.A, h.B], cl?.ratio ?? s.couple.ratio), due = now ? c.upcoming(s.plans, [], ui.today) : [];
  const cats = [...new Set([...spent.map((x) => x.cat), ...Object.keys(lim).filter((k) => lim[k])])].map((k) => [k, sum(spent.filter((x) => x.cat === k))]).sort((a, b) => b[1] - a[1]);
  const fixed = P.filter((p) => p.kind === 'fixed').sort((a, b) => b.amount - a.amount), irr = c.txIn(s.tx, m, 'irregular').sort(byDate), net = c.netWorth(s.assets, m);
  return `${top(m, ' 가계부')}<div class="feed">${s.couple.ended ? '' : ask(s, h)}${paper(`
    ${part('남은 돈', (pots || empty('예산을 정하면 하루에 얼마씩 쓰면 되는지 알려드려요.')) + carries(s, ui), more1('plans', '예산 짜기'))}
    ${t ? part('정산', t.amount ? L(`${esc(h.name(t.from))}님이 ${esc(h.name(t.to))}님에게`, won(t.amount), cl?.sent ? '보냈어요' : `공동으로 쓴 ${won(t.joint)}`) : L('서로 보낼 돈이 없어요', ''), more1('close', cl ? '정산 보기' : '정산하기')) : ''}
    ${due.length ? part('곧 나갈 돈', due.map((x) => B('plan', x.id, `${dot(x.date)} ${esc(x.name)}`, won(x.amount), esc(h.name(x.payer ?? x.who)))).join('')) : ''}
    ${part('어디에 썼나', cats.map(([k, v]) => `<div class="cat">${B('cat', k, esc(k), won(v), lim[k] ? (v > lim[k] ? `<span class="bad">한도보다 ${won(v - lim[k])} 더 썼어요</span>` : `${won(lim[k] - v)} 더 쓸 수 있어요`) : '')}${bar(v / sum(spent))}</div>`).join('') + (av.count && now ? `<p><small>이번 주에 아낄 수 있었던 돈 ${won(av.total)}</small></p>` : '') || empty('아직 쓴 돈이 없어요.'), more1('limits', '분류와 한도'))}
    ${part('고정비', fixed.map((p) => B('plan', p.id, esc(p.name) + lock(p), won(p.amount), [p.n && `${p.n}개월 중 ${c.nth(p, m)}번째`, h.name(p.who), p.day && `매달 ${p.day}일`].filter(Boolean).map(esc).join(', '))).join('') || empty('월세, 보험, 통신비처럼 매달 나가는 돈이에요.'), `<span><button class="link" data-act="addInst">할부</button> <button class="link" data-act="addPlan" data-v="fixed">추가하기</button></span>`)}
    ${part('비정기 지출', irr.map((x) => B('tx', x.id, esc(x.name) + lock(x), won(x.amount), `${dot(x.date)}, ${esc(h.name(x.who))}`)).join('') || empty('경조사, 여행, 세금처럼 가끔 나가는 큰돈이에요.'), more1('addTx', '추가하기', 'irregular'))}
    ${part('한 달 계산', `${L('수입', won(r.income))}${L('저축', won(-r.saving))}${L('고정비', won(-r.fixed))}${L(cl ? '쓴 변동비' : '변동비 예산', won(-r.variable))}${L('비정기 지출', won(-r.irregular))}<div class="total">${L(r.left < 0 ? '모자란 돈' : '남기는 돈', `<span class="${r.left < 0 ? 'bad' : ''}">${won(Math.abs(r.left))}</span>`)}</div>`)}
    <div class="part"><button class="pill" data-act="card">${mo(m)} 결산 카드 만들기</button></div>
    ${married(s) ? `<div class="part only"><div class="line"><h2>우리 자산</h2><a class="link" href="#assets">자세히</a></div>${L('함께 모은 돈', man(net.net), '대출을 뺀 금액')}${L('남은 대출', man(net.debt))}<div class="pills"><a class="pill" href="#tax">누구 카드로 쓸까</a></div></div>` : ''}`)}</div>`;
}

// ---------- 자산 ----------
export function assets(s, ui) {
  const h = helpers(s), m = ui.month, f = ui.owner ?? 'all', list = s.assets.filter((a) => f === 'all' || a.who === f), n = c.netWorth(list, m), diff = n.net - c.netWorth(list, c.addMonth(m, -1)).net, ms = six(m);
  const cats = ASSET_CATS.filter((k) => k !== '대출').map((k) => [k, sum(list.filter((a) => a.cat === k), (a) => c.assetValue(a, m))]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  return `${back('우리 자산', 'money')}${tabsText([['all', '둘이 합쳐'], ...h.who.map((w) => [w, h.name(w)])], f, 'owner', '누구 자산')}<div class="feed">${paper(`
    ${part(`${mo(m)}에 모은 돈`, `<p class="huge">${man(n.net)}</p><p><small>${diff ? `지난달보다 ${diff > 0 ? '+' : ''}${man(diff)}` : '지난달과 같아요'}</small></p>${list.length ? `<div class="area">${area(ms.map((x) => c.netWorth(list, x).net), ms, man)}</div>` : ''}`)}
    ${cats.length ? part('무엇으로 모았나', cats.map(([k, v]) => L(k, man(v), `${Math.round((v / n.gross) * 100)}%`)).join('')) : ''}
    ${part('통장과 대출', list.length ? list.map((a) => [a, c.assetValue(a, m)]).sort((a, b) => b[1] - a[1]).map(([a, v]) => B('asset', a.id, esc(a.name) + lock(a), (a.cat === '대출' && v ? '-' : '') + man(v), esc(`${a.cat}, ${h.name(a.who)}`))).join('') + '<p><small>금액이 바뀐 달에만 고치면 돼요.</small></p>' : empty('통장, 주식, 보증금을 하나씩 넣어보세요.'), more1('addAsset', '추가하기'))}`)}</div>`;
}

// ---------- 더보기 ----------
export function more(s, ui) {
  const h = helpers(s);
  const li = (act, t, x) => `<li><button class="row" data-act="${act}"><span>${t}<small>${x}</small></span></button></li>`, a = (to, t, x) => `<li><a class="row" href="#${to}"><span>${t}<small>${x}</small></span></a></li>`;
  return `${back('더보기', 'home')}<section><ul class="list">${li('album', '앨범 설정', `${married(s) ? '부부' : '커플'} 앨범, ${COLORS.find((x) => x[0] === (s.couple.color ?? 'white'))[1]} 바탕, 이름과 분담 비율`)}${li('photos', '배경과 달 사진', '둘이 같은 사진을 봐요')}${li('addFirst', '기념일 넣기', '사귄 날을 넣으면 며칠째인지 세고 100일마다 달력에 표시해요')}${a('trash', '휴지통', '지운 기록과 사진을 30일 안에 되살려요')}${li('pin', '앱 잠금', ui.pinned ? '켜져 있어요. 누르면 바꾸거나 꺼요' : '앱을 열 때 비밀번호 4자리를 물어요')}${ui.demo ? '' : li('code', '복구 코드 보기', '새 휴대폰에서 기록을 열 때 필요해요')}${h.B && !ui.demo ? li('rescue', '상대방 기록 열어주기', '상대방이 복구 코드를 잃어버렸을 때 써요') : ''}
      ${married(s) ? a('tax', '연말정산 카드 비교', '누구 카드로 쓰는 게 유리한지 봐요') : ''}${h.B ? '' : li('invite', '상대방 초대하기', '링크는 하루 동안 쓸 수 있어요') + li('moveIn', '초대받은 링크 넣기', '상대방이 먼저 만든 가계부로 들어가요')}
      ${li('archive', '모두 내려받기', '기록, 예산, 주머니, 채팅, 사진을 파일 하나로 받아요')}${ui.demo ? li('reset', '예시 데이터 되돌리기', '눌러보며 바꾼 내용을 처음으로 돌려요') : li('signOut', '로그아웃', '이 기기에 있는 기록과 열쇠도 지워요')}${h.B && !s.couple.ended ? li('end', '연결 끊기', '30일 동안 보기만 되고, 그 뒤에 모두 지워요') : ''}${ui.demo ? '' : li('withdraw', '탈퇴하기', '계정과 내가 숨긴 기록을 바로 지워요')}</ul></section>
    <section><h2>나만 보기</h2><p>숨긴 항목은 상대방 화면과 합계에서 빠져서 두 사람이 보는 숫자가 다를 수 있어요. 공동 항목은 숨길 수 없어요.</p>${ui.demo ? '<p><small>예시 사진: takaokun, F_A, Bob Duran, brando.n, Whitney, Rui Reis (Flickr, CC BY 2.0, 크기를 줄임)</small></p>' : ''}</section>`;
}

export function trash(s, ui) {
  const h = helpers(s), KIND = { plans: '예산·고정비', assets: '자산', events: '일정', pockets: '주머니' }, title = (x) => x.name || x.title || '주머니에 넣은 돈', list = s.trash.filter((x) => x.type !== 'restored').sort((a, b) => b.gone - a.gone);
  return `${back('휴지통')}<p class="sub">지운 기록과 사진은 30일 동안 여기 있어요. 함께 보는 기록은 둘 중 누구나 되살릴 수 있어요.</p><section>${list.length ? `<ul class="list">${list.map((x) => `<li class="row">${x.photo ? photo(s, x.photo, '', 'thumb') : ''}<span>${esc(title(x))}${lock(x)}<small>${x.amount ? `${won(x.amount)}, ` : ''}${x.date ? `${day(x.date)}, ` : ''}${KIND[x.col] ? `${KIND[x.col]}, ` : ''}${Math.max(1, Math.ceil((x.gone + 30 * 864e5 - Date.now()) / 864e5))}일 남음</small></span><button class="link" data-act="restore" data-id="${esc(x.id)}" aria-label="${esc(title(x))} 되살리기">되살리기</button></li>`).join('')}</ul>` : empty('지운 기록이 없어요.')}</section>`;
}

export const taxInput = (s, ui, w) => ({ salary: 0, credit: 0, debit: 0, transit: 0, ...s.me.tax?.[ui.taxYear]?.[w] });
export function taxResult(s, ui) {
  const h = helpers(s), ppl = [h.A, h.B].filter(Boolean), data = ppl.map((w) => taxInput(s, ui, w)), ready = data.filter((d) => d.salary);
  if (!ready.length) return empty('연봉을 넣으면 바로 계산해요.');
  const cards = `<ul class="cats">${ppl.map((w, i) => {
    const d = { ...data[i], year: ui.taxYear }; if (!d.salary) return '';
    const used = d.credit + d.debit + d.transit, q = d.salary * 0.25;
    return `<li style="--w:${Math.min(100, (used / q) * 100)}%;--c:${h.color(w)}"><span>${esc(h.name(w))}</span><b>${used < q ? `${man(q - used)} 더 써야 시작` : `세금 약 ${won(Math.round(saved(d) / 100) * 100)} 줄어요`}</b><small>연봉의 25%인 ${man(q)}부터 공제해요${used < q ? '' : `. 지금 공제액은 ${man(cardDeduction(d))}`}</small></li>`;
  }).join('')}</ul>`;
  if (ready.length < 2) return `${cards}<p>두 사람 연봉을 모두 넣으면 비교해드려요.</p>`;
  const amt = Number(s.me.tax?.[ui.taxYear]?.next ?? 1000000), r = compare(data, amt, ui.taxYear), best = r[0], tie = r.filter((x) => best.gain - x.gain < 1000).length > 1;
  const nm = (x) => `${esc(h.name(ppl[x.person]))} ${x.card === 'debit' ? '체크카드' : '신용카드'}`;
  return `<h2>${man(amt)}을 더 쓴다면 <mark>${best.gain < 1000 ? '어느 카드로 써도 같아요' : tie ? '여러 카드가 똑같이 유리해요' : `${nm(best)}가 유리해요`}</mark></h2>
    <ul class="list">${r.map((x) => `<li class="row"><span>${nm(x)}</span><b class="${x.gain >= 1000 ? 'good' : ''}">${x.gain >= 1000 ? `세금 약 ${won(Math.round(x.gain / 100) * 100)} 감소` : '변화 없음'}</b></li>`).join('')}</ul>${cards}`;
}
export function tax(s, ui) {
  const h = helpers(s), n = Number(ui.today.slice(0, 4)), F = { salary: '연봉 (세전)', credit: '신용카드', debit: '체크카드·현금영수증', transit: '대중교통·전통시장' };
  const box = (w, k, label, v) => `<label class="f"><span>${label}</span><input class="num" inputmode="numeric" data-money data-tax="${k}" data-w="${esc(w)}" id="tax-${esc(w)}-${k}" value="${v ? Number(v).toLocaleString('ko-KR') : ''}" placeholder="0"></label>`;
  return `${back('누구 카드로 쓸까')}<section><p>카드 공제는 부부여도 각자 계산해요. 그래서 누구 카드로 쓰는지에 따라 줄어드는 세금이 달라져요.</p></section>${tabsText([n - 1, n].map((y) => [String(y), `${y}년`]), String(ui.taxYear), 'taxYear', '연도')}
    <div class="cols"><div>${[h.A, h.B].filter(Boolean).map((w) => `<section><h2 class="dot ${h.cls(w)}">${esc(h.name(w))}</h2><div class="two">${Object.entries(F).map(([k, l]) => box(w, k, l, taxInput(s, ui, w)[k])).join('')}</div></section>`).join('')}
    <section><button class="pill on" data-act="taxFill">앱에 적은 카드값 가져오기</button><p><small>고정비와 상대가 숨긴 지출은 빠져요. 정확한 금액은 카드사나 홈택스에서 확인하세요.</small></p>${box('', 'next', '앞으로 쓸 돈', s.me.tax?.[ui.taxYear]?.next ?? 1000000)}</section></div>
    <section id="taxOut">${taxResult(s, ui)}</section></div>
    <section><small>카드 공제와 4대보험만 넣은 추정치예요. 부양가족, 월세, 의료비 공제에 따라 달라져요.${ui.taxYear >= 2027 ? ' 2027년 이후의 추가 한도는 개정 예정 내용으로 계산했어요.' : ''} 입력한 값은 상대방에게 보이지 않아요.</small></section>`;
}

// 기록 시트 안의 반응과 댓글
export function talk(s, t) {
  const h = helpers(s);
  return `<div class="pills" role="group" aria-label="반응">${REACT.map((r) => `<button type="button" class="pill" data-act="react" data-id="${esc(t.id)}" data-v="${r}" aria-pressed="${t.react?.[s.uid] === r}">${r}</button>`).join('')}</div>
    ${(t.comments ?? []).map((x) => `<p class="say"><b class="dot ${h.cls(x.by)}">${esc(h.name(x.by))}</b> ${esc(x.text)}</p>`).join('')}`;
}

export const dock = (s, cur, n) => {
  const u = unread(s), a = (k, t, on = [k], x = 0, label = '') => `<a href="#${k}" ${on.includes(cur) ? 'aria-current="page"' : ''}>${icon(k)}<span>${t}</span>${x ? `<em aria-label="${label} ${x}건">${x}</em>` : ''}</a>`;
  return `${a('home', '주머니', ['home', 'inbox'], n, '확인할 결제')}${a('money', '가계부', ['money', 'assets', 'tax'])}<button class="add" data-act="add" aria-label="쓴 돈 적기">${icon('plus')}</button>${a('cal', '앨범', ['cal', 'album'])}${a('chat', '채팅', ['chat'], u, '새 메시지')}`;
};

// ---------- 처음 ----------
export const intro = (ui) => `<div class="intro"><div class="hero"><div class="pk J"><span class="peek">${[D.pasta, D.cover, D.cafe].map((x) => `<img src="${x}" alt="">`).join('')}</span><div class="cloth"><h1>둘이 쓰는 가계부,<br>한 달이 지나면 추억 앨범</h1></div></div></div><p>예산과 정산을 함께 챙기고, 기억하고 싶은 지출에는 사진과 한 줄을 붙여요.</p>${ui.real ? '<button class="btn" data-act="signIn">구글로 시작하기</button>' : ''}<button class="btn ${ui.real ? 'sub' : ''}" data-act="demo">예시로 둘러보기</button></div>`;
// 카톡 같은 앱 안에서는 구글 로그인이 안 된다. 주소에 든 초대 열쇠를 지우지 않아야 밖에서 이어진다.
export const outside = (app, url) => `<div class="intro"><div><h1>Safari나 Chrome에서<br>열어주세요</h1><p>지금은 ${app === 'kakao' ? '카카오톡' : '다른 앱'} 안에서 열려 있어요. 여기서는 구글 로그인이 되지 않아요.</p></div>${app === 'kakao' ? `<a class="btn" href="kakaotalk://web/openExternal?url=${encodeURIComponent(url)}">다른 브라우저로 열기</a>` : ''}<div class="ask"><b>${app === 'kakao' ? '버튼이 안 되면' : '여는 방법'}</b><ol><li>화면의 메뉴(⋮)나 공유 버튼을 눌러요.</li><li><b>다른 브라우저로 열기</b>나 <b>Safari로 열기</b>를 골라요.</li></ol><p>메뉴가 없으면 주소를 복사해서 Safari나 Chrome에 붙여넣으세요.</p><button class="btn sub" data-act="copyHere">주소 복사하기</button></div><button class="link" data-act="demo">예시로 둘러보기</button></div>`;
// 아이폰 브라우저는 며칠 안 쓰면 열쇠를 지울 수 있고, 홈 화면 앱과 저장 공간도 따로다. 그래서 로그인하기 전에 옮긴다.
export const install = (link) => `<div class="intro"><div><h1>홈 화면에<br>먼저 추가해주세요</h1><p>아이폰은 브라우저에서 며칠 동안 안 쓰면 기록을 여는 열쇠를 지울 수 있어요. 홈 화면에 추가하면 앱처럼 쓸 수 있고, 로그인도 거기서 한 번만 하면 돼요.</p></div><ol class="ask">${link ? '<li><b>받은 링크를 먼저 복사해요.</b><button class="btn sub" data-act="copyLink">링크 복사하기</button></li>' : ''}<li>화면의 <b>공유</b> 버튼을 눌러요. 안 보이면 메뉴(⋯) 안에 있어요.</li><li><b>홈 화면에 추가</b>를 골라요.</li><li>홈 화면에 생긴 <b>두주머니</b>를 열어요.</li>${link ? '<li>로그인한 뒤 복사한 링크를 붙여넣어요.</li>' : ''}</ol><button class="btn sub" data-act="stay">여기서 그냥 시작하기</button><button class="link" data-act="demo">예시로 둘러보기</button></div>`;
export const wait = (t, retry) => `<div class="intro"><p>${t}</p>${retry ? '<button class="btn" data-act="reload">다시 시도</button>' : ''}</div>`;
export const codeBox = (r) => `<p class="codebox">${showCode(r)}</p><button type="button" class="btn sub" data-act="copyCode">코드 복사하기</button>`;
// 처음 한 번은 복구 코드를 저장했는지 확인하고 넘어간다.
export const recovery = (s) => `<div class="intro"><div><h1>복구 코드를<br>꼭 저장해주세요</h1><p>기록은 이 휴대폰에서 잠근 뒤 저장돼요. 새 휴대폰에서 열려면 이 코드가 필요해요.</p></div>${codeBox(s.recovery)}<p><b>잃어버리면 우리가 찾아드릴 수 없어요.</b> 메모장이나 비밀번호 앱에 보관해주세요.</p><form data-form="saved"><label class="check"><input type="checkbox" name="ok"><span>안전한 곳에 저장했어요</span></label><button class="btn">시작하기</button></form></div>`;
export const locked = (ui) => `<div class="intro"><div><h1>새 휴대폰에서<br>기록 열기</h1><p>가입할 때 저장한 복구 코드를 넣어주세요.</p></div><form data-form="unlock"><label class="f"><span>복구 코드</span><input name="code" id="code" maxlength="40" autocapitalize="characters" autocomplete="off" spellcheck="false"></label><button class="btn">기록 열기</button></form>
  <div class="ask"><b>코드를 잃어버렸나요?</b><p>상대방에게 앱의 <b>더보기 → 상대방 기록 열어주기</b>에서 링크를 보내달라고 하세요. 함께 쓴 기록은 다시 열 수 있어요. 나만 보기 기록은 복구 코드가 있어야 열려요.</p><form data-form="rescue"><label class="f"><span>상대방이 보낸 링크</span><input name="link" id="rescue-link" value="${esc(ui.rescue)}" autocomplete="off"></label><button class="btn sub">링크로 열기</button></form></div><button class="link" data-act="signOut">다른 계정으로 로그인</button><button class="link" data-act="withdraw">탈퇴하기</button></div>`;
export const waiting = (s) => `<div class="intro"><div><h1>상대방의 확인을<br>기다리고 있어요</h1><p>상대방이 앱에서 승인하면 바로 들어가요. 앱을 닫아도 괜찮아요. 승인한 뒤 다시 열면 이어서 들어가요.</p></div><button class="btn sub" data-act="stopWait">들어가기 취소</button></div>`;
export const pad = (title, n, msg) => `<div class="intro lockpad"><h1 id="padt">${title}</h1><p role="status">${msg || `<span class="hide">${n}자리 넣음</span>`}</p><div class="dots" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div><div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => `<button type="button" data-act="digit" data-v="${x}">${x}</button>`).join('')}<span></span><button type="button" data-act="digit" data-v="0">0</button><button type="button" data-act="digit" data-v="x">지움</button></div>`;
const age = '<label class="check"><input type="checkbox" name="age"><span>만 14세 이상이에요</span></label>';
const nick = '<label class="f"><span>내 이름이나 애칭</span><input name="name" id="join-name" maxlength="12" required autocomplete="off"></label>';
// 처음 쓰는 사람은 앨범을 고르고, 초대받은 사람은 링크만 넣는다.
export const start = (ui) => (ui.joining ? `<div class="intro"><h1>상대방 가계부에<br>들어가기</h1><form data-form="join">${nick}<label class="f"><span>받은 초대 링크</span><input name="link" id="join-link" value="${esc(ui.code)}" autocomplete="off"></label>${age}<p><small>상대방이 내 이메일을 보고 승인하면 들어가요.</small></p><button class="btn">들어가기 신청</button></form><button class="link" data-act="joining">새로 만들기</button></div>`
  : `<div class="intro"><div><h1>어떤 앨범을<br>만들까요?</h1><p>나중에 바꿀 수 있어요.</p></div><form data-form="${ui.demo ? 'demo' : 'join'}"><fieldset class="books"><legend class="hide">앨범 종류</legend>
    ${[['couple', D.movie, '예산, 정산과 데이트의 추억을 함께 담아요.'], ['married', D.cover, '여기에 자산, 대출, 연말정산까지 함께 봐요.']].map(([k, img, x], i) => `<label class="book"><input type="radio" name="type" value="${k}" ${i ? '' : 'checked'}><span><img src="${img}" alt=""><strong>${TYPES[i][1]}</strong><small>${x}</small></span></label>`).join('')}</fieldset>
    ${ui.demo ? '' : nick + age}<button class="btn" id="make">커플 앨범 만들기</button></form>${ui.demo ? '' : '<button class="link" data-act="joining">초대 링크를 받았어요</button><button class="link" data-act="signOut">다른 계정으로 로그인</button><button class="link" data-act="withdraw">탈퇴하기</button>'}</div>`);
