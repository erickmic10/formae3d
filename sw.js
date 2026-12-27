// rede primeiro (você sempre vê a versão nova); sem internet, usa a última cópia
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(clients.claim()));
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r).then(x=>{const k=x.clone();caches.open("f3d").then(c=>c.put(r,k));return x}).catch(()=>caches.match(r)));
});
