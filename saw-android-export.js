/* Android message bridge is injected only by the Snehal AI World Android app.
   Browser export remains the existing download link. */
(function(){
 'use strict';
 const native=window.SawAndroid;
 if(!native||typeof native.postMessage!=='function')return;
 const download=document.getElementById('download'), status=document.getElementById('shareStatus');
 let inFlight=false, resolveReply=null;
 native.onmessage=event=>{
  const complete=resolveReply;if(!complete)return;
  resolveReply=null;
  try{const response=JSON.parse(event.data);complete(response.ok?null:new Error(response.error||'Unable to save video.'))}catch{complete(new Error('Invalid app response.'))}
 };
 function send(message){
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{resolveReply=null;reject(new Error('Android storage did not respond. Please try again.'))},30000);
   resolveReply=err=>{clearTimeout(timer);err?reject(err):resolve()};
   try{native.postMessage(JSON.stringify(message))}catch(e){clearTimeout(timer);resolveReply=null;reject(e)}
  });
 }
 download.textContent='Save video to device';
 download.addEventListener('click',async event=>{
  event.preventDefault();
  if(inFlight||!download.href.startsWith('blob:'))return;
  inFlight=true;download.setAttribute('aria-disabled','true');status.textContent='Saving video to your device…';
  try{
   const blob=await(await fetch(download.href)).blob(),mime=blob.type.split(';')[0];
   if(!['video/mp4','video/webm'].includes(mime)||!blob.size||blob.size>250*1024*1024)throw new Error('Choose an MP4 or WebM export under 250 MB.');
   await send({action:'start',mime,size:blob.size});
   const chunkSize=192*1024;
   for(let offset=0;offset<blob.size;offset+=chunkSize){
    const bytes=new Uint8Array(await blob.slice(offset,offset+chunkSize).arrayBuffer());
    let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    await send({action:'chunk',data:btoa(binary)});
    status.textContent='Saving video… '+Math.min(100,Math.round((offset+bytes.length)/blob.size*100))+'%';
   }
   await send({action:'finish'});status.textContent='Saved to Movies / Snehal AI World. Use the Android share dialog or your Gallery to share.';
  }catch(e){try{await send({action:'cancel'})}catch{}status.textContent=e.message||'Could not save. Try again.'}
  finally{inFlight=false;download.removeAttribute('aria-disabled')}
 });
})();
