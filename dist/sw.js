// One complete, versioned set per installation path. Changing any shipped
// asset requires bumping the cache revision before publishing.
const root=new URL(self.registration.scope)
const prefix='huz-offline:'+root.pathname+':'
const cacheName=prefix+'v1'
const files=['./','manifest.webmanifest','style.css','app.js','queue.js','gestures.js',
 'backup.js','cards.json','lex.json','books.json','phrases.json','icon.png','icon-512.png','logo.svg','ural.svg']
const assets=new Set(files.map(path=>new URL(path,root).href))
const index=new URL('index.html',root)
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  // addAll is atomic. A failed download leaves the previous worker active.
  await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload',redirect:'error'})))
 })())
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const name of await caches.keys()){
   if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
  }
  await self.clients.claim()
 })())
})
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||request.headers.has('range'))return
 const url=new URL(request.url)
 if(url.origin!==root.origin)return
 const home=request.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===index.pathname)
 const key=home?root.href:url.href
 if(!assets.has(key))return
 event.respondWith((async()=>{
  // Respect login redirects and server errors on the original private host.
  if(home&&root.hostname.endsWith('.chatgpt.site')){
   try{return await fetch(request)}catch{}
  }
  const cache=await caches.open(cacheName)
  return await cache.match(key)||fetch(request)
 })())
})
