// Network-first public landing only. No authentication, account, admin, API or generated-video data is cached.
const VERSION='saw-offline-v1',offline=new URL('./saw-offline.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(VERSION).then(cache=>cache.add(offline))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('saw-offline-')&&k!==VERSION).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||event.request.mode!=='navigate'||url.origin!==self.location.origin)return;
 const paths=['./','./index.html','./talking-objects.html'].map(p=>new URL(p,self.registration.scope).pathname);
 if(!paths.includes(url.pathname))return;
 event.respondWith(fetch(event.request).catch(()=>caches.match(offline).then(r=>r||Response.error())));
});
