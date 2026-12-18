'use strict';
// Integration test: catalog is loaded from private Supabase RPC's public wrapper,
// but paid video stays disabled even if provider env values exist.
const assert=require('node:assert/strict');
const http=require('node:http');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
(async()=>{
 const mock=http.createServer((req,res)=>{
   assert.equal(req.url,'/rest/v1/rpc/saw_public_config');
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify({starter_inr:110,creator_inr:310,pro_inr:510,trial_hours:24,payments_enabled:false}));
 });
 mock.listen(0,'127.0.0.1');await once(mock,'listening');
 const reserver=http.createServer();reserver.listen(0,'127.0.0.1');await once(reserver,'listening');const port=reserver.address().port;await new Promise(r=>reserver.close(r));
 const child=spawn(process.execPath,[require.resolve('./server.js')],{env:{...process.env,PORT:String(port),SUPABASE_URL:'http://127.0.0.1:'+mock.address().port,SUPABASE_PUBLISHABLE_KEY:'test-key',ENABLE_PAID_VIDEO:'true',MAX_DAILY_VIDEO_JOBS:'20',REPLICATE_API_TOKEN:'unused-test-key',REPLICATE_MODEL:'unused/test'},stdio:['ignore','pipe','inherit']});
 try{
  await Promise.race([once(child.stdout,'data'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Server did not start')),5000))]);
  const root='http://127.0.0.1:'+port;
  const catalog=await fetch(root+'/api/plans').then(r=>r.json());
  assert.equal(catalog.source,'founder_config');assert.deepEqual(catalog.plans.map(p=>p.priceINR),[110,310,510]);assert.equal(catalog.checkoutEnabled,false);
  const capabilities=await fetch(root+'/api/capabilities').then(r=>r.json());assert.equal(capabilities.video_generation,false);assert.equal(capabilities.founder_console,true);
  const req=await fetch(root+'/api/videos',{method:'POST',headers:{origin:'https://snehalk1409-a11y.github.io','content-type':'application/json'},body:JSON.stringify({prompt:'test request must never incur a paid charge'})});
  assert.equal(req.status,503);assert.equal((await req.json()).error,'VIDEO_ENGINE_NOT_CONFIGURED');
  console.log('Founder catalog integration and fail-closed paid generation: 7 assertions passed.');
 }finally{child.kill();await new Promise(r=>mock.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
