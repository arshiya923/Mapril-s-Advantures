'use strict'
// The offline record contains only an encrypted journal. The GitHub token
// and the sign-in credentials are never written to IndexedDB.
function deviceRecord(index,write){
 return new Promise((resolve,reject)=>{
  if(!db)return reject(Error(tr('Local storage unavailable')))
  const tx=db.transaction('lists',write?'readwrite':'readonly')
  const store=tx.objectStore('lists'),id='offline-'+index
  const request=store.get(id)
  let result,reason
  request.onsuccess=()=>{
   result=request.result
   if(write)try{
    result=write(result)
    if(result)store.put(result,id)
    else store.delete(id)
   }catch(error){reason=error;tx.abort()}
  }
  tx.oncomplete=()=>resolve(result)
  tx.onabort=()=>reject(reason||Error(tr('Could not save the offline copy.')))
 })
}
async function offlineKey(material,salt){
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-512'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function deviceStore(material,index,create=false,repo='',savedKey=null){
 if(!db){
  if(create)throw Error(tr('Local storage unavailable'))
  return null
 }
 const record=await deviceRecord(index)
 if((!record&&!create)||(!material&&!savedKey))return null
 const salt=record?.salt||crypto.getRandomValues(new Uint8Array(24))
 const key=savedKey??await offlineKey(material,salt)
 let version=record?.version,saved
 if(record){
  try{
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},key,record.payload)
   saved=JSON.parse(new TextDecoder().decode(plain))
   if(saved.index!==index||repo&&saved.repo!==repo)return null
   repo=saved.repo
  }catch{return null}
 }
 function verify(current){
  if(current?.version!==version)throw Error(tr('Offline copy changed in another tab. Reopen the list.'))
 }
 return {
  saved,key,since:saved?.since||'',loginSalt:saved?.loginSalt,
  photo:(name,value)=>cachedPhoto(index,repo,key,name,value),
  async put(snapshot,dirty,base=null,cleanup=dirty?this.saved?.cleanup:undefined){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const value={index,repo,dirty,base,cleanup,since:this.since,loginSalt:this.loginSalt,sha:snapshot.sha,book:book(snapshot.rows,snapshot.meta)}
   const bytes=new TextEncoder().encode(JSON.stringify(value))
   const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes)
   const next=crypto.randomUUID()
   await deviceRecord(index,current=>{verify(current);return {version:next,salt,iv,payload}})
   version=next
   this.saved=value
  },
  async remove(){await deviceRecord(index,current=>{verify(current);return null})}
 }
}
async function offlineLogin(number,password,remembered=null){
 if(remembered){
  if(!remembered.offlineKey)return null
  const store=await deviceStore(null,remembered.partner,false,'',remembered.offlineKey)
  if(!store?.saved)return null
  return {partner:remembered.partner,store,since:store.since,offlineOnly:true,key:remembered.key}
 }
 const bytes=new TextEncoder().encode(JSON.stringify([normalizePhone(number),password]))
 const material=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey'])
 const stores=await Promise.all([0,1].map(i=>deviceStore(material,i)))
 const store=stores.find(s=>s?.saved)
 if(!store)throw Error(tr('No offline copy for these credentials. Connect to the internet and unlock first.'))
 const salt=store.loginSalt&&Uint8Array.from(atob(store.loginSalt),c=>c.charCodeAt(0))
 const key=salt&&await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-512'},material,{name:'AES-GCM',length:256},false,['decrypt'])
 return {partner:store.saved.index,store,since:store.since,offlineOnly:true,key}
}
function deviceSnapshot(store){
 return {sha:store.saved.sha,...readBook(store.saved.book)}
}
function offlineBanner(){
 const el=$('#offlineStatus')
 el.replaceChildren()
 if(!remote)return
 const client=remote.sharedList
 if(remote.conflict){
  el.textContent=tr('GitHub changed while you were offline. Your edits are safe here.')
  const backup=document.createElement('button')
  backup.textContent=tr('Export my version')
  backup.onclick=()=>downloadBook(book(tasks,meta))
  const discard=document.createElement('button')
  discard.textContent=tr('Use GitHub version')
  discard.onclick=()=>promptAction(tr('Discard offline edits?'),tr('Export your version first to keep a copy.'),tr('Use GitHub version'),async()=>{
   const session=remote
   lock(true)
   try{
    const snapshot=await session.sharedList()
    await session.sharedList.store.put(snapshot,false)
    session.conflict=false
    displayRemote(snapshot)
   }catch(error){notify(message(error))}finally{lock(false)}
  })
  el.append(backup,discard)
 }else if(client.offlineOnly||!navigator.onLine){
  el.textContent=tr(client.store?'Offline · Saved on this device':'Offline · Reconnect to save changes')
  if(client.offlineOnly&&navigator.onLine)el.textContent=tr('Reconnecting…')
 }
 if(el.textContent)mode.textContent=tr('On this device')
}

