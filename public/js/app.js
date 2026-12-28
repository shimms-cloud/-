import * as c from './calc.js';
import * as v from './views.js';
import { esc } from './ui.js';
import { parse, categorize, learnKey, CATS } from './parse.js';
import { looksPay, splitPays, parsePay, group } from './pay.js';
import { demoStore } from './store-demo.js';

const $ = (q, el = document) => el.querySelector(q);
const view = $('#view'), sheet = $('#sheet'), nav = $('#tabs');
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const pref = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, x) => { try { localStorage.setItem(k, x); } catch { /* 저장이 막힌 브라우저 */ } } };
const today = () => c.ymd(new Date());

let store = null, s = null, dirty = false, onSubmit = null, rec = null;
const ui = { month: c.monthOf(today()), today: today(), draft: '', owner: null, day: null, search: false, q: '', open: new Set(), joining: false, url: null, voice: !!Speech, demo: false, real: false, taxYear: Number(today().slice(0, 4)), code: '' };

// ---------- 그리기 ----------
const ROUTES = ['home', 'inbox', 'cal', 'chat', 'money', 'assets', 'more', 'tax', 'auto'];
const route = () => { const r = location.hash.slice(1); return !ROUTES.includes(r) || (['assets', 'tax'].includes(r) && !v.married(s)) ? 'home' : r; };
function render(force) {
  if (s?.phase === 'ready' && route() === 'chat' && $('#msgs') && view.dataset.chat === s.uid) return liveChat();
  // 글을 쓰는 중에 다시 그리면 한글 조합이 끊긴다. 입력을 마친 뒤로 미룬다.
  if (!force && view.contains(document.activeElement) && document.activeElement.matches('input,textarea')) { dirty = true; return; }
  const was = view.contains(document.activeElement) && document.activeElement.closest('[data-act]');
  dirty = false; ui.today = today();
  const ready = s?.phase === 'ready';
  nav.hidden = !ready;
  document.documentElement.dataset.color = (ready && s.couple.color) || 'white';
  if (!s) view.innerHTML = ui.demo ? v.start(ui) : v.intro(ui);
  else if (s.phase === 'loading') view.innerHTML = v.wait('불러오는 중이에요');
  else if (s.phase === 'signedOut') view.innerHTML = v.intro(ui);
  else if (s.phase === 'noCouple') view.innerHTML = v.start(ui);
  if (!ready) return;
  refreshTalk(); dropJunk(); ui.url = store.inboxUrl();
  const r = route();
  store.needYears([...new Set([ui.month.slice(0, 4), ui.today.slice(0, 4), c.weekStart(ui.today).slice(0, 4), r === 'tax' ? String(ui.taxYear) : r === 'home' ? String(ui.today.slice(0, 4) - 1) : ui.month.slice(0, 4)])]);
  const demo = ui.demo ? `<div class="demo"><span>예시 데이터, ${esc(s.couple.names[s.uid])}님 화면</span><button class="link" data-act="swap">상대 화면 보기</button></div>` : '';
  view.innerHTML = demo + v[r](s, ui); const talking = r === 'chat' && !!H().partner; view.dataset.chat = talking ? s.uid : '';
  wantPhotos(); refreshSlots(); nav.hidden = talking;
  if (talking) liveChat(true);
  nav.innerHTML = v.dock(s, r, v.inboxList(s, ui).length);
  // 다시 그려도 키보드와 화면 낭독기가 누르던 자리를 잃지 않게 한다.
  if (was) [...view.querySelectorAll('[data-act]')].find((b) => ['act', 'v', 'id'].every((k) => b.dataset[k] === was.dataset[k]))?.focus({ preventScroll: true });
}
const wantPhotos = () => store.needPhotos([...new Set(['bg', ui.month, ...[...document.querySelectorAll('[data-ph]')].map((e) => e.dataset.ph)])]);
// 채팅은 쓰던 글이 사라지지 않게 대화 목록만 갈아 끼운다.
function liveChat(first) {
  const box = $('#msgs'), low = first || innerHeight + scrollY > document.documentElement.scrollHeight - 160;
  if (!first) { box.innerHTML = v.msgs(s); $('#chatbg').innerHTML = v.chatBg(s); refreshSlots(); wantPhotos(); }
  if (low) scrollTo(0, document.documentElement.scrollHeight);
  const last = s.chat.filter((x) => x.by !== s.uid).at(-1)?.at ?? 0;
  if (!document.hidden && last > (s.couple.read?.[s.uid] ?? 0)) setTimeout(() => store.setCouple({ [`read.${s.uid}`]: last }));
}
document.addEventListener('visibilitychange', () => document.hidden || render());
view.addEventListener('focusout', () => setTimeout(() => dirty && render()));
addEventListener('hashchange', () => { document.activeElement?.blur?.(); render(true); scrollTo(0, 0); });

