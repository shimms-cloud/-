import * as c from './calc.js';
import * as v from './views.js';
import { esc, inApp, iosTab } from './ui.js';
import { parse, categorize, learnKey, CATS } from './parse.js';
import { looksPay, splitPays, parsePay, group } from './pay.js';
import { demoStore } from './store-demo.js';
import { readInvite, readRescue } from './vault.js';
import { zip } from './zip.js';

const $ = (q, el = document) => el.querySelector(q);
const view = $('#view'), sheet = $('#sheet'), nav = $('#tabs');
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const pref = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, x) => { try { localStorage.setItem(k, x); } catch { /* 저장이 막힌 브라우저 */ } } };
const kept = { get: () => { try { return sessionStorage.getItem('link'); } catch { return ''; } }, set: (x) => { try { sessionStorage.setItem('link', x); } catch { /* 저장이 막힌 브라우저 */ } } };
const today = () => c.ymd(new Date());

let store = null, s = null, dirty = false, onSubmit = null, rec = null;
const ui = { month: c.monthOf(today()), today: today(), draft: '', owner: null, day: null, search: false, q: '', far: 0, open: new Set(), joining: false, url: null, voice: !!Speech, demo: false, real: false, taxYear: Number(today().slice(0, 4)), code: '', rescue: '', pays: [], pinned: false };

// ---------- 그리기 ----------
const ROUTES = ['home', 'inbox', 'cal', 'album', 'chat', 'money', 'assets', 'more', 'tax', 'trash'];
const route = () => { const r = location.hash.slice(1); return !ROUTES.includes(r) || (['assets', 'tax'].includes(r) && !v.married(s)) ? 'home' : r; };
// ---------- 움직임 ----------
// transform과 opacity만 움직인다. 휴대폰에서 '동작 줄이기'를 켰으면 모두 멈춘다.
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const move = (el, from, ms = 220) => el && !calm.matches && el.animate?.(from, { duration: ms, easing: 'cubic-bezier(.23,1,.32,1)' });
const waits = () => new Set([...view.querySelectorAll('[data-ph]')].map((e) => e.dataset.ph));
const fadeIn = (was) => view.querySelectorAll('[data-pic]').forEach((e) => was.has(e.dataset.pic) && move(e, { opacity: [0, 1] }));
// 남은 돈이 바뀌면 막대가 그만큼 움직이고, 돈을 쓴 주머니에는 종이 한 장이 들어간다. 처음 불러오는 동안에는 가만히 둔다.
let levels = { key: '' };
function flow(key) {
  if (s.pending) return;
  const now = { key };
  view.querySelectorAll('.bar i').forEach((i) => {
    const b = i.closest('[data-act]') ?? i.closest('.cat').querySelector('[data-act]'), id = `${b.dataset.act} ${b.dataset.v ?? b.dataset.id}`, w = Number(i.style.getPropertyValue('--w')), old = levels[id];
    now[id] = w;
    if (levels.key !== key || old === undefined || old === w) return;
    move(i, { transform: [`scaleX(${old})`, `scaleX(${w})`] }, 500);
    if (b.matches('.pk') && w < old && !calm.matches) {
      const slip = document.createElement('i'); slip.className = 'drop'; b.prepend(slip);
      slip.animate([{ transform: 'translateY(-90px) rotate(-6deg)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translateY(70px) rotate(2deg)', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.77,0,.175,1)' }).onfinish = () => { slip.remove(); move(b.querySelector('.cloth'), { transform: ['scale(1.02)', 'scale(1)'] }, 200); };
    }
  });
  levels = now;
}
// 달을 넘기면 넘긴 쪽에서 들어온다.
const turn = (n) => view.querySelectorAll(':scope > :not(.top,.tabs,.demo)').forEach((e) => move(e, { transform: [`translateX(${n * 20}px)`, 'none'], opacity: [0.3, 1] }, 200));

let painted = '';
function render(force) {
  if (s?.phase === 'ready' && route() === 'chat' && $('#msgs') && view.dataset.chat === s.uid) return liveChat();
  // 글을 쓰는 중에 다시 그리면 한글 조합이 끊긴다. 입력을 마친 뒤로 미룬다.
  if (!force && view.contains(document.activeElement) && document.activeElement.matches('input,textarea')) { dirty = true; if ($('#found')) $('#found').innerHTML = v.found(s, ui); return; }
  const was = view.contains(document.activeElement) && document.activeElement.closest('[data-act]');
  dirty = false; ui.today = today();
  const ready = s?.phase === 'ready' && s.saved !== false;
  nav.hidden = !ready;
  document.documentElement.dataset.color = (ready && s.couple.color) || 'white';
  if (!s) view.innerHTML = ui.demo ? v.start(ui) : v.intro(ui);
  else if (s.phase === 'loading') view.innerHTML = v.wait('불러오는 중이에요');
  else if (s.phase === 'signedOut') view.innerHTML = iosTab(navigator) && !ui.stay ? v.install(ui.code || ui.rescue) : v.intro(ui);
  else if (s.phase === 'noCouple') view.innerHTML = s.wait ? v.waiting(s) : v.start(ui);
  else if (s.phase === 'locked') view.innerHTML = v.locked(ui);
  else if (!ready) view.innerHTML = v.recovery(s);
  if (!ready) { painted = ''; return; }
  if (!ui.demo) { const at = Number(pref.get('backup')); if (at) ui.nag = Date.now() > at && !s.couple.ended; else remind(30); }
  guard(); refreshTalk();
  const r = route();
  const now = c.monthOf(ui.today);
  store.needMonths([...new Set([ui.month, now, c.addMonth(now, -1), ...(r === 'home' ? [c.addMonth(now, -12)] : []), ...(ui.search ? Array.from({ length: ui.far + 1 }, (_, i) => c.monthsOf(ui.month.slice(0, 4) - i)).flat() : []), ...(r === 'tax' ? c.monthsOf(ui.taxYear) : [])])]);
  const demo = ui.demo ? `<div class="demo"><span>예시 데이터, ${esc(s.couple.names[s.uid])}님 화면</span><button class="link" data-act="swap">상대 화면 보기</button></div>` : '';
  // 앱을 열 때 소식이 수십 번 온다. 보일 내용이 그대로면 다시 그리지 않아 사진이 깜빡이지 않는다.
  const html = demo + v[r](s, ui), same = !force && html === painted, blank = waits();
  if (!same) { view.innerHTML = painted = html; fadeIn(blank); flow(`${r} ${ui.month} ${s.uid}`); }
  const talking = r === 'chat' && !!H().partner; view.dataset.chat = talking ? s.uid : '';
  wantPhotos(); refreshSlots(); nav.hidden = talking;
  if (talking) liveChat(true);
  nav.innerHTML = v.dock(s, r, v.inboxList(ui).length);
  // 다시 그려도 키보드와 화면 낭독기가 누르던 자리를 잃지 않게 한다.
  if (was && !same) [...view.querySelectorAll('[data-act]')].find((b) => ['act', 'v', 'id'].every((k) => b.dataset[k] === was.dataset[k]))?.focus({ preventScroll: true });
}
// 사진 한 장이 500KB까지 되므로 화면 가까이 온 것만 받는다.
const near = new IntersectionObserver((l) => { const ids = l.filter((e) => e.isIntersecting).map((e) => { near.unobserve(e.target); return e.target.dataset.ph; }); if (ids.length) store.needPhotos([...new Set(ids)]); }, { rootMargin: '800px' });
function wantPhotos() { store.needPhotos(['bg', ui.month]); near.disconnect(); document.querySelectorAll('[data-ph]').forEach((e) => near.observe(e)); }
// 채팅은 쓰던 글이 사라지지 않게 대화 목록만 갈아 끼운다.
let oldest = null, newest = 0;
function liveChat(first) {
  const tall = document.documentElement.scrollHeight, y = scrollY, more = !first && oldest && s.chat[0]?.id !== oldest; oldest = s.chat[0]?.id;
  const box = $('#msgs'), low = first || innerHeight + scrollY > document.documentElement.scrollHeight - 160;
  const blank = waits(), at = s.chat.at(-1)?.at ?? 0;
  if (!first) { box.innerHTML = v.msgs(s); $('#chatbg').innerHTML = v.chatBg(s); refreshSlots(); wantPhotos(); fadeIn(blank); if (at > newest) move(box.lastElementChild, { transform: ['translateY(14px)', 'none'], opacity: [0, 1] }); }
  newest = at;
  // 위에 옛 대화가 붙으면 보던 자리가 밀리지 않게 그만큼 내려준다.
  if (more && y < 400) scrollTo(0, y + document.documentElement.scrollHeight - tall);
  else if (low) scrollTo(0, document.documentElement.scrollHeight);
  const last = s.chat.filter((x) => x.by !== s.uid).at(-1)?.at ?? 0;
  if (!document.hidden && !s.couple.ended && last > (s.couple.read?.[s.uid] ?? 0)) setTimeout(() => store.setCouple({ [`read.${s.uid}`]: last }));
}
let left = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); return; } if (Date.now() - left > 6e4) { open4 = false; guard(); } render(); });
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
const ERR = { 'permission-denied': '들어갈 수 없어요. 초대가 끝났거나 이미 둘이 쓰는 가계부예요. 새 링크를 받아주세요.', 'own-code': '내가 만든 링크예요. 상대방에게 보내주세요.', paired: '이미 둘이 쓰는 가계부가 있어서 들어갈 수 없어요.', 'bad-photo': '이 사진은 열 수 없어요. 다른 사진을 골라주세요.', 'bad-code': '초대 링크가 취소됐거나 기간이 지났어요. 새 링크를 받아주세요.', frozen: '연결을 끊은 가계부라 보기와 내려받기만 돼요.', 'auth/popup-closed-by-user': '본인 확인을 취소했어요. 아무것도 지우지 않았어요.', 'auth/user-mismatch': '지금 로그인한 계정과 달라요. 같은 계정을 골라주세요.', 'auth/popup-blocked': '팝업이 막혀 본인 확인을 못 했어요. 팝업을 허용한 뒤 다시 해주세요.', refused: '상대방이 거절했거나 초대를 취소했어요.', 'bad-recovery': '복구 코드가 맞지 않아요. 20자리를 다시 확인해주세요.', 'bad-rescue': '이 가계부의 링크가 아니에요. 상대방에게 새로 받아주세요.', 'no-storage': '이 브라우저는 열쇠를 저장할 수 없어요. 시크릿 창이 아닌 Safari나 Chrome에서 열어주세요.', offline: '인터넷에 연결된 뒤 다시 눌러주세요.',
  unavailable: '인터넷 연결을 확인해주세요.', 'auth/unauthorized-domain': '이 주소는 로그인 허용 목록에 없어요. Firebase 인증 설정에 추가해주세요.', 'auth/operation-not-allowed': 'Firebase 인증 설정에서 Google 로그인을 켜주세요.', 'auth/configuration-not-found': 'Firebase에서 인증을 먼저 시작해주세요.' };
