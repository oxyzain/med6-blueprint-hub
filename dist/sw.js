const assets=["app.js","app.webmanifest","assets/cairo-license.txt","assets/cairo.woff2","assets/icon-192.png","assets/icon-512.png","assets/manrope-license.txt","assets/manrope.woff2","assets/mark.svg","assets/study.svg","assets/supabase-licenses.txt","assets/touch.png","blueprint.v1.json","community.js","core.js","index.html","store.js","styles.css","sync.js","ui.js"]
const prefix='med6-'+self.registration.scope+'-',version=prefix+'40704d8bda399eab'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version)
 await Promise.all(assets.map(async f=>{
  const u=new URL(f,self.registration.scope)
  const res=await fetch(f==='index.html'?self.registration.scope:u,{cache:'reload'})
  if(!res.ok||res.redirected||(!f.endsWith('html')&&res.headers.get('content-type')?.includes('text/html')))throw Error('Bad asset')
  await cache.put(u,res)
 }))
})()))
self.addEventListener('message',e=>{if(e.data==='activate')self.skipWaiting()})
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 const path=req.url.slice(self.registration.scope.length).split(/[?#]/)[0]||'index.html'
 if(assets.includes(path))event.respondWith(caches.open(version).then(cache=>cache.match(new URL(path,self.registration.scope))).then(r=>r||fetch(req)))
})