let toastTimer;
// 입력 시트보다 위에 보이도록 매번 맨 위 층에 다시 띄운다.
function toast(t, btn = '') {
  const el = $('#toast');
  const layer = !!el.showPopover; // 구형 브라우저에는 없다. 그때는 글자가 있을 때만 보인다.
  if (layer && el.matches(':popover-open')) el.hidePopover();
  if (layer) el.showPopover();
  el.innerHTML = `<span>${esc(t)}</span>${btn}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { if (layer) el.hidePopover(); el.textContent = ''; }, btn ? 9000 : 3200);
}
// 빠진 칸 바로 아래에 이유를 적고 그 칸으로 옮겨준다.
function showError(form, { at, msg }) {
  clearError(form);
  const input = form.elements[at], p = Object.assign(document.createElement('p'), { id: 'err', className: 'err', textContent: msg });
  p.setAttribute('role', 'alert'); input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'err');
  (input.closest('.f') ?? input.closest('.check')).append(p); input.focus();
}
function clearError(form) {
  $('#err', form)?.remove();
  form.querySelectorAll('[aria-invalid]').forEach((i) => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
}
const need = (d, ...rules) => { for (const [at, ok, msg] of rules) if (!ok) return { at, msg }; };
const ERR = { 'permission-denied': '들어갈 수 없어요. 이미 둘이 쓰는 가계부이거나 코드가 맞지 않아요.', full: '지금은 새 가계부를 만들 수 없어요. 준비한 자리가 모두 찼을 수 있어요. 받은 초대 코드로는 들어갈 수 있어요.', 'own-code': '내가 만든 코드예요. 상대방에게 보내주세요.', paired: '이미 둘이 쓰는 가계부가 있어서 들어갈 수 없어요.', 'bad-photo': '이 사진은 열 수 없어요. 다른 사진을 골라주세요.', 'bad-code': '초대 코드가 맞지 않거나 기간이 지났어요. 새 코드를 받아주세요.', 'test-failed': '시험 결제를 보내지 못했어요. 주소를 새로 만들어 다시 해보세요.', offline: '인터넷에 연결된 뒤 다시 눌러주세요.',
  unavailable: '인터넷 연결을 확인해주세요.', 'auth/unauthorized-domain': '이 주소는 로그인 허용 목록에 없어요. Firebase 인증 설정에 추가해주세요.', 'auth/operation-not-allowed': 'Firebase 인증 설정에서 Google 로그인을 켜주세요.', 'auth/configuration-not-found': 'Firebase에서 인증을 먼저 시작해주세요.' };
const fail = (e) => toast(ERR[e?.code] ?? ERR[e?.message] ?? `저장하거나 불러오지 못했어요 (${e?.code ?? '알 수 없는 오류'})`);

// ---------- 사진 ----------
// 무료 저장 공간에 오래 담기도록 긴 쪽 1280px, 300KB 아래로 줄인다.
async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try { im.src = url; await im.decode(); } catch { throw new Error('bad-photo'); } finally { URL.revokeObjectURL(url); }
  const cv = document.createElement('canvas');
  for (let size = 1280, q = 0.8; ; q > 0.55 ? q -= 0.1 : size *= 0.8) {
    const k = Math.min(1, size / Math.max(im.width, im.height));
    cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q));
    if (!blob) throw new Error('bad-photo');
    if (blob.size < 3e5) return blob;
  }
}
const pid = () => `p${crypto.randomUUID()}`;
const file = (k, t) => `<label class="pill file">${t}<input type="file" accept="image/*" data-photo="${k}"></label>`;
let shot = null; // 기록 시트에서 고른 사진. 저장해야 올라간다.
const slot = (id, t, sub) => `<div class="slot"><h3>${t}</h3><small>${sub}</small>${s.photos[id] ? v.photo(s, id, t) : ''}<div class="pills">${file(id, s.photos[id] ? '바꾸기' : '사진 고르기')}${s.photos[id] ? `<button type="button" class="pill" data-act="dropPhoto" data-id="${id}">빼기</button>` : ''}</div></div>`;
const slots = () => slot(ui.month, `${Number(ui.month.slice(5))}월 사진`, '달력 맨 위와 이 달 카드에 걸려요') + slot('bg', '둘이 같이 쓰는 배경', '채팅 배경이 되고, 달 사진이 없는 달에도 걸려요');
function refreshSlots() { const el = $('#slots'); if (el) el.innerHTML = slots(); }
const photosSheet = () => openSheet('둘의 사진', `<small>누가 바꾸든 두 사람 화면이 같이 바뀌어요.</small><div id="slots">${slots()}</div>`, null, null);
async function picked(input) {
  const f = input.files[0], k = input.dataset.photo; if (!f) return;
  const blob = await shrink(f); input.value = '';
  if (k === 'tx') { shot = blob; const r = new FileReader(); r.onload = () => { const el = $('#shot'); if (el) el.innerHTML = `<img src="${r.result}" alt="고른 사진">`; }; r.readAsDataURL(blob); return; }
  if (k === 'chat') { const id = pid(); await store.savePhoto(id, blob); return send('', id); }
  await store.savePhoto(k, blob); toast('두 사람 화면에 걸었어요.');
}
function send(body, photo) { store.write([{ col: 'chat', data: { by: s.uid, at: Date.now(), text: body, ...(photo && { photo }) } }]); scrollTo(0, document.documentElement.scrollHeight); }

// 한 달을 한 장으로. 나만 보기로 숨긴 기록은 절대 들어가지 않는다.
async function drawCard(hide) {
  const m = ui.month, r = c.memory(s.tx, m), k = c.recap(s.tx, s.plans, m), over = k.spent > k.budget, cv = $('#cardout'), x = cv.getContext('2d'), h = H(), css = getComputedStyle(document.documentElement), ink = '#1f2a37';
  const pics = c.txIn(s.tx, m).filter((t) => t.photo && !t.private && s.photos[t.photo]).sort((a, b) => a.date.localeCompare(b.date)).slice(-3), cov = v.coverOf(s, m);
  const load = async (id) => { const i = new Image(); i.src = s.photos[id]; await i.decode(); return i; };
  const say = [hide ? ['함께 보낸 날', `${r.days}일`] : ['함께 쓴 돈', c.won(r.total)], k.budget ? (hide ? ['함께 쓴 예산', `${k.rate}%`] : [over ? '예산을 넘은 돈' : '남은 예산', c.won(Math.abs(k.budget - k.spent))]) : r.place && [r.place, `${r.visits}번`],
    k.top && ['가장 많이 쓴 곳', hide ? k.top[0] : `${k.top[0]} ${c.won(k.top[1])}`], r.big && ['기억에 남는 날', r.big.name]].filter(Boolean);
  const F = { sans: "'IBM Plex Sans KR',sans-serif", mono: "'Nanum Gothic Coding',monospace", pen: "'Nanum Pen Script',cursive" }, all = say.flat().join('') + (r.big?.note ?? '') + '두주머니 결산';
  await Promise.all([`700 60px ${F.sans}`, `400 40px ${F.mono}`, `700 40px ${F.mono}`, `400 80px ${F.pen}`].map((f) => document.fonts?.load(f, all))).catch(() => {});
  const big = cov && await load(cov), sm = await Promise.all((big ? pics : pics.slice(0, -1)).map((t) => load(t.photo))), hero = big || (pics.length ? await load(pics.at(-1).photo) : null);
  const fit = (i, X, Y, W, Q) => { const k = Math.max(W / i.width, Q / i.height), w = W / k, q = Q / k; x.drawImage(i, (i.width - w) / 2, (i.height - q) / 2, w, q, X, Y, W, Q); };
  const put = (t, X, Y, font, size, w = 400, max = 780, align = 'left') => { x.fillStyle = ink; x.textAlign = align; do x.font = `${w} ${size}px ${font}`; while (x.measureText(t).width > max && (size -= 2) > 22); x.fillText(t, X, Y); };
  const X0 = 90, W = 900, Y0 = 70, H1 = hero ? (sm.length ? 380 : 580) : 0, end = 1230;
  x.fillStyle = s.couple.color && s.couple.color !== 'white' ? css.getPropertyValue('--bg') : css.getPropertyValue('--tint'); x.fillRect(0, 0, 1080, 1350);
  x.save(); x.shadowColor = '#1f2a3740'; x.shadowBlur = 26; x.shadowOffsetY = 8; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X0 + W, Y0); x.lineTo(X0 + W, end);
  for (let i = 0; i < 30; i++) { x.lineTo(X0 + W - i * 30 - 15, end + 20); x.lineTo(X0 + W - (i + 1) * 30, end); } x.closePath(); x.fill(); x.restore();
  if (hero) fit(hero, X0, Y0, W, H1);
  sm.forEach((im, i) => fit(im, X0 + (i * W) / sm.length + (i ? 6 : 0), Y0 + H1 + 12, W / sm.length - (i ? 6 : 0), 170));
  let y = Y0 + H1 + (sm.length ? 182 : 0) + (hero ? 100 : 160);
  put(`${Number(m.slice(5))}월 결산`, X0 + 50, y, F.sans, 68, 700); y += 24;
  if (r.big?.note) { put(r.big.note, X0 + 50, y + 66, F.pen, 74); y += 100; }
  x.strokeStyle = '#8b95a1'; x.lineWidth = 3; x.setLineDash([12, 9]); x.beginPath(); x.moveTo(X0 + 50, y); x.lineTo(X0 + W - 50, y); x.stroke(); x.setLineDash([]);
  say.forEach(([a, b], i) => { const Y = y + 62 + i * 60; put(a, X0 + 50, Y, F.mono, 40, 400, 420); put(b, X0 + W - 50, Y, F.mono, 40, 700, 370, 'right'); });
  put(h.us, X0 + 50, end - 26, F.mono, 30, 400, 480); put('두주머니', X0 + W - 50, end - 26, F.sans, 32, 700, 300, 'right');
}
function cardSheet() {
  const off = c.txIn(s.tx, ui.month).some((t) => t.private);
  openSheet(`${Number(ui.month.slice(5))}월 결산`, `<canvas id="cardout" width="1080" height="1350" role="img" aria-label="이 달의 예산 결과와 사진을 모은 카드"></canvas>${check('hide', '금액 숨기기', off ? '나만 보기로 숨긴 기록은 들어가지 않아요' : '', true)}<small>둘이 함께 쓴 공동 지출로 만들어요.</small>`, async () => {
    const blob = await new Promise((r) => $('#cardout').toBlob(r, 'image/jpeg', 0.92)), f = new File([blob], `두주머니-${ui.month}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
    else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('카드 이미지를 저장했어요.'); }
    return true;
  }, '이미지로 내보내기');
  $('[name=hide]', sheet).onchange = (e) => drawCard(e.target.checked).catch(fail);
  return drawCard(true);
}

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

