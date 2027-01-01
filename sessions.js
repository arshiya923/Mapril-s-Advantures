'use strict'
class SessionInvalid extends Error{
 constructor(){super(tr('Session ended. Sign in again.'))}
}
const sessionChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('mapril:'+new URL('.',location.href).pathname):null
const sessionId='mapril-session-v1'
const logoutMarker=sessionId+':signed-out:'+new URL('.',location.href).pathname
// Mark sign-out synchronously before the IndexedDB deletion so a reload cannot revive it.
function signedOut(saved){
 try{return localStorage.getItem(logoutMarker)===saved.id}catch{return false}
}
window.addEventListener('storage',e=>{
 if(e.key===logoutMarker&&remote?.remembered?.id===e.newValue)endSession(false,true)
})
let expiryTimer,restoring=false
// A session contains non-extractable CryptoKeys only, never login fields or a PAT.
function sessionRecord(change){
 return new Promise((resolve,reject)=>{
  if(!db)return resolve(null)
  const tx=db.transaction('lists',change?'readwrite':'readonly')
  const store=tx.objectStore('lists')
  const request=store.get(sessionId)
  let value
  request.onsuccess=()=>{
   value=request.result
   if(!change)return
   const next=change(value)
   if(next===value)return
   if(next)store.put(next,sessionId)
   else store.delete(sessionId)
   value=next
  }
  tx.oncomplete=()=>resolve(value)
  tx.onabort=()=>reject(tx.error||Error('Session storage unavailable'))
 })
}
async function rememberLogin(session){
 const client=session.sharedList
 if(!db||!client.key||client.key.extractable)return false
 const expiry=new Date()
 expiry.setUTCFullYear(expiry.getUTCFullYear()+5)
 const value={id:crypto.randomUUID(),partner:client.partner,key:client.key,
  offlineKey:client.store?.key,expires:expiry.getTime()}
 await sessionRecord(()=>value)
 session.remembered=value
 sessionChannel?.postMessage(value.id)
 navigator.storage?.persist?.().catch(()=>{})
 return true
}
async function removeSession(id){
 if(id)try{localStorage.setItem(logoutMarker,id)}catch{}
 const current=await sessionRecord(record=>!id||record?.id===id?null:record)
 sessionChannel?.postMessage(current?.id||null)
}
function scheduleExpiry(){
 clearTimeout(expiryTimer)
 const saved=remote?.remembered
 if(!saved)return
 const remaining=saved.expires-Date.now()
 if(remaining<=0){endSession(true);return}
 expiryTimer=setTimeout(scheduleExpiry,Math.min(remaining,86400000))
}
async function endSession(expired=false,external=false){
 clearTimeout(expiryTimer)
 kisses.stop(remote,external)
 const id=remote?.remembered?.id
 remote=null
 $('#releaseNotes').close()
 themes.dismiss()
 if(panel.open)panel.close()
 if(dialog.open)dialog.close()
 if(account.open)account.close()
 switchView()
 lock(true)
 try{
  if(!external&&id)await removeSession(id)
 }catch{
  notify('Could not remove this session. Clear site data on this device.')
 }finally{
  lock(false)
  if(!deployed&&db)save()
 }
 if(deployed){
  openAccount()
  if(expired)$('#problem').textContent=tr('Session ended. Sign in again.')
 }
}
async function checkSession(){
 const saved=remote?.remembered
 if(!saved)return
 if(saved.expires<=Date.now()||signedOut(saved))return endSession(true)
 const current=await sessionRecord()
 if(remote?.remembered===saved&&current?.id!==saved.id)await endSession(false,true)
}
if(sessionChannel)sessionChannel.onmessage=()=>checkSession().catch(()=>{})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)checkSession().catch(()=>{})
})
async function openSnapshot(session){
 const client=session.sharedList
 const snapshot=client.offlineOnly||client.store?.saved?.dirty?deviceSnapshot(client.store):await client()
 await keepCopy(session,snapshot)
 return snapshot
}
async function resumeSession(showLogin=true){
 if(!deployed||installRequired||remote||busy||restoring)return
 restoring=true
 lock(true)
 let saved,problem=''
 try{
  saved=await sessionRecord()
  if(!saved)return
  if(signedOut(saved)||!Number.isFinite(saved.expires)||saved.expires<=Date.now()||!saved.key||saved.key.extractable)throw new SessionInvalid()
  mode.textContent=tr('Restoring session…')
  const client=await (navigator.onLine?unlockRepository:offlineLogin)(null,null,saved)
  if(!client)return
  const session={request:0,remembered:saved,sharedList:client}
  const cached=!!(navigator.onLine&&client.store?.saved&&!client.store.saved.dirty)
  const snapshot=cached?deviceSnapshot(client.store):await openSnapshot(session)
  if((await sessionRecord())?.id!==saved.id||signedOut(saved)||saved.expires<=Date.now())return
  remote=session
  switchView()
  displayRemote(snapshot)
  scheduleExpiry()
  themes.welcome()
  showReleaseNotes()
  if(cached){
   mode.textContent=tr('Checking for changes…')
   queueMicrotask(checkChanges)
  }
 }catch(error){
  if(error instanceof SessionInvalid)await removeSession(saved.id)
  problem=message(error)
 }finally{
  finishLaunch()
  restoring=false
  lock(false)
  if(!remote){
   if(showLogin){
    openAccount()
    $('#problem').textContent=tr(problem)
   }else if(problem)notify(tr(problem))
  }
 }
}
async function resumeOnline(){
 const session=remote
 if(!session?.sharedList.offlineOnly||session.connecting||!navigator.onLine)return
 session.connecting=true
 try{
  const old=session.sharedList
  const login=session.remembered||{partner:old.partner,key:old.key,offlineKey:old.store.key}
  const client=await unlockRepository(null,null,login,old.store)
  if(remote!==session)return
  session.sharedList=client
  kisses.render()
  session.retryAt=0
  offlineBanner()
  await sync()
 }catch(error){
  if(remote!==session)return
  session.retryAt=Date.now()+15000
  if(error instanceof SessionInvalid)await endSession(true)
  else mode.textContent=tr('Retrying connection…')
 }finally{session.connecting=false}
}
