const base=self.registration.scope
const prefix='mapril:'+base+':'
const key=prefix+'BUILD_VERSION'
const assets=['./','index.html','styles.css','Estedad.woff2','Estedad-OFL.txt','phone.js','github.js','app.js','extras.js','offline.js','sessions.js','themes.js','kisses.js','adventures.js','themes.css','journal.js','features.js','icons/love/icon-192.png','icons/love/icon-1024.png','manifest.webmanifest'].map(path=>new URL(path,base).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!assets.includes(e.request.url))return
 e.respondWith(fetch(e.request).catch(async()=> (await caches.open(key)).match(e.request)))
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
