// Versioned, atomic cache: HTML + JS + data always come from the same cache generation.
const V='gm61-final-2',ESSENTIAL=['./','index.html','core.js','inventory.json','wallpaper.jpg','manifest.webmanifest','icon-192.png','icon-512.png'],OPTIONAL=['supabase.js'],CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(V);await c.addAll(ESSENTIAL);/* any essential failure aborts install: old version keeps running */
 await Promise.all(OPTIONAL.map(f=>c.add(f).catch(()=>{})));try{await c.put(CDN,await fetch(CDN,{mode:'no-cors'}))}catch{}})()));
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('gm61-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.hostname.endsWith('supabase.co'))return;
 e.respondWith(caches.open(V).then(c=>c.match(r,{ignoreSearch:true})).then(h=>h||fetch(r)))});
