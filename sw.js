const V='enso-v9';const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==location.origin&&!/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return;
  const isPage=e.request.mode==='navigate';
  if(isPage){ // network first, but a stalled connection falls back to the cached page after 3s
    const net=fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put('./index.html',c))}return r});
    const cached=()=>caches.match('./index.html').then(c=>c||net);
    e.respondWith(Promise.race([net,new Promise(r=>setTimeout(r,3000))]).then(r=>r||cached(),cached));return}
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request,{signal:AbortSignal.timeout(10e3)}).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r})))});