// 상대가 댓글을 달면 열어둔 시트에도 바로 보인다. 숨긴 기록에는 말을 걸 상대가 없다.
const talkBlock = (t) => (t && !t.private && H().B ? `<div class="f"><span>한마디</span><div id="talk" data-id="${esc(t.id)}">${v.talk(s, t)}</div><div class="line"><input id="say" aria-label="댓글" placeholder="댓글 쓰기" maxlength="200" autocomplete="off"><button type="button" class="pill on" data-act="say" data-id="${esc(t.id)}">보내기</button></div></div>` : '');
function refreshTalk() { const el = $('#talk'), t = el && find('tx', el.dataset.id); if (t) el.innerHTML = v.talk(s, t); }
// 인증번호나 광고가 섞여 들어오면 보여주지 않고 바로 지운다.
const junk = new Set();
function dropJunk() {
  const bad = s.inbox.filter((x) => !junk.has(x.id) && parsePay(x.text, ui.today).skip);
  if (!bad.length) return;
  bad.forEach((x) => junk.add(x.id));
  setTimeout(() => store.write(bad.map((x) => ({ col: 'inbox', id: x.id }))));
}

function txSheet(t, type = t?.type, from) {
  shot = null;
  const x = t ?? from?.data ?? { date: defaultDate(), who: s.uid, payer: s.uid, pay: pref.get('pay') ?? 'credit', cat: '', name: '' };
  openSheet(t ? '기록' : from ? '결제 확인' : '비정기 지출 추가', `
    <div class="f"><div id="shot">${x.photo ? v.photo(s, x.photo, '기록 사진') : ''}</div><div class="pills">${file('tx', x.photo ? '사진 바꾸기' : '사진 넣기')}</div></div>${text('name', '내용', x.name)}${money('amount', '금액', x.amount)}
    ${text('note', '오늘을 한 줄로 (없어도 돼요)', x.note ?? '', 'placeholder="비 피하려고 들어갔는데 인생 파스타"')}${select('cat', '분류', type === 'irregular' ? IRR : CATS, x.cat || (type === 'irregular' ? IRR[0] : '기타'))}${common(x)}${type === 'spend' ? check('avoid', '아낄 수 있었어요', '이번 주에 줄일 수 있었던 돈으로 모아 보여줘요', x.avoid) : ''}
    ${priv(x.private)}${talkBlock(t)}${del(t?.id)}`, async (d) => {
    const amount = num(d.amount);
    const bad = need(d, ['name', d.name.trim(), '무엇인지 적어주세요.'], ['amount', amount, '금액을 넣어주세요.'], ['date', d.date, '날짜를 골라주세요.']);
    if (bad) return bad;
    const { id, ...old } = (t && find('tx', t.id)) ?? t ?? {}, own = owner(d, t), pic = shot ? old.photo ?? pid() : old.photo;
    if (shot) await store.savePhoto(pic, shot, own);
    else if (pic && !!old.private !== own.private) store.write([{ col: 'photos', id: pic, patch: own }]);
    store.write([...(from?.ids ?? []).map((i) => ({ col: 'inbox', id: i })), { col: 'tx', id, data: { ...old, type: d.type ?? type, name: d.name.trim(), amount, date: d.date, year: d.date.slice(0, 4), cat: d.cat ?? '', payer: d.payer ?? d.who, pay: d.pay ?? 'etc', avoid: d.avoid === 'on', ...(d.note?.trim() || old.note ? { note: d.note?.trim() ?? '' } : {}), ...(pic && { photo: pic }), ...own } }]);
    if ((t || from) && type === 'spend' && d.cat !== x.cat) learn({ [learnKey(d.name)]: d.cat });
    if (d.pay) pref.set('pay', d.pay);
  });
  onDelete = () => store.write(wipe(find('tx', t.id) ?? t));
  syncForm(); wantPhotos();
}
const learn = (o) => store.setMe({ learned: { ...s.me.learned, ...o } });

