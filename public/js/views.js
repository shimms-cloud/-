import * as c from './calc.js';
import { esc, pocket, stack, area, six, icon } from './ui.js';
import { demoPhotos as D } from './demo-photos.js';
import { cardDeduction, saved, compare } from './tax.js';
import { group } from './pay.js';
import { categorize } from './parse.js';

const { won, man, sum } = c;
export const ASSET_CATS = { '집·보증금': 'var(--a)', 투자: '#ffa45c', 예적금: 'var(--b)', 연금: 'var(--j)', 기타: '#d5d9e0', 대출: '' };
export const KINDS = { income: '수입', saving: '저축', fixed: '고정비', budget: '변동비 예산' };
export const SIDE = { side: '부수입', saved: '아낀 돈', cost: '든 비용' };
export const REACT = ['좋아요', '최고', '웃겨요', '아껴요'];
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const mo = (m) => `${Number(m.slice(5, 7))}월`, day = (d) => `${mo(d)} ${Number(d.slice(8))}일`;
const WEEK = '일월화수목금토';
const dow = (d) => WEEK[new Date(...d.split('-').map((n, i) => n - (i === 1))).getDay()];

export function helpers(s) {
  const [A, B] = s.couple.members;
  const name = (w) => (w === 'joint' ? '공동' : s.couple.names[w] ?? '상대');
  const cls = (w) => (w === 'joint' ? 'J' : w === A ? 'A' : 'B');
  return { A, B, partner: s.couple.members.find((m) => m !== s.uid), who: [A, B, 'joint'].filter(Boolean), name, cls, color: (w) => `var(--${cls(w).toLowerCase()})` };
}
const lock = (x) => (x.private ? '<span class="lock">나만 보기</span>' : '');
// 둘이 나눈 말 중 아직 안 본 것
export const unread = (s) => s.chat.filter((x) => x.by !== s.uid && x.at > (s.couple.read?.[s.uid] ?? 0)).length;
const talkLink = (s) => { const n = unread(s); return s.couple.members.length > 1 ? `<a href="#chat" aria-label="채팅${n ? `, 새 메시지 ${n}개` : ''}">${icon('chat')}${n ? `<em>${n}</em>` : ''}</a>` : ''; };
export const photo = (s, id, alt, cls = '') => (s.photos[id] ? `<img class="${cls}" src="${esc(s.photos[id])}" alt="${esc(alt)}">` : s.photos[id] === null ? '' : `<span class="ph ${cls}" data-ph="${esc(id)}"></span>`);
export const coverOf = (s, m) => (s.photos[m] ? m : s.photos.bg ? 'bg' : null);
// 이 달의 사진이 있으면 그것을, 없으면 둘이 같이 쓰는 배경을 깐다.
const cover = (s, m, cls, inner) => { const id = coverOf(s, m); return `<div class="cover ${cls} ${id ? 'on' : ''}">${id ? photo(s, id, `${mo(m)} 사진`, 'bg') : ''}${inner}</div>`; };
const top = (s, m, extra = talkLink(s)) => `<header class="top"><button data-act="month" data-v="-1" aria-label="이전 달">${icon('prev')}</button><h1>${mo(m)}<small>${m.slice(0, 4)}</small></h1><button data-act="month" data-v="1" aria-label="다음 달">${icon('next')}</button><span class="gap"></span>${extra}<a href="#more" aria-label="더보기">${icon('gear')}</a></header>`;
const back = (t, to = 'more') => `<header class="top"><a href="#${to}" aria-label="뒤로">${icon('prev')}</a><h1>${t}</h1></header>`;
const empty = (t) => `<p class="empty">${t}</p>`;
const row = (act, id, main, sub, right) => `<li><button class="row" data-act="${act}" data-id="${esc(id)}"><span>${main}<small>${sub}</small></span><b>${right}</b></button></li>`;
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const tabsText = (list, cur, act, label) => `<div class="tabs" role="group" aria-label="${label}">${list.map(([k, t]) => `<button data-act="${act}" data-v="${esc(k)}" aria-pressed="${k === cur}">${esc(t)}</button>`).join('')}</div>`;

// ---------- 이야기 ----------
function pocketOf(s, ui, h, w) {
  const m = ui.month, spent = sum(c.txIn(s.tx, m, 'spend').filter((t) => t.who === w));
  const budget = sum(c.plansIn(s.plans, m).filter((p) => p.kind === 'budget' && p.who === w)), left = budget - spent;
  const text = budget ? `<b>${man(Math.abs(left))}</b><small>${left < 0 ? '넘었어요' : '남았어요'}</small>` : `<b>${man(spent)}</b><small>썼어요</small>`;
  return { spent, budget, left, html: pocket(h.cls(w), budget ? left / budget : 0.5, `<span>${esc(h.name(w))}</span>${text}`, `data-act="who" data-v="${esc(w)}" aria-pressed="${ui.who === w}"`) };
}

