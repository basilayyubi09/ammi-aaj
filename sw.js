const C='ammi-13',F=['./','index.html','data.json','manifest.webmanifest','figtree.woff2','icon-192.png','icon-512.png','icon-180.png','badge.png','config.js','cloud.js','ur.js','nastaliq.woff2',...['app','auth','firestore','messaging'].map(x=>`fb/firebase-${x}-compat.js`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
/* pehle internet se naya version, internet na ho to phone wala */
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r.mode==='navigate'?r:new Request(r,{cache:'no-cache'})).then(x=>{if(x.ok){const y=x.clone();caches.open(C).then(c=>c.put(r,y))}return x}).catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||(r.mode==='navigate'?caches.match('index.html'):Response.error()))))});
/* notification */
self.addEventListener('push',e=>{let d={};try{d=e.data.json().data||{}}catch{}e.waitUntil(self.registration.showNotification(d.title||'Ammi aaj kaa pakaye ke',{body:d.body||'',dir:'auto',icon:'icon-192.png',badge:'badge.png',tag:d.tag||d.title,data:{url:d.url||'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(w=>w.length?w[0].focus():clients.openWindow(e.notification.data.url)))});
