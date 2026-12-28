import * as fb from '../vendor/firebase.js';
import * as v from './vault.js';
import { MAX_PHOTOS } from './calc.js';

export function firebaseStore(config, emit, onError) {
  const app = fb.initializeApp(config);
  const auth = fb.getAuth(app);
  const db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  const local = location.hostname === 'localhost' && config.emulators;
  if (local) {
    fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  const EMPTY = () => ({ couple: null, me: {}, tx: [], plans: [], assets: [], events: [], trash: [], chat: [], photos: {}, closes: {}, invite: null, wait: null, saved: true, recovery: '', pending: 0 });
  const s = { phase: 'loading', uid: null, ...EMPTY() };
  const KINDS = ['tx', 'plans', 'assets', 'events'], MONTH30 = 30 * 864e5;
  let subs = [], buckets = {}, months = new Set(), have = new Set(), cid = null, shown = null, entering = false, asked = new Set(), tick = 0, sweeping = false, keys = null, meBusy = 0, invStop = null, waitStop = null, queue = Promise.resolve();
  const fail = (e) => { console.error(e); onError(e); };
  const cref = (...p) => fb.doc(db, 'couples', cid, ...p), uref = () => fb.doc(db, 'users', s.uid), now = () => fb.serverTimestamp();
  const B = (u8) => fb.Bytes.fromUint8Array(u8);

  // 열쇠는 이 기기에만 둔다. c: 가계부마다 하나, p: 나만 보기용, r: 복구 코드, ok: 코드를 저장했는지
  const load = (k) => JSON.parse(localStorage.getItem(`${k}-${s.uid}`) ?? 'null');
  const keep = (k, x) => { try { if (x) localStorage.setItem(`${k}-${s.uid}`, JSON.stringify(x)); else localStorage.removeItem(`${k}-${s.uid}`); } catch { throw new Error('no-storage'); } };
  function setKeys(k) { keep('vault', k); keys = k; s.saved = k.ok; s.recovery = k.r; }
  const locked = async (id, k = keys) => B(await v.seal(await v.recoveryKey(k.r, s.uid), 'keys', { cid: id, c: k.c[id], p: k.p }));
  const at = (col, id) => `${cid}/${col}/${id}`, keyFor = (hidden) => (hidden ? keys.p : keys.c[cid]);
  // 잠그는 동안 순서가 바뀌지 않게 한 줄로 세운다.
  const line = (f) => { queue = queue.then(f).catch(fail); return queue; };

  function stop() {
    subs.forEach((f) => f()); invStop?.(); waitStop?.(); invStop = waitStop = null;
    subs = []; buckets = {}; months = new Set(); have = new Set(); asked = new Set(); cid = null; keys = null;
    Object.values(s.photos).forEach((u) => u && URL.revokeObjectURL(u));
    Object.assign(s, EMPTY());
  }

  // 바뀐 문서만 열어서 쌓는다. 여는 동안 다음 소식이 와도 받은 순서대로 넣는다.
  function follow(q, read, done) {
    const m = new Map(), id = cid; let chain = Promise.resolve();
    subs.push(fb.onSnapshot(q, (snap) => {
      const ch = snap.docChanges();
      chain = chain.then(async () => {
        const got = await Promise.all(ch.map(async ({ type, doc }) => [doc.id, type === 'removed' ? null : await read(doc).catch((e) => { console.warn('못 여는 기록', doc.id, e.name); return null; })]));
        if (cid !== id) return;
        for (const [k, x] of got) if (x) m.set(k, x); else m.delete(k);
        done(m); emit(s);
      }).catch(fail);
    }, fail));
    return m;
  }
  async function readItem(kind, d) {
    const { enc, talk, gone, private: hidden, by, who } = d.data({ serverTimestamps: 'estimate' });
    const x = await v.open(keyFor(hidden), at(kind, d.id), enc.toUint8Array());
    const said = await Promise.all(Object.entries(talk ?? {}).map(async ([w, b]) => [w, await v.open(keys.c[cid], `${at(kind, d.id)}/${w}`, b.toUint8Array()).catch(() => null)]));
    return v.tidy(kind, { ...x, ...v.talkOf(said), id: d.id, private: hidden, by, who, gone: gone?.toMillis() });
  }
  // 규칙이 막은 항목이 섞이면 조회 전체가 거부되므로 공개/내 비공개를 따로 듣는다.
  function listen(kind, ...extra) {
    const base = fb.collection(db, 'couples', cid, kind), first = new Set();
    for (const part of [[fb.where('private', '==', false)], [fb.where('private', '==', true), fb.where('by', '==', s.uid)]]) {
      s.pending++;
      const m = follow(fb.query(base, ...part, ...extra), (d) => readItem(kind, d), () => {
        if (!first.has(part)) { first.add(part); s.pending--; }
        const all = new Map(buckets[kind].flatMap((x) => [...x]));
        s[kind] = [...all.values()].filter((x) => !x.gone);
        s.trash = KINDS.flatMap((k) => [...new Map((buckets[k] ?? []).flatMap((x) => [...x])).values()].filter((x) => x.gone).map((x) => ({ ...x, col: k })));
        purge();
      });
      (buckets[kind] ??= []).push(m);
    }
  }
  // 30일이 지난 것은 앱을 열 때 지운다. 규칙이 그전에는 막는다. 시계가 조금 달라도 되게 1시간 늦춘다.
  // 사진을 지울 때는 사진 수도 함께 줄인다.
  const less = (b, id) => { b.delete(cref('photos', id)); b.update(cref(), { pics: fb.increment(-1), last: id }); have.delete(id); };
  const purged = new Set();
  function purge() {
    if (s.couple?.ended) return;
    const old = s.trash.filter((x) => x.gone < Date.now() - MONTH30 - 36e5 && !purged.has(x.id));
    for (const x of old) {
      purged.add(x.id);
      fb.deleteDoc(cref(x.col, x.id)).catch(() => {}); if (x.photo) { const b = fb.writeBatch(db); less(b, x.photo); b.commit().catch(() => {}); }
    }
  }
  function followInvite(code) {
    invStop?.(); invStop = null; s.invite = null;
    if (!code) return;
    // 둘이 되면 다 쓴 초대는 치운다.
    if (s.couple.members.length > 1) { if (s.couple.members[0] === s.uid) api.cancelInvite().catch(() => {}); return; }
    invStop = fb.onSnapshot(fb.doc(db, 'invites', code), (d) => {
      const x = d.data(); s.invite = x ? { code, expires: x.expires.toMillis(), req: x.ok ? null : x.req ?? null } : null; emit(s);
    }, fail);
  }
  function open(id) {
    cid = id;
    let last, chain = Promise.resolve(), started = false;
    subs.push(fb.onSnapshot(cref(), { includeMetadataChanges: true }, (d) => {
      if (entering) return;
      // 상대방이 먼저 정리해서 가계부가 없어졌다.
      if (!d.exists()) { if (!d.metadata.fromCache) bye(() => fb.setDoc(uref(), { coupleId: fb.deleteField() }, { merge: true })); return; }
      if (over(d.data())) { if (!d.metadata.fromCache) bye(() => drop(id)); return; }
      chain = chain.then(async () => {
        const x = d.data(), limits = await v.open(keys.c[id], `${id}/limits`, x.limits.toUint8Array());
        if (cid !== id) return;
        s.couple = { ...x, ended: x.ended?.toMillis() ?? null, limits: Object.fromEntries(Object.entries(limits).filter(([, n]) => Number.isFinite(n))), id }; s.phase = 'ready';
        const mark = `${x.invite}/${x.members.length}`; if (mark !== last) { last = mark; followInvite(x.invite); }
        if (!started) { started = true; rest(); }
        emit(s);
      }).catch(fail);
    }, fail));
  }
  function rest() {
    const id = cid;
    listen('plans'); listen('assets'); listen('events'); listen('tx', fb.where('month', '==', 'gone'));
    follow(fb.collection(db, 'couples', id, 'closes'), async (d) => {
      const x = await v.open(keys.c[id], at('closes', d.id), d.data().enc.toUint8Array());
      return Number.isFinite(x.ratio) ? { ratio: x.ratio, sent: x.sent === true, by: String(x.by), date: String(x.date) } : null;
    }, (m) => { s.closes = Object.fromEntries(m); });
    follow(fb.query(fb.collection(db, 'couples', id, 'chat'), fb.orderBy('at', 'desc'), fb.limit(100)), async (d) => {
      const { by, at: when, enc } = d.data(), x = await v.open(keys.c[id], at('chat', d.id), enc.toUint8Array());
      return { id: d.id, by, at: when, text: String(x.text ?? ''), ...(x.photo && { photo: String(x.photo) }) };
    }, (m) => { s.chat = [...m.values()].sort((a, b) => a.at - b.at); });
    if (shown) api.needMonths(shown);
  }

  fb.getRedirectResult(auth).catch(fail);
  fb.onAuthStateChanged(auth, (user) => {
    stop();
    s.uid = user?.uid ?? null;
    s.phase = user ? 'loading' : 'signedOut';
    emit(s);
    if (!user) return;
    keys = load('vault'); if (keys) { s.saved = keys.ok; s.recovery = keys.r; }
    let chain = Promise.resolve();
    subs.push(fb.onSnapshot(uref(), (d) => { chain = chain.then(() => user.uid === s.uid && onMe(d)).catch(fail); }, fail));
    const w = load('join'); if (w) follow1(w);
  });
  async function onMe(d) {
    const { priv, ...raw } = d.data() ?? {}, { tax, learned, coupleId: had } = s.me;
    s.me = { ...raw, tax, learned };
    // 쓰는 중에 도착한 예전 값이 방금 넣은 값을 덮지 않게 한다. 복구 코드를 잃고 다시 시작했다면 예전 값은 열리지 않는다.
    if (priv && keys && !meBusy && !d.metadata.hasPendingWrites) Object.assign(s.me, await v.open(keys.p, 'priv', priv.toUint8Array()).catch(() => ({})));
    // 다른 기기에서 가계부를 옮겼으면 새 가계부로 다시 연다.
    if (cid && had && raw.coupleId !== cid && !entering && !d.metadata.hasPendingWrites) return location.reload();
    if (raw.coupleId && !cid && !entering) { if (keys?.c[raw.coupleId]) open(raw.coupleId); else s.phase = 'locked'; }
    // 사본과 서버 값이 같으면 다시 알려주지 않으므로 사본만 보고도 시작한다. 지우는 일은 서버가 다시 확인한다.
    if (raw.old && !sweeping && !entering && !d.metadata.hasPendingWrites) sweep(raw.old);
    // 오프라인 캐시가 비어 있을 때 "처음 온 사람"으로 착각하지 않게 한다. 사본이 있으면 서버 값과 같을 때 다시 알려주지 않으므로 사본을 믿는다.
    // 떠나는 중이면 서버가 다 지운 뒤 새로 고침으로 넘어간다.
    if (!raw.coupleId && !entering && (d.exists() || !d.metadata.fromCache)) s.phase = 'noCouple';
    emit(s);
  }

  // 초대한 사람이 승인하면 이어서 들어간다. 앱을 닫았다 열어도 이어진다.
  function follow1(w) {
    s.wait = w; waitStop?.();
    let going = false;
    waitStop = fb.onSnapshot(fb.doc(db, 'invites', w.code), { includeMetadataChanges: true }, (d) => {
      if (d.metadata.fromCache || going) return;
      const x = d.data();
      if (!x || x.req?.uid !== s.uid) { api.stopWait(); return fail(new Error('refused')); }
      if (x.ok !== s.uid) return;
      going = true;
      join(w).then(() => api.stopWait()).catch((e) => { api.stopWait(); fail(e); });
    }, (e) => { api.stopWait(); fail(e); });
  }
  async function join({ code, key, name }) {
    const id = (await fb.getDocFromServer(fb.doc(db, 'invites', code))).data()?.coupleId, old = (await fb.getDocFromServer(uref())).data()?.coupleId ?? null, b = fb.writeBatch(db);
    if (!id) throw new Error('refused');
    if (old) { await queue; await fb.waitForPendingWrites(db); }
    setKeys({ p: v.newKey(), r: v.newRecovery(), ok: false, ...keys, c: { ...keys?.c, [id]: key } });
    b.update(fb.doc(db, 'couples', id), { members: fb.arrayUnion(s.uid), [`names.${s.uid}`]: name, joinCode: code });
    b.set(uref(), { coupleId: id, keys: await locked(id), ...(old && { old }) }, { merge: true });
    if (!old) return enter(b, id);
    // 혼자 쓰던 가계부에서 옮겨 온다. 들어간 것이 확인된 다음에야 예전 것을 지운다.
    entering = true;
    try { await b.commit(); } catch (e) { entering = false; throw e; }
    keep('join', null); history.replaceState(null, '', '#home'); location.reload();
    await new Promise(() => {});
  }

  // 가입은 서버가 받아준 뒤에 연다. 내 기기에만 먼저 반영된 값으로 구독하면 규칙이 거부한다.
  async function enter(batch, id) {
    entering = true;
    try { await batch.commit(); } finally { entering = false; }
    if (!cid) open(id);
  }

  // 가계부 안의 문서 주소. mine이면 내가 숨긴 것만, all이면 상대방이 숨긴 것까지.
  async function refsIn(id, { mine, all } = {}) {
    const col = (k) => fb.collection(db, 'couples', id, k), hidden = [fb.where('private', '==', true), ...(all ? [] : [fb.where('by', '==', s.uid)])], jobs = [];
    for (const k of [...KINDS, 'photos']) for (const part of mine ? [hidden] : [hidden, [fb.where('private', '==', false)]]) jobs.push(fb.query(col(k), ...part));
    if (!mine) jobs.push(col('closes'), col('chat'));
    return (await Promise.all(jobs.map((q) => fb.getDocsFromServer(q)))).flatMap((q) => q.docs.map((d) => d.ref));
  }
  async function wipe(refs) { while (refs.length) { const b = fb.writeBatch(db); refs.splice(0, 200).forEach((r) => b.delete(r)); await b.commit(); } }
  // shortcut: 30일이 지나도 둘 중 한 명이 앱을 열어야 지워진다. 유료 요금제로 옮기면 서버가 날마다 지우게 바꾼다.
  const over = (c) => c.left?.length === c.members.length || (!!c.ended && c.ended.toMillis() < Date.now() - MONTH30 - 36e5);
  const bookOf = async (id) => (await fb.getDocFromServer(fb.doc(db, 'couples', id))).data();
  // 가계부를 통째로 지운다. 중간에 끊기면 소속이 남아 있어 다음에 열 때 이어서 지운다.
  async function drop(id, me = { coupleId: fb.deleteField() }) {
    const c = await bookOf(id); if (!c) return fb.setDoc(uref(), me, { merge: true });
    await wipe(await refsIn(id, { all: c.members.length > 1 }));
    if (c.invite) await fb.deleteDoc(fb.doc(db, 'invites', c.invite)).catch(() => {});
    const b = fb.writeBatch(db);
    b.delete(fb.doc(db, 'couples', id)); b.set(count(), { n: fb.increment(-1), last: id }, { merge: true }); b.set(uref(), me, { merge: true });
    await b.commit();
  }
  // 끝난 가계부를 정리하고 처음 화면으로. 정리하는 동안 온 소식으로 두 번 돌지 않게 한다.
  const bye = (f) => { entering = true; f().then(() => location.reload()).catch((e) => { entering = false; fail(e); }); };

  // 옮겨 오기 전에 혼자 쓰던 가계부를 지운다. 중간에 끊겨도 users.old가 남아 다음에 열 때 이어서 지운다.
  async function sweep(old) {
    sweeping = true;
    try { await drop(old, { old: fb.deleteField() }); } catch (e) { console.error(e); }
    sweeping = false;
  }
  // 떠난다. 내가 숨긴 기록은 바로 지우고, 함께 쓴 기록은 상대방이 30일 동안 볼 수 있게 둔다.
  async function leave() {
    if (!navigator.onLine) throw new Error('offline');
    await queue; await fb.waitForPendingWrites(db);
    const me = (await fb.getDocFromServer(uref())).data() ?? {};
    if (me.old) await drop(me.old, { old: fb.deleteField() });
    const id = me.coupleId, c = id && await bookOf(id); if (!id) return;
    if (!c) return fb.setDoc(uref(), { coupleId: fb.deleteField() }, { merge: true });
    if (c.members.length === 1) return drop(id);
    if (!c.left?.includes(s.uid)) {
      await wipe(await refsIn(id, { mine: true }));
      await fb.updateDoc(fb.doc(db, 'couples', id), { left: fb.arrayUnion(s.uid), ...(!c.ended && { ended: now(), endedBy: s.uid }) });
    }
    if (over(await bookOf(id))) return drop(id);
    await fb.setDoc(uref(), { coupleId: fb.deleteField() }, { merge: true });
  }
  // 끊은 뒤에는 보기만 된다. 바꾸는 일은 모두 여기서 막히고, 서버 규칙도 막는다.
  const open4write = () => { if (s.couple?.ended) throw new Error('frozen'); };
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
    // 공용 기기에 기록과 열쇠가 남지 않도록 로그아웃하면 모두 지운다.
    async signOut() {
      if (!navigator.onLine) throw new Error('offline');
      await queue; await fb.waitForPendingWrites(db);
      keep('vault', null); keep('join', null);
      stop();
      await fb.signOut(auth);
      await fb.terminate(db);
      await fb.clearIndexedDbPersistence(db).catch(() => {});
      location.reload();
    },
    async create(name, type) {
      const ref = fb.doc(fb.collection(db, 'couples')), b = fb.writeBatch(db), c = v.newKey();
      setKeys({ p: v.newKey(), r: v.newRecovery(), ok: false, ...keys, c: { [ref.id]: c } });
      b.set(ref, { members: [s.uid], names: { [s.uid]: name }, ratio: 50, type, color: 'white', limits: B(await v.seal(c, `${ref.id}/limits`, {})) });
      b.set(count(), { n: fb.increment(1), last: ref.id }, { merge: true });
      b.set(uref(), { coupleId: ref.id, keys: await locked(ref.id) }, { merge: true });
      try { await enter(b, ref.id); } catch (e) { throw e.code === 'permission-denied' ? new Error('full') : e; }
    },
    savedCode() { setKeys({ ...keys, ok: true }); emit(s); },
    // 새 기기: 복구 코드로 열거나, 상대방이 보낸 링크로 함께 쓴 기록만 연다.
    async unlock(code) {
      const me = (await fb.getDocFromServer(uref())).data();
      const k = await v.open(await v.recoveryKey(code, s.uid), 'keys', me.keys.toUint8Array()).catch(() => { throw new Error('bad-recovery'); });
      if (k.cid !== me.coupleId) throw new Error('bad-recovery');
      setKeys({ p: k.p, r: v.cleanCode(code), ok: true, c: { [k.cid]: k.c } });
      location.reload();
    },
    async rescue(key) {
      const me = (await fb.getDocFromServer(uref())).data(), id = me.coupleId, x = (await fb.getDocFromServer(fb.doc(db, 'couples', id))).data();
      await v.open(key, `${id}/limits`, x.limits.toUint8Array()).catch(() => { throw new Error('bad-rescue'); });
      const k = { p: v.newKey(), r: v.newRecovery(), ok: false, c: { [id]: key } };
      // 나중에 복구 코드를 찾을 수도 있으니 예전 열쇠 상자는 버리지 않는다.
      await fb.setDoc(uref(), { keys: await locked(id, k), keysOld: me.keys }, { merge: true });
      setKeys(k); location.reload();
    },
    rescueKey: () => keys.c[cid],
    async invite() {
      if (s.invite?.expires > Date.now()) return `join-${s.invite.code}-${keys.c[cid]}`;
      const code = v.newCode(), b = fb.writeBatch(db);
      b.set(fb.doc(db, 'invites', code), { coupleId: cid, expires: fb.Timestamp.fromMillis(Date.now() + 864e5) });
      b.update(cref(), { invite: code });
      if (s.couple.invite) b.delete(fb.doc(db, 'invites', s.couple.invite));
      await b.commit();
      return `join-${code}-${keys.c[cid]}`;
    },
    async cancelInvite() {
      const b = fb.writeBatch(db);
      b.delete(fb.doc(db, 'invites', s.couple.invite)); b.update(cref(), { invite: null });
      await b.commit();
    },
    approve: (uid) => fb.updateDoc(fb.doc(db, 'invites', s.invite.code), { ok: uid }),
    async request({ code, key }, name) {
      const ref = fb.doc(db, 'invites', code), x = (await fb.getDocFromServer(ref)).data();
      if (!x || x.expires.toMillis() < Date.now()) throw new Error('bad-code');
      if (x.coupleId === cid) throw new Error('own-code');
      if (cid && s.couple.members.length > 1) throw new Error('paired');
      await fb.updateDoc(ref, { req: { uid: s.uid, name, email: auth.currentUser.email } });
      keep('join', { code, key, name }); follow1({ code, key, name }); emit(s);
    },
    stopWait() { waitStop?.(); waitStop = null; s.wait = null; keep('join', null); emit(s); },
    // 무료 읽기 횟수를 모두가 나눠 쓰므로 화면에 필요한 달만 읽는다.
    needMonths(list) {
      shown = list;
      if (!cid) return;
      for (const m of list) if (!months.has(m)) { months.add(m); listen('tx', fb.where('month', '==', m)); }
    },
    // 화면에 나온 사진만 하나씩 받는다. 받은 사진은 기기에 남아 다시 내려받지 않는다.
    needPhotos(ids) {
      if (!cid) return;
      for (const id of ids) if (!asked.has(id)) {
        asked.add(id);
        let chain = Promise.resolve();
        subs.push(fb.onSnapshot(cref('photos', id), (d) => {
          if (d.exists()) have.add(id);
          chain = chain.then(async () => {
            const u = await photoBytes(id, d.data()).catch(() => null);
            if (s.photos[id]) URL.revokeObjectURL(s.photos[id]);
            // 달력과 배경에서 뺀 사진은 휴지통 사본으로만 보인다.
            s.photos[id] = u && !(d.data().gone && !id.startsWith('p')) ? URL.createObjectURL(new Blob([u], { type: 'image/jpeg' })) : null;
            clearTimeout(tick); tick = setTimeout(() => emit(s), 30);
          });
        }, (e) => { asked.delete(id); s.photos[id] = null; if (e.code !== 'permission-denied') fail(e); }));
      }
    },
    savePhoto: async (id, blob, meta) => { open4write(); if (fresh(id) && s.couple.pics >= MAX_PHOTOS) throw new Error('photos-full'); return putPhoto(id, new Uint8Array(await blob.arrayBuffer()), meta); },
    // 달력이나 배경에서 뺀 사진은 사본을 만들어 휴지통에 둔다.
    async dropPhoto(slot, name, date) {
      open4write();
      const id = `p${crypto.randomUUID()}`, u = await photoBytes(slot);
      await putPhoto(id, u, {}, { gone: now() });
      const tx = fb.doc(fb.collection(db, 'couples', cid, 'tx'));
      fb.setDoc(tx, { ...(await sealed('tx', tx.id, { type: 'photo', name, amount: 0, date, who: 'joint', private: false, photo: id, slot })), month: 'gone', gone: now() }).catch(fail);
      fb.updateDoc(cref('photos', slot), { gone: now() }).catch(fail);
    },
    async restore(x, today) {
      open4write();
      if (x.type === 'photo') {
        const u = await photoBytes(x.photo), now0 = await fb.getDoc(cref('photos', x.slot)).catch(() => null);
        // 그 자리에 다른 사진이 걸려 있으면 휴지통으로 옮긴다. 지금 화면에 없는 달일 수도 있어 직접 확인한다.
        if (now0?.exists()) have.add(x.slot);
        if (now0?.exists() && !now0.data().gone) await api.dropPhoto(x.slot, x.name, today);
        await putPhoto(x.slot, u);
        return fb.updateDoc(cref('tx', x.id), await sealed('tx', x.id, { ...x, type: 'restored' })).catch(fail);
      }
      fb.updateDoc(cref(x.col, x.id), { gone: fb.deleteField(), ...(x.col === 'tx' && { month: x.date.slice(0, 7) }) }).catch(fail);
      if (x.photo) fb.updateDoc(cref('photos', x.photo), { gone: fb.deleteField() }).catch(() => {});
    },
    // 잠그는 순간만 기다리고 서버 응답은 기다리지 않는다. 인터넷이 없어도 화면은 바로 바뀐다.
    write(ops) {
      open4write();
      line(async () => {
        const b = fb.writeBatch(db);
        for (const { col, id, data, patch, react, comment } of ops) {
          const ref = id ? cref(col, id) : fb.doc(fb.collection(db, 'couples', cid, col));
          if (react !== undefined || comment) {
            const t = s.tx.find((x) => x.id === id), mine = { r: react ?? t.react[s.uid] ?? '', c: [...t.comments.filter((x) => x.by === s.uid).map(({ text, at: when }) => ({ text, at: when })), ...(comment ? [comment] : [])] };
            b.update(ref, { [`talk.${s.uid}`]: B(await v.seal(keys.c[cid], `${at(col, id)}/${s.uid}`, mine)) });
          } else if (patch) await putPhoto(id, await photoBytes(id), patch);
          else if (KINDS.includes(col)) {
            if (data) b.set(ref, { ...(await sealed(col, ref.id, data)), ...(col === 'tx' && { month: data.date.slice(0, 7) }) }, { merge: true });
            else {
              b.update(ref, { gone: now(), ...(col === 'tx' && { month: 'gone' }) });
              const pic = col === 'tx' && s.tx.find((x) => x.id === id)?.photo; if (pic) fb.updateDoc(cref('photos', pic), { gone: now() }).catch(() => {});
            }
          } else if (col === 'photos') less(b, id);
          else if (!data) b.delete(ref);
          else { const { by, at: when, ...rest } = data; b.set(ref, col === 'chat' ? { by, at: when, enc: B(await v.seal(keys.c[cid], at(col, ref.id), rest)) } : { enc: B(await v.seal(keys.c[cid], at(col, ref.id), data)) }); }
        }
        b.commit().catch(fail);
      });
    },
    setCouple({ limits, ...patch }) { open4write(); line(async () => { fb.updateDoc(cref(), { ...patch, ...(limits && { limits: B(await v.seal(keys.c[cid], `${cid}/limits`, limits)) }) }).catch(fail); }); },
    end: () => fb.updateDoc(cref(), { ended: now(), endedBy: s.uid }),
    askBack: (on) => fb.updateDoc(cref(), { back: on ? s.uid : fb.deleteField() }),
    undoEnd: () => fb.updateDoc(cref(), { ended: fb.deleteField(), endedBy: fb.deleteField(), back: fb.deleteField() }),
    async restart() {
      entering = true;
      try { await leave(); } catch (e) { entering = false; throw e; }
      history.replaceState(null, '', '#home'); location.reload();
    },
    async withdraw() {
      if (!navigator.onLine) throw new Error('offline');
      // 오래전에 로그인했으면 계정 삭제가 거부된다. 기록을 지우기 전에 먼저 다시 확인한다.
      if (!local) await fb.reauthenticateWithPopup(auth.currentUser, new fb.GoogleAuthProvider());
      entering = true;
      try { await leave(); if (s.wait) api.stopWait(); await fb.deleteDoc(uref()); } catch (e) { entering = false; throw e; }
      const u = auth.currentUser; keep('vault', null); keep('join', null); stop();
      // 기록은 이미 지웠다. 여기서 실패하면 빈 계정만 남고, 처음 화면에서 다시 탈퇴할 수 있다.
      await fb.deleteUser(u).catch(console.error);
      await fb.terminate(db); await fb.clearIndexedDbPersistence(db).catch(() => {});
      location.reload();
    },
    // 내려받기용. 화면에 불러오지 않은 해와 채팅, 사진까지 모두 연다.
    // shortcut: 사진을 모두 메모리에 올린다. 수백 MB가 되면 해마다 나눠 받게 바꾼다.
    async archive(step) {
      const col = (k) => fb.collection(db, 'couples', cid, k), parts = [[fb.where('private', '==', false)], [fb.where('private', '==', true), fb.where('by', '==', s.uid)]];
      const all = async (k) => (await Promise.all(parts.map((p) => fb.getDocs(fb.query(col(k), ...p))))).flatMap((q) => q.docs);
      const ok = (l) => Promise.all(l.map((p) => p.catch(() => { missed++; return null; }))).then((x) => x.filter(Boolean));
      let missed = 0;
      const tx = (await ok((await all('tx')).map((d) => readItem('tx', d)))).filter((x) => !x.gone);
      const chat = await ok((await fb.getDocs(fb.query(col('chat'), fb.orderBy('at')))).docs.map(async (d) => { const { by, at: when, enc } = d.data(); return { by, at: when, ...(await v.open(keys.c[cid], at('chat', d.id), enc.toUint8Array())) }; }));
      const pics = await all('photos'), photos = [];
      for (const d of pics) { step(photos.length + 1, pics.length); if (!d.data().gone) photos.push([d.id, await photoBytes(d.id, d.data()).catch(() => { missed++; return null; })]); }
      return { tx, chat, photos: photos.filter((p) => p[1]), missed };
    },
    setMe(patch) {
      s.me = { ...s.me, ...patch }; meBusy++;
      line(async () => { const { tax = {}, learned = {} } = s.me; fb.setDoc(uref(), { priv: B(await v.seal(keys.p, 'priv', { tax, learned })) }, { merge: true }).catch(fail); }).finally(() => { meBusy--; });
    },
  };
  // 서버가 규칙으로 가려야 하는 칸(누가, 나만 보기)만 밖에 두고 나머지는 잠근다.
  async function sealed(col, id, { private: hidden = false, who, by, id: _, react, comments, gone, col: __, year, ...rest }) {
    const known = s[col].find((x) => x.id === id);
    return { private: hidden, who, by: hidden ? s.uid : known?.by ?? s.uid, enc: B(await v.seal(keyFor(hidden), at(col, id), rest)) };
  }
  // 처음 올리는 사진인지. 새 사진만 수를 센다.
  const fresh = (id) => !have.has(id) && ![...s.tx, ...s.trash].some((t) => t.photo === id);
  async function putPhoto(id, u, { private: hidden = false, who = 'joint' } = {}, extra) {
    const data = B(await v.sealBytes(keyFor(hidden), at('photos', id), u)), b = fb.writeBatch(db);
    b.set(cref('photos', id), { data, private: hidden, by: s.uid, who, ...extra });
    if (fresh(id)) b.update(cref(), { pics: fb.increment(1), last: id });
    have.add(id); b.commit().catch(fail);
  }
  async function photoBytes(id, d) { d ??= (await fb.getDoc(cref('photos', id))).data(); return v.openBytes(keyFor(d.private), at('photos', id), d.data.toUint8Array()); }
  return api;
}
