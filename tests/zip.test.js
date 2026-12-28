import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc, zip } from '../public/js/zip.js';

test('묶은 파일을 다른 프로그램이 그대로 푼다', async () => {
  const te = new TextEncoder(); assert.equal(crc(te.encode('123456789')), 0xcbf43926);
  const f = join(mkdtempSync(join(tmpdir(), 'zip-')), 'a.zip');
  writeFileSync(f, new Uint8Array(await (await zip([['기록.csv', te.encode('저녁')], ['사진/1.jpg', new Blob([new Uint8Array([1, 2, 3])])]])).arrayBuffer()));
  const out = execFileSync('python3', ['-c', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print([(n,z.read(n).hex()) for n in z.namelist()])', f], { env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }).toString();
  assert.equal(out.trim(), "[('기록.csv', 'eca080eb8581'), ('사진/1.jpg', '010203')]");
});
