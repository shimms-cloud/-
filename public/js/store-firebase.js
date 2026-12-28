import * as fb from '../vendor/firebase.js';

const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => CODE[b % 32]).join('');

export function firebaseStore(config, emit, onError) {
  const app = fb.initializeApp(config);
  const auth = fb.getAuth(app);
  const db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  const local = location.hostname === 'localhost' && config.emulators;
  if (local) {
    fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  const s = { phase: 'loading', uid: null, couple: null, me: {}, tx: [], plans: [], assets: [], closes: {} };
  let subs = [], buckets = {}, years = new Set(), cid = null, shown = null, entering = false;
  const fail = (e) => { console.error(e); onError(e); };
  const cref = (...p) => fb.doc(db, 'couples', cid, ...p);

  function stop() {
    subs.forEach((f) => f());
    subs = []; buckets = {}; years = new Set(); cid = null;
    Object.assign(s, { couple: null, me: {}, tx: [], plans: [], assets: [], closes: {} });
  }

  // 규칙이 막은 항목이 섞이면 조회 전체가 거부되므로 공개/내 비공개를 따로 듣는다.
  function listen(kind, ...extra) {
    const base = fb.collection(db, 'couples', cid, kind);
    const parts = [[fb.where('private', '==', false)], [fb.where('private', '==', true), fb.where('by', '==', s.uid)]];
    for (const part of parts) {
      const key = Symbol(kind);
      subs.push(fb.onSnapshot(fb.query(base, ...part, ...extra), (snap) => {
        (buckets[kind] ??= new Map()).set(key, snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        s[kind] = [...new Map([...buckets[kind].values()].flat().map((x) => [x.id, x])).values()];
        emit(s);
      }, fail));
    }
  }
  function open(id) {
    cid = id;
    subs.push(fb.onSnapshot(cref(), (d) => {
      if (!d.exists()) return;
      s.couple = { ...d.data(), id }; s.phase = 'ready'; emit(s);
    }, fail));
    listen('plans'); listen('assets');
    subs.push(fb.onSnapshot(fb.collection(db, 'couples', id, 'closes'), (q) => {
      s.closes = Object.fromEntries(q.docs.map((d) => [d.id, d.data()])); emit(s);
    }, fail));
    if (shown) api.needYears(shown);
  }

  fb.getRedirectResult(auth).catch(fail);
  fb.onAuthStateChanged(auth, (user) => {
    stop();
    s.uid = user?.uid ?? null;
    s.phase = user ? 'loading' : 'signedOut';
    emit(s);
    if (!user) return;
    subs.push(fb.onSnapshot(fb.doc(db, 'users', user.uid), (d) => {
      s.me = d.data() ?? {};
      if (s.me.coupleId && !cid && !entering) open(s.me.coupleId);
      // 오프라인 캐시가 비어 있을 때 "처음 온 사람"으로 착각하지 않게 서버 응답만 믿는다.
      if (!s.me.coupleId && !d.metadata.fromCache) s.phase = 'noCouple';
      emit(s);
    }, fail));
  });

  // 가입은 서버가 받아준 뒤에 연다. 내 기기에만 먼저 반영된 값으로 구독하면 규칙이 거부한다.
  async function enter(batch, id) {
    entering = true;
    try { await batch.commit(); } finally { entering = false; }
    if (!cid) open(id);
  }

  const api = {
    demo: false,
    async signIn() {
      if (local) return fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(JSON.stringify({ sub: local, email: `${local}@example.com`, email_verified: true })));
      const p = new fb.GoogleAuthProvider();
      try { await fb.signInWithPopup(auth, p); } catch (e) {
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) await fb.signInWithRedirect(auth, p);
        else if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) throw e;
      }
    },
    // 공용 기기에 기록이 남지 않도록 로그아웃하면 저장된 사본도 지운다.
    async signOut() {
      if (!navigator.onLine) throw new Error('offline');
      await fb.waitForPendingWrites(db);
      stop();
      await fb.signOut(auth);
      await fb.terminate(db);
      await fb.clearIndexedDbPersistence(db).catch(() => {});
      location.reload();
    },
    async create(name) {
      const ref = fb.doc(fb.collection(db, 'couples')), b = fb.writeBatch(db);
      b.set(ref, { members: [s.uid], names: { [s.uid]: name }, ratio: 50 });
      b.set(fb.doc(db, 'app', 'owner'), { coupleId: ref.id });
      b.set(fb.doc(db, 'users', s.uid), { coupleId: ref.id }, { merge: true });
      await enter(b, ref.id);
    },
    async join(code, name) {
      const inv = await fb.getDocFromServer(fb.doc(db, 'invites', code));
      if (!inv.exists() || inv.data().expires.toMillis() < Date.now()) throw new Error('bad-code');
      const id = inv.data().coupleId, b = fb.writeBatch(db);
      b.update(fb.doc(db, 'couples', id), { members: fb.arrayUnion(s.uid), [`names.${s.uid}`]: name, joinCode: code });
      b.set(fb.doc(db, 'users', s.uid), { coupleId: id }, { merge: true });
      await enter(b, id);
    },
    async invite() {
      const code = newCode();
      await fb.setDoc(fb.doc(db, 'invites', code), { coupleId: cid, expires: fb.Timestamp.fromMillis(Date.now() + 7 * 864e5) });
      return code;
    },
    needYears(list) {
      shown = list;
      if (!cid) return;
      for (const y of list) if (!years.has(y)) { years.add(y); listen('tx', fb.where('year', '==', y)); }
    },
    // 오프라인에서는 서버 응답이 늦게 오므로 기다리지 않는다. 화면은 바로 바뀐다.
    write(ops) {
      const b = fb.writeBatch(db);
      for (const { col, id, data } of ops) {
        const ref = id ? cref(col, id) : fb.doc(fb.collection(db, 'couples', cid, col));
        if (data) b.set(ref, JSON.parse(JSON.stringify(data))); else b.delete(ref);
      }
      b.commit().catch(fail);
    },
    setCouple(patch) { fb.updateDoc(cref(), patch).catch(fail); },
    setMe(patch) { fb.setDoc(fb.doc(db, 'users', s.uid), patch, { merge: true }).catch(fail); },
  };
  return api;
}
