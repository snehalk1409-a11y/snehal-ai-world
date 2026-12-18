/* On-device eSpeak NG speech: pinned open-source distribution (GPL-3.0-or-later).
 * https://github.com/ianmarmour/espeak-ng.js
 * No dialogue is sent to an external speech service. Only engine files are fetched.
 */
const base='https://cdn.jsdelivr.net/npm/espeak-ng@1.0.2/dist/';
const supported=new Set(['as','bn','gu','hi','kn','kok','ml','mr','ne','or','pa','sd','ta','te','ur','en']);
let enginePromise;
async function engine(){
  if(!enginePromise)enginePromise=Promise.all([import(base+'espeak-ng.js'),fetch(base+'espeak-ng.wasm').then(async r=>{if(!r.ok)throw Error('Voice engine download failed');return new Uint8Array(await r.arrayBuffer())})]).catch(e=>{enginePromise=null;throw e});
  return enginePromise;
}
self.onmessage=async ({data})=>{
  const {id,text,language,pitch=50}=data||{};
  try{
    const lang=String(language||'').split('-')[0].toLowerCase();
    if(!supported.has(lang))throw Error('Automatic voice not available in this language. Attach a recording.');
    if(typeof text!=='string'||!text.trim()||text.length>180)throw Error('Invalid dialogue line.');
    const [{default:ESpeak},wasmBinary]=await engine();
    const instance=await ESpeak({wasmBinary,arguments:['-v',lang,'-s','150','-p',String(Math.max(0,Math.min(99,Number(pitch)||50))),'-w','out.wav','--',text],print:()=>{},printErr:()=>{}});
    const bytes=instance.FS.readFile('out.wav');
    if(bytes.length<46||String.fromCharCode(...bytes.subarray(0,4))!=='RIFF')throw Error('Voice engine returned no audio.');
    const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
    self.postMessage({id,buffer},[buffer]);
  }catch(e){self.postMessage({id,error:e?.message||'Voice generation failed.'})}
};
