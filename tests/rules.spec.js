import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from '@firebase/rules-unit-testing';
import { doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, arrayUnion, increment, deleteField, Bytes, Timestamp } from 'firebase/firestore';

let env;
const as = (u) => (u ? env.authenticatedContext(u) : env.unauthenticatedContext()).firestore();
const T = (o) => ({ type: 'spend', amount: 1, year: '2026', date: '2026-12-01', who: 'a', payer: 'a', by: 'a', private: false, ...o });
const later = (d) => Timestamp.fromMillis(Date.now() + d * 864e5);
const found = (u, id) => {
  const db = as(u), b = writeBatch(db);
  b.set(doc(db, 'couples', id), { members: [u], names: { [u]: u }, ratio: 50 });
  b.set(doc(db, 'users', u), { coupleId: id }, { merge: true });
  b.set(doc(db, 'app/count'), { n: increment(1), last: id }, { merge: true });
  return b.commit();
};
const invite = (u, code, d = 7) => setDoc(doc(as(u), 'invites', code), { coupleId: 'c', expires: later(d) });
const inviteTo = (u, code, id) => setDoc(doc(as(u), 'invites', code), { coupleId: id, expires: later(7) });
const join = (u, code, id = 'c', me = { coupleId: id }) => {
  const db = as(u), b = writeBatch(db);
  b.update(doc(db, 'couples', id), { members: arrayUnion(u), [`names.${u}`]: u, joinCode: code });
  if (me) b.set(doc(db, 'users', u), me, { merge: true });
  return b.commit();
};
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
beforeEach(async () => { await env.clearFirestore(); await found('a', 'c'); await invite('a', 'ABCDEFGHJK'); await join('b', 'ABCDEFGHJK'); });