// 금액과 내용만 적으면 저장된다. 나머지는 접어두고, 사진은 저장한 뒤에 권한다.
const AUTO = '알아서 고르기';
function quickSheet() {
  const x = { date: defaultDate(), who: s.uid, payer: s.uid, pay: pref.get('pay') ?? 'credit' };
  openSheet('얼마 썼어요?', `${money('amount', '금액')}${text('name', '내용', '', 'placeholder="점심 김치찌개" enterkeyhint="done"')}${seg('who', '누구를 위해 썼나요', people(), x.who)}
    <details><summary>날짜, 분류, 결제 수단</summary><div class="inner">${field('날짜', `<input type="date" name="date" value="${x.date}">`)}${select('cat', '분류', [AUTO, ...CATS], AUTO)}<div data-payer>${seg('payer', '누가 냈나요', payers(), x.payer)}</div>${seg('pay', '무엇으로 냈나요', PAY, x.pay)}${check('avoid', '아낄 수 있었어요', '이번 주에 줄일 수 있었던 돈으로 모아 보여줘요')}${priv(false)}</div></details>
    <div class="f"><span>다르게 적기</span><div class="pills"><button type="button" class="pill" data-act="addMany">여러 개·결제 문자</button><button type="button" class="pill" data-act="addTx" data-v="irregular">비정기 지출</button><button type="button" class="pill" data-act="addEvent" data-v="${ui.day ?? ui.today}">일정</button></div></div>`, (d) => {
    const amount = num(d.amount), name = d.name.trim(), date = d.date || x.date, id = crypto.randomUUID();
    const bad = need(d, ['amount', amount, '금액을 넣어주세요.'], ['name', name, '무엇에 썼는지 적어주세요.']);
    if (bad) return bad;
    const cat = d.cat === AUTO ? categorize(name, s.me.learned) : d.cat;
    store.write([{ col: 'tx', id, data: { type: 'spend', name, amount, date, year: date.slice(0, 4), cat, payer: d.payer, pay: d.pay, avoid: d.avoid === 'on', ...owner(d) } }]);
    if (d.cat !== AUTO) learn({ [learnKey(name)]: cat });
    pref.set('pay', d.pay); ui.month = c.monthOf(date);
    return { done: `${name} ${c.won(amount)}, 적었어요.`, btn: `<button data-act="keep" data-id="${id}">사진 남기기</button>` };
  });
  syncForm(); $('[name=amount]', sheet).focus();
}

