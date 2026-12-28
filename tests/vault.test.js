import test from 'node:test';
import assert from 'node:assert/strict';
import * as k from '../public/js/vault.js';

test('같은 열쇠와 같은 자리에서만 열린다', async () => {
  const a = k.newKey(), box = await k.seal(a, 'c/tx/1', { name: '저녁', amount: 1 });
  assert.deepEqual(await k.open(a, 'c/tx/1', box), { name: '저녁', amount: 1 });
  assert.ok(!Buffer.from(box).toString().includes('저녁'));
  await assert.rejects(k.open(k.newKey(), 'c/tx/1', box)); await assert.rejects(k.open(a, 'c/tx/2', box));
  box[20] ^= 1; await assert.rejects(k.open(a, 'c/tx/1', box));
});
test('복구 코드는 띄어쓰기와 소문자를 봐주고, 틀리거나 남의 것이면 안 열린다', async () => {
  const r = k.newRecovery(), w = await k.recoveryKey(r, 'u'), box = await k.seal(w, 'keys', { p: 'x' });
  assert.match(k.showCode(r), /^(\w{4} ){4}\w{4}$/);
  assert.deepEqual(await k.open(await k.recoveryKey(` ${k.showCode(r).toLowerCase()} `, 'u'), 'keys', box), { p: 'x' });
  await assert.rejects(k.open(await k.recoveryKey(k.newRecovery(), 'u'), 'keys', box)); await assert.rejects(k.open(await k.recoveryKey(r, 'v'), 'keys', box));
});
test('링크에서 코드와 열쇠를 읽는다', () => {
  const key = k.newKey(), code = k.newCode();
  assert.deepEqual(k.readInvite(`두주머니 https://x.app/#join-${code}-${key} 눌러줘`), { code, key });
  for (const t of ['', null, `#join-${code}`, `#join-${code}-${key}x`]) assert.equal(k.readInvite(t), null);
  assert.equal(k.readRescue(`https://x.app/#open-${key}`), key); assert.equal(k.readRescue('#open-x'), null);
});
test('상대방이 심은 이상한 값은 버린다', () => {
  const X = '"><img src=x onerror=alert(1)>', t = { id: '1', type: 'spend', name: X, amount: 1, date: '2026-12-01', who: 'a', by: 'a', private: false };
  assert.equal(k.tidy('tx', t).name, X); // 글자는 화면에서 거른다
  for (const o of [{ date: `2026-12-01${X}` }, { amount: X }, { type: X }]) assert.equal(k.tidy('tx', { ...t, ...o }), null);
  assert.equal(k.tidy('plans', { kind: 'fixed', amount: 1, start: X }), null); assert.equal(k.tidy('assets', { values: { [X]: 1 } }), null); assert.equal(k.tidy('events', { date: X }), null);
  assert.equal(k.tidy('plans', { kind: 'fixed', amount: 1, start: '2026-01', day: X }).day, null); assert.equal(k.tidy('events', { date: '2026-12-01', time: X }).time, '');
  assert.equal(k.tidy('tx', { ...t, extra: 1 }).extra, undefined);
  const w = { id: 'w', date: '2026-12-01' }; assert.equal(k.tidy('pockets', { ...w, name: 'ㄱ', goal: 5 }).goal, 5); assert.equal(k.tidy('pockets', { ...w, into: 'w', amount: -3 }).amount, -3);
  for (const o of [{ goal: 0 }, { goal: X }, { into: 'w', amount: X }, { goal: 5, date: X }]) assert.equal(k.tidy('pockets', { ...w, ...o }), null);
});
test('댓글 쓴 사람은 내용이 아니라 칸으로 정해진다', () => {
  const r = k.talkOf([['b', { r: '최고', c: [{ by: 'a', text: '둘째', at: 2 }] }], ['a', { c: [{ text: '첫째', at: 1 }] }], ['x', null]]);
  assert.deepEqual(r.comments.map((x) => [x.by, x.text]), [['a', '첫째'], ['b', '둘째']]); assert.equal(r.react.b, '최고');
});

test('로그인이 막히는 앱 안 브라우저와 아이폰 브라우저를 알아본다', async () => {
  const { inApp, iosTab } = await import('../public/js/ui.js'), ip = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
  const chrome = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';
  assert.equal(inApp(`${ip} KAKAOTALK 25.1.0`), 'kakao'); assert.equal(inApp(`${ip} Instagram 300.0`), 'other'); assert.equal(inApp('Mozilla/5.0 (Linux; Android 15; wv) Chrome/140'), 'other');
  assert.equal(inApp(chrome), null); assert.equal(inApp(`${ip} Version/18.0 Safari/604.1`), null);
  assert.equal(iosTab({ userAgent: ip }), true); assert.equal(iosTab({ userAgent: ip, standalone: true }), false); assert.equal(iosTab({ userAgent: 'Macintosh', maxTouchPoints: 5 }), true); assert.equal(iosTab({ userAgent: 'Macintosh', maxTouchPoints: 0 }), false); assert.equal(iosTab({ userAgent: chrome }), false);
});
