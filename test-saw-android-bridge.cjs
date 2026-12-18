const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('saw-android-export.js','utf8');
const file=fs.readFileSync('saw-demo.mp4');
async function test(mime='video/mp4', fail=false){
 let clicks=[],status={textContent:''},messages=[],chunks=[],download={textContent:'Download video',href:'blob:real-preview',attrs:{},addEventListener(name,fn){if(name==='click')clicks.push(fn)},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}};
 const native={postMessage(raw){const m=JSON.parse(raw);messages.push(m.action);if(m.action==='chunk')chunks.push(Buffer.from(m.data,'base64'));queueMicrotask(()=>native.onmessage({data:JSON.stringify({ok:!(fail&&m.action==='chunk'),error:'Storage unavailable'})}))}};
 vm.runInNewContext(script,{window:{SawAndroid:native},document:{getElementById(id){return id==='download'?download:status}},setTimeout,clearTimeout,fetch:async()=>({blob:async()=>new Blob([file],{type:mime})}),btoa,Blob,Uint8Array});
 assert.equal(download.textContent,'Save video to device');await clicks[0]({preventDefault(){}});
 return {messages,status:status.textContent,bytes:Buffer.concat(chunks),attrs:download.attrs};
}
(async()=>{
 const good=await test();assert.deepEqual(good.bytes,file);assert.deepEqual(good.messages,['start','chunk','chunk','finish']);assert.match(good.status,/Saved to Movies/);assert.equal(good.attrs['aria-disabled'],undefined);
 const invalid=await test('text/html');assert.deepEqual(invalid.messages,['cancel']);assert.match(invalid.status,/MP4 or WebM/);
 const bad=await test('video/mp4',true);assert.deepEqual(bad.messages,['start','chunk','cancel']);assert.match(bad.status,/Storage unavailable/);
 vm.runInNewContext(script,{window:{},document:{getElementById(){throw Error('Browser fallback changed')}}});
 console.log('PASS: real MP4 chunk bytes identical, successful finish, invalid MIME rejected, storage failure cancelled, browser fallback preserved.');
})().catch(e=>{console.error(e);process.exitCode=1});