function bubble(s, h, t) {
  const side = t.who === 'joint' ? 'mid' : t.who === s.uid ? 'me' : 'you', re = Object.entries(t.react ?? {}).filter(([, v]) => v);
  const meta = [t.type === 'irregular' ? `비정기 ${t.cat}` : t.cat, t.payer !== t.who && `${h.name(t.payer)} 결제`, t.avoid && '아낄 수 있었어요'].filter(Boolean).map(esc).join(', ');
  return `<li class="${side}"><button class="bub ${h.cls(t.who)}" data-act="tx" data-id="${esc(t.id)}">${t.photo ? photo(s, t.photo, `${t.name} 사진`) : ''}<span>${esc(t.name)}${lock(t)}</span><b>${won(t.amount)}</b>${t.note ? `<q>${esc(t.note)}</q>` : ''}<small>${side === 'mid' ? '공동, ' : ''}${meta}</small></button>
    ${re.length ? `<p class="react">${re.map(([w, v]) => `<span class="dot ${h.cls(w)}">${esc(v)}</span>`).join('')}</p>` : ''}
    ${(t.comments ?? []).map((x) => `<p class="say"><b class="dot ${h.cls(x.by)}">${esc(h.name(x.by))}</b> ${esc(x.text)}</p>`).join('')}</li>`;
}
function story(s, h, list) {
  const days = new Map();
  for (const t of [...list].sort(byDate)) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  return [...days].map(([d, l]) => `<h3 class="day"><span>${day(d)} ${dow(d)}요일</span></h3><ul class="story">${l.map((t) => bubble(s, h, t)).join('')}</ul>`).join('');
}
const mine = (t) => t.type === 'spend' || t.type === 'irregular';

export function inboxList(s, ui) { return group(s.inbox, ui.today).filter((p) => !p.skip); }
function inboxBlock(s, ui, h) {
  const list = inboxList(s, ui); if (!list.length) return '';
  return `<section class="inbox"><h2>확인할 결제 ${list.length}건</h2>${list.slice(0, 1).map((p) => {
    const id = esc(p.ids.join(',')), b = (act, t, v = '', k = '') => `<button class="pill ${k}" data-act="${act}" data-id="${id}" data-v="${v}">${t}</button>`;
    const hit = p.cancel && cancelled(s, p);
    const ask = p.cancel ? `<p>${hit ? `결제가 취소됐어요. ${day(hit.date)} "${esc(hit.name)}" 기록을 지울까요?` : '취소된 결제예요. 앱에 맞는 기록이 없어요.'}</p>` : '';
    return `<div class="pay"><div class="line"><span>${esc(p.name)}</span><b>${p.amount ? won(p.amount) : '금액을 못 읽었어요'}</b></div><small>${day(p.date)} ${esc(p.time)} ${esc(p.card)}${p.ids.length > 1 ? ', 두 번 온 알림을 하나로 묶었어요' : ''}${p.cancel ? '' : `, ${categorize(p.name, s.me.learned)}`}</small>
      ${p.amount ? ask : `<p class="raw">${esc(p.text)}</p>`}<div class="pills">${p.cancel ? (hit ? b('inCancel', '기록 지우기', '', 'on') : '') : `${p.amount ? b('inSave', `${esc(h.name(s.uid))} 돈`, s.uid, 'on') + b('inSave', '공동', 'joint', 'on') : ''}${b('inEdit', '고치기')}`}${b('inDrop', '빼기')}</div></div>`;
  }).join('')}<small>${list.length > 1 ? '고르면 다음 결제가 나와요. ' : ''}확인하기 전에는 나만 볼 수 있어요.</small></section>`;
}
export const cancelled = (s, p) => s.tx.filter((t) => mine(t) && t.payer === s.uid && t.amount === p.amount && t.date <= p.date).sort(byDate)[0];

function soon(s, ui, h) {
  const list = c.upcoming(s.plans, s.events, ui.today); if (!list.length) return '';
  return `<section><h2>일주일 안에</h2><ul class="list">${list.map((x) => (x.title ? row('event', x.id, esc(x.title) + lock(x), `${day(x.date)} ${dow(x.date)}요일 ${esc(x.time)}`, esc(h.name(x.who))) : row('plan', x.id, `${esc(x.name)} 나가는 날`, `${day(x.date)} ${dow(x.date)}요일, ${esc(h.name(x.payer ?? x.who))}`, won(x.amount)))).join('')}</ul></section>`;
}

function transfer(s, h, m) {
  if (!h.B) return '';
  const cl = s.closes[m], t = c.settle(s.tx, s.plans, m, [h.A, h.B], cl?.ratio ?? s.couple.ratio);
  if (!t.amount) return '';
  return `<button class="send" data-act="close"><b class="dot ${h.cls(t.from)}">${esc(h.name(t.from))}</b><span class="arrow" aria-label="님이 보낼 돈">${won(t.amount)}</span><b class="dot ${h.cls(t.to)}">${esc(h.name(t.to))}</b><small>${cl?.sent ? '보냈어요' : `공동으로 쓴 ${won(t.joint)} 정산`}</small></button>`;
}

