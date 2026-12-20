// Snehal AI World API. Secrets belong in Render environment settings only.
const http=require('node:http');
const {entitlement}=require('./entitlements');
const plans=Object.freeze([{id:'starter',name:'Starter',priceINR:100},{id:'creator',name:'Creator',priceINR:299},{id:'pro',name:'Pro',priceINR:499}]);
const PORT=Number(process.env.PORT||3000);
const origins=(process.env.ALLOWED_ORIGINS||'https://snehalk1409-a11y.github.io').split(',').map(s=>s.trim()).filter(Boolean);
const supabaseUrl=(process.env.SUPABASE_URL||'').replace(/\/$/,'');
const supabasePublicKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||'';
const replicateToken=process.env.REPLICATE_API_TOKEN||'';
const replicateModel=process.env.REPLICATE_MODEL||'';
const maxDailyJobs=Math.max(0,Math.min(20,Math.floor(Number(process.env.MAX_DAILY_VIDEO_JOBS||0)||0)));
const jobs=new Map();
const usage=new Map(); // Additional provider-side spending cap is REQUIRED before enabling paid jobs.
function send(res,status,data){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));}
function providerReady(){return Boolean(paidRequestsAllowed()&&process.env.ENABLE_PAID_VIDEO==='true'&&replicateToken&&replicateModel&&maxDailyJobs>0&&supabaseUrl&&supabasePublicKey);}
async function publicConfig(){
 if(!supabaseUrl||!supabasePublicKey)return null;
 try{const response=await fetch(supabaseUrl+'/rest/v1/rpc/saw_public_config',{method:'POST',headers:{apikey:supabasePublicKey,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});if(!response.ok)return null;const d=await response.json();return d&&Number.isInteger(d.starter_inr)&&Number.isInteger(d.creator_inr)&&Number.isInteger(d.pro_inr)?d:null}catch{return null}
}
// Fail closed. Existing provider settings alone cannot enable paid jobs.
// A persisted spending ledger / provider budget integration is not yet configured.
function paidRequestsAllowed(){return false;}
async function auth(req){
 const token=(req.headers.authorization||'').match(/^Bearer (.+)$/i)?.[1];
 if(!token||!supabaseUrl||!supabasePublicKey)return null;
 const response=await fetch(supabaseUrl+'/auth/v1/user',{headers:{apikey:supabasePublicKey,Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
 if(!response.ok)return null;
 const user=await response.json();return user&&user.id?user:null;
}
async function readBody(req){
 let body='';for await(const chunk of req){body+=chunk;if(body.length>20000)throw Error('REQUEST_TOO_LARGE');}
 try{return JSON.parse(body)}catch{throw Error('INVALID_JSON')}
}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin;
 res.setHeader('x-frame-options','DENY');
 res.setHeader('referrer-policy','no-referrer');
 res.setHeader('x-content-type-options','nosniff');
 res.setHeader('permissions-policy','camera=(), microphone=(), geolocation=()');
 if(origin&&origins.includes(origin)){res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin');}
 res.setHeader('access-control-allow-methods','GET, POST, OPTIONS');
 res.setHeader('access-control-allow-headers','Content-Type, Authorization');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 const path=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&(path==='/api/health'||path==='/'))return send(res,200,{status:'ok',app:'Snehal AI World',service:'api',version:'0.4.5',timestamp:new Date().toISOString()});
 if(req.method==='GET'&&path==='/api/capabilities')return send(res,200,{backend:true,login:'supabase-client',projects:'supabase-client',talking_cloud_drafts:true,export_history:'metadata-only',video_generation:providerReady(),video_provider_configured:Boolean(replicateToken&&replicateModel),payments:false,account_access:true,founder_console:true,auth_configured:Boolean(supabaseUrl&&supabasePublicKey),browser_storyboard:true,voice_generation:false,talking_objects:{renderer:'local-procedural',max_characters:4,synthetic_speech:'on-device-espeak-ng',export:'MP4/WebM according to browser',neural_video:false},message:providerReady()?'Video requests enabled with configured limits.':'Video generation disabled until provider, auth and spending controls are configured.'});
 if(req.method==='GET'&&path==='/api/plans'){
  const config=await publicConfig();
  const catalog=config?plans.map(p=>({...p,priceINR:config[p.id+'_inr']})):plans;
  return send(res,200,{currency:'INR',interval:'month',plans:catalog,source:config?'founder_config':'default_preview',checkoutEnabled:false,creditsConfigured:false,founderSubscriptionFeeINR:0,premiumPaused:true});
 }
 if(req.method==='GET'&&path==='/api/access'){
  if(!origin||!origins.includes(origin))return send(res,403,{error:'ORIGIN_NOT_ALLOWED'});
  if(!supabaseUrl||!supabasePublicKey)return send(res,503,{error:'AUTH_NOT_CONFIGURED'});
  let user;try{user=await auth(req)}catch{return send(res,503,{error:'AUTH_UNAVAILABLE'})}
  if(!user)return send(res,401,{error:'AUTH_REQUIRED'});
  return send(res,200,{...entitlement(user),localStudioFree:true,paymentsEnabled:false,providerEnabled:providerReady()});
 }
 if(req.method==='GET'&&/^\/api\/videos\/[a-zA-Z0-9_-]+$/.test(path)){
  if(!origin||!origins.includes(origin))return send(res,403,{error:'ORIGIN_NOT_ALLOWED'});
  let user;try{user=await auth(req)}catch{return send(res,503,{error:'AUTH_UNAVAILABLE'})}
  if(!user)return send(res,401,{error:'AUTH_REQUIRED'});
  const id=path.split('/').pop();
  if(jobs.get(id)!==user.id)return send(res,404,{error:'VIDEO_NOT_FOUND'});
  try{
   const response=await fetch('https://api.replicate.com/v1/predictions/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+replicateToken},signal:AbortSignal.timeout(8000)});
   if(!response.ok)return send(res,502,{error:'PROVIDER_STATUS_UNAVAILABLE'});
   const data=await response.json();
   const output=typeof data.output==='string'?data.output:Array.isArray(data.output)?data.output.filter(x=>typeof x==='string'):[];
   return send(res,200,{id:data.id,status:data.status,output,error:data.error?'Generation failed':null});
  }catch{return send(res,502,{error:'PROVIDER_UNAVAILABLE'})}
 }
 if(req.method==='POST'&&path==='/api/voice')return send(res,503,{error:'VOICE_ENGINE_NOT_CONFIGURED',message:'Use the free browser voice preview. Paid voice generation is not enabled.'});
 if(req.method==='POST'&&path==='/api/videos'){
  if(!origin||!origins.includes(origin))return send(res,403,{error:'ORIGIN_NOT_ALLOWED'});
  let payload;try{payload=await readBody(req)}catch(e){return send(res,e.message==='REQUEST_TOO_LARGE'?413:400,{error:e.message})}
  if(typeof payload.prompt!=='string'||payload.prompt.trim().length<3||payload.prompt.length>4000)return send(res,400,{error:'INVALID_PROMPT',message:'Prompt must be 3–4000 characters.'});
  if(!providerReady())return send(res,503,{error:'VIDEO_ENGINE_NOT_CONFIGURED',message:'Paid video generation is disabled. No credits charged.'});
  let user;try{user=await auth(req)}catch{return send(res,503,{error:'AUTH_UNAVAILABLE'})}
  if(!user)return send(res,401,{error:'AUTH_REQUIRED'});
  if(!entitlement(user).premiumEligible)return send(res,403,{error:'TRIAL_EXPIRED',message:'Premium trial expired. Local animation is still free; subscriptions are not available yet.'});
  const today=new Date().toISOString().slice(0,10),key=today+':'+user.id;
  for(const k of usage.keys())if(!k.startsWith(today+':'))usage.delete(k);
  const count=usage.get(key)||0;
  if(count>=maxDailyJobs)return send(res,429,{error:'DAILY_LIMIT_REACHED'});
  // Reserve before calling provider; a failed request still counts to prevent repeated paid attempts.
  usage.set(key,count+1);
  try{
   const response=await fetch('https://api.replicate.com/v1/models/'+replicateModel+'/predictions',{
    method:'POST',headers:{Authorization:'Bearer '+replicateToken,'Content-Type':'application/json','Prefer':'wait=0'},
    body:JSON.stringify({input:{prompt:payload.prompt.trim()}}),signal:AbortSignal.timeout(12000)
   });
   const data=await response.json();
   if(!response.ok)return send(res,502,{error:'PROVIDER_REJECTED',message:'Video provider rejected the request.',provider_status:response.status});
   if(!data.id)return send(res,502,{error:'INVALID_PROVIDER_RESPONSE'});
   jobs.set(data.id,user.id);
   return send(res,202,{id:data.id,status:data.status||'starting',message:'Request accepted; poll GET /api/videos/{id} for status and output.'});
  }catch{return send(res,502,{error:'PROVIDER_UNAVAILABLE'})}
 }
 return send(res,404,{error:'NOT_FOUND'});
});
server.requestTimeout=20000;
server.listen(PORT,'0.0.0.0',()=>console.log('Snehal AI World API listening on '+PORT));
