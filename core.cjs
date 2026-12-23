/* Archive Parity Desk: synthetic erasure recovery in GF(256). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ArchiveParity = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function mul(a, b) {
    let p = 0;
    while (b) {
      if (b & 1) p ^= a;
      a = (a << 1) ^ ((a & 128) ? 0x11d : 0);
      b >>>= 1;
    }
    return p;
  }
  function inv(a) {
    if (!a) throw new Error('Zero has no multiplicative inverse.');
    let y = 1, x = a, n = 254;
    while (n) {
      if (n & 1) y = mul(y, x);
      x = mul(x, x);
      n >>>= 1;
    }
    return y;
  }
  function isBytes(a) {
    return Array.isArray(a) && a.every(x => Number.isInteger(x) && x >= 0 && x <= 255);
  }
  function same(a,b) {
    return a.length === b.length && a.every((x,i) => x === b[i]);
  }
  function parity(data) {
    const size = data[0].length;
    const p = Array(size).fill(0), q = Array(size).fill(0);
    data.forEach((b,k) => b.forEach((x,j) => {
      p[j] ^= x;
      q[j] ^= mul(k+1,x);
    }));
    return {p,q};
  }
  function encode(bytes, count) {
    if (!isBytes(bytes) || !bytes.length || bytes.length > 192)
      throw new Error('Enter 1–192 UTF-8 bytes of synthetic text.');
    if (!Number.isInteger(count) || count < 4 || count > 8)
      throw new Error('Choose 4–8 data blocks.');
    const size = Math.ceil(bytes.length/count);
    const data = Array.from({length:count},(_,i) =>
      Array.from({length:size},(_,j) => bytes[i*size+j] ?? 0));
    return {data,...parity(data),size,length:bytes.length};
  }
  function restore(blocks, p, q) {
    if (!Array.isArray(blocks) || blocks.length < 4 || blocks.length > 8 ||
        !isBytes(p) || !isBytes(q) || p.length < 1 || p.length !== q.length ||
        blocks.some(x=>x !== null && (!isBytes(x) || x.length !== p.length)))
      throw new Error('Malformed block or parity length.');
    const n = p.length, holes = [];
    const data = blocks.map((x,i) => {
      if (x === null) {holes.push(i);return Array(n).fill(0);}
      return x.slice();
    });
    if (holes.length > 2) throw new Error('Recovery unavailable: at most two known data erasures can be solved.');
    const remaining = parity(data);
    const s = p.map((x,j)=>x ^ remaining.p[j]);
    const t = q.map((x,j)=>x ^ remaining.q[j]);
    if (holes.length === 1) data[holes[0]] = s.slice();
    if (holes.length === 2) {
      const [i,k] = holes, a=i+1, b=k+1, d=inv(a^b);
      for (let j=0;j<n;j++) {
        const x = mul(t[j] ^ mul(b,s[j]),d);
        data[i][j]=x;
        data[k][j]=s[j]^x;
      }
    }
    const check=parity(data);
    if (!same(check.p,p) || !same(check.q,q))
      throw new Error('Parity mismatch. Unexpected corruption or bad parity is outside this demonstration.');
    return {data,holes,parityVerified:true};
  }
  function crc32(bytes) {
    let c = 0xffffffff;
    for (const x of bytes) {
      c ^= x;
      for(let j=0;j<8;j++) c=(c>>>1)^((c&1)?0xedb88320:0);
    }
    return ((c^0xffffffff)>>>0).toString(16).padStart(8,'0');
  }
  function verify(data, original, length) {
    const bytes = data.flat().slice(0,length);
    return {bytes, exact:same(bytes,original), crc32:crc32(bytes), originalCRC32:crc32(original)};
  }
  return {mul,inv,parity,encode,restore,crc32,verify};
});