export function home(s, ui) {
  const h = helpers(s), m = ui.month, r = c.summary(s.tx, s.plans, m, !!s.closes[m]), order = [s.uid, 'joint', h.partner].filter(Boolean);
  const all = c.txIn(s.tx, m, 'spend', 'irregular'), list = ui.who ? all.filter((t) => t.who === ui.who) : all, sel = ui.who && pocketOf(s, ui, h, ui.who), days = c.daysLeft(m, ui.today);
  const tip = sel ? (sel.budget ? (sel.left > 0 && days ? `${esc(h.name(ui.who))}, 남은 ${days}일 동안 하루 ${won(Math.floor(sel.left / days / 100) * 100)}씩 쓸 수 있어요.` : `${esc(h.name(ui.who))}, 예산 ${man(sel.budget)} 중 ${won(sel.spent)}을 썼어요.`) : `${esc(h.name(ui.who))}의 예산을 정하면 하루에 얼마씩 쓰면 되는지 알려드려요.`)
    : `둘이 합쳐 이번 달에 <b>${man(r.left)}</b>${r.left < 0 ? '이 모자라요.' : ' 남겨요.'}`;
  if (ui.search) return `${top(s, m)}<section class="find"><div class="line"><h2>기록 찾기</h2><button class="pill" data-act="find">닫기</button></div><label class="f"><span>${m.slice(0, 4)}년 기록에서 찾기</span><input id="q" value="${esc(ui.q)}" placeholder="가게, 분류, 한 줄, 댓글" autocomplete="off"></label><div id="found">${found(s, ui)}</div></section>`;
  return `${cover(s, m, 'home', `${top(s, m)}<div class="pockets n${order.length}">${order.map((w) => pocketOf(s, ui, h, w).html).join('')}</div>`)}<p class="tip">${tip}</p>
    ${h.B ? transfer(s, h, m) : `<section class="invite"><h2>주머니 하나가 비어 있어요</h2><p>초대 코드를 보내면 상대방 주머니가 생겨요.</p><button class="btn" data-act="invite">초대 코드 만들기</button></section>`}
    ${inboxBlock(s, ui, h)}${m === c.monthOf(ui.today) && !ui.who ? soon(s, ui, h) : ''}
    <section class="line"><h2>${ui.who ? `${esc(h.name(ui.who))}의 이야기` : `${mo(m)} 이야기`}</h2><button class="pill" data-act="find">찾기</button></section>
    ${list.length ? story(s, h, list) : `<section>${empty(`${ui.who ? `${esc(h.name(ui.who))}의 ` : ''}${mo(m)} 기록이 아직 없어요. 아래 + 버튼으로 적거나 결제 문자를 붙여넣어 보세요.`)}</section>`}`;
}
export function found(s, ui) {
  const q = ui.q.trim().toLowerCase(), h = helpers(s); if (!q) return '';
  const hit = s.tx.filter((t) => t.year === ui.month.slice(0, 4) && mine(t) && [t.name, t.cat, t.note, ...(t.comments ?? []).map((x) => x.text)].join(' ').toLowerCase().includes(q));
  return hit.length ? `<p class="tip small">${hit.length}건, 모두 ${won(sum(hit))}</p>${story(s, h, hit.slice(0, 200))}` : empty('찾는 기록이 없어요. 다른 달력 연도라면 달을 옮겨서 찾아보세요.');
}

