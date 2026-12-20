const cacheName='ciao-italia-a1849c385ea6bdd8'
const files=['./','./guide.css','./guide.js','./catalog.js','./gallery.js','./photographs.js','./insights.js','./box.js','./connection.js','./pin.js','./devices.js','./access.js','./trip.bin','./icon.svg','./ciao-180.png','./ciao-192.png','./ciao-512.png','./manifest.webmanifest','./assets/hero.webp']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(file=>new Request(file,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ciao-italia-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  const target=req.mode==='navigate'?'./':req
  const match=await cache.match(target)
  if(match)return match
  const reply=await fetch(req)
  if(reply.ok&&new URL(req.url).pathname.includes('/assets/'))await cache.put(req,reply.clone())
  return reply
 })())
})

