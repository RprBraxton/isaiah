const C="isaiah-v8";const A=["./","sync.js","vendor/supabase.js","assets/avatar/neutral.png","assets/avatar/happy.png","assets/avatar/sleepy.png","assets/avatar/feeding.png","index.html","styles.css","app.js","data.js","tracker.js","headsup.js","growth.js","who-data.js","headsup-data.js","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>{const f=fetch(e.request).then(n=>{if(n.ok)caches.open(C).then(c=>c.put(e.request,n.clone()));return n}).catch(()=>r||caches.match("index.html"));return r||f}))});
