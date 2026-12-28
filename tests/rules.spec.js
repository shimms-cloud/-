import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from '@firebase/rules-unit-testing';
import { doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, arrayUnion, increment, deleteField, serverTimestamp, Bytes, Timestamp } from 'firebase/firestore';

let env;
const as = (u) => (u ? env.authenticatedContext(u, { email: `${u}@x.com` }) : env.unauthenticatedContext()).firestore();
const E = (n = 9) => Bytes.fromUint8Array(new Uint8Array(n));
const T = (o) => ({ month: '2026-12', who: 'a', by: 'a', private: false, enc: E(), ...o });
const later = (d) => Timestamp.fromMillis(Date.now() + d * 864e5);
const found = (u, id) => {
  const db = as(u), b = writeBatch(db);
  b.set(doc(db, 'couples', id), { members: [u], names: { [u]: u }, ratio: 50, limits: E() });
  b.set(doc(db, 'users', u), { coupleId: id }, { merge: true });
  b.set(doc(db, 'app/count'), { n: increment(1), last: id }, { merge: true });
  return b.commit();
};
const invite = (u, code, d = 1) => setDoc(doc(as(u), 'invites', code), { coupleId: 'c', expires: later(d) });
const inviteTo = (u, code, id) => setDoc(doc(as(u), 'invites', code), { coupleId: id, expires: later(1) });
const ask = (u, code, o = {}) => updateDoc(doc(as(u), 'invites', code), { req: { uid: u, name: u, email: `${u}@x.com`, ...o } });
const accept = (host, u, code) => updateDoc(doc(as(host), 'invites', code), { ok: u });
const allow = async (host, u, code) => { await ask(u, code); await accept(host, u, code); };
const join = (u, code, id = 'c', me = { coupleId: id }) => {
  const db = as(u), b = writeBatch(db);
  b.update(doc(db, 'couples', id), { members: arrayUnion(u), [`names.${u}`]: u, joinCode: code });
  if (me) b.set(doc(db, 'users', u), me, { merge: true });
  return b.commit();
};
// 사진은 가계부에 적힌 사진 수와 함께 바뀐다.
const pic = (u, k, data, cid = 'c', n = data ? 1 : -1) => { const db = as(u), b = writeBatch(db), r = doc(db, 'couples', cid, 'photos', k); if (data) b.set(r, data); else b.delete(r); b.update(doc(db, 'couples', cid), { pics: increment(n), last: k }); return b.commit(); };
const sweep = (u, id) => {
  const db = as(u), b = writeBatch(db);
  b.delete(doc(db, 'couples', id));
  b.set(doc(db, 'app/count'), { n: increment(-1), last: id }, { merge: true });
  b.set(doc(db, 'users', u), { old: deleteField() }, { merge: true });
  return b.commit();
};
const raw = async (f) => { let r; await env.withSecurityRulesDisabled(async (c) => { r = await f(c.firestore()); }); return r; };
const count = async () => (await raw((db) => getDoc(doc(db, 'app/count')))).data().n;

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-two-pockets', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }); });
after(() => env.cleanup());
beforeEach(async () => { await env.clearFirestore(); await found('a', 'c'); await invite('a', 'ABCDEFGHJK'); await allow('a', 'b', 'ABCDEFGHJK'); await join('b', 'ABCDEFGHJK'); });