// 여러 개를 한 번에 적는다. 결제 문자를 붙여넣으면 확인할 결제로 보낸다.
function addSheet() {
  openSheet('여러 개 한 번에 적기', `<label class="f"><span>여러 개를 한 번에 적거나 결제 문자를 붙여넣으세요</span><textarea id="draft" placeholder="점심 9000, 커피 4500&#10;택시 1만2천원">${esc(ui.draft)}</textarea></label>
    ${ui.voice ? `<button type="button" class="pill" id="mic" data-act="voice">말로 적기</button>` : ''}`, async () => {
    if (looksPay(ui.draft)) {
      const texts = splitPays(ui.draft), ok = group(texts.map((text, i) => ({ id: i, text })), ui.today).filter((p) => !p.skip).length;
      if (!ok) return toast('결제 문자가 아닌 것 같아요. "점심 9000"처럼 적어주세요.') ?? true;
      await store.receive(texts); ui.draft = ''; ui.search = false; ui.month = c.monthOf(ui.today); location.hash = 'inbox'; scrollTo(0, 0);
      return { done: `결제 ${ok}건을 읽었어요. 누구 돈인지 골라주세요.` };
    }
    return splitSheet() ?? true;
  }, '나눠서 적기');
  if (!matchMedia('(pointer:coarse)').matches) $('#draft').focus();
}

function eventSheet(e, date = e?.date) {
  const x = e ?? { title: '', time: '', who: 'joint' };
  openSheet(e ? '일정 고치기' : '일정 넣기', `${text('title', '무슨 일정인가요', x.title)}<div class="two">${field('날짜', `<input type="date" name="date" value="${date}">`)}${field('시간 (없어도 돼요)', `<input type="time" name="time" value="${esc(x.time)}">`)}</div>${seg('who', '누구 일정인가요', people(), x.who)}${priv(x.private)}${del(e?.id)}`, (d) => {
    const bad = need(d, ['title', d.title.trim(), '일정을 적어주세요.'], ['date', d.date, '날짜를 골라주세요.']);
    if (bad) return bad;
    store.write([{ col: 'events', id: e?.id, data: { title: d.title.trim(), date: d.date, time: d.time, ...owner(d, e) } }]);
    ui.day = d.date;
  });
  onDelete = () => store.write([{ col: 'events', id: e.id, data: null }]);
  syncForm();
}

function limitsSheet() {
  const lim = s.couple.limits ?? {};
  openSheet('분류별 한 달 한도', `<small>둘이 합친 지출 기준이에요. 비워두면 한도를 두지 않아요.</small><div class="two">${CATS.map((k, i) => money(`l${i}`, k, lim[k] || undefined)).join('')}</div>`, (d) => {
    store.setCouple({ limits: Object.fromEntries(CATS.map((k, i) => [k, num(d[`l${i}`])]).filter((x) => x[1])) });
  });
}

function splitSheet() {
  const items = parse(ui.draft);
  if (!items.length) return toast('금액을 찾지 못했어요. "점심 9000"처럼 적어주세요.');
  const guess = items.map((x) => categorize(x.name, s.me.learned)), w = s.uid;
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
    pref.set('pay', d.pay); ui.draft = ''; ui.month = c.monthOf(d.date);
  }, '기록하기');
  syncForm();
}