// ---------- 달력 ----------
const short = (n) => (n >= 1e5 ? `${Math.round(n / 1e4)}만` : n >= 1e4 ? `${(n / 1e4).toFixed(1).replace('.0', '')}만` : `${Math.max(1, Math.round(n / 1e3))}천`);
export function cal(s, ui) {
  const h = helpers(s), m = ui.month, [y, mm] = m.split('-').map(Number), first = new Date(y, mm - 1, 1).getDay(), last = new Date(y, mm, 0).getDate();
  const list = c.txIn(s.tx, m, 'spend', 'irregular'), due = c.bills(s.plans, m), ev = s.events.filter((e) => c.monthOf(e.date) === m);
  const by = (d) => list.filter((t) => t.date === d), tot = Array.from({ length: last }, (_, i) => sum(by(`${m}-${String(i + 1).padStart(2, '0')}`))), max = Math.max(...tot, 1);
  const pick = c.monthOf(ui.day ?? '') === m ? ui.day : c.monthOf(ui.today) === m ? ui.today : `${m}-01`;
  const cell = (_, i) => {
    const d = `${m}-${String(i + 1).padStart(2, '0')}`, l = by(d), t = tot[i], e = ev.filter((x) => x.date === d).length, b = due.filter((x) => x.date === d).length;
    const pic = l.find((x) => x.photo && s.photos[x.photo] !== null);
    let at = 0; const pie = h.who.map((w) => { const from = at; at += (sum(l.filter((x) => x.who === w)) / (t || 1)) * 100; return `${h.color(w)} ${from}% ${at}%`; }).join(',');
    return `<button data-act="day" data-v="${d}" aria-pressed="${d === pick}" ${d === ui.today ? 'aria-current="date"' : ''} aria-label="${day(d)}${t ? `, ${won(t)}` : ''}${e ? `, 일정 ${e}개` : ''}${b ? `, 나갈 돈 ${b}건` : ''}"><span class="d ${e ? 'ev' : ''}">${i + 1}</span><span class="ball">${pic ? photo(s, pic.photo, '') : t ? `<i style="--s:${Math.sqrt(t / max).toFixed(2)};background:conic-gradient(${pie})"></i>` : b ? '<u></u>' : ''}</span><small>${t ? short(t) : ''}</small></button>`;
  };
  const dl = by(pick), items = [...ev.filter((e) => e.date === pick), ...due.filter((b) => b.date === pick)];
  return `${cover(s, m, 'wall', top(s, m))}<div class="photo-ask"><button class="${coverOf(s, m) ? 'link' : 'pill'}" data-act="photos">${coverOf(s, m) ? '달력 사진 바꾸기' : `${mo(m)} 달력 사진 고르기`}</button></div><div class="cal">${[...WEEK].map((w) => `<span class="wd">${w}</span>`).join('')}${'<span></span>'.repeat(first)}${tot.map(cell).join('')}</div>
    <p class="keys">${h.who.map((w) => `<span class="dot ${h.cls(w)}">${esc(h.name(w))}</span>`).join('')}<span><span class="d ev">1</span> 일정</span><span class="due">나갈 돈</span></p>
    <section><div class="line"><h2>${day(pick)} ${dow(pick)}요일</h2><button class="pill" data-act="addEvent" data-v="${pick}">일정 넣기</button></div>
      ${items.length ? `<ul class="list">${items.map((x) => (x.title ? row('event', x.id, esc(x.title) + lock(x), esc(x.time) || '하루 종일', esc(h.name(x.who))) : row('plan', x.id, `${esc(x.name)} 나가는 날`, esc(h.name(x.payer ?? x.who)), won(x.amount)))).join('')}</ul>` : ''}
      ${dl.length ? `<ul class="story">${dl.map((t) => bubble(s, h, t)).join('')}</ul>` : items.length ? '' : empty('이날은 비어 있어요.')}</section>`;
}

// ---------- 추억 ----------
const line = (s, m, r) => (r.days ? `${mo(m)}에 우리는 <b>${r.days}일</b>을 함께 보냈어요.${r.place ? ` <b>${esc(r.place)}</b>에 ${r.visits}번 갔고,` : ''} 가장 기억에 남는 날은 ${day(r.big.date)}, <b>${esc(r.big.name)}</b>${c.ieyo(r.big.name)}.` : `${mo(m)}의 첫 추억을 기다리고 있어요.`);
export function memory(s, ui) {
  const h = helpers(s), m = ui.month, r = c.memory(s.tx, m), pics = c.txIn(s.tx, m).filter((t) => (t.photo && s.photos[t.photo] !== null) || t.note).sort(byDate), past = c.onThisDay(s.tx, ui.today);
  const print = (t) => `<button class="print ${t.photo ? '' : 'words'} ${h.cls(t.who)}" data-act="tx" data-id="${esc(t.id)}">${t.photo ? photo(s, t.photo, `${t.name} 사진`) : ''}<b>${esc(t.note || t.name)}</b><small>${day(t.date)}${t.note ? `, ${esc(t.name)}` : ''} ${won(t.amount)}${lock(t)}</small></button>`;
  return `${cover(s, m, 'wall', top(s, m))}<section class="lead"><h2>${mo(m)}의 우리</h2><p>${line(s, m, r)}</p>
      <div class="pills"><button class="pill on" data-act="card">${mo(m)} 카드 만들기</button><button class="pill" data-act="photos">${mo(m)} 사진 고르기</button></div></section>
    ${past.length ? `<section><h2>지난 오늘</h2><div class="prints">${past.map((x) => `<div><small class="ago">${x.ago}</small>${print(x.t)}</div>`).join('')}</div></section>` : ''}
    <section><div class="line"><h2>앨범</h2><button class="pill" data-act="addTx" data-v="spend">추억 남기기</button></div>
      ${pics.length ? `<div class="prints">${pics.map(print).join('')}</div>` : empty('데이트에서 쓴 돈에 사진이나 한 줄을 붙이면 여기에 앨범처럼 모여요.')}</section>`;
}

