const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('./core.cjs');
// Independent polynomial-product reference: expand every monomial and reduce by polynomial degree.
function mulRef(a,b) {
 let product=0;
 for(let bit=0;bit<8;bit++)if((b>>bit)&1)product^=a<<bit;
 for(let bit=14;bit>=8;bit--)if(product&(1<<bit))product^=0x11d<<(bit-8);
 return product;
}
function words(bytes,n){
 const size=Math.ceil(bytes.length/n), data=[];
 for(let i=0;i<n;i++)data.push(Array.from({length:size},(_,j)=>bytes[i*size+j]??0));
 return data;
}
function reference(data){
 const p=data[0].map((_,i)=>data.reduce((sum,b)=>sum^b[i],0));
 const q=data[0].map((_,i)=>data.reduce((sum,b,j)=>sum^mulRef(j+1,b[i]),0));
 return {p,q};
}
function exhaust(bytes,n) {
 const encoded=P.encode(bytes,n),data=words(bytes,n),{p,q}=reference(data);
 assert.deepEqual(encoded.data,data);
 assert.deepEqual({p:encoded.p,q:encoded.q},{p,q});
 let count=0;
 for(let a=0;a<n;a++) for(let b=a;b<n;b++){
  const erased=data.map((x,i)=>(i===a||i===b)?null:x);
  const result=P.restore(erased,p,q);
  assert.deepEqual(result.data,data);
  assert.deepEqual(result.holes,a===b?[a]:[a,b]);
  assert.equal(result.parityVerified,true);
  assert.deepEqual(P.verify(result.data,bytes,bytes.length).bytes,bytes); count++;
 }
 return count;
}
test('all 65,536 field products equal independent polynomial reference',()=>{
 for(let a=0;a<256;a++)for(let b=0;b<256;b++)assert.equal(P.mul(a,b),mulRef(a,b));
});
test('every nonzero element has an inverse',()=>{
 for(let a=1;a<256;a++)assert.equal(mulRef(a,P.inv(a)),1);
 assert.throws(()=>P.inv(0));
});
test('every one/two known-erasure pattern, 4–8 blocks, seeded byte payloads and padding: 2200 cases',()=>{
 let seed=932176,cases=0;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>16)&255;};
 for(let n=4;n<=8;n++)for(let trial=1;trial<=20;trial++){
  const bytes=Array.from({length:1+(rnd()%192)},rnd);
  cases+=exhaust(bytes,n);
 }
 assert.equal(cases,2200);
});
test('all-zero, one-byte, and UTF-8 multibyte records recover exactly',()=>{
 for(const data of [[0],Array(32).fill(0),Array.from(new TextEncoder().encode('Copper / 銅 / cuivre'))])exhaust(data,6);
});
test('three missing blocks and invalid payloads are rejected',()=>{
 const {data,p,q}=P.encode([0,1,2,3,4,5],4);
 assert.throws(()=>P.restore([null,null,null,data[3]],p,q),/at most two/);
 assert.throws(()=>P.encode([],4));assert.throws(()=>P.encode([256],4));
 assert.throws(()=>P.encode(Array(193).fill(0),4));assert.throws(()=>P.encode([2],9));
 assert.throws(()=>P.restore([data[0],[],data[2],data[3]],p,q),/Malformed/);
});
test('known clean sample, independent CRC32 check, no-erasure and one-erasure corruption detection',()=>{
 const msg=Array.from(Buffer.from('123456789'));
 assert.equal(P.crc32(msg),'cbf43926');
 const {data,p,q}=P.encode(msg,4);
 assert.deepEqual(P.restore(data,p,q).data,data);
 const changed=data.map(x=>x.slice());changed[0][0]^=1;
 assert.throws(()=>P.restore(changed,p,q),/Parity mismatch/);
 changed[1]=null;
 assert.throws(()=>P.restore(changed,p,q),/Parity mismatch/);
});
test('verification compares exact bytes, including padded length trimming',()=>{
 const {data}=P.encode([7,8,9],4);
 assert.equal(P.verify(data,[7,8,9],3).exact,true);
 assert.equal(P.verify(data,[7,8,0],3).exact,false);
});
