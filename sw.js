/* Generated per build: cache name = content hash, so HTML, CSS, JS and data always come from one generation. */
const V='gm62-a57e0584',ESSENTIAL=["./", "index.html", "inventory.json?v=a57e0584", "wallpaper.jpg", "manifest.webmanifest", "icon-192.png", "icon-512.png"],OPTIONAL=['supabase.js'],CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(V);await c.addAll(ESSENTIAL);/* any failure aborts install: the old version keeps running */
 await Promise.all(OPTIONAL.map(f=>c.add(f).catch(()=>{})));try{await c.put(CDN,await fetch(CDN,{mode:'no-cors'}))}catch{}})()));
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^gm6\d-/.test(x)&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.hostname.endsWith('supabase.co'))return;
 e.respondWith(caches.open(V).then(c=>c.match(r,{ignoreSearch:r.mode==='navigate'})).then(h=>h||fetch(r)))});
