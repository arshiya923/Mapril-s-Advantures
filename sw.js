const base=self.registration.scope
const prefix='mapril:'+base+':'
const key=prefix+'BUILD_VERSION'
const bundles=['APP_SCRIPT','APP_STYLE'].map(file=>new URL(file,base).href)
const documents=['./','index.html'].map(file=>new URL(file,base).href)
const media=['photo-worker.js','Estedad.woff2','icons/love/icon-192.avif','icons/love/icon-1024.avif','manifest.webmanifest'].map(file=>new URL(file,base).href)
const fallbacks=['icons/love/icon-192.webp','icons/love/icon-1024.webp','icons/love/icon-1024.png'].map(file=>new URL(file,base).href)
const smallIcon=new URL('icons/love/icon-192.png',base).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(key)
 await cache.addAll([...documents,...bundles,...media,smallIcon].map(url=>new Request(url,{cache:'no-cache'})))
 // Cache the smaller fallback only where AVIF decoding isn't available.
 try{
  const sample=await cache.match(new URL('icons/love/icon-192.avif',base).href)
  const bitmap=await createImageBitmap(await sample.blob())
  bitmap.close()
 }catch{await cache.addAll(fallbacks.slice(0,2))}
})()))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 const req=e.request,url=req.url
 if(req.method!=='GET')return
 if(documents.includes(url)){
  e.respondWith(fetch(req,{cache:'no-cache'}).catch(()=>caches.match(req,{cacheName:key})))
 }else if(bundles.includes(url)||media.includes(url)||url===smallIcon||fallbacks.includes(url)){
  e.respondWith((async()=>{
   const cache=await caches.open(key)
   const saved=await cache.match(req)
   if(saved)return saved
   const response=await fetch(req)
   if(response.ok)await cache.put(req,response.clone()).catch(()=>{})
   return response
  })())
 }
})

// A notification tap only opens the PWA. Sending a reply always takes a user tap.
function kissSession(){
 return new Promise(resolve=>{
  const req=indexedDB.open('daymark:'+new URL(base).pathname,1)
  req.onerror=()=>resolve(null)
  req.onupgradeneeded=()=>req.transaction.abort()
  req.onsuccess=()=>{
   const db=req.result
   try{
    const get=db.transaction('lists').objectStore('lists').get('mapril-session-v1')
    get.onsuccess=()=>resolve(get.result)
    get.onerror=()=>resolve(null)
   }catch{resolve(null)}finally{db.close()}
  }
 })
}
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let data
 try{data=event.data.json()}catch{return}
 const activity=data.type==='mapril-activity'
 if((!activity&&data.type!=='mapril-kiss')||![0,1].includes(data.partner))return
 const session=await kissSession()
 if(!session||session.partner!==data.partner||session.expires<=Date.now()){
  await (await self.registration.pushManager.getSubscription())?.unsubscribe()
  return
 }
 const options={body:String(data.body).slice(0,120),icon:new URL('icons/love/icon-192.png',base).href,
  tag:data.type+'-'+data.id,data:{partner:data.partner},vibrate:[90,60,110]}
 if(!activity&&self.Notification?.maxActions>0)options.actions=[{action:'reply',title:'Send a kiss back 💋'}]
 await self.registration.showNotification(activity?'Mapril’s Advantures':'Mapril’s Club 💋',options)
})()))
self.addEventListener('notificationclick',event=>{
 const note=event.notification
 const activity=note.tag.startsWith('mapril-activity-')
 if(!activity&&!note.tag.startsWith('mapril-kiss-'))return
 note.close()
 event.waitUntil((async()=>{
  const partner=note.data.partner,reply=event.action==='reply'
  const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const tab=tabs.find(c=>c.url.split('#')[0]===base||c.url.split('#')[0]===base+'index.html')
  if(tab){
   await tab.focus()
   tab.postMessage({type:activity?'mapril-activity':'mapril-kiss',partner,reply})
  }else await self.clients.openWindow(activity?base:base+(reply?'#reply-':'#kiss-')+partner)
 })())
})
