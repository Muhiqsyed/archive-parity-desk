'use strict';
(() => {
  const P=globalThis.ArchiveParity;
  const $=id=>document.getElementById(id);
  const sample='CATALOG 17 | Copper compass | Tray B4 | inspected 1963';
  let encoded=null, original=[], marked=new Set(), recovered=null, evidence=null, error='';
  const count=$('count'), input=$('text'), encoder=new TextEncoder();
  const hex=x=>x.toString(16).padStart(2,'0').toUpperCase();
  function byteStrip(bytes) {
    const span=document.createElement('div');span.className='bytes';
    bytes.forEach(x=>{const b=document.createElement('span');b.textContent=x===null?'··':hex(x);span.append(b);});
    return span;
  }
  function build() {
    try {
      original=Array.from(encoder.encode(input.value));
      encoded=P.encode(original,Number(count.value));
      marked=new Set([0,3]); recovered=null;evidence=null;error='';
      render();
    }catch(e){encoded=null;recovered=null;evidence=null;error=e.message;render();}
  }
  function row(label,bytes,kind,action) {
    const tr=document.createElement('div');tr.className='shard '+kind;
    const name=document.createElement('span');name.className='shardlabel';name.textContent=label;
    tr.append(name,byteStrip(bytes));
    if(action)tr.append(action);
    else{const info=document.createElement('span');info.className='rowdesc';info.textContent=kind==='parity'?'Available':kind;tr.append(info);}
    return tr;
  }
  function render() {
    $('bytesCount').textContent=encoder.encode(input.value).length+' / 192 bytes';
    $('blocks').replaceChildren();
    $('result').textContent='';
    $('export').disabled=!evidence;
    $('recover').disabled=!encoded || marked.size===0 || marked.size>2;
    $('stats').textContent=encoded?`${encoded.data.length} data blocks · 2 parity blocks · ${encoded.size} bytes per block · ${encoded.data.length*encoded.size-encoded.length} padded bytes`:'No encoded set';
    if(!encoded) {
      $('status').textContent=error||'Encode the sample to begin.';$('status').className='status bad';return;
    }
    for(let i=0;i<encoded.data.length;i++){
      const missing=marked.has(i);
      const available=recovered?.data[i]||(missing?Array(encoded.size).fill(null):encoded.data[i]);
      const button=document.createElement('button');button.type='button';
      button.textContent=missing?'Unmark missing':'Mark missing';
      button.setAttribute('aria-pressed',String(missing));
      button.setAttribute('aria-label',`${missing?'Unmark missing':'Mark missing'} D${i+1}`);
      button.onclick=()=>{if(missing)marked.delete(i);else marked.add(i);recovered=null;evidence=null;error='';render();const replacement=$('blocks').querySelectorAll('button')[i];replacement?.focus();};
      $('blocks').append(row('D'+(i+1),available,missing?(recovered?'recovered':'erased'):'data',button));
    }
    $('blocks').append(row('P',encoded.p,'parity'),row('Q',encoded.q,'parity'));
    const n=marked.size;
    if(error){$('status').textContent=error;$('status').className='status bad';}
    else if(evidence){
      $('status').textContent=`Recovered ${n} / ${n} missing blocks. Exact byte match; both parity checks pass.`;
      $('status').className='status good';
    }else if(n>2){$('status').textContent=`${n} known erasures exceed the two-block limit. Recovery is disabled.`;$('status').className='status bad';}
    else{$('status').textContent=n?`${n} known erasure${n===1?'':'s'} — ready to recover.`:'All data present. Mark a missing block to test recovery.';$('status').className='status';}
    if(evidence) {
      const output=document.createElement('p');output.textContent=evidence.recoveredText;
      const check=document.createElement('p');check.className='mono';check.textContent=`Reference CRC-32 ${evidence.referenceCRC32.toUpperCase()} · recovered CRC-32 ${evidence.recoveredCRC32.toUpperCase()}`;
      $('result').append(output,check);
    }
  }
  function updateText() {
    $('bytesCount').textContent=encoder.encode(input.value).length+' / 192 bytes';
    encoded=null;marked=new Set();recovered=null;evidence=null;error='';
    render();$('status').textContent='Text or block count changed. Encode to rebuild the set.';$('status').className='status';
  }
  input.addEventListener('input',updateText); count.addEventListener('change',updateText);
  $('encode').onclick=build;
  $('sample').onclick=()=>{input.value=sample;count.value='6';build();};
  $('recover').onclick=()=>{
    if(!encoded||marked.size===0||marked.size>2)return;
    try {
      recovered=P.restore(encoded.data.map((x,i)=>marked.has(i)?null:x),encoded.p,encoded.q);
      const verified=P.verify(recovered.data,original,encoded.length);
      if(!verified.exact)throw new Error('Recovered bytes do not match the synthetic reference.');
      evidence={format:'archive-parity-desk/v1',syntheticDemo:true,fieldPolynomial:'0x11d',dataBlockCount:encoded.data.length,bytesPerBlock:encoded.size,paddingBytes:encoded.data.length*encoded.size-encoded.length,originalByteLength:encoded.length,erasedBlocks:recovered.holes.map(i=>'D'+(i+1)),sourceBytes:original,parityP:encoded.p,parityQ:encoded.q,recoveredDataBlocks:recovered.data,referenceCRC32:verified.originalCRC32,recoveredCRC32:verified.crc32,exactByteMatch:verified.exact,parityVerified:recovered.parityVerified,recoveredText:new TextDecoder().decode(Uint8Array.from(verified.bytes))};
      error='';
    }catch(e){error=e.message;evidence=null;recovered=null;}
    render();
  };
  $('export').onclick=()=>{
    if(!evidence)return;
    const u=URL.createObjectURL(new Blob([JSON.stringify(evidence,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a');a.href=u;a.download='archive-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  };
  input.value=sample;count.value='6';build();
})();