const fail = (e) => toast(ERR[e?.code] ?? ERR[e?.message] ?? `저장하거나 불러오지 못했어요 (${e?.code ?? '알 수 없는 오류'})`);

// ---------- 사진 ----------
// 문서 하나에 1MB까지만 담겨서 긴 쪽 1600px, 500KB 아래로 줄인다.
async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try { im.src = url; await im.decode(); } catch { throw new Error('bad-photo'); } finally { URL.revokeObjectURL(url); }
  const cv = document.createElement('canvas');
  for (let size = 1600, q = 0.8; ; q > 0.55 ? q -= 0.1 : size *= 0.8) {
    const k = Math.min(1, size / Math.max(im.width, im.height));
    cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q));
    if (!blob) throw new Error('bad-photo');
    if (blob.size < 5e5) return blob;
  }
}
const pid = () => `p${crypto.randomUUID()}`;
const file = (k, t) => `<label class="pill file">${t}<input type="file" accept="image/*" data-photo="${k}"></label>`;
let shot = null; // 기록 시트에서 고른 사진. 저장해야 올라간다.
const slot = (id, t, sub) => `<div class="slot"><h3>${t}</h3><small>${sub}</small>${s.photos[id] ? v.photo(s, id, t) : ''}<div class="pills">${file(id, s.photos[id] ? '바꾸기' : '사진 고르기')}${s.photos[id] ? `<button type="button" class="pill" data-act="dropPhoto" data-id="${id}">빼기</button>` : ''}</div></div>`;
const slots = () => `<small>누가 바꾸든 두 사람 화면이 같이 바뀌어요.</small>` + slot(ui.month, `${Number(ui.month.slice(5))}월 사진`, '달력 맨 위와 이 달 카드에 걸려요') + slot('bg', '둘이 같이 쓰는 배경', '채팅 배경이 되고, 달 사진이 없는 달에도 걸려요');
function refreshSlots() { const el = $('#slots'); if (el) el.innerHTML = slots(); }
const photosSheet = () => openSheet('둘의 사진', `<div id="slots">${slots()}</div>`, null, null);
const slotName = (k) => (k === 'bg' ? '함께 쓰는 배경' : `${Number(k.slice(5))}월 사진`);
const takeDown = (k) => store.dropPhoto(k, slotName(k), ui.today);
async function picked(input) {
  const f = input.files[0], k = input.dataset.photo; if (!f) return;
  const blob = await shrink(f); input.value = '';
  if (k === 'tx') { shot = blob; const r = new FileReader(); r.onload = () => { const el = $('#shot'); if (el) el.innerHTML = `<img src="${r.result}" alt="고른 사진">`; }; r.readAsDataURL(blob); return; }
  if (k === 'chat') { const id = pid(); await store.savePhoto(id, blob); return send('', id); }
  if (s.photos[k]) await takeDown(k);
  await store.savePhoto(k, blob); toast('두 사람 화면에 걸었어요.');
}
function send(body, photo) { store.write([{ col: 'chat', data: { by: s.uid, at: Date.now(), text: body, ...(photo && { photo }) } }]); scrollTo(0, document.documentElement.scrollHeight); }