// Serialize short device transactions separately from the network.
function serialize(session,work){
 const result=(session.local||Promise.resolve()).then(work)
 session.local=result.catch(()=>{})
 return result
}
function queueEdit(session,update,after){
 session.request++
 return serialize(session,async()=>{
  if(remote!==session)return
  const store=session.sharedList.store
  const details=structuredClone(meta)
  const rows=mutate(update,structuredClone(tasks),details)
  const snapshot={sha:session.sha,rows,meta:details}
  const base=store.saved?.dirty?store.saved.base:book(tasks,meta)
  await store.put(snapshot,true,base)
  if(remote!==session)return
  after?.()
  displayRemote(snapshot)
 }).catch(error=>notify(message(error)))
}
const sameValue=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
// The encrypted baseline lets independent changes survive a repo SHA change.
function combine(base,local,server){
 const result=structuredClone(server)
 const before=new Map(base.rows.map(t=>[t.id,t]))
 const current=new Map(result.rows.map(t=>[t.id,t]))
 const mine=new Map(local.rows.map(t=>[t.id,t]))
 function patch(a,b,c){
  // Captions follow the order of photos. Do not combine edits from different album orders.
  const albumChanged=r=>!sameValue(a.cover,r.cover)||!sameValue(a.photos,r.photos)
  const captionsChanged=r=>!sameValue(a.captions,r.captions)
  if(((albumChanged(b)&&captionsChanged(c))||(albumChanged(c)&&captionsChanged(b)))&&
      (!sameValue(b.cover,c.cover)||!sameValue(b.photos,c.photos)||!sameValue(b.captions,c.captions)))return false
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
   if(sameValue(a[k],b[k]))continue
   if(!sameValue(c[k],a[k])&&!sameValue(c[k],b[k]))return false
   if(k in b)c[k]=b[k]
   else delete c[k]
  }
  return true
 }
 for(const [id,a] of before){
  const b=mine.get(id),c=current.get(id)
  if(sameValue(a,b))continue
  if(!b){
   if(c&&!sameValue(a,c))return null
   current.delete(id)
  }else if(!c||!patch(a,b,c))return null
 }
 for(const [id,b] of mine)if(!before.has(id)){
  if(current.has(id)&&!sameValue(current.get(id),b))return null
  current.set(id,b)
 }
 result.rows=[...current.values()]
 for(const i of [0,1])if(!patch(base.meta.people[i],local.meta.people[i],result.meta.people[i]))return null
 return result
}
// One fixed batch window. Later edits join it without postponing the write.
const batchMs=1200
function scheduleUpload(session){
 if(remote!==session||session.uploadTimer||session.conflict||!session.sharedList.store?.saved?.dirty)return
 if(!session.batchDue)session.batchDue=Date.now()+batchMs
 if(session.uploading||!navigator.onLine)return
 const delay=Math.max(session.batchDue,session.retryAt||0)-Date.now()
 session.uploadTimer=setTimeout(()=>{
  session.uploadTimer=null
  session.batchDue=0
  upload(session)
 },Math.max(0,delay))
}
async function upload(session){
 if(remote!==session||session.uploading||session.conflict||!navigator.onLine)return
 if(session.remembered?.expires<=Date.now())return endSession(true)
 if(session.sharedList.offlineOnly)return resumeOnline()
 const client=session.sharedList,store=client.store
 const saved=store.saved
 if(!saved?.dirty)return
 session.uploading=true
 refreshList.setAttribute('aria-busy','true')
 try{
  const local=deviceSnapshot(store)
  const server=await client()
  if(remote!==session)return
  const next=server.sha===local.sha?local:saved.base&&combine(readBook(saved.base),local,server)
  if(!next){
   session.conflict=true
   offlineBanner()
   return
  }
  const prepare=removed=>serialize(session,async()=>{
   if(remote!==session)throw Error('Session ended')
   const latest=store.saved
   const names=[...new Set([...(latest.cleanup||[]),...removed])]
   await store.put(deviceSnapshot(store),true,latest.base,names)
  })
  const sha=sameValue(next.rows,server.rows)&&sameValue(next.meta,server.meta)?server.sha:
   (await client({tasks:next.rows,meta:next.meta,sha:server.sha,names:server.names,previous:server.rows,prepare})).sha
  if(remote!==session)return
  if(store.saved.cleanup?.length)await client.cleanup(store.saved.cleanup)
  const committed={...next,sha}
  await serialize(session,async()=>{
   if(remote!==session)return
   const newer=store.saved!==saved&&!sameValue(store.saved.book,saved.book)
   const merged=newer?combine(local,deviceSnapshot(store),committed):committed
   if(!merged){session.conflict=true;offlineBanner();return}
   if(!newer)client.canonicalPhotos(merged.rows)
   await store.put(merged,newer,newer?book(committed.rows,committed.meta):null,[])
   if(remote!==session)return
   session.failures=0
   session.retryAt=0
   if(!sameValue(tasks,merged.rows)||!sameValue(meta,merged.meta))displayRemote(merged)
   else{session.sha=sha;mode.textContent='';offlineBanner()}
   changes?.postMessage(sha)
  })
 }catch(error){
  if(remote!==session)return
  session.failures=(session.failures||0)+1
  session.retryAt=Date.now()+Math.min(60000,1500*2**session.failures)
  mode.textContent=tr('Saved on device · Retrying sync')
 }finally{
  session.uploading=false
  if(remote===session){
   refreshList.removeAttribute('aria-busy')
   scheduleUpload(session)
  }
 }
}
async function keepCopy(session,snapshot){
 const store=session.sharedList.store
 if(!store||store.saved?.dirty||session.conflict)return
 if(store.saved&&store.saved.sha===snapshot.sha&&store.saved.loginSalt===store.loginSalt&&store.saved.since===store.since)return
 try{await store.put(snapshot,false)}
 catch(error){notify(message(error))}
}
window.addEventListener('offline',offlineBanner)
window.addEventListener('online',()=>{
 offlineBanner()
 if(remote?.sharedList.offlineOnly)resumeOnline()
 else if(remote)sync()
 else if(deployed&&!input.value)resumeSession(false)
})
