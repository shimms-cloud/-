// 압축하지 않는 zip. 사진은 이미 줄어 있어 묶기만 하면 된다.
// shortcut: 4GB와 65,535개까지, 그보다 크면 zip64가 필요하다.
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export const crc = (u) => { let c = ~0; for (const b of u) c = T[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
export async function zip(files) {
  const out = [], dir = []; let at = 0, size = 0;
  for (const [name, data] of files) {
    const u = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data; // Blob은 하나씩만 메모리에 올린다
    const n = new TextEncoder().encode(name), sum = crc(u);
    const head = (sig, bytes, put) => { const v = new DataView(new ArrayBuffer(bytes)); v.setUint32(0, sig, true); put(v); return new Uint8Array(v.buffer); };
    // 버전 20, 0x800은 이름이 UTF-8이라는 표시, 날짜는 1980-01-01
    const same = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 33, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, u.length, true); v.setUint32(o + 18, u.length, true); v.setUint16(o + 22, n.length, true); };
    const local = head(0x04034b50, 30, (v) => same(v, 4));
    const c = head(0x02014b50, 46, (v) => { v.setUint16(4, 20, true); same(v, 6); v.setUint32(42, at, true); });
    out.push(local, n, data); dir.push(c, n); at += 30 + n.length + u.length; size += 46 + n.length;
  }
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...out, ...dir, end.buffer], { type: 'application/zip' });
}
