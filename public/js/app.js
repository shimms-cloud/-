import * as c from './calc.js';
import * as v from './views.js';
import { esc } from './ui.js';
import { parse, categorize, learnKey, CATS } from './parse.js';
import { demoStore } from './store-demo.js';

const $ = (q, el = document) => el.querySelector(q);
const view = $('#view'), sheet = $('#sheet'), nav = $('#tabs');
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const pref = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, x) => { try { localStorage.setItem(k, x); } catch { /* 저장이 막힌 브라우저 */ } } };
const today = () => c.ymd(new Date());

let store = null, s = null, dirty = false, onSubmit = null, rec = null;
const ui = { month: c.monthOf(today()), today: today(), draft: '', who: null, owner: null, voice: !!Speech, listening: false, demo: false, real: false, taxYear: Number(today().slice(0, 4)), code: '' };

// ---------- 그리기 ----------
const ROUTES = ['home', 'log', 'side', 'assets', 'more', 'tax'];
const route = () => { const r = location.hash.slice(1); return ROUTES.includes(r) ? r : 'home'; };
function render(force) {
  // 글을 쓰는 중에 다시 그리면 한글 조합이 끊긴다. 입력을 마친 뒤로 미룬다.
  if (!force && view.contains(document.activeElement) && document.activeElement.matches('input,textarea')) { dirty = true; return; }
  const was = view.contains(document.activeElement) && document.activeElement.closest('[data-act]');
  dirty = false; ui.today = today();
  const ready = s?.phase === 'ready';
  nav.hidden = !ready;
  if (!s) view.innerHTML = v.intro(ui);
  else if (s.phase === 'loading') view.innerHTML = v.wait('불러오는 중이에요');
  else if (s.phase === 'signedOut') view.innerHTML = v.intro(ui);
  else if (s.phase === 'noCouple') view.innerHTML = v.start(ui);
  if (!ready) return;
  const r = route();
  store.needYears([...new Set([ui.month.slice(0, 4), ui.today.slice(0, 4), c.weekStart(ui.today).slice(0, 4), r === 'tax' ? String(ui.taxYear) : ui.month.slice(0, 4)])]);
  const demo = ui.demo ? `<div class="demo"><span>예시예요. ${esc(s.couple.names[s.uid])}님 화면</span><button data-act="swap">상대 화면 보기</button></div>` : '';
  view.innerHTML = demo + v[r](s, ui);
  nav.innerHTML = v.tabs(r);
  // 다시 그려도 키보드와 화면 낭독기가 누르던 자리를 잃지 않게 한다.
  if (was) [...view.querySelectorAll('[data-act]')].find((b) => ['act', 'v', 'id'].every((k) => b.dataset[k] === was.dataset[k]))?.focus({ preventScroll: true });
}
view.addEventListener('focusout', () => setTimeout(() => dirty && render()));
addEventListener('hashchange', () => { document.activeElement?.blur?.(); render(true); scrollTo(0, 0); });

