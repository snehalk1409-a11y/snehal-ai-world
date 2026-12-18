// Runs against the app's debuggable preview APK in an isolated CI emulator.
// No test-only API or debugging changes are shipped in the release app.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const base='http://127.0.0.1:9222';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let page;
for(let i=0;i<30;i++){
  try{
    const pages=await (await fetch(base+'/json/list')).json();
    page=pages.find(p=>p.url?.startsWith('https://snehalk1409-a11y.github.io/snehal-ai-world/talking-objects.html'));
    if(page)break;
  }catch{}
  await sleep(2000);
}
assert(page,'Talking Objects Studio not found in the Android WebView');
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
let seq=0;
const pending=new Map();
ws.addEventListener('message',event=>{
  const obj=JSON.parse(event.data);
  if(obj.id&&pending.has(obj.id)){const {resolve,reject,timer}=pending.get(obj.id);pending.delete(obj.id);clearTimeout(timer);obj.error?reject(Error(JSON.stringify(obj.error))):resolve(obj.result);}
});
function command(method,params={}){
  const id=++seq;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('Timed out: '+method));},120000);
    pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression){
  const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.text+' '+(r.exceptionDetails.exception?.description||''));
  return r.result.value;
}
async function tap(selector){
  // Real page button handler under CDP user activation. Device touch/nav was tested by the native smoke script.
  const r=await command('Runtime.evaluate',{expression:`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.hidden||e.disabled)throw Error('Not available: '+${JSON.stringify(selector)});e.click();return true})()`,userGesture:true,returnByValue:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  assert.equal(r.result.value,true);
}
let evidence={};
try{
  evidence.capabilities=await evaluate(`({url:location.href,bridge:typeof window.SawAndroid?.postMessage==='function',recorder:typeof MediaRecorder==='function',capture:typeof document.querySelector('#stage')?.captureStream==='function',size:[document.querySelector('#stage').width,document.querySelector('#stage').height]})`);
  console.log('Capabilities:',JSON.stringify(evidence.capabilities));
  assert(evidence.capabilities.bridge&&evidence.capabilities.recorder&&evidence.capabilities.capture,'Recording or native saving is unsupported on this WebView');
  // Keep the actual default Marathi conversation, subtitles, free speech and 1080p portrait settings.
  evidence.settings=await evaluate(`({language:document.querySelector('#language').value,quality:document.querySelector('#quality').value,ratio:document.querySelector('#ratio').value,autoVoice:document.querySelector('#autoVoice').checked,captions:document.querySelector('#captions').checked,script:document.querySelector('#script').value})`);
  console.log('Settings:',JSON.stringify(evidence.settings));
  assert.equal(evidence.settings.quality,'1080');assert.equal(evidence.settings.ratio,'9:16');assert(evidence.settings.autoVoice,'Automatic speech is not enabled');
  assert.match(evidence.settings.language,/^mr/);
  await tap('#export');
  let last='';
  for(let i=0;i<150;i++){
    const current=await evaluate(`({status:document.querySelector('#status').textContent,done:!document.querySelector('#result').hidden,src:document.querySelector('#download').href})`);
    if(current.status!==last){console.log(current.status);last=current.status;}
    if(/Export stopped|recording failed|Cancelled or no video/i.test(current.status))throw Error(current.status);
    if(current.done&&current.src.startsWith('blob:')){
      evidence.export=await evaluate(`(async()=>{const b=await(await fetch(document.querySelector('#download').href)).blob();return {type:b.type,bytes:b.size,status:document.querySelector('#status').textContent,width:document.querySelector('#stage').width,height:document.querySelector('#stage').height,download:document.querySelector('#download').textContent}})()`);
      break;
    }
    await sleep(2000);
  }
  assert(evidence.export,'Video creation did not complete');
  assert.match(evidence.export.status,/spoken dialogue included/);
  assert(evidence.export.bytes>10000);
  assert.equal(evidence.export.width,1080);assert.equal(evidence.export.height,1920);
  assert.match(evidence.export.download,/Save video to device/i);
  await tap('#download');
  for(let i=0;i<100;i++){
    const status=await evaluate("document.querySelector('#shareStatus').textContent");
    if(status.startsWith('Saved to Movies')){evidence.save=status;break;}
    if(/unable to save|could not save|did not respond|invalid app response/i.test(status))throw Error(status);
    await sleep(1000);
  }
  assert(evidence.save,'Android native storage confirmation not received');
  console.log('PASS Android WebView generated real 1080p Marathi video with speech and saved it to native device storage:',JSON.stringify(evidence.export));
}finally{
  await writeFile('android-smoke/video-evidence.json',JSON.stringify(evidence,null,2));
  ws.close();
}