function plansSheet() {
  const h = H(), P = c.plansIn(s.plans, ui.month);
  openSheet(`${Number(ui.month.slice(5))}월 예산·고정비`, Object.entries(v.KINDS).map(([k, t]) => {
    const l = P.filter((p) => p.kind === k);
    return `<div><div class="head"><h2>${t} <small>${c.man(c.sum(l))}</small></h2><button type="button" class="link" data-act="addPlan" data-v="${k}">추가하기</button></div>${l.length ? `<ul class="list">${l.map((p) => `<li><button type="button" class="row" data-act="plan" data-id="${p.id}"><span>${esc(p.name)}<small>${esc(h.name(p.who))}${p.private ? ', 나만 보기' : ''}${p.end === p.start ? ', 이번 달만' : ''}</small></span><b>${c.won(p.amount)}</b></button></li>`).join('')}</ul>` : ''}</div>`;
  }).join(''), null, '');
}
function planSheet(p, kind = p?.kind) {
  const x = p ?? { name: { income: '월급', saving: '적금', fixed: '', budget: '생활비·용돈' }[kind], who: s.uid, payer: s.uid };
  openSheet(`${v.KINDS[kind]} ${p ? '고치기' : '추가'}`, `${text('name', '이름', x.name)}${money('amount', '한 달 금액', x.amount)}${seg('who', '누구 것인가요', people(), x.who)}
    ${kind === 'fixed' ? `<div data-payer>${seg('payer', '누가 내나요', payers(), x.payer)}</div>${field('매달 며칠에 나가나요 (없어도 돼요)', `<input class="num" name="day" type="number" min="1" max="31" inputmode="numeric" value="${x.day ?? ''}">`)}` : ''}
    ${seg('once', '언제까지 적용할까요', [['no', '이번 달부터 계속'], ['yes', '이번 달만']], p && p.start === p.end ? 'yes' : 'no')}${priv(x.private)}${del(p?.id)}`, (d) => {
    const amount = num(d.amount), once = d.once === 'yes';
    const bad = need(d, ['name', d.name.trim(), '이름을 적어주세요.'], ['amount', amount, '금액을 넣어주세요.'], ['day', !d.day || (d.day >= 1 && d.day <= 31), '1에서 31 사이로 넣어주세요.']);
    if (bad) return bad;
    const data = { kind, name: d.name.trim(), amount, day: Number(d.day) || null, payer: d.payer ?? d.who, ...owner(d, p) };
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
  openSheet(a ? '자산 고치기' : '자산이나 대출 추가', `${text('name', '이름', x.name, 'placeholder="주거래 통장"')}${select('cat', '종류', v.ASSET_CATS, x.cat)}${money('amount', `${Number(m.slice(5))}월 금액`, a ? c.assetValue(a, m) : undefined)}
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
  openSheet(`${Number(m.slice(5))}월 정산`, `<ul class="list">${li('수입', r.income)}${li('저축', -r.saving)}${li('고정비', -r.fixed)}${li('실제로 쓴 변동비', -r.spent)}${li('비정기 지출', -r.irregular)}</ul>
    <div><h2>실제로 남은 돈 <mark>${c.won(r.left)}</mark></h2>${r.budget ? `<small>${r.spent > r.budget ? `예산보다 ${c.won(r.spent - r.budget)} 더 썼어요` : `예산에서 ${c.won(r.budget - r.spent)} 아꼈어요`}</small>` : ''}</div>
    ${t ? `<div><h2>${t.amount ? `${esc(h.name(t.from))}님이 ${esc(h.name(t.to))}님에게 <mark>${c.won(t.amount)}</mark>` : '서로 보낼 돈이 없어요'}</h2><small>공동 비용 ${c.won(t.joint)}을 ${esc(h.name(h.A))} ${ratio}%, ${esc(h.name(h.B))} ${100 - ratio}%로 나눴어요</small></div>${t.amount ? check('sent', '송금했어요', '', cl?.sent) : ''}` : ''}
    ${cl ? '<button type="button" class="danger" data-act="reopen">정산 취소하기</button>' : '<small>정산하면 이 달의 분담 비율이 고정돼요. 기록은 나중에도 고칠 수 있어요.</small>'}`, (d) => {
    store.write([{ col: 'closes', id: m, data: { ratio, sent: d.sent === 'on', by: s.uid, date: cl?.date ?? ui.today } }]);
  }, cl ? '저장하기' : '정산 마치기');
}

function albumSheet() {
  const h = H(), type = v.married(s) ? 'married' : 'couple', want = s.couple.want === s.uid;
  openSheet('앨범 설정', `${seg('type', '앨범 종류', v.TYPES, want ? 'married' : type)}<small>${want ? `${esc(h.name(h.partner))}님이 받아주면 부부 앨범으로 바뀌어요.` : '부부 앨범에서는 자산, 대출, 연말정산도 함께 봐요. 커플 앨범으로 바꾸면 지우지 않고 숨겨요.'}</small>${seg('color', '앱 바탕색', v.COLORS, s.couple.color ?? 'white')}${text('a', '첫 번째 사람', h.name(h.A))}${h.B ? text('b', '두 번째 사람', h.name(h.B)) : ''}
    ${field('공동 비용에서 첫 번째 사람이 낼 비율 (%)', `<input class="num" name="ratio" type="number" min="0" max="100" value="${s.couple.ratio}">`)}<small>이미 정산을 마친 달은 바뀌지 않아요.</small>`, (d) => {
    const ratio = Number(d.ratio);
    const bad = need(d, ['a', d.a.trim(), '이름을 적어주세요.'], ['b', !h.B || d.b.trim(), '이름을 적어주세요.'], ['ratio', d.ratio !== '' && ratio >= 0 && ratio <= 100, '0에서 100 사이로 넣어주세요.']);
    if (bad) return bad;
    const waits = d.type === 'married' && type === 'couple' && h.B;
    store.setCouple({ ratio, color: d.color, type: waits ? 'couple' : d.type, want: waits ? s.uid : null, names: { [h.A]: d.a.trim(), ...(h.B && { [h.B]: d.b.trim() }) } });
    if (waits && !want) return { done: `${h.name(h.partner)}님에게 물어볼게요. 받아주면 바뀌어요.` };
  });
}

// 둘이 따로 가입했을 때 한쪽으로 합친다. 혼자 쓰던 가계부는 지워지므로 먼저 알린다.
function moveSheet(code = '') {
  const h = H();
  openSheet('상대방 가계부로 들어가기', `${text('code', '받은 초대 코드', code, 'autocapitalize="characters"')}${text('name', '내 이름이나 애칭', h.name(s.uid), 'maxlength="12"')}
    <p class="ask"><b>지금 혼자 쓰던 가계부는 지워져요.</b> 적어둔 기록과 사진을 되돌릴 수 없어요. 남기고 싶으면 더보기에서 엑셀용 파일로 먼저 내보내세요.</p>${check('sure', '지워져도 괜찮아요', '', false)}`, async (d) => {
    const c10 = d.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const bad = need(d, ['code', c10, '받은 초대 코드를 넣어주세요.'], ['name', d.name.trim(), '이름을 적어주세요.'], ['sure', d.sure === 'on', '지워져도 괜찮은지 확인해주세요.']);
    if (bad) return bad;
    if (!navigator.onLine) throw new Error('offline');
    await store.join(c10, d.name.trim());
  }, '들어가기');
}
// 이미 가계부가 있는 사람이 초대 링크를 눌렀을 때
function openedLink() {
  const code = ui.code; ui.code = ''; history.replaceState(null, '', '#home');
  if (H().B) toast(ERR.paired); else moveSheet(code);
}

function csv() {
  const h = H(), y = ui.month.slice(0, 4), T = { spend: '소비', irregular: '비정기' };
  const cell = (x) => { const t = String(x ?? ''); return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`; };
  const rows = [['날짜', '종류', '내용', '분류', '금액', '누구', '낸 사람', '나만 보기'], ...s.tx.filter((t) => t.year === y).sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [t.date, T[t.type], t.name, t.cat, t.amount, h.name(t.who), t.payer === 'joint' ? '공동 통장' : h.name(t.payer), t.private ? '예' : ''])];
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })), download: `two-pockets-${y}.csv` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function voice() {
  if (rec) return rec.stop();
  rec = new Speech(); rec.lang = 'ko-KR'; rec.continuous = true;
  rec.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) ui.draft = `${ui.draft} ${e.results[i][0].transcript}`.trim(); const el = $('#draft'); if (el) el.value = ui.draft; };
  rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') toast('마이크를 쓸 수 없어요. 키보드의 마이크 버튼으로 말해보세요.'); };
  rec.onend = () => { rec = null; const el = $('#mic'); if (el) el.textContent = '말로 적기'; };
  try { rec.start(); $('#mic').textContent = '듣는 중, 누르면 끝'; } catch { rec = null; toast('마이크를 쓸 수 없어요. 키보드의 마이크 버튼으로 말해보세요.'); }
}