let toastTimer;
// 입력 시트보다 위에 보이도록 매번 맨 위 층에 다시 띄운다.
function toast(t) {
  const el = $('#toast');
  const layer = !!el.showPopover; // 구형 브라우저에는 없다. 그때는 글자가 있을 때만 보인다.
  if (layer && el.matches(':popover-open')) el.hidePopover();
  if (layer) el.showPopover();
  el.textContent = t;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { if (layer) el.hidePopover(); el.textContent = ''; }, 3200);
}
// 빠진 칸 바로 아래에 이유를 적고 그 칸으로 옮겨준다.
function showError(form, { at, msg }) {
  clearError(form);
  const input = form.elements[at], p = Object.assign(document.createElement('p'), { id: 'err', className: 'err', textContent: msg });
  p.setAttribute('role', 'alert'); input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'err');
  input.closest('.f').append(p); input.focus();
}
function clearError(form) {
  $('#err', form)?.remove();
  form.querySelectorAll('[aria-invalid]').forEach((i) => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
}
const need = (d, ...rules) => { for (const [at, ok, msg] of rules) if (!ok) return { at, msg }; };
const ERR = { 'permission-denied': '권한이 없어요. 이미 다른 사람이 쓰는 가계부이거나 코드가 맞지 않아요.', 'bad-code': '초대 코드가 맞지 않거나 기간이 지났어요. 새 코드를 받아주세요.', offline: '인터넷에 연결된 뒤 다시 눌러주세요.',
  unavailable: '인터넷 연결을 확인해주세요.', 'auth/unauthorized-domain': '이 주소는 로그인 허용 목록에 없어요. Firebase 인증 설정에 추가해주세요.', 'auth/operation-not-allowed': 'Firebase 인증 설정에서 Google 로그인을 켜주세요.', 'auth/configuration-not-found': 'Firebase에서 인증을 먼저 시작해주세요.' };
const fail = (e) => toast(ERR[e?.code] ?? ERR[e?.message] ?? `저장하거나 불러오지 못했어요 (${e?.code ?? '알 수 없는 오류'})`);

// ---------- 입력 시트 ----------
function openSheet(title, body, submit, save = '저장하기') {
  onSubmit = submit;
  sheet.innerHTML = `<form method="dialog" novalidate><div class="head"><h2 id="st">${title}</h2><button type="button" class="link" data-act="shut">닫기</button></div>${body}${save ? `<div class="save"><button class="btn">${save}</button></div>` : ''}</form>`;
  sheet.setAttribute('aria-labelledby', 'st');
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
const shut = () => sheet.close();
const field = (label, inner) => `<label class="f"><span>${label}</span>${inner}</label>`;
const text = (name, label, val = '', extra = '') => field(label, `<input name="${name}" value="${esc(val)}" maxlength="40" autocomplete="off" ${extra}>`);
const money = (name, label, val) => field(label, `<input class="num" name="${name}" inputmode="numeric" data-money value="${val === undefined ? '' : val.toLocaleString('ko-KR')}" placeholder="0" autocomplete="off">`);
const seg = (name, label, opts, val) => `<fieldset class="f"><legend>${label}</legend><div class="seg">${opts.map(([k, t]) => `<label><input type="radio" name="${name}" value="${esc(k)}" ${k === val ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
const select = (name, label, opts, val) => field(label, `<select name="${name}">${opts.map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`);
const check = (name, label, sub, on, attr = '') => `<label class="check" ${attr}><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
const num = (x) => Number(String(x).replace(/\D/g, '').slice(0, 13));
const H = () => v.helpers(s);
const people = () => H().who.map((w) => [w, H().name(w)]);
const payers = () => H().who.map((w) => [w, w === 'joint' ? '공동 통장' : H().name(w)]);
const priv = (on) => check('private', '나만 보기', '상대방 화면과 합계에서 빠져요', on, 'data-priv');
const del = (id) => (id ? '<button type="button" class="danger" data-act="del">지우기</button>' : '');
let onDelete = null;

// 누구 것인지에 따라 "나만 보기"와 "누가 냈나요"를 맞춘다.
function syncForm(e) {
  const f = $('form', sheet); if (!f) return;
  const who = f.elements.who?.value, p = $('[data-priv]', f);
  if (e?.target?.name === 'who' && f.elements.payer && who !== 'joint') f.elements.payer.value = who;
  if (p) { p.hidden = who !== s.uid; if (p.hidden) f.elements.private.checked = false; }
  if (f.elements.payer) { const hide = !!f.elements.private?.checked; $('[data-payer]', f).hidden = hide; if (hide) f.elements.payer.value = s.uid; }
}
sheet.addEventListener('change', syncForm);
const owner = (d, old) => ({ who: d.who, private: d.private === 'on', by: d.private === 'on' ? s.uid : old?.by ?? s.uid });

const PAY = [['credit', '신용카드'], ['debit', '체크·현금영수증'], ['etc', '그 외']];
const IRR = ['경조사', '여행', '명절', '자동차', '세금', '병원', '가전·가구', '기타'];
const common = (t) => `${field('날짜', `<input type="date" name="date" value="${t.date}" required>`)}${seg('who', '누구를 위해 썼나요', people(), t.who)}<div data-payer>${seg('payer', '누가 냈나요', payers(), t.payer)}</div>${seg('pay', '무엇으로 냈나요', PAY, t.pay)}`;
const defaultDate = () => (ui.month === c.monthOf(ui.today) ? ui.today : `${ui.month}-01`);

function txSheet(t, type = t?.type) {
  const isSide = !!v.SIDE[type], x = t ?? { date: defaultDate(), who: s.uid, payer: s.uid, pay: pref.get('pay') ?? 'credit', cat: '', name: '' };
  openSheet(t ? '기록 고치기' : isSide ? '부수입 적기' : '비정기 지출 추가', `
    ${isSide ? seg('type', '종류', Object.entries(v.SIDE), type) : ''}${text('name', '내용', x.name)}${money('amount', '금액', x.amount)}
    ${isSide ? `${field('날짜', `<input type="date" name="date" value="${x.date}">`)}${seg('who', '누구 돈인가요', people(), x.who)}`
    : `${select('cat', '분류', type === 'irregular' ? IRR : CATS, x.cat || (type === 'irregular' ? IRR[0] : '기타'))}${common(x)}${type === 'spend' ? check('avoid', '아낄 수 있었어요', '이번 주에 줄일 수 있었던 돈으로 모아 보여줘요', x.avoid) : ''}`}
    ${priv(x.private)}${del(t?.id)}`, (d) => {
    const amount = num(d.amount);
    const bad = need(d, ['name', d.name.trim(), '무엇인지 적어주세요.'], ['amount', amount, '금액을 넣어주세요.'], ['date', d.date, '날짜를 골라주세요.']);
    if (bad) return bad;
    const { id, ...old } = t ?? {};
    store.write([{ col: 'tx', id, data: { ...old, type: d.type ?? type, name: d.name.trim(), amount, date: d.date, year: d.date.slice(0, 4), cat: d.cat ?? '', payer: d.payer ?? d.who, pay: d.pay ?? 'etc', avoid: d.avoid === 'on', ...owner(d, t) } }]);
    if (t && type === 'spend' && d.cat !== t.cat) learn({ [learnKey(d.name)]: d.cat });
    if (d.pay) pref.set('pay', d.pay);
  });
  onDelete = () => store.write([{ col: 'tx', id: t.id, data: null }]);
  syncForm();
}
const learn = (o) => store.setMe({ learned: { ...s.me.learned, ...o } });

function splitSheet() {
  const items = parse(ui.draft);
  if (!items.length) return toast('금액을 찾지 못했어요. "점심 9000"처럼 적어주세요.');
  const guess = items.map((x) => categorize(x.name, s.me.learned)), w = ui.who ?? s.uid;
  openSheet(`${items.length}건으로 나눴어요`, `${items.map((x, i) => `<div class="item two">${text(`name${i}`, '내용', x.name)}${money(`amount${i}`, '금액', x.amount)}${select(`cat${i}`, '분류', CATS, guess[i])}${check(`avoid${i}`, '아낄 수 있었어요', '')}</div>`).join('')}
    ${common({ date: defaultDate(), who: w, payer: w === 'joint' ? s.uid : w, pay: pref.get('pay') ?? 'credit' })}${priv(false)}<small>금액을 비우면 그 항목은 저장하지 않아요.</small>`, (d) => {
    if (!d.date) return { at: 'date', msg: '날짜를 골라주세요.' };
    const ops = [], fixes = {};
    items.forEach((_, i) => {
      const amount = num(d[`amount${i}`]), name = d[`name${i}`].trim() || '이름 없음', cat = d[`cat${i}`];
      if (!amount) return;
      if (cat !== guess[i]) fixes[learnKey(name)] = cat;
      ops.push({ col: 'tx', data: { type: 'spend', name, amount, cat, date: d.date, year: d.date.slice(0, 4), payer: d.payer, pay: d.pay, avoid: d[`avoid${i}`] === 'on', ...owner(d) } });
    });
    if (!ops.length) return { at: 'amount0', msg: '금액을 하나 이상 넣어주세요.' };
    store.write(ops); if (Object.keys(fixes).length) learn(fixes);
    pref.set('pay', d.pay); ui.draft = ''; ui.who = d.who; ui.month = c.monthOf(d.date);
  }, '기록하기');
  syncForm();
}

function plansSheet() {
  const h = H(), P = c.plansIn(s.plans, ui.month);
  openSheet(`${Number(ui.month.slice(5))}월 예산·고정비`, Object.entries(v.KINDS).map(([k, t]) => {
    const l = P.filter((p) => p.kind === k);
    return `<div><div class="head" style="position:static"><h2>${t} <small>${c.man(c.sum(l))}</small></h2><button type="button" class="link" data-act="addPlan" data-v="${k}">추가하기</button></div>${l.length ? `<ul class="rows">${l.map((p) => `<li><button type="button" class="row" data-act="plan" data-id="${p.id}"><span>${esc(p.name)}<small>${esc(h.name(p.who))}${p.private ? ', 나만 보기' : ''}${p.end === p.start ? ', 이번 달만' : ''}</small></span><b>${c.won(p.amount)}</b></button></li>`).join('')}</ul>` : ''}</div>`;
  }).join(''), null, '');
}
function planSheet(p, kind = p?.kind) {
  const x = p ?? { name: { income: '월급', saving: '적금', fixed: '', budget: '생활비·용돈' }[kind], who: s.uid, payer: s.uid };
  openSheet(`${v.KINDS[kind]} ${p ? '고치기' : '추가'}`, `${text('name', '이름', x.name)}${money('amount', '한 달 금액', x.amount)}${seg('who', '누구 것인가요', people(), x.who)}
    ${kind === 'fixed' ? `<div data-payer>${seg('payer', '누가 내나요', payers(), x.payer)}</div>` : ''}
    ${seg('once', '언제까지 적용할까요', [['no', '이번 달부터 계속'], ['yes', '이번 달만']], p && p.start === p.end ? 'yes' : 'no')}${priv(x.private)}${del(p?.id)}`, (d) => {
    const amount = num(d.amount), once = d.once === 'yes';
    const bad = need(d, ['name', d.name.trim(), '이름을 적어주세요.'], ['amount', amount, '금액을 넣어주세요.']);
    if (bad) return bad;
    const data = { kind, name: d.name.trim(), amount, payer: d.payer ?? d.who, ...owner(d, p) };
    const ops = p ? c.editPlan(p, ui.month, data, once) : [{ data: { ...data, start: ui.month, end: once ? ui.month : null } }];
    // 숨김으로 바꾸면 잘라낸 지난달 기록도 함께 숨긴다. 공개로 바꿀 때는 지난 기록을 그대로 둔다.
    if (p && data.private) ops.forEach((o) => o.data && Object.assign(o.data, { private: true, by: s.uid, who: s.uid, payer: s.uid }));
    store.write(ops.map((o) => ({ ...o, col: 'plans' })));
    return plansSheet;
  });
  onDelete = () => { store.write(c.editPlan(p, ui.month, null, $('form', sheet).elements.once.value === 'yes').map((o) => ({ ...o, col: 'plans' }))); };
  syncForm();
}

function assetSheet(a) {
  const m = ui.month, x = a ?? { name: '', cat: '예적금', who: s.uid };
  openSheet(a ? '자산 고치기' : '자산이나 대출 추가', `${text('name', '이름', x.name, 'placeholder="주거래 통장"')}${select('cat', '종류', Object.keys(v.ASSET_CATS), x.cat)}${money('amount', `${Number(m.slice(5))}월 금액`, a ? c.assetValue(a, m) : undefined)}
    ${seg('who', '누구 이름인가요', people(), x.who)}${priv(x.private)}${a ? '<small>해지했거나 다 갚았으면 지우지 말고 0원으로 바꿔주세요. 지우면 지난달 흐름에서도 사라져요.</small>' : ''}${del(a?.id)}`, (d) => {
    const bad = need(d, ['name', d.name.trim(), '이름을 적어주세요.'], ['amount', d.amount !== '', '금액을 넣어주세요. 없으면 0을 적어주세요.']);
    if (bad) return bad;
    const { id, ...old } = a ?? {};
    store.write([{ col: 'assets', id, data: { ...old, name: d.name.trim(), cat: d.cat, values: { ...old.values, [m]: num(d.amount) }, ...owner(d, a) } }]);
  });
  onDelete = () => store.write([{ col: 'assets', id: a.id, data: null }]);
  syncForm();
}

function closeSheet() {
  const h = H(), m = ui.month, cl = s.closes[m], r = c.summary(s.tx, s.plans, m, true), ratio = cl?.ratio ?? s.couple.ratio;
  const t = h.B && c.settle(s.tx, s.plans, m, [h.A, h.B], ratio), li = (n, x) => `<li class="row"><span>${n}</span><b>${c.won(x)}</b></li>`;
  openSheet(`${Number(m.slice(5))}월 정산`, `<ul class="rows">${li('수입', r.income)}${li('저축', -r.saving)}${li('고정비', -r.fixed)}${li('실제로 쓴 변동비', -r.spent)}${li('비정기 지출', -r.irregular)}</ul>
    <div class="note"><small>실제로 남은 돈</small><h1 class="${r.left < 0 ? 'bad' : ''}">${c.won(r.left)}</h1>${r.budget ? `<small>${r.spent > r.budget ? `예산보다 ${c.won(r.spent - r.budget)} 더 썼어요` : `예산에서 ${c.won(r.budget - r.spent)} 아꼈어요`}</small>` : ''}</div>
    ${t ? `<div class="transfer"><span><small>공동 비용 ${c.won(t.joint)}, ${esc(h.name(h.A))} ${ratio}% / ${esc(h.name(h.B))} ${100 - ratio}%</small><b>${t.amount ? `${esc(h.name(t.from))}님이 ${esc(h.name(t.to))}님에게 ${c.won(t.amount)}` : '서로 보낼 돈이 없어요'}</b></span></div>${t.amount ? check('sent', '송금했어요', '', cl?.sent) : ''}` : ''}
    ${cl ? '<button type="button" class="danger" data-act="reopen">정산 취소하기</button>' : '<small>정산하면 이 달의 분담 비율이 고정돼요. 기록은 나중에도 고칠 수 있어요.</small>'}`, (d) => {
    store.write([{ col: 'closes', id: m, data: { ratio, sent: d.sent === 'on', by: s.uid, date: cl?.date ?? ui.today } }]);
  }, cl ? '저장하기' : '정산 마치기');
}

function namesSheet() {
  const h = H();
  openSheet('이름과 분담 비율', `${text('a', '첫 번째 사람', h.name(h.A))}${h.B ? text('b', '두 번째 사람', h.name(h.B)) : ''}
    ${field('공동 비용에서 첫 번째 사람이 낼 비율 (%)', `<input class="num" name="ratio" type="number" min="0" max="100" value="${s.couple.ratio}">`)}<small>이미 정산을 마친 달은 바뀌지 않아요.</small>`, (d) => {
    const ratio = Number(d.ratio);
    const bad = need(d, ['a', d.a.trim(), '이름을 적어주세요.'], ['b', !h.B || d.b.trim(), '이름을 적어주세요.'], ['ratio', d.ratio !== '' && ratio >= 0 && ratio <= 100, '0에서 100 사이로 넣어주세요.']);
    if (bad) return bad;
    store.setCouple({ ratio, names: { [h.A]: d.a.trim(), ...(h.B && { [h.B]: d.b.trim() }) } });
  });
}

function csv() {
  const h = H(), y = ui.month.slice(0, 4), T = { spend: '소비', irregular: '비정기', ...v.SIDE };
  const cell = (x) => { const t = String(x ?? ''); return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`; };
  const rows = [['날짜', '종류', '내용', '분류', '금액', '누구', '낸 사람', '나만 보기'], ...s.tx.filter((t) => t.year === y).sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [t.date, T[t.type], t.name, t.cat, t.amount, h.name(t.who), t.payer === 'joint' ? '공동 통장' : h.name(t.payer), t.private ? '예' : ''])];
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })), download: `two-pockets-${y}.csv` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function voice() {
  if (rec) return rec.stop();
  rec = new Speech(); rec.lang = 'ko-KR'; rec.continuous = true;
  rec.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) ui.draft = `${ui.draft} ${e.results[i][0].transcript}`.trim(); render(true); };
  rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') toast('마이크를 쓸 수 없어요. 키보드의 마이크 버튼으로 말해보세요.'); };
  rec.onend = () => { rec = null; ui.listening = false; render(true); };
  try { rec.start(); ui.listening = true; } catch { rec = null; toast('마이크를 쓸 수 없어요. 키보드의 마이크 버튼으로 말해보세요.'); }
}