test('여러 커플이 따로 쓰고, 서로의 것은 못 본다', async () => {
  await ok(found('x', 'd')); await ok(inviteTo('x', 'DDDDDDDDDD', 'd')); await ok(join('y', 'DDDDDDDDDD', 'd'));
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
  await inviteTo('x', 'DDDDDDDDDD', 'd'); await no(join('n', 'DDDDDDDDDD', 'd', null)); await no(join('a', 'DDDDDDDDDD', 'd', null));
});
test('가계부 수는 속일 수 없고, 상한을 넘으면 더 만들지 못한다', async () => {
  assert.equal(await count(), 1);
  const n = (u, d) => setDoc(doc(as(u), 'app/count'), d);
  await no(n('a', { n: 0, last: 'c' })); await no(n('a', { n: 2, last: 'c' })); await no(n('a', { n: 2, last: 'none' })); await no(n(null, { n: 2, last: 'c' })); await no(deleteDoc(doc(as('a'), 'app/count')));
  const db = as('x'), b = writeBatch(db); b.set(doc(db, 'couples/d'), { members: ['x'], names: { x: 'x' }, ratio: 50 }); b.set(doc(db, 'users/x'), { coupleId: 'd' }); await no(b.commit());
  await raw((d) => setDoc(doc(d, 'app/count'), { n: 49, last: 'c' })); await ok(found('x', 'd')); await no(found('y', 'e')); assert.equal(await count(), 50);
});
test('둘이 따로 만들었으면 한쪽이 옮겨 오고, 혼자 쓰던 것은 지운다', async () => {
  await found('x', 'd'); await found('y', 'e'); await inviteTo('x', 'DDDDDDDDDD', 'd'); await inviteTo('y', 'EEEEEEEEEE', 'e');
  await no(join('y', 'DDDDDDDDDD', 'd')); // 옮긴 표시(old) 없이는 안 된다
  await no(sweep('y', 'e')); // 아직 쓰는 가계부는 못 지운다
  await ok(setDoc(doc(as('y'), 'couples/e/photos/p'), { data: Bytes.fromUint8Array(new Uint8Array(3)), private: false, by: 'y', who: 'joint' }));
  await ok(join('y', 'DDDDDDDDDD', 'd', { coupleId: 'd', old: 'e' }));
  await no(join('n', 'EEEEEEEEEE', 'e')); // 떠난 사람의 빈집에는 못 들어간다
  await no(setDoc(doc(as('y'), 'users/y'), { old: deleteField() }, { merge: true })); // 지우기 전에는 표시를 못 뗀다
  await ok(getDocs(query(collection(as('y'), 'couples/e/photos'), where('private', '==', false)))); await no(getDocs(collection(as('x'), 'couples/e/photos')));
  await no(sweep('x', 'e')); await ok(sweep('y', 'e')); assert.equal(await count(), 2);
  await ok(getDoc(doc(as('y'), 'couples/d')));
});
test('둘이 된 가계부는 혼자 지우거나 떠날 수 없다', async () => {
  await no(sweep('a', 'c')); await found('x', 'd'); await inviteTo('x', 'DDDDDDDDDD', 'd');
  await no(join('a', 'DDDDDDDDDD', 'd', { coupleId: 'd', old: 'c' }));
});
test('이상한 값으로 가계부를 만들 수 없다', async () => {
  const make = (o) => { const db = as('x'), b = writeBatch(db); b.set(doc(db, 'couples/d'), { members: ['x'], names: { x: 'x' }, ratio: 50, ...o }); b.set(doc(db, 'users/x'), { coupleId: 'd' }); b.set(doc(db, 'app/count'), { n: increment(1), last: 'd' }, { merge: true }); return b.commit(); };
  await no(make({ members: ['x', 'a'] })); await no(make({ names: { x: 'x'.repeat(41) } })); await no(make({ names: { a: 'a' } })); await no(make({ extra: 1 })); await no(make({ ratio: 500 })); await ok(make({ type: 'married' }));
  await no(setDoc(doc(as('a'), 'couples/c/tx/1'), T({ name: 'x'.repeat(201) })));
});
test('초대 코드가 있어도 세 번째 사람은 못 들어온다', () => no(join('x', 'ABCDEFGHJK')));
test('코드가 틀리거나 만료되면 못 들어온다', async () => {
  await env.clearFirestore(); await found('a', 'c');
  await no(join('b', 'NOPENOPENO'));
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'invites/OLDOLDOLDO'), { coupleId: 'c', expires: later(-1) }));
  await no(join('b', 'OLDOLDOLDO'));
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
    await ok(getDocs(query(col, where('private', '==', false), where('year', '==', '2026'))));
    await ok(getDocs(query(col, where('private', '==', true), where('by', '==', u), where('year', '==', '2026'))));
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
test('결제 우편함: 주소를 알면 넣기만, 읽기는 주인만', async () => {
  const k = 'K'.repeat(40), item = (u) => doc(as(u), 'inbox', k, 'items', '1');
  await no(setDoc(item(null), { text: 'x' }));
  await ok(setDoc(doc(as('a'), 'inbox', k), { uid: 'a' }));
  await ok(setDoc(item(null), { text: '신한카드 승인 1,000원' }));
  await no(setDoc(doc(as(null), 'inbox', k, 'items', '2'), { text: 'x'.repeat(1001) }));
  await no(setDoc(doc(as(null), 'inbox', k, 'items', '2'), { text: 'x', uid: 'a' }));
  await no(setDoc(item(null), { text: '덮어쓰기' }));
  for (const u of ['b', 'x', null]) {
    await no(getDoc(item(u))); await no(deleteDoc(item(u)));
    await no(getDocs(collection(as(u), 'inbox', k, 'items'))); await no(getDoc(doc(as(u), 'inbox', k)));
  }
  await no(setDoc(doc(as('b'), 'inbox', k), { uid: 'b' }));
  await no(setDoc(doc(as('b'), 'inbox', 'short'), { uid: 'b' }));
  await ok(getDocs(collection(as('a'), 'inbox', k, 'items'))); await ok(deleteDoc(item('a')));
});
test('일정도 나만 보기가 지켜지고, 댓글은 공개 기록에만 달린다', async () => {
  await ok(setDoc(doc(as('a'), 'couples/c/events/1'), T({ private: true })));
  await no(getDoc(doc(as('b'), 'couples/c/events/1')));
  await ok(setDoc(doc(as('a'), 'couples/c/tx/1'), T()));
  await ok(updateDoc(doc(as('b'), 'couples/c/tx/1'), { comments: arrayUnion({ by: 'b', text: '맛있었다', at: 1 }), 'react.b': '좋아요' }));
  await no(updateDoc(doc(as('x'), 'couples/c/tx/1'), { comments: [] }));
  await ok(updateDoc(doc(as('b'), 'couples/c'), { limits: { 식비: 1 } }));
});
test('채팅은 둘만 읽고, 남의 이름으로 쓰거나 고칠 수 없다', async () => {
  const m = (u, o = {}) => setDoc(doc(as(u), 'couples/c/chat/1'), { by: u, at: 1, text: '안녕', ...o });
  await no(m('x')); await no(m('a', { by: 'b' })); await no(m('a', { text: 'x'.repeat(1001) })); await ok(m('a'));
  await no(getDocs(collection(as('x'), 'couples/c/chat'))); await ok(getDocs(collection(as('b'), 'couples/c/chat')));
  await no(updateDoc(doc(as('a'), 'couples/c/chat/1'), { text: '고침' })); await no(deleteDoc(doc(as('b'), 'couples/c/chat/1'))); await ok(deleteDoc(doc(as('a'), 'couples/c/chat/1')));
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
  await no(setDoc(at('a'), P(500001))); await no(setDoc(at('a'), P(9, { data: 'x' }))); await no(setDoc(at('x'), P(9)));
  await ok(setDoc(at('a'), P(400000))); await ok(getDoc(at('b'))); await no(getDoc(at('x')));
  await ok(updateDoc(at('a'), { private: true, by: 'a', who: 'a' })); await no(getDoc(at('b'))); await no(deleteDoc(at('b'))); await ok(getDoc(at('a')));
});
test('모르는 컬렉션에는 못 쓴다', () => no(setDoc(doc(as('a'), 'couples/c/etc/1'), T())));
