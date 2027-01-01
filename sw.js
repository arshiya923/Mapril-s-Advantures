const base=self.registration.scope
const prefix='mapril:'+base+':'
const key=prefix+'BUILD_VERSION'
const assets=['./','index.html','styles.css','phone.js','github.js','app.js','extras.js','offline.js','sessions.js','themes.js','themes.css','journal.js','features.js','world.svg','icons/love/apple-touch-icon.png','icons/love/favicon-32.png','icons/love/favicon-48.png','icons/love/icon-192.png','icons/love/icon-512.png','icons/love/icon-1024.png','manifest.webmanifest'].map(path=>new URL(path,base).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!assets.includes(e.request.url))return
 e.respondWith(fetch(e.request).catch(async()=> (await caches.open(key)).match(e.request)))
})
