import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from '@firebase/rules-unit-testing';
import { doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, arrayUnion, Timestamp } from 'firebase/firestore';

let env;
const as = (u) => (u ? env.authenticatedContext(u) : env.unauthenticatedContext()).firestore();
const T = (o) => ({ type: 'spend', amount: 1, year: '2026', date: '2026-12-01', who: 'a', payer: 'a', by: 'a', private: false, ...o });
const later = (d) => Timestamp.fromMillis(Date.now() + d * 864e5);
const found = (u, id) => {
  const db = as(u), b = writeBatch(db);
  b.set(doc(db, 'couples', id), { members: [u], names: { [u]: u }, ratio: 50 });
  b.set(doc(db, 'app/owner'), { coupleId: id });
  return b.commit();
};
const invite = (u, code, d = 7) => setDoc(doc(as(u), 'invites', code), { coupleId: 'c', expires: later(d) });
const join = (u, code) => updateDoc(doc(as(u), 'couples/c'), { members: arrayUnion(u), [`names.${u}`]: u, joinCode: code });

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-two-pockets', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }); });
after(() => env.cleanup());
beforeEach(async () => { await env.clearFirestore(); await found('a', 'c'); await invite('a', 'ABCDEFGHJK'); await join('b', 'ABCDEFGHJK'); });

test('커플은 하나만 만들 수 있다', async () => {
  await no(found('x', 'other'));
  await no(setDoc(doc(as('x'), 'couples/other'), { members: ['x'], names: {}, ratio: 50 }));
});
test('잠금 문서를 바꾸거나 지울 수 없다', async () => {
  await no(deleteDoc(doc(as('a'), 'app/owner')));
  await no(setDoc(doc(as('a'), 'app/owner'), { coupleId: 'z' }));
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
test('모르는 컬렉션에는 못 쓴다', () => no(setDoc(doc(as('a'), 'couples/c/etc/1'), T())));