// ---------- 누르기 ----------
const find = (k, id) => s[k].find((x) => x.id === id);
// 서버 응답을 기다리지 않고 바로 계산에 쓰도록 화면 쪽 값을 먼저 바꾼다.
const setTax = (patch) => { s.me = { ...s.me, tax: { ...s.me.tax, [ui.taxYear]: { ...s.me.tax?.[ui.taxYear], ...patch } } }; store.setMe({ tax: s.me.tax }); };
const acts = {
  month: (b) => { ui.month = c.addMonth(ui.month, Number(b.dataset.v)); render(true); },
  who: (b) => { ui.who = b.dataset.v; render(true); },
  owner: (b) => { ui.owner = b.dataset.v; render(true); },
  taxYear: (b) => { ui.taxYear = Number(b.dataset.v); render(true); },
  taxFill: () => {
    const h = H(), patch = {};
    for (const w of [h.A, h.B].filter(Boolean)) {
      const mine = s.tx.filter((t) => t.year === String(ui.taxYear) && ['spend', 'irregular'].includes(t.type) && t.payer === w);
      patch[w] = { ...v.taxInput(s, ui, w), credit: c.sum(mine.filter((t) => t.pay === 'credit')), debit: c.sum(mine.filter((t) => t.pay === 'debit')) };
    }
    setTax(patch); toast('앱에 적은 카드값을 넣었어요.');
  },
  tx: (b) => txSheet(find('tx', b.dataset.id)), addTx: (b) => txSheet(null, b.dataset.v), split: splitSheet, voice,
  plans: plansSheet, plan: (b) => planSheet(find('plans', b.dataset.id)), addPlan: (b) => planSheet(null, b.dataset.v),
  asset: (b) => assetSheet(find('assets', b.dataset.id)), addAsset: () => assetSheet(null),
  close: closeSheet, reopen: () => { store.write([{ col: 'closes', id: ui.month, data: null }]); shut(); toast('정산을 취소했어요.'); },
  names: namesSheet, csv, shut,
  del: (b) => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 누르면 지워요'; return; }
    onDelete(); shut(); toast('지웠어요.');
  },
  invite: async () => {
    const code = await store.invite(), link = `${location.origin}/#join-${code}`;
    openSheet('초대 코드', `<div class="note" style="text-align:center"><h1 style="letter-spacing:.08em">${code}</h1><small>7일 안에 상대방이 로그인한 뒤 넣으면 돼요</small></div><small>상대방 한 명만 들어올 수 있어요. 다른 사람에게는 보내지 마세요.</small>`, async () => {
      if (navigator.share) await navigator.share({ text: `두주머니 초대 코드: ${code}`, url: link }).catch(() => {});
      else { await navigator.clipboard.writeText(link); toast('초대 링크를 복사했어요.'); }
      return true;
    }, '초대 링크 보내기');
  },
  signIn: () => store.signIn(), signOut: () => store.signOut(), reload: () => location.reload(),
  demo: () => { ui.demo = true; ui.month = c.monthOf(today()); store = demoStore(emit); if (location.hash.startsWith('#join')) history.replaceState(null, '', '#home'); },
  swap: () => { ui.who = null; store.swap(); }, reset: () => { store.reset(); toast('예시 데이터를 되돌렸어요.'); },
};
document.addEventListener('click', async (e) => {
  if (e.target === sheet) return shut();
  const b = e.target.closest('[data-act]'); if (!b) return;
  try { await acts[b.dataset.act](b); } catch (err) { console.error(err); fail(err); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.hasAttribute('aria-invalid')) clearError(t.form);
  if (t.id === 'draft') ui.draft = t.value;
  if ('money' in t.dataset) {
    const end = t.value.length - t.selectionStart;
    t.value = t.value.replace(/\D/g, '') ? num(t.value).toLocaleString('ko-KR') : '';
    const p = Math.max(0, t.value.length - end); t.setSelectionRange(p, p);
  }
  if (t.dataset.tax) {
    const w = t.dataset.w, k = t.dataset.tax, n = num(t.value);
    setTax(w ? { [w]: { ...v.taxInput(s, ui, w), [k]: n } } : { next: n });
    queueMicrotask(() => { const o = $('#taxOut'); if (o) o.innerHTML = v.taxResult(s, ui); });
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), btn = $('.btn:not([type=button])', f);
  btn.disabled = true;
  try {
    if (f.dataset.form === 'join') {
      const code = d.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!d.name.trim()) return showError(f, { at: 'name', msg: '이름을 적어주세요.' });
      await (code ? store.join(code, d.name.trim()) : store.create(d.name.trim()));
      history.replaceState(null, '', '#home');
      return;
    }
    const r = await onSubmit(d);
    if (r?.msg) return showError(f, r);
    if (r === true) return;
    if (typeof r === 'function') return setTimeout(() => { r(); toast('저장했어요.'); });
    shut(); toast('저장했어요.'); render(true);
  } catch (err) { console.error(err); fail(err); } finally { btn.disabled = false; }
});

