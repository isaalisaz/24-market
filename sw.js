// يحفظ ملفات التطبيق حتى يشتغل بدون إنترنت.
const C='24hours-v5',F=['./','index.html','app.js','catalog.js','decode.js','store.js','shop.js','sign.jpg','icon-192.png','icon-512.png','manifest.webmanifest'];
const Z='https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(async c=>{await c.addAll(F);await c.add(new Request(Z,{mode:'no-cors'})).catch(()=>{})}).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('24hours-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const own=new URL(r.url).origin===location.origin;
  const net=()=>fetch(r).then(x=>{if(x.ok||x.type==='opaque'){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(r,y)))}return x});
  e.respondWith(own?net().catch(async()=>await caches.match(r,{ignoreSearch:true})||(r.mode==='navigate'?caches.match('index.html'):Response.error())):caches.match(r).then(x=>x||net()))});
