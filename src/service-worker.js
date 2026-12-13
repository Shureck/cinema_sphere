const root = new URL(self.registration.scope)
const prefix = 'cinema-sphere:'+root.pathname+':'
const key=prefix+'__VERSION__'
const files=__FILES__
const list=new Set(files.map(path=>new URL(path,root).pathname))
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(key).then(cache=>cache.addAll(files.map(path=>new Request(new URL(path,root),{cache:'reload'})))).then(()=>self.skipWaiting()))
})
self.addEventListener('message',e=>{if(e.data==='activate')self.skipWaiting()})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method!=='GET'||url.origin!==root.origin)return
  if(url.pathname===root.pathname)url.pathname+='index.html'
  if(!list.has(url.pathname))return
  url.search=''
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).then(r=>r.ok?r:Promise.reject()).catch(async()=>await (await caches.open(key)).match(url.href)))
    return
  }
  event.respondWith(caches.open(key).then(async cache=>(await cache.match(url.href))||fetch(event.request)))
})