// 한 달이나 한 해를 한 장으로. 나만 보기로 숨긴 기록은 절대 들어가지 않는다.
let drawn = 0;
async function drawCard(m, hide) {
  const my = ++drawn, year = m.length === 4, r = c.memory(s.tx, m), k = c.recap(s.tx, year ? [] : s.plans, m), over = k.spent > k.budget, cv = $('#cardout'), x = cv.getContext('2d'), h = H(), css = getComputedStyle(document.documentElement), ink = '#1f2a37';
  // 한 달은 최근 사진 세 장, 한 해는 이야기가 많았던 사진 여섯 장
  const shots = c.txIn(s.tx, m).filter((t) => t.photo && !t.private).sort((a, b) => a.date.localeCompare(b.date)), best = year ? shots.sort((a, b) => c.heat(a) - c.heat(b)).slice(-6) : shots;
  if (year) store.needPhotos(best.map((t) => t.photo));
  const pics = best.filter((t) => s.photos[t.photo]).slice(year ? -6 : -3), cov = !year && v.coverOf(s, m);
  const load = async (id) => { const i = new Image(); i.src = s.photos[id]; await i.decode(); return i; };
  const say = [hide ? ['함께 보낸 날', `${r.days}일`] : ['함께 쓴 돈', c.won(r.total)], k.budget ? (hide ? ['함께 쓴 예산', `${k.rate}%`] : [over ? '예산을 넘은 돈' : '남은 예산', c.won(Math.abs(k.budget - k.spent))]) : r.place && [r.place, `${r.visits}번`],
    k.top && ['가장 많이 쓴 곳', hide ? k.top[0] : `${k.top[0]} ${c.won(k.top[1])}`], year && shots.length && ['남긴 사진', `${shots.length}장`], r.big && ['기억에 남는 날', r.big.name]].filter(Boolean);
  const all = say.flat().join('') + (r.big?.note ?? '') + h.us + '두주머니 결산';
  await Promise.all([400, 700].map((w) => document.fonts?.load(`${w} 40px Round`, all))).catch(() => {});
  const big = cov && await load(cov), sm = await Promise.all((big ? pics : pics.slice(0, -1)).map((t) => load(t.photo))), hero = big || (pics.length ? await load(pics.at(-1).photo) : null);
  if (my !== drawn || !cv.isConnected) return;
  $('#cardwait').textContent = year && s.pending ? '한 해 기록을 모으는 중이에요.' : '';
  const fit = (i, X, Y, W, Q) => { const k = Math.max(W / i.width, Q / i.height), w = W / k, q = Q / k; x.drawImage(i, (i.width - w) / 2, (i.height - q) / 2, w, q, X, Y, W, Q); };
  const put = (t, X, Y, size, w = 400, max = 780, align = 'left', color = ink) => { x.fillStyle = color; x.textAlign = align; do x.font = `${w} ${size}px Round,sans-serif`; while (x.measureText(t).width > max && (size -= 2) > 22); x.fillText(t, X, Y); };
  const X0 = 90, W = 900, Y0 = 70, H1 = hero ? (sm.length ? 380 : 580) : 0, end = 1230;
  x.fillStyle = s.couple.color && s.couple.color !== 'white' ? css.getPropertyValue('--bg') : css.getPropertyValue('--tint'); x.fillRect(0, 0, 1080, 1350);
  x.save(); x.shadowColor = '#1f2a3740'; x.shadowBlur = 26; x.shadowOffsetY = 8; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X0 + W, Y0); x.lineTo(X0 + W, end);
  x.lineTo(X0, end); x.closePath(); x.fill(); x.restore();
  if (hero) fit(hero, X0, Y0, W, H1);
  sm.forEach((im, i) => fit(im, X0 + (i * W) / sm.length + (i ? 6 : 0), Y0 + H1 + 12, W / sm.length - (i ? 6 : 0), 170));
  let y = Y0 + H1 + (sm.length ? 182 : 0) + (hero ? 100 : 160);
  put(year ? `${m}년 결산` : `${Number(m.slice(5))}월 결산`, X0 + 50, y, 68, 700); y += 24;
  if (r.big?.note) { put(r.big.note, X0 + 50, y + 56, 44); y += 100; }
  x.strokeStyle = '#8b95a1'; x.lineWidth = 3; x.setLineDash([12, 9]); x.beginPath(); x.moveTo(X0 + 50, y); x.lineTo(X0 + W - 50, y); x.stroke(); x.setLineDash([]);
  say.forEach(([a, b], i) => { const Y = y + 62 + i * 60; put(a, X0 + 50, Y, 40, 400, 420); put(b, X0 + W - 50, Y, 40, 700, 370, 'right'); });
  x.fillStyle = css.getPropertyValue('--denim'); x.beginPath(); x.roundRect(40, 1196, 1000, 240, 22); x.fill(); x.fillStyle = '#0003'; x.fillRect(40, 1216, 1000, 6);
  put(h.us, 100, 1310, 34, 400, 520, 'left', '#fff'); put('두주머니', 980, 1310, 40, 700, 300, 'right', '#fff');
}
let recard = null; // 기록과 사진이 뒤늦게 도착하면 열어둔 카드를 다시 그린다
function cardSheet(b) {
  const m = b.dataset.v || ui.month, year = m.length === 4;
  if (year) store.needMonths(c.monthsOf(m));
  const off = c.txIn(s.tx, m).some((t) => t.private);
  openSheet(year ? `${m}년 결산` : `${Number(m.slice(5))}월 결산`, `<canvas id="cardout" width="1080" height="1350" role="img" aria-label="${year ? '한 해의 기록' : '이 달의 예산 결과'}와 사진을 모은 카드"></canvas><p id="cardwait" role="status"></p>${check('hide', '금액 숨기기', off ? '나만 보기로 숨긴 기록은 들어가지 않아요' : '', true)}<small>둘이 함께 쓴 공동 지출로 만들어요.</small>`, async () => {
    if (year && s.pending) return toast('한 해 기록을 모으는 중이에요. 잠시 뒤 다시 눌러주세요.') ?? true;
    const blob = await new Promise((r) => $('#cardout').toBlob(r, 'image/jpeg', 0.92)), f = new File([blob], `두주머니-${m}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
    else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('카드 이미지를 저장했어요.'); }
    return true;
  }, '이미지로 내보내기');
  $('[name=hide]', sheet).onchange = () => recard().catch(fail);
  recard = () => drawCard(m, $('[name=hide]', sheet).checked);
  return recard();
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
const text = (name, label, val = '', extra = '') => field(label, `<input name="${name}" value="${esc(val)}" ${/maxlength/.test(extra) ? '' : 'maxlength="40"'} autocomplete="off" ${extra}>`);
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
function txSheet(t, type = t?.type, from) {
  shot = null;
  const x = t ?? from?.data ?? { date: defaultDate(), who: s.uid, payer: s.uid, pay: pref.get('pay') ?? 'credit', cat: '', name: '' };
  openSheet(t ? '기록' : from ? '결제 확인' : '비정기 지출 추가', `
    <div class="f"><div id="shot">${x.photo ? v.photo(s, x.photo, '기록 사진') : ''}</div><div class="pills">${file('tx', x.photo ? '사진 바꾸기' : '사진 넣기')}</div></div>${text('name', '내용', x.name)}${money('amount', '금액', x.amount)}
    ${text('note', '오늘을 한 줄로 (없어도 돼요)', x.note ?? '', 'placeholder="비 피하려고 들어갔는데 인생 파스타"')}${select('cat', '분류', type === 'irregular' ? IRR : cats(x.cat), x.cat || (type === 'irregular' ? IRR[0] : '기타'))}${common(x)}${type === 'spend' ? check('avoid', '아낄 수 있었어요', '이번 주에 줄일 수 있었던 돈으로 모아 보여줘요', x.avoid) : ''}
    ${priv(x.private)}${talkBlock(t)}${del(t?.id)}`, async (d) => {
    const amount = num(d.amount);
    const bad = need(d, ['name', d.name.trim(), '무엇인지 적어주세요.'], ['amount', amount, '금액을 넣어주세요.'], ['date', d.date, '날짜를 골라주세요.']);
    if (bad) return bad;
    const { id, ...old } = (t && find('tx', t.id)) ?? t ?? {}, own = owner(d, t), pic = shot ? old.photo ?? pid() : old.photo;
    if (shot) await store.savePhoto(pic, shot, own);
    else if (pic && !!old.private !== own.private) store.write([{ col: 'photos', id: pic, patch: own }]);
    forget(from?.ids);
    store.write([{ col: 'tx', id, data: { ...old, type: d.type ?? type, name: d.name.trim(), amount, date: d.date, year: d.date.slice(0, 4), cat: d.cat ?? '', payer: d.payer ?? d.who, pay: d.pay ?? 'etc', avoid: d.avoid === 'on', ...(d.note?.trim() || old.note ? { note: d.note?.trim() ?? '' } : {}), ...(pic && { photo: pic }), ...own } }]);
    if ((t || from) && type === 'spend' && d.cat !== x.cat) learn({ [learnKey(d.name)]: d.cat });
    if (d.pay) pref.set('pay', d.pay);
  });
  onDelete = () => store.write([{ col: 'tx', id: t.id, data: null }]);
  syncForm(); wantPhotos();
}
async function share(text, link) {
  if (navigator.share) await navigator.share({ text, url: link }).catch(() => {});
  else { await navigator.clipboard.writeText(link); toast('링크를 복사했어요.'); }
  return true;
}
const learn = (o) => store.setMe({ learned: { ...s.me.learned, ...o } });

// 금액과 내용만 적으면 저장된다. 나머지는 접어두고, 사진은 저장한 뒤에 권한다.
const AUTO = '알아서 고르기';
function quickSheet() {
  const x = { date: defaultDate(), who: s.uid, payer: s.uid, pay: pref.get('pay') ?? 'credit' };
  openSheet('얼마 썼어요?', `${money('amount', '금액')}${text('name', '내용', '', 'placeholder="점심 김치찌개" enterkeyhint="done"')}${seg('who', '누구를 위해 썼나요', people(), x.who)}
    <details><summary>날짜, 분류, 결제 수단</summary><div class="inner">${field('날짜', `<input type="date" name="date" value="${x.date}">`)}${select('cat', '분류', [AUTO, ...cats()], AUTO)}<div data-payer>${seg('payer', '누가 냈나요', payers(), x.payer)}</div>${seg('pay', '무엇으로 냈나요', PAY, x.pay)}${check('avoid', '아낄 수 있었어요', '이번 주에 줄일 수 있었던 돈으로 모아 보여줘요')}${priv(false)}</div></details>
    <div class="f"><span>다르게 적기</span><div class="pills"><button type="button" class="pill" data-act="addMany">여러 개·결제 문자</button><button type="button" class="pill" data-act="addTx" data-v="irregular">비정기 지출</button><button type="button" class="pill" data-act="addInst">할부</button><button type="button" class="pill" data-act="addEvent" data-v="${ui.day ?? ui.today}">일정</button></div></div>`, (d) => {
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
      ui.pays.push(...texts.filter((t) => !parsePay(t, ui.today).skip).map((text) => ({ id: pid(), text }))); ui.draft = ''; ui.search = false; ui.month = c.monthOf(ui.today); location.hash = 'inbox'; scrollTo(0, 0);
      return { done: `결제 ${ok}건을 읽었어요. 누구 돈인지 골라주세요.` };
    }
    return splitSheet() ?? true;
  }, '나눠서 적기');
  if (!matchMedia('(pointer:coarse)').matches) $('#draft').focus();
}

function eventSheet(e, date = e?.date, first) {
  const x = e ?? { title: first ? '사귄 날' : '', time: '', who: 'joint', every: first && 'first' };
  openSheet(e ? '일정 고치기' : '일정 넣기', `${text('title', '무슨 일정인가요', x.title)}<div class="two">${field('날짜', `<input type="date" name="date" value="${date}">`)}${field('시간 (없어도 돼요)', `<input type="time" name="time" value="${esc(x.time)}">`)}</div>${seg('every', '반복', [['', '한 번'], ['year', '매년'], ['first', '며칠째인지 세기']], x.every || '')}${seg('who', '누구 일정인가요', people(), x.who)}${priv(x.private)}${del(e?.id)}`, (d) => {
    const bad = need(d, ['title', d.title.trim(), '일정을 적어주세요.'], ['date', d.date, '날짜를 골라주세요.']);
    if (bad) return bad;
    store.write([{ col: 'events', id: e?.id, data: { title: d.title.trim(), date: d.date, time: d.time, ...(d.every && { every: d.every }), ...owner(d, e) } }]);
    ui.day = d.date;
  });
  onDelete = () => store.write([{ col: 'events', id: e.id, data: null }]);
  syncForm();
}

// 분류는 기본 분류에 둘이 만든 것을 더한다. 만든 분류는 한도 목록에 이름으로 남고, 한도가 없으면 0이다.
const cats = (now) => [...new Set([...CATS, ...Object.keys(s.couple.limits ?? {}), ...(now ? [now] : [])])];
function pocketSheet(p) {
  openSheet(p ? '주머니 고치기' : '새 주머니', `${text('name', '무엇을 위해 모으나요', p?.name, 'placeholder="제주 여행"')}${money('goal', '모을 금액', p?.goal)}${del(p?.id)}`, (d) => {
    const goal = num(d.goal), bad = need(d, ['name', d.name.trim(), '이름을 적어주세요.'], ['goal', goal, '금액을 넣어주세요.']);
    if (bad) return bad;
    store.write([{ col: 'pockets', id: p?.id, data: { name: d.name.trim(), goal, date: p?.date ?? ui.today, who: 'joint', private: false, by: p?.by ?? s.uid } }]);
  });
  onDelete = () => store.write([{ col: 'pockets', id: p.id, data: null }]);
}
const jar = (id) => c.pocketsOf(s.pockets).find((p) => p.id === id);
function putSheet(id) {
  const p = jar(id), h = H(); if (!p) return;
  openSheet(esc(p.name), `<div><p class="huge">${c.won(p.saved)}</p><p><small>${p.saved >= p.goal ? `${c.won(p.goal)}을 다 모았어요` : `${c.won(p.goal - p.saved)} 더 모으면 돼요`}</small></p></div>${seg('way', '넣기와 꺼내기', [['in', '넣기'], ['out', '꺼내기']], 'in')}${money('amount', '금액')}<small>얼마를 모았는지 적어두는 칸이에요. 실제 돈은 통장에서 따로 옮겨주세요.</small>
    ${p.adds.length ? `<ul class="list">${p.adds.map((x) => `<li class="row"><span>${esc(h.name(x.by))}${x.amount < 0 ? '님이 꺼냄' : '님이 넣음'}<small>${x.date.slice(5).replace('-', '.')}</small></span><b>${c.won(Math.abs(x.amount))}</b><button type="button" class="link" data-act="dropPut" data-id="${esc(x.id)}" data-v="${esc(id)}" aria-label="이 줄 지우기">지우기</button></li>`).join('')}</ul>` : ''}<button type="button" class="link" data-act="editPocket" data-id="${esc(id)}">이름과 금액 고치기</button>`, (d) => {
    const n = num(d.amount), out = d.way === 'out', bad = need(d, ['amount', n, '금액을 넣어주세요.'], ['amount', !out || n <= (jar(id)?.saved ?? 0), '모은 돈보다 많이 꺼낼 수 없어요.']);
    if (bad) return bad;
    store.write([{ col: 'pockets', data: { into: id, amount: out ? -n : n, date: ui.today, who: 'joint', private: false, by: s.uid } }]);
    return { done: `${p.name}에${out ? '서' : ''} ${c.won(n)}, ${out ? '꺼냈어요' : '넣었어요'}.` };
  }, '적기');
}
// 두 주머니 중 하나를 누르면 이 달에 거기서 쓴 돈을, 분류를 누르면 그 분류에 쓴 돈을 모아 보여준다.
function spentSheet(title, f) {
  const l = c.txIn(s.tx, ui.month, 'spend').filter(f).sort((a, b) => b.date.localeCompare(a.date));
  openSheet(title, `<p class="huge">${c.won(c.sum(l))}</p>${l.length ? v.small(H(), l) : '<p class="empty">아직 쓴 돈이 없어요.</p>'}`, null, null);
}

function limitsSheet() {
  const lim = s.couple.limits ?? {};
  const all = cats();
  openSheet('분류와 한 달 한도', `${text('fresh', '새 분류 만들기', '', 'maxlength="8" placeholder="반려동물"')}<small>둘이 합친 지출 기준이에요. 비워두면 한도를 두지 않아요.</small><div class="two">${all.map((k, i) => `<div>${money(`l${i}`, esc(k), lim[k] || undefined)}${CATS.includes(k) ? '' : check(`x${i}`, '이 분류 없애기', '', false)}</div>`).join('')}</div><small>분류를 없애도 이미 적은 기록에는 그대로 남아요.</small>`, (d) => {
    const fresh = d.fresh.trim(), next = all.map((k, i) => [k, num(d[`l${i}`])]).filter(([k, n], i) => (CATS.includes(k) ? n : d[`x${i}`] !== 'on'));
    const bad = need(d, ['fresh', !all.includes(fresh), '이미 있는 분류예요.'], ['fresh', !fresh || all.length < CATS.length + 20, '분류는 20개까지 만들 수 있어요.']);
    if (bad) return bad;
    store.setCouple({ limits: Object.fromEntries([...next, ...(fresh ? [[fresh, 0]] : [])]) });
  });
}

function splitSheet() {
  const items = parse(ui.draft);
  if (!items.length) return toast('금액을 찾지 못했어요. "점심 9000"처럼 적어주세요.');
  const guess = items.map((x) => categorize(x.name, s.me.learned)), w = s.uid;
  openSheet(`${items.length}건으로 나눴어요`, `${items.map((x, i) => `<div class="item two">${text(`name${i}`, '내용', x.name)}${money(`amount${i}`, '금액', x.amount)}${select(`cat${i}`, '분류', cats(guess[i]), guess[i])}${check(`avoid${i}`, '아낄 수 있었어요', '')}</div>`).join('')}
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

// 할부는 정해진 달만큼만 나가는 고정비로 적는다.
function instSheet() {
  openSheet('할부 넣기', `${text('name', '무엇을 샀나요', '', 'placeholder="냉장고"')}${money('amount', '전체 금액')}${field('몇 달로 나누나요', '<input class="num" name="n" type="number" min="2" max="60" inputmode="numeric" value="3">')}${field('매달 며칠에 나가나요 (없어도 돼요)', '<input class="num" name="day" type="number" min="1" max="31" inputmode="numeric">')}
    ${seg('who', '누구를 위해 썼나요', people(), s.uid)}<div data-payer>${seg('payer', '누가 내나요', payers(), s.uid)}</div>${priv(false)}<small>${Number(ui.month.slice(5))}월부터 매달 고정비에 들어가요. 이자는 전체 금액에 더해 적어주세요.</small>`, (d) => {
    const all = num(d.amount), n = Number(d.n), m = ui.month;
    const bad = need(d, ['name', d.name.trim(), '이름을 적어주세요.'], ['amount', all, '금액을 넣어주세요.'], ['n', Number.isInteger(n) && n >= 2 && n <= 60, '2에서 60 사이로 넣어주세요.'], ['day', !d.day || (d.day >= 1 && d.day <= 31), '1에서 31 사이로 넣어주세요.']);
    if (bad) return bad;
    const amount = Math.round(all / n);
    store.write([{ col: 'plans', data: { kind: 'fixed', name: d.name.trim(), amount, day: Number(d.day) || null, payer: d.payer ?? d.who, ...owner(d), start: m, end: c.addMonth(m, n - 1), n, from: m } }]);
    return { done: `${n}달 동안 매달 ${c.won(amount)}씩 고정비에 넣었어요.` };
  });
  syncForm();
}
function carry(b) {
  const w = b.dataset.v, m = ui.month, x = c.leftover(s.tx, s.plans, m, w), id = `carry-${m}-${w}`;
  if (!x.amount) return;
  // 둘이 동시에 눌러도 한 번만 들어가게 이름을 정해둔다. 휴지통에 같은 것이 있으면 새 이름을 쓴다.
  const by = w === 'joint' ? 'joint' : s.uid;
  store.write([{ col: 'plans', id: s.trash.some((t) => t.id === id) ? crypto.randomUUID() : id, data: { kind: 'budget', name: '지난달에서 넘어온 돈', amount: x.amount, who: by, payer: by, day: null, start: m, end: m, carry: true, private: x.private && w !== 'joint', by: s.uid } }]);
  toast(`${c.won(x.amount)}을 이번 달 주머니로 넘겼어요.`);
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
function moveSheet(link = '') {
  const h = H();
  openSheet('상대방 가계부로 들어가기', `${field('받은 초대 링크', `<input name="link" value="${esc(link)}" autocomplete="off">`)}${text('name', '내 이름이나 애칭', h.name(s.uid))}
    <p class="ask"><b>상대방이 승인하면 지금 혼자 쓰던 가계부는 지워져요.</b> 적어둔 기록과 사진을 되돌릴 수 없어요. 남기고 싶으면 더보기에서 먼저 내려받으세요.</p>${check('sure', '지워져도 괜찮아요', '', false)}`, async (d) => {
    const inv = readInvite(d.link);
    const bad = need(d, ['link', inv, '받은 초대 링크를 그대로 붙여넣어주세요.'], ['name', d.name.trim(), '이름을 적어주세요.'], ['sure', d.sure === 'on', '지워져도 괜찮은지 확인해주세요.']);
    if (bad) return bad;
    if (!navigator.onLine) throw new Error('offline');
    await store.request(inv, d.name.trim()); clearLink();
    return { done: '신청했어요. 상대방이 승인하면 옮겨 가요.' };
  }, '들어가기 신청');
}
// 로그인하느라 화면이 바뀌어도 받은 링크를 잃지 않게 이 창에만 잠깐 둔다.
const clearLink = () => { ui.code = ''; ui.joining = false; kept.set(''); };
// 이미 가계부가 있는 사람이 초대 링크를 눌렀을 때
function openedLink() {
  const link = ui.code; clearLink();
  if (H().B) toast(ERR.paired); else moveSheet(link);
}
let knocked = null;
function knock() { knocked = s.invite.code; openSheet(`${esc(s.invite.req.name)}님이 들어오려고 해요`, `<div id="knock">${v.asking(s)}</div>`, null, null); }

// ---------- 앱 잠금 ----------
// 화면을 가리는 용도다. 이 기기에 저장된 자료까지 암호로 바꾸지는 않는다.
const lockBox = $('#lock'), pinKey = () => (ui.demo ? 'pin-demo' : 'pin');
let open4 = false, pad = { mode: 'check', typed: '', first: '', msg: '' };
const hash = async (salt, t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const pin = () => JSON.parse(pref.get(pinKey()) || 'null');
const TITLE = { check: '비밀번호 4자리', new: '새 비밀번호 4자리', again: '한 번 더 넣어주세요' };
const cover = () => document.documentElement.toggleAttribute('data-locked', ui.pinned && !open4);
function drawPad() {
  const at = document.activeElement?.dataset?.v;
  lockBox.innerHTML = v.pad(TITLE[pad.mode], pad.typed.length, pad.msg) + (pad.mode === 'check' ? '<button type="button" class="link" data-act="forgotPin">비밀번호를 잊었어요</button>' : '<button type="button" class="link" data-act="shutPad">그만두기</button>') + '</div>';
  if (!lockBox.open) lockBox.showModal();
  if (at) $(`[data-v="${at}"]`, lockBox)?.focus();
}
function guard() { ui.pinned = !!pin(); cover(); if (ui.pinned && !open4 && !lockBox.open) { pad = { mode: 'check', typed: '', first: '', msg: '' }; drawPad(); } }
lockBox.addEventListener('cancel', (e) => { if (pad.mode === 'check') e.preventDefault(); });
lockBox.addEventListener('close', () => { if (ui.pinned && !open4) drawPad(); }); // 뒤로 가기로 닫히는 브라우저가 있다
lockBox.addEventListener('keydown', (e) => { if (/^\d$/.test(e.key)) digit(e.key); else if (e.key === 'Backspace') digit('x'); });
async function digit(x) {
  const p = pin(), wait = pad.mode === 'check' ? (p.until ?? 0) - Date.now() : 0;
  if (wait > 0) { pad.msg = `여러 번 틀렸어요. ${Math.ceil(wait / 1000)}초 뒤에 다시 해주세요.`; pad.typed = ''; return drawPad(); }
  pad.msg = ''; pad.typed = x === 'x' ? pad.typed.slice(0, -1) : (pad.typed + x).slice(0, 4);
  const t = pad.typed; if (t.length < 4) return drawPad();
  pad.typed = '';
  if (pad.mode === 'new') { pad.mode = 'again'; pad.first = t; return drawPad(); }
  if (pad.mode === 'again') {
    if (t !== pad.first) { pad = { mode: 'new', typed: '', first: '', msg: '두 번 넣은 숫자가 달라요. 처음부터 다시 해주세요.' }; return drawPad(); }
    const salt = crypto.randomUUID(); pref.set(pinKey(), JSON.stringify({ salt, hash: await hash(salt, t), bad: 0 }));
    open4 = true; ui.pinned = true; lockBox.close(); toast('앱 잠금을 켰어요.'); return render(true);
  }
  if (await hash(p.salt, t) === p.hash) { pref.set(pinKey(), JSON.stringify({ ...p, bad: 0, until: 0 })); open4 = true; cover(); return lockBox.close(); }
  const bad = (p.bad ?? 0) + 1; pref.set(pinKey(), JSON.stringify({ ...p, bad, until: bad % 5 ? 0 : Date.now() + 3e4 }));
  pad.msg = '비밀번호가 달라요.'; drawPad();
}
const newPin = () => { shut(); pad = { mode: 'new', typed: '', first: '', msg: '' }; drawPad(); };
const pinSheet = () => (ui.pinned ? openSheet('앱 잠금', '<p>앱을 열 때와 1분 넘게 자리를 비웠을 때 비밀번호를 물어요.</p><button type="button" class="btn" data-act="newPin">비밀번호 바꾸기</button><button type="button" class="btn sub" data-act="dropPin">잠금 끄기</button>', null, null) : newPin());
const dropPin = () => { pref.set(pinKey(), ''); ui.pinned = false; open4 = false; cover(); };

const csv = (rows) => {
  const cell = (x) => { const t = String(x ?? ''); return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`; };
  return new TextEncoder().encode('\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n'));
};
// 마지막으로 내려받은 지 오래되면 홈에서 권한다. 다음에 물어볼 때를 이 기기에 적어둔다.
const remind = (days) => { pref.set('backup', Date.now() + days * 864e5); ui.nag = false; };
async function archive() {
  toast('내려받을 파일을 만들고 있어요.');
  const { tx, chat, photos, missed } = await store.archive((i) => { if (i % 20 === 0) toast(`사진을 담고 있어요. ${i}장`); }), h = H(), T = { spend: '소비', irregular: '비정기' }, hide = (x) => (x.private ? '예' : ''), payer = (w) => (w === 'joint' ? '공동 통장' : h.name(w));
  const all = tx.filter((t) => T[t.type]).sort((a, b) => a.date.localeCompare(b.date));
  const files = [
    ['기록.csv', csv([['날짜', '종류', '내용', '분류', '금액', '누구', '낸 사람', '나만 보기', '한 줄', '댓글', '사진'], ...all.map((t) => [t.date, T[t.type], t.name, t.cat, t.amount, h.name(t.who), payer(t.payer), hide(t), t.note, (t.comments ?? []).map((x) => `${h.name(x.by)}: ${x.text}`).join(' / '), t.photo ? `${t.photo}.jpg` : ''])])],
    ['예산과 고정비.csv', csv([['종류', '이름', '한 달 금액', '누구', '낸 사람', '나가는 날', '시작', '끝', '나만 보기'], ...s.plans.map((p) => [v.KINDS[p.kind], p.name, p.amount, h.name(p.who), payer(p.payer), p.day, p.start, p.end, hide(p)])])],
    ['주머니.csv', csv([['주머니', '모을 금액', '날짜', '누구', '넣거나 꺼낸 돈'], ...c.pocketsOf(s.pockets).flatMap((p) => [[p.name, p.goal, p.date, '', ''], ...p.adds.map((x) => [p.name, '', x.date, h.name(x.by), x.amount])])])],
    ['일정.csv', csv([['날짜', '시간', '일정', '반복', '누구', '나만 보기'], ...s.events.map((e) => [e.date, e.time, e.title, { year: '매년', first: '며칠째인지 세기' }[e.every], h.name(e.who), hide(e)])])],
    ...(v.married(s) ? [['자산.csv', csv([['달', '이름', '종류', '금액', '누구', '나만 보기'], ...s.assets.flatMap((x) => Object.entries(x.values).sort().map(([m, n]) => [m, x.name, x.cat, n, h.name(x.who), hide(x)]))])]] : []),
    ['채팅.csv', csv([['시각', '누구', '내용', '사진'], ...chat.map((x) => [new Date(x.at).toLocaleString('ko-KR'), h.name(x.by), x.text, x.photo ? `${x.photo}.jpg` : ''])])],
    ...photos.map(([id, u]) => [`사진/${id}.jpg`, u])];
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await zip(files)), download: `두주머니-${ui.today}.zip` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); remind(90); toast(`기록 ${all.length}건과 사진 ${photos.length}장을 담았어요.${missed ? ` ${missed}개는 열지 못해 빠졌어요.` : ''}`);
}
// 되돌릴 수 없는 일은 무엇이 지워지는지 적고 한 번 더 확인받는다.
const sureSheet = (title, body, label, run, save) => openSheet(title, `${body}${check('sure', label, '', false)}`, async (d) => { if (d.sure !== 'on') return { at: 'sure', msg: '확인하고 눌러주세요.' }; return await run() ?? { done: title }; }, save);
const endSheet = () => sureSheet('연결 끊기', `<p>끊으면 바로 두 사람 모두 <b>보기와 내려받기만</b> 돼요. 30일 뒤에는 기록, 사진, 채팅이 모두 지워져요.</p><p>30일 안에 둘 다 원하면 되돌릴 수 있어요. ${esc(H().name(H().partner))}님 화면에도 끊었다고 보여요.</p>`, '연결을 끊을게요', async () => { await store.end(); location.hash = 'home'; return { done: '연결을 끊었어요. 30일 안에 되돌릴 수 있어요.' }; }, '연결 끊기');
const restartSheet = () => sureSheet('새로 시작하기', '<p>이 가계부를 떠나 새 가계부를 만들어요. <b>떠나면 다시 볼 수 없어요.</b> 필요하면 먼저 내려받으세요.</p><p>내가 숨긴 기록은 바로 지워져요. 함께 쓴 기록은 상대방이 남은 기간 동안 볼 수 있고, 상대방도 떠나면 바로 지워져요.</p>', '떠날게요', () => store.restart(), '새로 시작하기');
const withdrawSheet = () => sureSheet('탈퇴하기', `<p><b>계정과 내가 숨긴 기록은 바로 지워지고 되돌릴 수 없어요.</b></p><p>${s.phase === 'noCouple' ? '' : s.couple && !H().B ? '혼자 쓰던 가계부도 모두 지워져요.' : '함께 쓴 기록은 연결을 끊은 날부터 30일 동안 상대방이 보고 내려받을 수 있어요. 그 뒤에 지워져요.'} 필요하면 먼저 더보기에서 내려받으세요.</p><small>본인 확인을 위해 구글 로그인 창이 한 번 더 열려요.</small>`, '탈퇴할게요', async () => { await store.withdraw(); dropPin(); return true; }, '탈퇴하기');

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
const pending = (b) => group(ui.pays, ui.today).find((p) => p.ids.join(',') === b.dataset.id);
const forget = (ids = []) => { ui.pays = ui.pays.filter((x) => !ids.includes(x.id)); };
const setTax = (patch) => { s.me = { ...s.me, tax: { ...s.me.tax, [ui.taxYear]: { ...s.me.tax?.[ui.taxYear], ...patch } } }; store.setMe({ tax: s.me.tax }); };
const acts = {
  month: (b) => { ui.month = c.addMonth(ui.month, Number(b.dataset.v)); render(true); turn(Number(b.dataset.v)); },
  fold: (b) => { const d = b.dataset.v; if (!ui.open.delete(d)) ui.open.add(d); render(true); },
  marry: (b) => store.setCouple(b.dataset.v ? { type: 'married', want: null } : { want: null }),
  joining: () => { ui.joining = !ui.joining; render(true); },
  day: (b) => { ui.day = b.dataset.v; render(true); },
  find: () => { ui.search = !ui.search; ui.q = ''; ui.far = 0; render(true); $('#q')?.focus(); },
  owner: (b) => { ui.owner = b.dataset.v; render(true); },
  taxYear: (b) => { ui.taxYear = Number(b.dataset.v); render(true); },
  taxFill: () => {
    if (s.pending) return toast('한 해 기록을 불러오는 중이에요. 잠시 뒤 다시 눌러주세요.');
    const h = H(), patch = {};
    for (const w of [h.A, h.B].filter(Boolean)) {
      const mine = s.tx.filter((t) => t.year === String(ui.taxYear) && ['spend', 'irregular'].includes(t.type) && t.payer === w);
      patch[w] = { ...v.taxInput(s, ui, w), credit: c.sum(mine.filter((t) => t.pay === 'credit')), debit: c.sum(mine.filter((t) => t.pay === 'debit')) };
    }
    setTax(patch); toast('앱에 적은 카드값을 넣었어요.');
  },
  photos: photosSheet, card: cardSheet,
  addInst: () => instSheet(), carry,
  farther: () => { ui.far++; render(true); }, moreChat: (b) => { b.disabled = true; store.moreChat(); },
  goMonth: (b) => { ui.month = b.dataset.v; render(true); scrollTo(0, 0); },
  addPocket: () => pocketSheet(), pocket: (b) => putSheet(b.dataset.id), editPocket: (b) => pocketSheet(jar(b.dataset.id)),
  dropPut: (b) => { store.write([{ col: 'pockets', id: b.dataset.id, data: null }]); shut(); toast('지웠어요. 30일 안에 휴지통에서 되살릴 수 있어요.'); },
  pot: (b) => spentSheet(b.dataset.v === 'joint' ? '공동 주머니에서 쓴 돈' : '내 주머니에서 쓴 돈', (t) => t.who === b.dataset.v), cat: (b) => spentSheet(esc(b.dataset.id), (t) => t.cat === b.dataset.id),
  later: () => { remind(30); render(true); },
  dropPhoto: (b) => takeDown(b.dataset.id),
  unsend: (b) => { const x = find('chat', b.dataset.id); store.write([{ col: 'chat', id: x.id, data: null }, ...(x.photo ? [{ col: 'photos', id: x.photo, data: null }] : [])]); },
  add: quickSheet, addMany: addSheet, keep: (b) => { const t = find('tx', b.dataset.id); if (t) txSheet(t); }, limits: limitsSheet, event: (b) => eventSheet(find('events', b.dataset.id)), addEvent: (b) => eventSheet(null, b.dataset.v), addFirst: () => eventSheet(null, ui.today, true),
  react: (b) => { const t = find('tx', b.dataset.id); store.write([{ col: 'tx', id: t.id, react: t.react?.[s.uid] === b.dataset.v ? '' : b.dataset.v }]); },
  say: (b) => {
    const el = $('#say'), body = el.value.trim(); if (!body) return el.focus();
    store.write([{ col: 'tx', id: b.dataset.id, comment: { text: body, at: Date.now() } }]); el.value = '';
  },
  inSave: (b) => {
    const p = pending(b); if (!p) return;
    forget(p.ids);
    store.write([{ col: 'tx', data: { type: 'spend', name: p.name, amount: p.amount, cat: categorize(p.name, s.me.learned), date: p.date, year: p.date.slice(0, 4), who: b.dataset.v, payer: s.uid, pay: p.pay, avoid: false, private: false, by: s.uid } }]);
    toast(`${p.name} ${c.won(p.amount)}, 저장했어요.`); render(true);
  },
  inEdit: (b) => { const p = pending(b); if (p) txSheet(null, 'spend', { ids: p.ids, data: { name: p.name, amount: p.amount || undefined, cat: categorize(p.name, s.me.learned), date: p.date, who: s.uid, payer: s.uid, pay: p.pay } }); },
  inDrop: (b) => { const p = pending(b); if (p) { forget(p.ids); render(true); } },
  inCancel: (b) => { const p = pending(b), t = p && v.cancelled(s, p); if (t) { forget(p.ids); store.write([{ col: 'tx', id: t.id, data: null }]); toast('취소된 결제를 지웠어요.'); } },
  tx: (b) => txSheet(find('tx', b.dataset.id)), addTx: (b) => txSheet(null, b.dataset.v), voice,
  plans: plansSheet, plan: (b) => planSheet(find('plans', b.dataset.id)), addPlan: (b) => planSheet(null, b.dataset.v),
  asset: (b) => assetSheet(find('assets', b.dataset.id)), addAsset: () => assetSheet(null),
  close: closeSheet, reopen: () => { store.write([{ col: 'closes', id: ui.month, data: null }]); shut(); toast('정산을 취소했어요.'); },
  album: albumSheet, archive, end: endSheet, restart: restartSheet, withdraw: withdrawSheet, askBack: (b) => store.askBack(!!b.dataset.v), undoEnd: async () => { await store.undoEnd(); toast('다시 이어서 써요.'); }, shut, moveIn: () => moveSheet(),
  del: (b) => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 누르면 지워요'; return; }
    onDelete(); shut(); toast('지웠어요. 30일 안에 휴지통에서 되살릴 수 있어요.');
  },
  invite: async () => {
    const link = `${location.origin}/#${await store.invite()}`, h = Math.max(1, Math.round((s.invite ? s.invite.expires - Date.now() : 864e5) / 36e5));
    openSheet('상대방 초대', `<p>링크를 보내면 상대방이 신청할 수 있어요. 들어오기 전에 내가 한 번 더 확인해요.</p><p class="ask"><b>초대 링크</b><br>${h}시간 뒤에 닫혀요. 상대방에게만 보내주세요.</p><button type="button" class="btn sub" data-act="uninvite">링크 취소하기</button>`, () => share('두주머니 가계부에 초대할게요.', link), '초대 링크 보내기');
  },
  uninvite: async () => { await store.cancelInvite(); shut(); toast('초대를 취소했어요. 보낸 링크는 이제 쓸 수 없어요.'); },
  knock, approve: async (b) => { await store.approve(b.dataset.id); shut(); toast('승인했어요. 곧 들어와요.'); },
  refuse: async () => { await store.cancelInvite(); shut(); toast('거절했어요. 보낸 링크도 이제 쓸 수 없어요.'); },
  stopWait: () => { store.stopWait(); render(true); },
  restore: async (b) => { await store.restore(s.trash.find((x) => x.id === b.dataset.id), ui.today); toast('되살렸어요.'); },
  code: () => openSheet('복구 코드', `${v.codeBox(s.recovery)}<p>새 휴대폰이나 다른 브라우저에서 기록을 열 때 써요. 다른 사람에게 보여주지 마세요.</p>`, null, null),
  stay: () => { ui.stay = true; render(true); }, copyLink: async () => { await navigator.clipboard.writeText(ui.code || ui.rescue); toast('복사했어요. 홈 화면에 추가한 앱에서 붙여넣으세요.'); },
  copyHere: async () => { await navigator.clipboard.writeText(location.href); toast('복사했어요. Safari나 Chrome 주소창에 붙여넣으세요.'); },
  copyCode: async () => { await navigator.clipboard.writeText(v.showCode(s.recovery)); toast('복사했어요. 안전한 곳에 붙여넣어 두세요.'); },
  rescue: () => openSheet('상대방 기록 열어주기', '<p>상대방이 복구 코드를 잃어버렸을 때, 함께 쓴 기록을 다시 열 수 있는 링크를 보내요.</p><p class="ask"><b>상대방에게만 보내주세요.</b> 이 링크에는 우리 기록의 열쇠가 들어 있어요. 상대방 계정으로 로그인해야 열려요.</p>', () => share('두주머니 기록을 여는 링크예요.', `${location.origin}/#open-${store.rescueKey()}`), '링크 보내기'),
  pin: pinSheet, newPin, dropPin: () => { dropPin(); shut(); toast('앱 잠금을 껐어요.'); render(true); }, digit: (b) => digit(b.dataset.v), shutPad: () => { lockBox.close(); render(true); },
  forgotPin: async (b) => {
    if (!ui.demo && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '로그아웃해야 풀려요. 다시 열 때 복구 코드가 필요해요. 계속하려면 한 번 더 누르세요'; return; }
    if (!ui.demo && !navigator.onLine) throw new Error('offline');
    dropPin(); if (ui.demo) { open4 = true; lockBox.close(); open4 = false; return render(true); }
    await store.signOut();
  },
  signIn: () => store.signIn(), signOut: () => {
    if (s.phase !== 'ready') return store.signOut();
    openSheet('로그아웃', `<p>이 기기에 있는 기록과 열쇠를 지워요. <b>다시 로그인하면 복구 코드를 넣어야 기록이 열려요.</b></p>${v.codeBox(s.recovery)}${check('ok', '복구 코드를 저장했어요', '', false)}`, async (d) => { if (d.ok !== 'on') return { at: 'ok', msg: '저장했는지 확인해주세요.' }; dropPin(); await store.signOut(); }, '로그아웃하기');
  }, reload: () => location.reload(),
  demo: () => { ui.demo = true; ui.joining = false; ui.month = c.monthOf(today()); s = null; history.replaceState(null, '', '#home'); render(true); scrollTo(0, 0); },
  swap: () => store.swap(), reset: () => { store.reset(); toast('예시 데이터를 되돌렸어요.'); },
};
// 다 적은 뒤에야 안 된다고 하지 않게, 적는 창을 열 때 먼저 알린다.
const WRITES = new Set(['add', 'addMany', 'addTx', 'addEvent', 'addFirst', 'addPlan', 'addInst', 'carry', 'addAsset', 'addPocket', 'editPocket', 'dropPut', 'photos', 'limits', 'album']);
document.addEventListener('click', async (e) => {
  if (e.target === sheet) return shut();
  const b = e.target.closest('[data-act]'); if (!b) return;
  try { if (s?.couple?.ended && WRITES.has(b.dataset.act)) throw new Error('frozen'); await acts[b.dataset.act](b); } catch (err) { console.error(err); fail(err); }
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
      const inv = readInvite(d.link);
      if (!d.name.trim()) return showError(f, { at: 'name', msg: '이름을 적어주세요.' });
      if (ui.joining && !inv) return showError(f, { at: 'link', msg: '받은 초대 링크를 그대로 붙여넣어주세요.' });
      if (d.age !== 'on') return showError(f, { at: 'age', msg: '만 14세부터 쓸 수 있어요.' });
      ui.entered = true;
      await (inv ? store.request(inv, d.name.trim()) : store.create(d.name.trim(), d.type));
      clearLink(); history.replaceState(null, '', '#home'); document.activeElement?.blur?.(); render(true); scrollTo(0, 0);
      return;
    }
    if (f.dataset.form === 'saved') { if (d.ok !== 'on') return showError(f, { at: 'ok', msg: '저장했는지 확인해주세요.' }); store.savedCode(); navigator.storage?.persist?.(); render(true); scrollTo(0, 0); return; }
    if (f.dataset.form === 'unlock') return await store.unlock(d.code);
    if (f.dataset.form === 'rescue') { const key = readRescue(d.link); if (!key) return showError(f, { at: 'link', msg: '상대방이 보낸 링크를 그대로 붙여넣어주세요.' }); await store.rescue(key); kept.set(''); return; }
    const r = await onSubmit(d);
    if (r?.msg) return showError(f, r);
    if (r === true) return;
    if (typeof r === 'function') return setTimeout(() => { r(); toast('저장했어요.'); });
    shut(); toast(r?.done ?? '저장했어요.', r?.btn); render(true);
  } catch (err) { console.error(err); fail(err); } finally { btn.disabled = false; }
});

// ---------- 시작 ----------
const emit = (next) => { s = { ...next }; render(); if (sheet.open && $('#cardout')) recard().catch(fail); if (s.phase !== 'ready' || s.saved === false || ui.demo) return;
  if (ui.code && !ui.entered) openedLink();
  const req = s.invite?.req; if (req && s.invite.code !== knocked && !sheet.open) knock();
  if (!req && $('#knock')) shut();
};
// 인터넷이 없어도 앱이 열리게 한다. 처음 온 날에는 이미 받은 파일을 직접 담아둔다.
async function offline() {
  if (!navigator.serviceWorker) return;
  try {
    const first = !navigator.serviceWorker.controller; await navigator.serviceWorker.register('sw.js');
    if (first) await (await caches.open('app')).addAll([...new Set(['/', '/__/firebase/init.json', ...performance.getEntriesByType('resource').map((e) => new URL(e.name)).filter((u) => u.origin === location.origin && !u.pathname.startsWith('/__/')).map((u) => u.pathname)])]);
  } catch (e) { console.warn('오프라인 준비 실패', e); }
}
async function boot() {
  const host = location.hostname, hosted = /\.(web\.app|firebaseapp\.com)$/.test(host);
  // 로그인이 막히지 않도록 인증 주소와 같은 firebaseapp.com으로 모은다.
  if (host.endsWith('.web.app') && !host.includes('--')) return location.replace(`https://${host.replace('.web.app', '.firebaseapp.com')}/${location.hash}`);
  view.innerHTML = v.wait('불러오는 중이에요');
  let config = null;
  try { const r = await fetch('/__/firebase/init.json'); if (r.ok) config = await r.json(); } catch { /* Firebase 밖에서 연 경우 */ }
  // 실제 주소에서 설정을 못 읽었을 때 예시 화면을 보여주면 진짜 기록을 잃을 수 있다.
  if (!config?.apiKey && hosted) { view.innerHTML = v.wait('서버에 연결하지 못했어요. 인터넷을 확인해주세요.', true); return; }
  const app = config?.apiKey && inApp(navigator.userAgent);
  if (app) { view.innerHTML = v.outside(app, location.href); return; }
  // 링크 속 열쇠가 주소창과 방문 기록에 남지 않게 지운다.
  if (readInvite(location.hash) || readRescue(location.hash)) { kept.set(location.href); history.replaceState(null, '', '#home'); }
  const link = kept.get(); if (readInvite(link)) { ui.code = link; ui.joining = true; } else if (readRescue(link)) ui.rescue = link;
  if (config?.apiKey) {
    ui.real = true;
    const { firebaseStore } = await import('./store-firebase.js');
    store = firebaseStore(config, (n) => ui.demo || emit(n), fail);
    if (!config.emulators) offline();
  } else render(true);
}
boot().catch((e) => { console.error(e); view.innerHTML = v.wait('화면을 불러오지 못했어요.', true); });
