// Snehal AI World API — first backend milestone.
// No secrets are stored here. This server does not generate AI videos yet.
const http = require('node:http');
const PORT = Number(process.env.PORT || 3000);
const origins = (process.env.ALLOWED_ORIGINS || 'https://snehalk1409-a11y.github.io').split(',').map(s=>s.trim());
const send = (res,status,body) => {res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body));};
const server = http.createServer((req,res)=>{
  const origin=req.headers.origin;
  if(origin && origins.includes(origin)){res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin');}
  res.setHeader('x-content-type-options','nosniff');
  if(req.method==='OPTIONS'){res.writeHead(204,{'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'Content-Type, Authorization'});return res.end();}
  const path=new URL(req.url,'http://localhost').pathname;
  if(req.method==='GET' && path==='/api/health')return send(res,200,{status:'ok',app:'Snehal AI World',service:'api',version:'0.1.0'});
  if(req.method==='GET' && path==='/api/capabilities')return send(res,200,{login:false,video_generation:false,payments:false,message:'Backend scaffold ready; integrations not yet configured.'});
  if(req.method==='POST' && path==='/api/videos')return send(res,503,{error:'VIDEO_ENGINE_NOT_CONFIGURED',message:'AI video generation is not connected yet. No credits have been charged.'});
  return send(res,404,{error:'NOT_FOUND'});
});
server.requestTimeout=15000;
server.listen(PORT,'0.0.0.0',()=>console.log('Snehal AI World API listening on '+PORT));