// ---------- 채팅 ----------
const clock = (at) => new Date(at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
export function msgs(s) {
  const h = helpers(s), seen = s.couple.read?.[h.partner] ?? 0, last = s.chat.filter((x) => x.by === s.uid && x.at <= seen).at(-1);
  if (!s.chat.length) return `<p class="empty hi">${esc(h.name(h.partner))}님에게 첫 메시지를 보내보세요.</p>`;
  let d = '';
  return s.chat.map((x) => {
    const day0 = c.ymd(new Date(x.at)), head = day0 !== d ? `<li class="sep"><span>${day(day0)} ${dow(day0)}요일</span></li>` : ''; d = day0;
    const own = x.by === s.uid;
    return `${head}<li class="${own ? 'me' : 'you'}"><div class="msg ${h.cls(x.by)}">${x.photo ? photo(s, x.photo, '보낸 사진') : ''}${esc(x.text)}</div><small>${clock(x.at)}${x === last ? ', 읽음' : ''}${own ? `<button class="link" data-act="unsend" data-id="${esc(x.id)}" aria-label="메시지 지우기">지우기</button>` : ''}</small></li>`;
  }).join('');
}
export const chatBg = (s) => { const id = s.photos.bg ? 'bg' : null; return id ? photo(s, id, '') : ''; };
export const chat = (s) => `<div class="chat"><div id="chatbg">${chatBg(s)}</div>${`<header class="top"><a href="#home" aria-label="뒤로">${icon('prev')}</a><h1>${esc(helpers(s).name(helpers(s).partner))}</h1><span class="gap"></span><button data-act="photos" aria-label="배경 사진 바꾸기">${icon('memory')}</button></header>`}
  <ol id="msgs">${msgs(s)}</ol><form data-form="chat"><label class="file" aria-label="사진 보내기">${icon('memory')}<input type="file" accept="image/*" data-photo="chat"></label><input name="text" id="msg" aria-label="메시지" placeholder="메시지 쓰기" maxlength="1000" autocomplete="off" enterkeyhint="send"><button class="pill on btn-send">보내기</button></form></div>`;

// ---------- 살림 ----------
const sub = (cur) => `<nav class="tabs" aria-label="살림 메뉴"><a href="#money" ${cur === 'money' ? 'aria-current="page"' : ''}>이번 달 살림</a><a href="#assets" ${cur === 'assets' ? 'aria-current="page"' : ''}>자산</a><a href="#side" ${cur === 'side' ? 'aria-current="page"' : ''}>부수입</a></nav>`;
export function money(s, ui) {
  const h = helpers(s), m = ui.month, close = s.closes[m], r = c.summary(s.tx, s.plans, m, !!close), spent = c.txIn(s.tx, m, 'spend'), lim = s.couple.limits ?? {}, av = c.weekAvoid(s.tx, ui.today);
  const cats = [...new Set([...spent.map((t) => t.cat), ...Object.keys(lim).filter((k) => lim[k])])].map((k) => [k, sum(spent.filter((t) => t.cat === k))]).sort((a, b) => b[1] - a[1]), max = Math.max(...cats.map((x) => x[1]), 1);
  const fixed = c.plansIn(s.plans, m).filter((p) => p.kind === 'fixed').sort((a, b) => b.amount - a.amount), irr = c.txIn(s.tx, m, 'irregular').sort(byDate), fp = pct(r.fixed, r.income);
  return `${top(s, m)}${sub('money')}<div class="cols"><div><section>${r.income ? `<h2>수입 ${man(r.income)}이 이렇게 나뉘어요</h2>${stack([{ t: '저축', v: r.saving, r: man(r.saving), c: 'var(--b)' }, { t: '고정비', v: r.fixed, r: man(r.fixed), c: '#d5d9e0' }, { t: close ? '쓴 변동비' : '변동비', v: r.variable, r: man(r.variable), c: 'var(--a)' }, { t: '비정기', v: r.irregular, r: man(r.irregular), c: '#ffa45c' }, { t: '남는 돈', v: r.left, r: man(r.left), c: 'var(--j)' }])}${r.left < 0 ? `<p class="bad">수입보다 ${man(-r.left)} 더 나가요.</p>` : ''}` : empty('월급을 넣으면 돈이 어떻게 나뉘는지 보여드려요.')}
      <div class="pills"><button class="pill on" data-act="plans">수입·예산·고정비</button><button class="pill on" data-act="close">${close ? '정산 보기' : `${mo(m)} 정산하기`}</button></div></section>
    <section><div class="line"><h2>어디에 썼나</h2><button class="pill" data-act="limits">한도 정하기</button></div>${av.count && m === c.monthOf(ui.today) ? `<small>이번 주에 아낄 수 있었던 돈은 ${won(av.total)}이에요. 매주 모으면 1년에 ${man(av.total * 52)}이 돼요.</small><br>` : ''}${r.budget ? `<small>변동비 예산 ${man(r.budget)} 중 ${pct(r.spent, r.budget)}%를 썼어요</small>` : ''}
      ${cats.length ? `<ul class="cats">${cats.map(([k, v]) => { const L = lim[k], over = L && v > L; return `<li style="--w:${Math.min(100, (v / (L || max)) * 100)}%;--c:${over ? '#ffb3a6' : L ? 'var(--b)' : '#d5d9e0'}"><span>${esc(k)}</span><b>${won(v)}</b>${L ? `<small class="${over ? 'bad' : ''}">${over ? `한도보다 ${won(v - L)} 더 썼어요` : `${won(L - v)} 더 쓸 수 있어요`}</small>` : ''}</li>`; }).join('')}</ul>` : empty('아직 쓴 돈이 없어요.')}</section></div>
    <div><section><div class="line"><h2>고정비</h2><b>${r.income ? `수입의 ${fp}%` : won(r.fixed)}</b></div>${fp > 50 ? '<small class="bad">수입의 절반을 넘어요. 큰 항목부터 줄일 수 있는지 살펴보세요.</small>' : ''}
      ${fixed.length ? `<ul class="list">${fixed.map((p) => row('plan', p.id, esc(p.name) + lock(p), [h.name(p.who), p.day && `매달 ${p.day}일`, r.income && `수입의 ${((p.amount / r.income) * 100).toFixed(1)}%`].filter(Boolean).map(esc).join(', '), won(p.amount))).join('')}</ul>` : empty('월세, 보험, 통신비처럼 매달 나가는 돈을 넣어보세요.')}</section>
    <section><div class="line"><h2>비정기 지출</h2><button class="pill" data-act="addTx" data-v="irregular">추가하기</button></div><small>경조사, 여행, 세금처럼 가끔 나가는 큰돈이에요. 올해 ${won(sum(s.tx.filter((t) => t.type === 'irregular' && t.year === m.slice(0, 4))))}</small>
      ${irr.length ? `<ul class="list">${irr.map((t) => row('tx', t.id, esc(t.name) + lock(t), `${day(t.date)}, ${esc(h.name(t.who))}, ${esc(t.cat)}`, won(t.amount))).join('')}</ul>` : ''}</section></div></div>`;
}

export function side(s, ui) {
  const h = helpers(s), m = ui.month, y = m.slice(0, 4), all = s.tx.filter((t) => t.year === y && SIDE[t.type]);
  const tot = (l, k) => sum(l.filter((t) => t.type === k)), now = c.txIn(all, m), net = tot(now, 'side') + tot(now, 'saved') - tot(now, 'cost');
  const v = Array.from({ length: 12 }, (_, i) => tot(c.txIn(all, `${y}-${String(i + 1).padStart(2, '0')}`), 'side')), max = Math.max(...v, 1), i = Number(m.slice(5)) - 1;
  return `${top(s, m)}${sub('side')}<div class="cols"><div><section><h2>월급 말고 ${won(net)}${net < 0 ? ' 손해예요' : ' 벌었어요'}</h2>${stack([{ t: '부수입', v: tot(now, 'side'), r: won(tot(now, 'side')), c: 'var(--j)' }, { t: '아낀 돈', v: tot(now, 'saved'), r: won(tot(now, 'saved')), c: 'var(--b)' }, { t: '든 비용', v: tot(now, 'cost'), r: `-${won(tot(now, 'cost'))}`, c: '#d5d9e0' }])}
      <div class="pills"><button class="pill on" data-act="addTx" data-v="side">부수입 적기</button></div></section>
    <section><div class="line"><h2>${y}년 부수입</h2><b>${won(tot(all, 'side'))}</b></div><div class="coins" role="img" aria-label="${v.map((x, k) => `${k + 1}월 ${won(x)}`).join(', ')}">${v.map((x, k) => `<div class="${k === i ? 'on' : ''}"><span>${'<i></i>'.repeat(x ? Math.max(1, Math.round((x / max) * 12)) : 0)}</span>${k + 1}</div>`).join('')}</div></section></div>
    <section><h2>${mo(m)} 내역</h2>${now.length ? `<ul class="list">${now.sort(byDate).map((t) => row('tx', t.id, esc(t.name) + lock(t), `${day(t.date)}, ${esc(h.name(t.who))}, ${SIDE[t.type]}`, (t.type === 'cost' ? '-' : '') + won(t.amount))).join('')}</ul>` : empty('앱테크, 블로그, 중고 판매처럼 월급 말고 들어온 돈을 적어보세요.')}</section></div>`;
}

// ---------- 자산 ----------
export function assets(s, ui) {
  const h = helpers(s), m = ui.month, f = ui.owner ?? 'all', list = s.assets.filter((a) => f === 'all' || a.who === f), n = c.netWorth(list, m), diff = n.net - c.netWorth(list, c.addMonth(m, -1)).net;
  const cats = Object.keys(ASSET_CATS).filter((k) => k !== '대출').map((k) => ({ t: k, v: sum(list.filter((a) => a.cat === k), (a) => c.assetValue(a, m)), c: ASSET_CATS[k] })).map((x) => ({ ...x, r: `${man(x.v)} <small>${pct(x.v, n.gross)}%</small>` }));
  const ms = six(m), own = h.who.map((w) => [w, c.netWorth(s.assets.filter((a) => a.who === w), m).net]);
  return `${top(s, m)}${sub('assets')}${tabsText([['all', '둘이 합쳐'], ...h.who.map((w) => [w, h.name(w)])], f, 'owner', '누구 자산')}
    <div class="cols"><div><section><h2>${f === 'all' ? '둘이 모은 돈' : `${esc(h.name(f))}, 모은 돈`} <mark>${man(n.net)}</mark></h2><small>${diff ? `지난달보다 ${diff > 0 ? '+' : ''}${man(diff)}` : '지난달과 같아요'}${n.debt ? `, 대출 ${man(n.debt)}을 뺀 금액` : ''}</small>${n.gross ? stack(cats) : ''}
      ${f === 'all' && n.gross ? `<p class="keys">${own.map(([w, v]) => `<span class="dot ${h.cls(w)}">${esc(h.name(w))} <b>${man(v)}</b></span>`).join('')}</p>` : ''}</section>
      ${list.length ? `<section><h2>여섯 달 동안</h2><div class="area">${area(ms.map((x) => c.netWorth(list, x).net), ms, man)}</div></section>` : ''}</div>
    <section><div class="line"><h2>통장과 대출</h2><button class="pill" data-act="addAsset">추가하기</button></div>
      ${list.length ? `<ul class="list">${list.map((a) => [a, c.assetValue(a, m)]).sort((a, b) => b[1] - a[1]).map(([a, v]) => row('asset', a.id, esc(a.name) + lock(a), `${a.cat}, ${esc(h.name(a.who))}`, (a.cat === '대출' && v ? '-' : '') + man(v))).join('')}</ul><small>금액이 바뀐 달에만 고치면 돼요. 고치지 않은 달은 이전 금액을 이어 써요.</small>` : empty('통장, 주식, 보증금을 하나씩 넣으면 모은 돈과 흐름을 볼 수 있어요.')}</section></div>`;
}

// ---------- 더보기 ----------
export function more(s, ui) {
  const h = helpers(s), hidden = [...s.tx, ...s.plans, ...s.assets, ...s.events].filter((x) => x.private).length;
  const li = (act, t, x) => `<li><button class="row" data-act="${act}"><span>${t}<small>${x}</small></span></button></li>`, a = (to, t, x) => `<li><a class="row" href="#${to}"><span>${t}<small>${x}</small></span></a></li>`;
  return `${back('더보기', 'home')}<section><ul class="list">${li('photos', '배경과 달 사진', '둘이 같은 사진을 봐요')}${a('auto', '결제 자동 인식', '카드 문자나 알림이 오면 앱에 바로 넣어요')}${a('tax', '연말정산 카드 비교', '누구 카드로 쓰는 게 유리한지 봐요')}
      ${li('names', '이름과 분담 비율', `${esc(h.name(h.A))} ${s.couple.ratio}%${h.B ? `, ${esc(h.name(h.B))} ${100 - s.couple.ratio}%` : ''}`)}${h.B ? '' : li('invite', '상대방 초대하기', '코드는 7일 동안 쓸 수 있어요')}
      ${ui.demo ? li('reset', '예시 데이터 되돌리기', '눌러보며 바꾼 내용을 처음으로 돌려요') : li('csv', '엑셀용 파일로 내보내기', `${ui.month.slice(0, 4)}년 기록을 CSV로 받아요`) + li('signOut', '로그아웃', '이 기기에 저장된 사본도 지워요')}</ul></section>
    <section><h2>나만 보기</h2><p>내 항목 중 ${hidden}개를 숨겼어요. 숨긴 항목은 상대방 화면과 합계에서 빠져서 두 사람이 보는 숫자가 다를 수 있어요. 공동 항목은 숨길 수 없어요.</p></section>`;
}

export function auto(s, ui) {
  const url = ui.demo ? null : ui.url;
  const need = `<div class="pills">${ui.demo ? '' : `<button class="pill on" data-act="newInbox">${url ? '주소 새로 만들기' : '내 주소 만들기'}</button>`}${url ? '<button class="pill on" data-act="copyUrl">주소 복사하기</button>' : ''}${url || ui.demo ? '<button class="pill" data-act="testPay">시험 결제 보내기</button>' : ''}</div>`;
  return `${back('결제 자동 인식')}<section><p>휴대폰이 결제 문자나 알림을 이 앱으로 넘겨주면 "확인할 결제"에 쌓여요. 누구 돈인지 고르면 저장돼요. 두 사람 휴대폰에서 각각 한 번씩 설정하세요.</p></section>
    <section><h2>설정 없이 쓰기</h2><p>결제 문자를 복사해서 + 버튼에 붙여넣으면 금액, 가게, 날짜를 읽어요. 여러 개를 한꺼번에 붙여넣어도 돼요.</p></section>
    <section><h2>내 전용 주소</h2><p>${ui.demo ? '예시 화면에서는 주소를 만들 수 없어요. 시험 결제로 어떻게 들어오는지만 볼 수 있어요.' : url ? '이 주소를 아는 사람은 내 보관함에 결제를 넣을 수 있어요. 볼 수는 없어요. 다른 사람에게 알려주지 말고, 새어 나갔다면 새로 만드세요.' : '먼저 주소를 만들어주세요. 상대방 것과 따로 쓰는 내 주소예요.'}</p>${need}</section>
    <div class="cols"><section><h2>아이폰</h2><ol><li>단축어 앱에서 <b>자동화 → 새 자동화 → 메시지</b>를 골라요.</li><li>메시지 내용에 <b>승인</b>을 넣고 <b>즉시 실행</b>을 골라요.</li><li><b>URL 콘텐츠 가져오기</b> 동작을 넣고 복사한 주소를 붙여요.</li><li>방식은 <b>POST</b>, 본문은 <b>JSON</b>으로 바꿔요.</li><li>본문에 사전 <b>fields</b>를 만들고, 그 안에 사전 <b>text</b>, 그 안에 텍스트 <b>stringValue</b>를 만들어요. 값에는 <b>단축어 입력</b>을 넣어요.</li><li>결제 취소도 받으려면 <b>취소</b>로 하나 더 만들어요.</li></ol><p>자동화 목록에 <b>알림</b>이 보이면 카드 앱 알림도 같은 방법으로 넣을 수 있어요. 보이지 않는 iOS에서는 문자만 돼요.</p></section>
    <section><h2>갤럭시</h2><ol><li>Play 스토어에서 <b>MacroDroid</b>를 설치하고 알림 접근을 허용해요.</li><li>트리거는 <b>알림 수신</b>, 앱은 카드 앱이나 문자 앱, 내용에는 <b>승인</b>이나 <b>결제</b>를 넣어요.</li><li>동작은 <b>HTTP 요청</b>, 방식은 <b>POST</b>, 주소는 복사한 주소를 넣어요.</li><li>콘텐츠 종류는 <b>application/json</b>, 본문은 아래처럼 넣고 가운데 글자를 MacroDroid의 알림 내용 변수로 바꿔요.</li></ol><pre>{"fields":{"text":{"stringValue":"알림 내용"}}}</pre></section></div>
    <section><p><small>카드사와 "승인"처럼 걸러서 보내세요. 인증번호 문자가 섞여 들어오면 앱이 바로 지워요.</small></p></section>`;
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

export const dock = (cur, n) => {
  const a = (k, t) => `<a href="#${k}" ${k === cur || (['side', 'assets'].includes(cur) && k === 'money') ? 'aria-current="page"' : ''}>${icon(k)}<span>${t}</span>${k === 'home' && n ? `<em aria-label="확인할 결제 ${n}건">${n}</em>` : ''}</a>`;
  return `${a('home', '이야기')}${a('cal', '달력')}<button class="add" data-act="add" aria-label="적기">${icon('plus')}</button>${a('memory', '추억')}${a('money', '살림')}`;
};

const art = `<style>${['pasta', 'cover', 'movie'].map((k, i) => `.art .pocket:nth-of-type(${i + 1}) i+i{background:url("${D[k]}") center/cover}`).join('')}</style><div class="pockets n3 art" aria-hidden="true">${pocket('A', 0.9, '', 'tabindex="-1"')}${pocket('J', 0.5, '', 'tabindex="-1"')}${pocket('B', 0.7, '', 'tabindex="-1"')}</div>`;
export const intro = (ui) => `<div class="intro">${art}<div><h1>쓴 돈마다<br>우리 이야기가 있어요</h1><p>두주머니는 둘이 함께 쓴 하루를 사진과 한 줄로 남기는 가계부예요.</p></div>${ui.real ? '<button class="btn" data-act="signIn">구글로 시작하기</button>' : ''}<button class="btn ${ui.real ? 'sub' : ''}" data-act="demo">예시로 둘러보기</button></div>`;
export const wait = (t, retry) => `<div class="intro"><p>${t}</p>${retry ? '<button class="btn" data-act="reload">다시 시도</button>' : ''}</div>`;
export const start = (ui) => `<div class="intro"><h1>어떻게 불러드릴까요?</h1>
  <form data-form="join"><label class="f"><span>이름이나 애칭</span><input name="name" id="join-name" maxlength="12" required autocomplete="off"></label>
  <label class="f"><span>받은 초대 코드</span><input name="code" id="join-code" maxlength="12" value="${esc(ui.code)}" autocapitalize="characters" autocomplete="off" placeholder="없으면 비워두세요"></label>
  <button class="btn">시작하기</button></form><button class="btn sub" data-act="signOut">다른 계정으로 로그인</button></div>`;