test('여러 커플이 따로 쓰고, 서로의 것은 못 본다', async () => {
  await ok(found('x', 'd')); await ok(inviteTo('x', 'DDDDDDDDDD', 'd')); await no(join('y', 'DDDDDDDDDD', 'd')); await allow('x', 'y', 'DDDDDDDDDD'); await ok(join('y', 'DDDDDDDDDD', 'd'));
  await ok(setDoc(doc(as('y'), 'couples/d/tx/1'), T({ by: 'y', who: 'y' })));
  for (const [u, id] of [['a', 'd'], ['b', 'd'], ['x', 'c'], ['y', 'c']]) {
    await no(getDoc(doc(as(u), 'couples', id))); await no(getDoc(doc(as(u), 'couples', id, 'tx/1')));
    await no(getDocs(query(collection(as(u), 'couples', id, 'tx'), where('private', '==', false))));
    await no(setDoc(doc(as(u), 'couples', id, 'tx/2'), T({ by: u }))); await no(updateDoc(doc(as(u), 'couples', id), { ratio: 10 }));
  }
  await no(getDocs(collection(as('x'), 'couples')));
});
test('한 계정은 가계부 하나만 만들고, 소속을 몰래 바꾸지 못한다', async () => {
  await no(found('a', 'z')); await ok(found('x', 'd')); await no(found('x', 'e'));
  const me = (u, d) => setDoc(doc(as(u), 'users', u), d, { merge: true });
  await no(me('x', { coupleId: 'c' })); await no(me('x', { coupleId: deleteField() })); await no(setDoc(doc(as('x'), 'users/x'), {})); await no(deleteDoc(doc(as('x'), 'users/x')));
  await no(me('x', { old: 'c' })); await no(me('n', { coupleId: 'c' })); await ok(me('x', { learned: { 카페: '식비' } }));
  // 소속을 적지 않고 구성원으로만 끼어들 수 없다.
  await inviteTo('x', 'DDDDDDDDDD', 'd'); await allow('x', 'n', 'DDDDDDDDDD'); await no(join('n', 'DDDDDDDDDD', 'd', null));
});
test('가계부 수는 속일 수 없고, 상한을 넘으면 더 만들지 못한다', async () => {
  assert.equal(await count(), 1);
  const n = (u, d) => setDoc(doc(as(u), 'app/count'), d);
  await no(n('a', { n: 0, last: 'c' })); await no(n('a', { n: 2, last: 'c' })); await no(n('a', { n: 2, last: 'none' })); await no(n(null, { n: 2, last: 'c' })); await no(deleteDoc(doc(as('a'), 'app/count')));
  const db = as('x'), b = writeBatch(db); b.set(doc(db, 'couples/d'), { members: ['x'], names: { x: 'x' }, ratio: 50, limits: E() }); b.set(doc(db, 'users/x'), { coupleId: 'd' }); await no(b.commit());
  await raw((d) => setDoc(doc(d, 'app/count'), { n: 49, last: 'c' })); await ok(found('x', 'd')); await no(found('y', 'e')); assert.equal(await count(), 50);
});
test('둘이 따로 만들었으면 한쪽이 옮겨 오고, 혼자 쓰던 것은 지운다', async () => {
  await found('x', 'd'); await found('y', 'e'); await inviteTo('x', 'DDDDDDDDDD', 'd'); await inviteTo('y', 'EEEEEEEEEE', 'e'); await allow('x', 'y', 'DDDDDDDDDD'); await allow('y', 'n', 'EEEEEEEEEE');
  await no(join('y', 'DDDDDDDDDD', 'd')); // 옮긴 표시(old) 없이는 안 된다
  await no(sweep('y', 'e')); // 아직 쓰는 가계부는 못 지운다
  await ok(pic('y', 'p', { data: E(), private: false, by: 'y', who: 'joint' }, 'e'));
  await ok(join('y', 'DDDDDDDDDD', 'd', { coupleId: 'd', old: 'e' }));
  await no(join('n', 'EEEEEEEEEE', 'e')); // 떠난 사람의 빈집에는 못 들어간다
  await no(setDoc(doc(as('y'), 'users/y'), { old: deleteField() }, { merge: true })); // 지우기 전에는 표시를 못 뗀다
  await ok(getDocs(query(collection(as('y'), 'couples/e/photos'), where('private', '==', false)))); await no(getDocs(collection(as('x'), 'couples/e/photos')));
  await no(sweep('x', 'e')); await ok(sweep('y', 'e')); assert.equal(await count(), 2);
  await ok(getDoc(doc(as('y'), 'couples/d')));
});
test('둘이 된 가계부는 혼자 지우거나 떠날 수 없다', async () => {
  await no(sweep('a', 'c')); await found('x', 'd'); await inviteTo('x', 'DDDDDDDDDD', 'd'); await allow('x', 'a', 'DDDDDDDDDD');
  await no(join('a', 'DDDDDDDDDD', 'd', { coupleId: 'd', old: 'c' }));
});
test('이상한 값으로 가계부를 만들 수 없다', async () => {
  const make = (o) => { const db = as('x'), b = writeBatch(db); b.set(doc(db, 'couples/d'), { members: ['x'], names: { x: 'x' }, ratio: 50, limits: E(), ...o }); b.set(doc(db, 'users/x'), { coupleId: 'd' }); b.set(doc(db, 'app/count'), { n: increment(1), last: 'd' }, { merge: true }); return b.commit(); };
  await no(make({ members: ['x', 'a'] })); await no(make({ names: { x: 'x'.repeat(41) } })); await no(make({ names: { a: 'a' } })); await no(make({ extra: 1 })); await no(make({ ratio: 500 })); await no(make({ limits: { 식비: 1 } })); await ok(make({ type: 'married' }));
  await no(setDoc(doc(as('a'), 'couples/c/tx/1'), T({ enc: E(8001) })));
});
test('승인받은 세 번째 사람도 못 들어온다', async () => { await invite('a', 'TTTTTTTTTT'); await allow('a', 'x', 'TTTTTTTTTT'); await no(join('x', 'TTTTTTTTTT')); });
test('초대: 승인 없이는 못 들어오고, 신청과 승인을 속일 수 없다', async () => {
  await env.clearFirestore(); await found('a', 'c'); const K = 'ABCDEFGHJK', at = (u) => doc(as(u), 'invites', K);
  await no(invite('a', 'LLLLLLLLLL', 2)); await ok(invite('a', K)); await no(join('b', K));
  await no(ask('b', K, { uid: 'x' })); await no(ask('b', K, { email: 'x@x.com' })); await no(ask('b', K, { extra: 1 })); await no(updateDoc(at('b'), { ok: 'b' })); await no(accept('a', 'b', K));
  await ok(ask('b', K)); await no(ask('x', K)); await no(accept('b', 'b', K)); await no(accept('a', 'x', K)); await no(join('b', K));
  await ok(accept('a', 'b', K)); await no(ask('b', K, { name: '바꿈' })); await no(join('x', K)); await no(deleteDoc(at('b')));
  await ok(join('b', K)); await ok(deleteDoc(at('a')));
});
test('취소한 초대로는 신청할 수 없다', async () => { await invite('a', 'CCCCCCCCCC'); await ok(deleteDoc(doc(as('a'), 'invites/CCCCCCCCCC'))); await no(ask('x', 'CCCCCCCCCC')); });
test('코드가 틀리거나 만료되면 못 들어온다', async () => {
  await env.clearFirestore(); await found('a', 'c');
  await no(join('b', 'NOPENOPENO'));
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'invites/OLDOLDOLDO'), { coupleId: 'c', expires: later(-1) }));
  await no(ask('b', 'OLDOLDOLDO')); await no(join('b', 'OLDOLDOLDO'));
  await no(invite('x', 'XXXXXXXXXX'));
});
test('외부인과 비로그인은 아무것도 못 본다', async () => {
  await ok(setDoc(doc(as('a'), 'couples/c/tx/1'), T()));
  for (const u of ['x', null]) {
    await no(getDoc(doc(as(u), 'couples/c')));
    await no(getDoc(doc(as(u), 'couples/c/tx/1')));
    await no(setDoc(doc(as(u), 'couples/c/tx/2'), T()));
  }
});
test('나만 보기는 상대가 읽기·조회·수정·삭제 못 한다', async () => {
  await ok(setDoc(doc(as('a'), 'couples/c/tx/s'), T({ private: true })));
  await ok(setDoc(doc(as('a'), 'couples/c/tx/p'), T()));
  const col = collection(as('b'), 'couples/c/tx');
  await no(getDoc(doc(col, 's')));
  await no(getDocs(col));
  await no(getDocs(query(col, where('private', '==', true), where('by', '==', 'a'))));
  await no(updateDoc(doc(col, 's'), { private: false }));
  await no(deleteDoc(doc(col, 's')));
  await ok(getDoc(doc(as('a'), 'couples/c/tx/s')));
});
test('앱이 쓰는 두 조회는 허용된다', async () => {
  for (const u of ['a', 'b']) {
    const col = collection(as(u), 'couples/c/tx');
    await ok(getDocs(query(col, where('private', '==', false), where('month', '==', '2026-12'))));
    await ok(getDocs(query(col, where('private', '==', true), where('by', '==', u), where('month', '==', '2026-12'))));
  }
});
test('공동 항목이나 상대 항목은 숨길 수 없다', async () => {
  await no(setDoc(doc(as('a'), 'couples/c/tx/1'), T({ private: true, who: 'joint' })));
  await no(setDoc(doc(as('a'), 'couples/c/tx/1'), T({ private: true, who: 'b' })));
  await no(setDoc(doc(as('b'), 'couples/c/tx/1'), T({ private: true })));
});
test('공개 항목은 서로 고칠 수 있고, 본인 것은 숨김으로 바꿀 수 있다', async () => {
  await ok(setDoc(doc(as('b'), 'couples/c/assets/1'), T({ by: 'b' })));
  await ok(setDoc(doc(as('a'), 'couples/c/assets/1'), T({ private: true })));
  await no(getDoc(doc(as('b'), 'couples/c/assets/1')));
});
test('개인 문서는 본인만', async () => {
  await ok(setDoc(doc(as('a'), 'users/a'), { coupleId: 'c' }));
  await no(getDoc(doc(as('b'), 'users/a')));
});
test('이름·비율은 바꾸되 구성원은 못 바꾼다', async () => {
  await ok(updateDoc(doc(as('b'), 'couples/c'), { ratio: 60 }));
  await no(updateDoc(doc(as('b'), 'couples/c'), { ratio: 160 }));
  await no(updateDoc(doc(as('b'), 'couples/c'), { members: ['b'] }));
});
test('휴지통: 30일 전에는 완전히 못 지우고, 시각을 속일 수 없다', async () => {
  const at = (u, k = 'tx') => doc(as(u), 'couples/c', k, '1');
  for (const [k, data] of [['tx', T()], ['photos', { data: E(), private: false, by: 'a', who: 'joint' }]]) {
    await ok(k === 'tx' ? setDoc(at('a', k), data) : pic('a', '1', data)); await no(deleteDoc(at('b', k)));
    await no(updateDoc(at('b', k), { gone: later(-31) })); await ok(updateDoc(at('b', k), { gone: serverTimestamp() })); await no(deleteDoc(at('b', k)));
    await ok(updateDoc(at('a', k), { gone: deleteField() }));
    await raw((d) => updateDoc(doc(d, 'couples/c', k, '1'), { gone: later(-31) })); await no(deleteDoc(at('x', k))); await ok(deleteDoc(at('b', k)));
  }
});
test('잠기지 않은 값이나 모르는 칸은 저장할 수 없다', async () => {
  const at = (u) => doc(as(u), 'couples/c/tx/1');
  await no(setDoc(at('a'), T({ enc: '저녁' }))); await no(setDoc(at('a'), T({ amount: 1 }))); await no(setDoc(at('a'), T({ by: 'b' })));
  await no(setDoc(doc(as('a'), 'couples/c/closes/2026-12'), { ratio: 50 })); await ok(setDoc(doc(as('a'), 'couples/c/closes/2026-12'), { enc: E() })); await no(getDoc(doc(as('x'), 'couples/c/closes/2026-12')));
});
test('일정도 나만 보기가 지켜지고, 댓글은 공개 기록에만 달린다', async () => {
  await ok(setDoc(doc(as('a'), 'couples/c/events/1'), T({ private: true })));
  await no(getDoc(doc(as('b'), 'couples/c/events/1')));
  await ok(setDoc(doc(as('a'), 'couples/c/tx/1'), T()));
  await ok(updateDoc(doc(as('b'), 'couples/c/tx/1'), { 'talk.b': E() }));
  // 남의 이름으로 쓰거나, 남의 말을 고치거나 지울 수 없다.
  await no(updateDoc(doc(as('a'), 'couples/c/tx/1'), { 'talk.b': E(3) })); await no(updateDoc(doc(as('a'), 'couples/c/tx/1'), { talk: {} })); await no(setDoc(doc(as('a'), 'couples/c/tx/1'), T()));
  await no(setDoc(doc(as('a'), 'couples/c/tx/2'), T({ talk: { b: E() } }))); await no(updateDoc(doc(as('x'), 'couples/c/tx/1'), { 'talk.x': E() }));
  await ok(setDoc(doc(as('a'), 'couples/c/tx/1'), T(), { merge: true }));
  await ok(updateDoc(doc(as('b'), 'couples/c'), { limits: E() }));
});
test('채팅은 둘만 읽고, 남의 이름으로 쓰거나 고칠 수 없다', async () => {
  const m = (u, o = {}) => setDoc(doc(as(u), 'couples/c/chat/1'), { by: u, at: 1, enc: E(), ...o });
  await no(m('x')); await no(m('a', { by: 'b' })); await no(m('a', { enc: E(8001) })); await ok(m('a'));
  await no(getDocs(collection(as('x'), 'couples/c/chat'))); await ok(getDocs(collection(as('b'), 'couples/c/chat')));
  await no(updateDoc(doc(as('a'), 'couples/c/chat/1'), { enc: E(3) })); await no(deleteDoc(doc(as('b'), 'couples/c/chat/1'))); await ok(deleteDoc(doc(as('a'), 'couples/c/chat/1')));
  await ok(updateDoc(doc(as('b'), 'couples/c'), { 'read.b': 5 }));
});
test('부부 앨범은 둘 다 원해야 바뀐다', async () => {
  const c = (u) => doc(as(u), 'couples/c');
  await no(updateDoc(c('a'), { type: 'married' })); await no(updateDoc(c('a'), { want: 'b' })); await no(updateDoc(c('a'), { color: 'pink' }));
  await ok(updateDoc(c('a'), { want: 'a' })); await no(updateDoc(c('a'), { type: 'married' })); await no(updateDoc(c('x'), { type: 'married' }));
  await ok(updateDoc(c('b'), { type: 'married', want: null })); await ok(updateDoc(c('a'), { type: 'couple', color: 'mint' })); await no(updateDoc(c('a'), { type: 'married' }));
});
test('사진: 없는 사진도 물어볼 수 있고, 숨긴 기록의 사진은 상대에게 안 보인다', async () => {
  const P = (n, o = {}) => ({ data: Bytes.fromUint8Array(new Uint8Array(n)), private: false, by: 'a', who: 'joint', ...o }), at = (u, id = 'p1') => doc(as(u), 'couples/c/photos', id);
  await ok(getDoc(at('b', '2026-12'))); await no(getDoc(at('x', '2026-12')));
  await no(pic('a', 'p1', P(200001))); await no(pic('a', 'p1', P(9, { data: 'x' }))); await no(pic('x', 'p1', P(9)));
  await ok(pic('a', 'p1', P(150000))); await ok(getDoc(at('b'))); await no(getDoc(at('x')));
  await ok(updateDoc(at('a'), { private: true, by: 'a', who: 'a' })); await no(getDoc(at('b'))); await no(deleteDoc(at('b'))); await ok(getDoc(at('a'))); await ok(deleteDoc(at('a')));
});
test('사진 수: 세지 않고는 못 올리고, 수를 속이거나 상한을 넘을 수 없다', async () => {
  const P = { data: E(), private: false, by: 'a', who: 'joint' }, c = (u) => doc(as(u), 'couples/c'), set = (u, k) => setDoc(doc(as(u), 'couples/c/photos', k), P), n = async () => (await raw((d) => getDoc(doc(d, 'couples/c')))).data().pics;
  await no(set('a', 'p1')); await no(pic('a', 'p1', P, 'c', 0)); await no(pic('a', 'p1', P, 'c', 2)); await ok(pic('a', 'p1', P)); await ok(set('b', 'p1')); await no(set('a', 'p2'));
  await no(updateDoc(c('a'), { pics: 0 })); await no(updateDoc(c('a'), { pics: increment(-1), last: 'p1' })); await no(updateDoc(c('a'), { pics: increment(-1), last: 'none' })); await no(pic('a', 'p1', P));
  // 한 번에 두 장을 올리고 한 장만 세거나, 지웠다 다시 올려 공짜로 늘릴 수 없다.
  const two = () => { const db = as('a'), b = writeBatch(db); for (const k of ['p3', 'p4']) b.set(doc(db, 'couples/c/photos', k), P); b.update(doc(db, 'couples/c'), { pics: increment(1), last: 'p3' }); return b.commit(); };
  await no(two()); await raw((d) => updateDoc(doc(d, 'couples/c/photos/p1'), { gone: later(-31) })); await ok(pic('b', 'p1', null)); assert.equal(await n(), 0); await no(set('a', 'p1'));
  await raw((d) => updateDoc(doc(d, 'couples/c'), { pics: 229 })); await ok(pic('a', 'p5', P)); await no(pic('a', 'p6', P));
});
test('모르는 컬렉션에는 못 쓴다', () => no(setDoc(doc(as('a'), 'couples/c/etc/1'), T())));
// ---------- 연결 끊기와 탈퇴 ----------
const C = (u) => doc(as(u), 'couples/c');
const end = (u, o = {}) => updateDoc(C(u), { ended: serverTimestamp(), endedBy: u, ...o });
const go = (u) => setDoc(doc(as(u), 'users', u), { coupleId: deleteField() }, { merge: true });
const erase = (u, id = 'c') => { const db = as(u), b = writeBatch(db); b.delete(doc(db, 'couples', id)); b.set(doc(db, 'app/count'), { n: increment(-1), last: id }, { merge: true }); b.set(doc(db, 'users', u), { coupleId: deleteField() }, { merge: true }); return b.commit(); };
test('연결을 끊으면 둘 다 보기만 되고, 남이 끊거나 시각을 속일 수 없다', async () => {
  await ok(setDoc(doc(as('a'), 'couples/c/tx/1'), T())); await ok(setDoc(doc(as('b'), 'couples/c/tx/h'), T({ by: 'b', who: 'b', private: true })));
  await no(end('x')); await no(end('a', { ended: later(-31) })); await no(end('a', { endedBy: 'b' })); await no(end('a', { left: ['b'] })); await no(end('a', { ratio: 10 }));
  await ok(end('a')); await no(end('b'));
  for (const u of ['a', 'b']) {
    await ok(getDoc(doc(as(u), 'couples/c/tx/1'))); await no(setDoc(doc(as(u), 'couples/c/tx/2'), T({ by: u, who: u }))); await no(updateDoc(doc(as(u), 'couples/c/tx/1'), { gone: serverTimestamp() })); await no(updateDoc(doc(as(u), 'couples/c/tx/1'), { [`talk.${u}`]: E() }));
    await no(setDoc(doc(as(u), 'couples/c/chat/1'), { by: u, at: 1, enc: E() })); await no(setDoc(doc(as(u), 'couples/c/closes/2026-12'), { enc: E() })); await no(setDoc(doc(as(u), 'couples/c/photos/1'), { data: E(), private: false, by: u, who: 'joint' }));
    await no(updateDoc(C(u), { ratio: 10 })); await no(deleteDoc(doc(as(u), 'couples/c/tx/1'))); await no(erase(u)); await no(go(u));
  }
  await no(getDoc(doc(as('a'), 'couples/c/tx/h')));
});
test('되돌리기는 한 명이 청하고 다른 한 명이 받아야 한다', async () => {
  const undo = (u) => updateDoc(C(u), { ended: deleteField(), endedBy: deleteField(), back: deleteField() });
  await end('a'); await no(undo('a')); await no(undo('b')); await no(updateDoc(C('a'), { back: 'b' })); await ok(updateDoc(C('a'), { back: 'a' })); await no(undo('a'));
  await ok(undo('b')); await ok(setDoc(doc(as('a'), 'couples/c/tx/1'), T()));
  await end('b'); await ok(updateDoc(C('b'), { back: 'b' })); await ok(updateDoc(C('b'), { left: ['b'] })); await no(undo('a'));
});
test('떠난 사람은 새로 시작할 수 있고, 둘 다 떠나야 바로 지운다', async () => {
  await ok(setDoc(doc(as('a'), 'couples/c/tx/1'), T())); await ok(setDoc(doc(as('a'), 'couples/c/tx/h'), T({ private: true }))); await ok(setDoc(doc(as('b'), 'couples/c/tx/k'), T({ by: 'b', who: 'b', private: true })));
  await no(deleteDoc(doc(as('a'), 'users/a'))); await ok(end('a', { left: ['a'] }));
  await ok(deleteDoc(doc(as('a'), 'couples/c/tx/h'))); await no(deleteDoc(doc(as('a'), 'couples/c/tx/1'))); await no(erase('a'));
  await ok(go('a')); await ok(found('a', 'z')); assert.equal(await count(), 2);
  await no(updateDoc(C('b'), { left: ['b'] })); await no(erase('b')); await ok(updateDoc(C('b'), { left: ['a', 'b'] }));
  const all = (u, k) => getDocs(query(collection(as(u), 'couples/c', k), where('private', '==', true)));
  await ok(all('b', 'tx')); await no(all('x', 'tx')); await ok(deleteDoc(doc(as('b'), 'couples/c/tx/1'))); await ok(erase('b')); assert.equal(await count(), 1);
  await ok(deleteDoc(doc(as('b'), 'users/b'))); await no(deleteDoc(doc(as('b'), 'users/a')));
});
test('30일이 지나면 남은 사람이 숨긴 기록까지 지우고, 상대방도 소속을 뗄 수 있다', async () => {
  await ok(setDoc(doc(as('a'), 'couples/c/tx/h'), T({ private: true }))); await ok(setDoc(doc(as('a'), 'couples/c/chat/1'), { by: 'a', at: 1, enc: E() })); await end('a');
  const all = () => getDocs(query(collection(as('b'), 'couples/c/tx'), where('private', '==', true)));
  await raw((d) => updateDoc(doc(d, 'couples/c'), { ended: later(-29) })); await no(all()); await no(erase('b'));
  await raw((d) => updateDoc(doc(d, 'couples/c'), { ended: later(-31) })); await ok(all()); await no(updateDoc(C('b'), { back: 'b' }));
  await ok(deleteDoc(doc(as('b'), 'couples/c/tx/h'))); await ok(deleteDoc(doc(as('b'), 'couples/c/chat/1'))); await ok(erase('b')); await ok(getDoc(C('a'))); await ok(go('a'));
});