// ---------- 누르기 ----------
const find = (k, id) => s[k].find((x) => x.id === id);
// 서버 응답을 기다리지 않고 바로 계산에 쓰도록 화면 쪽 값을 먼저 바꾼다.
const wipe = (t) => [{ col: 'tx', id: t.id, data: null }, ...(t.photo ? [{ col: 'photos', id: t.photo, data: null }] : [])];
const pending = (b) => group(s.inbox, ui.today).find((p) => p.ids.join(',') === b.dataset.id);
const drop = (p) => p.ids.map((id) => ({ col: 'inbox', id }));
const setTax = (patch) => { s.me = { ...s.me, tax: { ...s.me.tax, [ui.taxYear]: { ...s.me.tax?.[ui.taxYear], ...patch } } }; store.setMe({ tax: s.me.tax }); };
const acts = {
  month: (b) => { ui.month = c.addMonth(ui.month, Number(b.dataset.v)); render(true); },
  fold: (b) => { const d = b.dataset.v; if (!ui.open.delete(d)) ui.open.add(d); render(true); },
  marry: (b) => store.setCouple(b.dataset.v ? { type: 'married', want: null } : { want: null }),
  joining: () => { ui.joining = !ui.joining; render(true); },
  day: (b) => { ui.day = b.dataset.v; render(true); },
  find: () => { ui.search = !ui.search; ui.q = ''; render(true); $('#q')?.focus(); },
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
  photos: photosSheet, card: cardSheet,
  dropPhoto: (b) => { store.write([{ col: 'photos', id: b.dataset.id, data: null }]); },
  unsend: (b) => { const x = find('chat', b.dataset.id); store.write([{ col: 'chat', id: x.id, data: null }, ...(x.photo ? [{ col: 'photos', id: x.photo, data: null }] : [])]); },
  add: quickSheet, addMany: addSheet, keep: (b) => { const t = find('tx', b.dataset.id); if (t) txSheet(t); }, limits: limitsSheet, event: (b) => eventSheet(find('events', b.dataset.id)), addEvent: (b) => eventSheet(null, b.dataset.v),
  react: (b) => { const t = find('tx', b.dataset.id); store.write([{ col: 'tx', id: t.id, patch: { [`react.${s.uid}`]: t.react?.[s.uid] === b.dataset.v ? '' : b.dataset.v } }]); },
  say: (b) => {
    const el = $('#say'), body = el.value.trim(); if (!body) return el.focus();
    store.write([{ col: 'tx', id: b.dataset.id, comment: { by: s.uid, text: body, at: Date.now() } }]); el.value = '';
  },
  inSave: (b) => {
    const p = pending(b); if (!p) return;
    store.write([...drop(p), { col: 'tx', data: { type: 'spend', name: p.name, amount: p.amount, cat: categorize(p.name, s.me.learned), date: p.date, year: p.date.slice(0, 4), who: b.dataset.v, payer: s.uid, pay: p.pay, avoid: false, private: false, by: s.uid } }]);
    toast(`${p.name} ${c.won(p.amount)}, 저장했어요.`);
  },
  inEdit: (b) => { const p = pending(b); if (p) txSheet(null, 'spend', { ids: p.ids, data: { name: p.name, amount: p.amount || undefined, cat: categorize(p.name, s.me.learned), date: p.date, who: s.uid, payer: s.uid, pay: p.pay } }); },
  inDrop: (b) => { const p = pending(b); if (p) store.write(drop(p)); },
  inCancel: (b) => { const p = pending(b), t = p && v.cancelled(s, p); if (t) { store.write([...drop(p), ...wipe(t)]); toast('취소된 결제를 지웠어요.'); } },
  newInbox: async (b) => {
    if (ui.url && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 누르면 예전 주소는 못 써요'; return; }
    await store.newInbox(); toast('주소를 만들었어요.');
  },
  copyUrl: async () => { await navigator.clipboard.writeText(ui.url); toast('주소를 복사했어요.'); },
  testPay: async () => {
    const sample = `[Web발신]\n시험카드 승인 1,000원 ${ui.today.slice(5).replace('-', '/')} 12:00 시험 결제`;
    if (ui.demo) await store.receive([sample]);
    else { const r = await fetch(ui.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { text: { stringValue: sample } } }) }); if (!r.ok) throw new Error('test-failed'); }
    ui.month = c.monthOf(ui.today); location.hash = 'inbox'; toast('시험 결제가 들어왔어요. 확인하고 빼주세요.');
  },
  tx: (b) => txSheet(find('tx', b.dataset.id)), addTx: (b) => txSheet(null, b.dataset.v), voice,
  plans: plansSheet, plan: (b) => planSheet(find('plans', b.dataset.id)), addPlan: (b) => planSheet(null, b.dataset.v),
  asset: (b) => assetSheet(find('assets', b.dataset.id)), addAsset: () => assetSheet(null),
  close: closeSheet, reopen: () => { store.write([{ col: 'closes', id: ui.month, data: null }]); shut(); toast('정산을 취소했어요.'); },
  album: albumSheet, csv, shut, moveIn: () => moveSheet(),
  del: (b) => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 누르면 지워요'; return; }
    onDelete(); shut(); toast('지웠어요.');
  },
  invite: async () => {
    const code = await store.invite(), link = `${location.origin}/#join-${code}`;
    openSheet('초대 코드', `<p class="codebox">${code}</p><small>7일 안에 상대방이 로그인한 뒤 넣으면 돼요. 상대방 한 명만 들어올 수 있어요. 다른 사람에게는 보내지 마세요.</small>`, async () => {
      if (navigator.share) await navigator.share({ text: `두주머니 초대 코드: ${code}`, url: link }).catch(() => {});
      else { await navigator.clipboard.writeText(link); toast('초대 링크를 복사했어요.'); }
      return true;
    }, '초대 링크 보내기');
  },
  signIn: () => store.signIn(), signOut: () => store.signOut(), reload: () => location.reload(),
  demo: () => { ui.demo = true; ui.joining = false; ui.month = c.monthOf(today()); s = null; history.replaceState(null, '', '#home'); render(true); scrollTo(0, 0); },
  swap: () => store.swap(), reset: () => { store.reset(); toast('예시 데이터를 되돌렸어요.'); },
};
document.addEventListener('click', async (e) => {
  if (e.target === sheet) return shut();
  const b = e.target.closest('[data-act]'); if (!b) return;
  try { await acts[b.dataset.act](b); } catch (err) { console.error(err); fail(err); }
});
document.addEventListener('change', (e) => { if (e.target.name === 'type' && $('#make')) $('#make').textContent = `${v.TYPES.find((x) => x[0] === e.target.value)[1]} 만들기`; if (e.target.dataset.photo) picked(e.target).catch((err) => { console.error(err); fail(err); }); });
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.hasAttribute('aria-invalid')) clearError(t.form);
  if (t.id === 'draft') ui.draft = t.value;
  if (t.id === 'q') { ui.q = t.value; $('#found').innerHTML = v.found(s, ui); }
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
  if (document.activeElement?.id === 'say') return $('[data-act=say]').click(); // 댓글 칸의 엔터는 보내기
  const f = e.target, d = Object.fromEntries(new FormData(f)), btn = $('.btn:not([type=button])', f);
  if (f.dataset.form === 'chat') { if (d.text.trim()) { send(d.text.trim()); $('#msg').value = ''; } return $('#msg').focus(); }
  if (f.dataset.form === 'demo') { store = demoStore(emit, d.type); return; }
  btn.disabled = true;
  try {
    if (f.dataset.form === 'join') {
      const code = (d.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!d.name.trim()) return showError(f, { at: 'name', msg: '이름을 적어주세요.' });
      if (ui.joining && !code) return showError(f, { at: 'code', msg: '받은 초대 코드를 넣어주세요.' });
      ui.entered = true;
      await (code ? store.join(code, d.name.trim()) : store.create(d.name.trim(), d.type));
      history.replaceState(null, '', '#home');
      return;
    }
    const r = await onSubmit(d);
    if (r?.msg) return showError(f, r);
    if (r === true) return;
    if (typeof r === 'function') return setTimeout(() => { r(); toast('저장했어요.'); });
    shut(); toast(r?.done ?? '저장했어요.', r?.btn); render(true);
  } catch (err) { console.error(err); fail(err); } finally { btn.disabled = false; }
});

// ---------- 시작 ----------
const emit = (next) => { s = { ...next }; render(); if (ui.code && s.phase === 'ready' && !ui.demo && !ui.entered) openedLink(); };
async function boot() {
  ui.code = location.hash.match(/^#join-([A-Z0-9]{10})$/)?.[1] ?? ''; ui.joining = !!ui.code;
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
