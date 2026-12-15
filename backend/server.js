// Snehal AI World API. Provider secrets must be configured in Render, never in GitHub.
const http=require('node:http');
const PORT=Number(process.env.PORT||3000);
const origins=(process.env.ALLOWED_ORIGINS||'https://snehalk1409-a11y.github.io').split(',').map(s=>s.trim()).filter(Boolean);
const providerReady=()=>Boolean(process.env.AI_VIDEO_API_KEY&&process.env.AI_VIDEO_PROVIDER);
function send(res,status,data){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin;
 if(origin&&origins.includes(origin)){res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin');}
 res.setHeader('access-control-allow-methods','GET, POST, OPTIONS');
 res.setHeader('access-control-allow-headers','Content-Type, Authorization');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 const path=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&path==='/api/health')return send(res,200,{status:'ok',app:'Snehal AI World',service:'api',version:'0.2.0',timestamp:new Date().toISOString()});
 if(req.method==='GET'&&path==='/api/capabilities')return send(res,200,{backend:true,login:'supabase-client',projects:'supabase-client',video_generation:false,video_provider_configured:providerReady(),payments:false,message:'Video provider integration is not enabled. No generation charges are possible.'});
 if(req.method==='POST'&&path==='/api/videos'){
  if(!origin||!origins.includes(origin))return send(res,403,{error:'ORIGIN_NOT_ALLOWED'});
  let body='';try{for await(const chunk of req){body+=chunk;if(body.length>20000)return send(res,413,{error:'REQUEST_TOO_LARGE'});}}catch{return send(res,400,{error:'INVALID_BODY'});}
  let payload;try{payload=JSON.parse(body)}catch{return send(res,400,{error:'INVALID_JSON'})}
  if(typeof payload.prompt!=='string'||payload.prompt.trim().length<3||payload.prompt.length>4000)return send(res,400,{error:'INVALID_PROMPT',message:'Prompt must be 3–4000 characters.'});
  return send(res,503,{error:'VIDEO_ENGINE_NOT_CONFIGURED',message:'Video generation is not connected yet. No credits have been charged.',provider_configured:providerReady()});
 }
 return send(res,404,{error:'NOT_FOUND'});
});
server.requestTimeout=15000;
server.listen(PORT,'0.0.0.0',()=>console.log('Snehal AI World API listening on '+PORT));