// ---------- 시작 ----------
const emit = (next) => { s = { ...next }; render(); };
async function boot() {
  ui.code = location.hash.match(/^#join-([A-Z0-9]{10})$/)?.[1] ?? '';
  const host = location.hostname, hosted = /\.(web\.app|firebaseapp\.com)$/.test(host);
  // 로그인이 막히지 않도록 인증 주소와 같은 firebaseapp.com으로 모은다.
  if (host.endsWith('.web.app') && !host.includes('--')) return location.replace(`https://${host.replace('.web.app', '.firebaseapp.com')}/${location.hash}`);
  view.innerHTML = v.wait('불러오는 중이에요');
  let config = null;
  try { const r = await fetch('/__/firebase/init.json'); if (r.ok) config = await r.json(); } catch { /* Firebase 밖에서 연 경우 */ }
  // 실제 주소에서 설정을 못 읽었을 때 예시 화면을 보여주면 진짜 기록을 잃을 수 있다.
  if (!config?.apiKey && hosted) { view.innerHTML = v.wait('서버에 연결하지 못했어요. 인터넷을 확인해주세요.', true); return; }
  if (config?.apiKey) {
    ui.real = true;
    const { firebaseStore } = await import('./store-firebase.js');
    store = firebaseStore(config, (n) => ui.demo || emit(n), fail);
  } else render(true);
}
boot().catch((e) => { console.error(e); view.innerHTML = v.wait('화면을 불러오지 못했어요.', true); });
