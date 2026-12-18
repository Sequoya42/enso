const V='enso-v10';const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==location.origin&&!/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return;
  if(e.request.mode==='navigate'&&/\/(index\.html)?$/.test(u.pathname)){ // the app shell: cached copy first so no network state can hold it up; refresh it in the background
    const net=fetch(e.request).then(r=>{if(r.ok){const c=r.clone();return caches.open(V).then(x=>x.put('./index.html',c)).then(()=>r)}return r});
    e.waitUntil(net.catch(()=>{}));
    e.respondWith(caches.match('./index.html').then(c=>c||net));return}
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request,{signal:AbortSignal.timeout(10e3)}).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r})))});
