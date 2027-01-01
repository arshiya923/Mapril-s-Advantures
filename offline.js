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
  async put(snapshot,dirty){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const value={index,repo,dirty,since:this.since,loginSalt:this.loginSalt,sha:snapshot.sha,book:book(snapshot.rows,snapshot.meta)}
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
  if(client.offlineOnly&&navigator.onLine)el.textContent=tr('Lock and unlock online to sync your edits.')
 }else if(client.store?.saved?.dirty)el.textContent=tr('Waiting to sync')
 if(el.textContent)mode.textContent=tr('On this device')
}
async function localDraft(session,update,after){
 const store=session.sharedList.store
 if(!update)return offlineBanner()
 if(!store)return notify(tr('Reconnect to save or enable offline access at sign-in.'))
 lock(true)
 try{
  const details=structuredClone(meta)
  const rows=mutate(update,structuredClone(tasks),details)
  const snapshot={sha:session.sha,rows,meta:details}
  await store.put(snapshot,true)
  after?.()
  displayRemote(snapshot)
 }catch(error){notify(message(error))}finally{lock(false)}
}
async function reconcile(session,snapshot){
 const store=session.sharedList.store
 if(!store?.saved?.dirty)return snapshot
 const draft=deviceSnapshot(store)
 if(draft.sha!==snapshot.sha){
  session.conflict=true
  return draft
 }
 const result=await session.sharedList({tasks:draft.rows,meta:draft.meta,sha:draft.sha})
 draft.sha=result.sha
 await store.put(draft,false)
 return draft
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
 if(!panel.open&&!account.open&&!dialog.open){
  if(remote?.sharedList.offlineOnly&&remote.remembered)resumeOnline()
  else if(remote&&!remote.sharedList.offlineOnly)sync()
  else if(!remote&&deployed&&!input.value)resumeSession(false)
 }
})
