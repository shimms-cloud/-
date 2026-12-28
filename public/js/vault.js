// 기록을 기기에서 잠그고 여는 곳. 서버에는 잠긴 바이트만 간다.
const te = new TextEncoder(), td = new TextDecoder();
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (n = 10) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => CODE[b % 32]).join('');
const b64 = (u) => btoa(String.fromCharCode(...u)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const unb64 = (t) => Uint8Array.from(atob(t.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
export const newKey = () => b64(crypto.getRandomValues(new Uint8Array(32)));

const ready = new Map();
const load = (raw) => ready.get(raw) ?? ready.set(raw, crypto.subtle.importKey('raw', unb64(raw), 'AES-GCM', false, ['encrypt', 'decrypt'])).get(raw);
// at은 문서 주소. 서버가 잠긴 값을 다른 문서로 옮겨 놓으면 열리지 않는다.
export async function sealBytes(raw, at, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(at) }, await load(raw), bytes);
  const out = new Uint8Array(12 + box.byteLength); out.set(iv); out.set(new Uint8Array(box), 12);
  return out;
}
export const openBytes = async (raw, at, box) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12), additionalData: te.encode(at) }, await load(raw), box.slice(12)));
export const seal = (raw, at, x) => sealBytes(raw, at, te.encode(JSON.stringify(x)));
export const open = async (raw, at, box) => JSON.parse(td.decode(await openBytes(raw, at, box)));

// 복구 코드는 무작위 20자(100비트)라 느린 비밀번호 함수가 필요 없다.
export const newRecovery = () => newCode(20);
export const cleanCode = (t) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const showCode = (r) => r.match(/.{4}/g).join(' ');
export async function recoveryKey(code, uid) {
  const k = await crypto.subtle.importKey('raw', te.encode(cleanCode(code)), 'HKDF', false, ['deriveBits']);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: te.encode(uid), info: te.encode('two-pockets recovery') }, k, 256)));
}

// 초대 링크: 코드는 서버가 알고, 열쇠는 # 뒤에만 있어 서버로 가지 않는다.
export const readInvite = (t) => { const m = String(t ?? '').match(/join-([A-HJ-NP-Z2-9]{10})-([\w-]{43})(?![\w-])/); return m && { code: m[1], key: m[2] }; };
export const readRescue = (t) => String(t ?? '').match(/open-([\w-]{43})(?![\w-])/)?.[1] ?? null;

// 상대방이 보낸 값은 믿지 않는다. 형식이 다르면 버린다. 화면은 여기를 지난 값만 쓴다.
const str = (x, n = 200) => (typeof x === 'string' ? x.slice(0, n) : '');
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const base = (x) => ({ id: x.id, private: x.private === true, by: str(x.by), who: str(x.who), ...(x.gone && { gone: x.gone }) });
const TIDY = {
  tx: (x) => ['spend', 'irregular', 'photo', 'restored'].includes(x.type) && num(x.amount) && DAY.test(x.date) && {
    type: x.type, name: str(x.name), amount: x.amount, date: x.date, year: x.date.slice(0, 4), cat: str(x.cat), payer: str(x.payer), pay: str(x.pay), avoid: x.avoid === true,
    ...(x.note && { note: str(x.note) }), ...(x.photo && { photo: str(x.photo) }), ...(x.slot && { slot: str(x.slot) }), react: x.react ?? {}, comments: x.comments ?? [] },
  plans: (x) => ['income', 'saving', 'fixed', 'budget'].includes(x.kind) && num(x.amount) && MONTH.test(x.start) && (x.end == null || MONTH.test(x.end)) && {
    kind: x.kind, name: str(x.name), amount: x.amount, payer: str(x.payer), start: x.start, end: x.end ?? null, day: Number.isInteger(x.day) && x.day > 0 && x.day < 32 ? x.day : null, ...(x.carry === true && { carry: true }), ...(Number.isInteger(x.n) && x.n > 1 && x.n <= 60 && MONTH.test(x.from) && { n: x.n, from: x.from }) },
  assets: (x) => x.values && Object.entries(x.values).every(([m, v]) => MONTH.test(m) && num(v)) && { name: str(x.name), cat: str(x.cat), values: x.values },
  pockets: (x) => DAY.test(x.date) && (x.into ? num(x.amount) && { into: str(x.into), amount: x.amount, date: x.date } : num(x.goal) && x.goal > 0 && { name: str(x.name), goal: x.goal, date: x.date }),
  events: (x) => DAY.test(x.date) && { title: str(x.title), date: x.date, time: /^\d\d:\d\d$/.test(x.time) ? x.time : '', ...(['year', 'first'].includes(x.every) && { every: x.every }) },
};
export function tidy(kind, x) { const y = TIDY[kind](x); return y ? { ...y, ...base(x) } : null; }
// 반응과 댓글은 사람마다 따로 잠겨 있다. 누가 썼는지는 서버 규칙이 지킨 칸 이름으로만 안다.
export function talkOf(list) {
  const react = {}, comments = [];
  for (const [w, t] of list) { react[w] = str(t?.r, 20); for (const x of Array.isArray(t?.c) ? t.c : []) if (num(x?.at)) comments.push({ by: w, text: str(x.text), at: x.at }); }
  return { react, comments: comments.sort((a, b) => a.at - b.at) };
}
