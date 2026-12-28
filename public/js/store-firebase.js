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

  const s = { phase: 'loading', uid: null, couple: null, me: {}, tx: [], plans: [], assets: [], events: [], inbox: [], chat: [], photos: {}, closes: {} };
  let subs = [], buckets = {}, years = new Set(), cid = null, shown = null, entering = false, box = null, boxStop = null, asked = new Set(), tick = 0, sweeping = false;
  const fail = (e) => { console.error(e); onError(e); };
  const cref = (...p) => fb.doc(db, 'couples', cid, ...p);

  function stop() {
    subs.forEach((f) => f());
    boxStop?.(); boxStop = null; box = null;
    subs = []; buckets = {}; years = new Set(); asked = new Set(); cid = null;
    Object.values(s.photos).forEach((u) => u && URL.revokeObjectURL(u));
    Object.assign(s, { couple: null, me: {}, tx: [], plans: [], assets: [], events: [], inbox: [], chat: [], photos: {}, closes: {} });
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
  function openBox(token) {
    boxStop?.(); box = token; s.inbox = [];
    boxStop = token ? fb.onSnapshot(fb.collection(db, 'inbox', token, 'items'), (q) => {
      s.inbox = q.docs.map((d) => ({ id: d.id, text: d.data().text })); emit(s);
    }, fail) : null;
  }
  function open(id) {
    cid = id;
    subs.push(fb.onSnapshot(cref(), (d) => {
      if (!d.exists()) return;
      s.couple = { ...d.data(), id }; s.phase = 'ready'; emit(s);
    }, fail));
    listen('plans'); listen('assets'); listen('events');
    subs.push(fb.onSnapshot(fb.collection(db, 'couples', id, 'closes'), (q) => {
      s.closes = Object.fromEntries(q.docs.map((d) => [d.id, d.data()])); emit(s);
    }, fail));
    subs.push(fb.onSnapshot(fb.query(fb.collection(db, 'couples', id, 'chat'), fb.orderBy('at', 'desc'), fb.limit(100)), (q) => {
      s.chat = q.docs.map((d) => ({ ...d.data(), id: d.id })).reverse(); emit(s);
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
      if ((s.me.inbox ?? null) !== box) openBox(s.me.inbox ?? null);
      // 다른 기기에서 가계부를 옮겼으면 새 가계부로 다시 연다.
      if (cid && s.me.coupleId && s.me.coupleId !== cid && !entering && !d.metadata.hasPendingWrites) return location.reload();
      if (s.me.coupleId && !cid && !entering) open(s.me.coupleId);
      // 사본과 서버 값이 같으면 다시 알려주지 않으므로 사본만 보고도 시작한다. 지우는 일은 서버가 다시 확인한다.
      if (s.me.old && !sweeping && !entering && !d.metadata.hasPendingWrites) sweep(s.me.old);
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

  // 옮겨 오기 전에 혼자 쓰던 가계부를 지운다. 중간에 끊겨도 users.old가 남아 다음에 열 때 이어서 지운다.
  async function sweep(old) {
    sweeping = true;
    try {
      const col = (k) => fb.collection(db, 'couples', old, k), refs = [];
      for (const k of ['tx', 'plans', 'assets', 'events', 'photos']) for (const part of [[fb.where('private', '==', false)], [fb.where('private', '==', true), fb.where('by', '==', s.uid)]])
        refs.push(...(await fb.getDocsFromServer(fb.query(col(k), ...part))).docs.map((d) => d.ref));
      for (const k of ['closes', 'chat']) refs.push(...(await fb.getDocsFromServer(col(k))).docs.map((d) => d.ref));
      while (refs.length) { const b = fb.writeBatch(db); refs.splice(0, 200).forEach((r) => b.delete(r)); await b.commit(); }
      const b = fb.writeBatch(db);
      b.delete(fb.doc(db, 'couples', old));
      b.set(count(), { n: fb.increment(-1), last: old }, { merge: true });
      b.set(fb.doc(db, 'users', s.uid), { old: fb.deleteField() }, { merge: true });
      await b.commit();
    } catch (e) { console.error(e); } // 다음에 열 때 다시 시도한다
    sweeping = false;
  }
  const count = () => fb.doc(db, 'app', 'count');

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
    async create(name, type) {
      const ref = fb.doc(fb.collection(db, 'couples')), b = fb.writeBatch(db);
      b.set(ref, { members: [s.uid], names: { [s.uid]: name }, ratio: 50, type, color: 'white' });
      b.set(count(), { n: fb.increment(1), last: ref.id }, { merge: true });
      b.set(fb.doc(db, 'users', s.uid), { coupleId: ref.id }, { merge: true });
      try { await enter(b, ref.id); } catch (e) { throw e.code === 'permission-denied' ? new Error('full') : e; }
    },
    async join(code, name) {
      const inv = await fb.getDocFromServer(fb.doc(db, 'invites', code));
      if (!inv.exists() || inv.data().expires.toMillis() < Date.now()) throw new Error('bad-code');
      const id = inv.data().coupleId, old = cid, b = fb.writeBatch(db);
      if (id === old) throw new Error('own-code');
      if (old && s.couple.members.length > 1) throw new Error('paired');
      if (old) await fb.waitForPendingWrites(db);
      b.update(fb.doc(db, 'couples', id), { members: fb.arrayUnion(s.uid), [`names.${s.uid}`]: name, joinCode: code });
      b.set(fb.doc(db, 'users', s.uid), { coupleId: id, ...(old && { old }) }, { merge: true });
      if (!old) return enter(b, id);
      // 혼자 쓰던 가계부에서 옮겨 온다. 들어간 것이 확인된 다음에야 예전 것을 지운다.
      entering = true;
      try { await b.commit(); } catch (e) { entering = false; throw e; }
      history.replaceState(null, '', '#home'); location.reload();
      await new Promise(() => {});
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
    // 화면에 나온 사진만 하나씩 받는다. 받은 사진은 기기에 남아 다시 내려받지 않는다.
    needPhotos(ids) {
      if (!cid) return;
      for (const id of ids) if (!asked.has(id)) {
        asked.add(id);
        subs.push(fb.onSnapshot(cref('photos', id), (d) => {
          if (s.photos[id]) URL.revokeObjectURL(s.photos[id]);
          s.photos[id] = d.exists() ? URL.createObjectURL(new Blob([d.data().data.toUint8Array()], { type: 'image/jpeg' })) : null;
          clearTimeout(tick); tick = setTimeout(() => emit(s), 30);
        }, (e) => { asked.delete(id); s.photos[id] = null; if (e.code !== 'permission-denied') fail(e); }));
      }
    },
    async savePhoto(id, blob, meta) {
      const data = fb.Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer()));
      fb.setDoc(cref('photos', id), { data, private: false, by: s.uid, who: 'joint', ...meta }).catch(fail);
    },
    // 오프라인에서는 서버 응답이 늦게 오므로 기다리지 않는다. 화면은 바로 바뀐다.
    write(ops) {
      const b = fb.writeBatch(db);
      for (const { col, id, data, patch, comment } of ops) {
        if (col === 'inbox') { b.delete(fb.doc(db, 'inbox', box, 'items', id)); continue; }
        if (patch) { b.update(cref(col, id), patch); continue; }
        if (comment) { b.update(cref(col, id), { comments: fb.arrayUnion(comment) }); continue; }
        const ref = id ? cref(col, id) : fb.doc(fb.collection(db, 'couples', cid, col));
        if (data) b.set(ref, JSON.parse(JSON.stringify(data))); else b.delete(ref);
      }
      b.commit().catch(fail);
    },
    // 새 주소를 만들면 예전 주소로는 더 들어오지 못한다.
    async newInbox() {
      const token = [...Array(4)].map(newCode).join(''), old = box;
      await fb.setDoc(fb.doc(db, 'inbox', token), { uid: s.uid });
      await fb.setDoc(fb.doc(db, 'users', s.uid), { inbox: token }, { merge: true });
      if (old) await fb.deleteDoc(fb.doc(db, 'inbox', old));
    },
    inboxUrl: () => box && `${local ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/projects/${config.projectId}/databases/(default)/documents/inbox/${box}/items`,
    async receive(texts) {
      if (!box) await api.newInbox();
      const b = fb.writeBatch(db);
      for (const text of texts) b.set(fb.doc(fb.collection(db, 'inbox', s.me.inbox ?? box, 'items')), { text: text.slice(0, 1000) });
      b.commit().catch(fail);
    },
    setCouple(patch) { fb.updateDoc(cref(), patch).catch(fail); },
    setMe(patch) { fb.setDoc(fb.doc(db, 'users', s.uid), patch, { merge: true }).catch(fail); },
  };
  return api;
}
