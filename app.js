'use strict'

const $=s=>document.querySelector(s)
const paths={
 List:'M3 6l1.5 1.5L8 4m2 2h11M3 13l1.5 1.5L8 11m2 2h11M3 20l1.5 1.5L8 18m2 2h11',
 Home:'M3 10l9-7 9 7v11h-6v-7H9v7H3z',
 'Date jar':'M6 3h12v3H6zM7 6l-2 4v9q0 2 2 2h10q2 0 2-2v-9l-2-4M12 17c-8-5-2-8 0-5 2-3 8 0 0 5Z',
 Map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15',
 Memories:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 Us:'M12 21C-8 8 6-2 12 6 18-2 32 8 12 21Z',
 people:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M1 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 4a4 4 0 0 1 0 8m2 3q5 0 5 6',
 heart:'M12 21C-8 8 6-2 12 6 18-2 32 8 12 21Z',
 search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 filters:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
 db:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
 dots:'M5 12h.2M12 12h.2M19 12h.2',
 plus:'M5 12h14M12 5v14',circle:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 sort:'M3 5h12M3 11h9M3 17h5M18 9v12m-4-4 4 4 4-4',
 down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 up:'M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5',
 check:'m5 12 5 5 9-10',star:'m12 2 3 6.4 7 1-5 5 .99 7L12 18l-6 3.4 1-7-5-5 7-1Z',
 edit:'M4 16 17 3l4 4-13 13-5 1ZM14 6l4 4',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
}
function icon(name){
 return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path stroke-width="'+(name==='dots'?3:1.8)+'" d="'+paths[name]+'"/></svg>'
}
document.querySelectorAll('i').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const tabs=[...document.querySelectorAll('#listPage nav button')]
const input=$('#title'), menu=$('#menu'), dialog=$('dialog'), toast=$('#toast')
let tasks=[], filter=0, db, timer
function notify(message,undo){
 if(themes.open){themes.feedback(message);return}
 clearTimeout(timer)
 toast.textContent=message
 toast.hidden=false
 if(undo){
  const button=document.createElement('button')
  button.textContent=tr('Undo')
  button.onclick=()=>{toast.hidden=true;undo()}
  toast.append(button)
 }
 timer=setTimeout(()=>toast.hidden=true,6000)
}
$('#ideas').onclick=e=>{
 if(e.target.tagName==='BUTTON'){input.value=e.target.textContent;input.focus()}
}
function render(){
 themes.refresh()
 $('#ideas').hidden=tasks.length>0
 const active=tasks.filter(t=>!t.done).length
 tabs.forEach((button,i)=>{
  button.setAttribute('aria-pressed',filter===i)
  button.querySelector('span').textContent=[tasks.length,active,tasks.length-active][i]
 })
 const visible=filtered(tasks.filter(t=>!filter||t.done===(filter===2)))
 const order=$('.sort select').selectedIndex
 visible.sort((a,b)=>{
  if(order===3)return a.title.localeCompare(b.title)
  if(order===2&&a.star!==b.star)return b.star-a.star
  return order===1?a.created-b.created:b.created-a.created
 })
 const list=$('ul')
 list.replaceChildren()
 for(const t of visible)list.append(adventureRow(t))
 renderExtras()
 $('#empty').hidden=!!visible.length
 const empty=!tasks.length?['Where shall we start?','Add a dream of your own or pick an idea below.']:filter===1?['We did it all!','Time to dream up our next adventure.']:['Adventures to remember','Check off an adventure to save it here.']
 if(tasks.length&&hasFilters())empty.splice(0,2,'No matches','Change your search or filters to see more adventures.')
 $('#empty h2').textContent=empty[0]
 $('#empty p').textContent=empty[1]
 $('footer').hidden=!tasks.length
 $('footer span').textContent=(tasks.length-active)+' of '+tasks.length+' adventures together'
 $('footer button').hidden=active===tasks.length||hasFilters()
 translatePage()
}
function merge(items,after){
 save(rows=>{
  const ids=new Set(rows.map(r=>r.id))
  for(const item of items)if(!ids.has(item.id)){rows.push(item);ids.add(item.id)}
  return rows
 },after)
}
let remote=null, busy=false
const deployed=document.documentElement.hasAttribute('data-shared')
const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const installRequired=deployed&&ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches
const phoneInput=$('#phone')
const passphrase=$('#passphrase')
const account=$('#account')
const mode=$('#mode')
function switchView(){
 document.documentElement.classList.toggle('signed-in',!!remote)
 $('dialog input').value=''
 $('dialog .primary').onclick=null
 clearTimeout(timer)
 toast.hidden=true
 input.value=''
 filter=0
 tasks=[]
 meta=newMeta()
 resetFilters()
 page='List'
 render()
 offlineBanner()
 $('#status').textContent=remote?'Shared':'Shared list'
 $('#connect').title=remote?'Manage shared list':'Open our shared list'
 mode.textContent=remote?'Loading shared list…':'Saved on this device only'
}
function lock(value){
 busy=value
 $('main').inert=value
 phoneInput.disabled=value
 passphrase.disabled=value
 $('#forget').disabled=value
 $('#closeAccount').disabled=value
 $('#openRepo').disabled=value
 $('#disconnect').disabled=value
 $('#connect').disabled=value
 $('#more').disabled=value
}
function displayRemote(snapshot){
 remote.sha=snapshot.sha
 tasks=snapshot.rows
 meta=snapshot.meta
 mode.textContent=snapshot.sha?'Shared via GitHub · Up to date':'Connected · Your first addition starts the shared list'
 render()
 offlineBanner()
}
function message(error){
 return error.constructor===Error?error.message:'Connection failed. Check your network and refresh.'
}
async function sync(update,after,live=false){
 if(busy)return
 const session=remote
 if(!session)return
 if(session.remembered?.expires<=Date.now())return endSession(true)
 if(!navigator.onLine||session.sharedList.offlineOnly||session.conflict)return localDraft(session,update,after)
 const pending=session.sharedList.store?.saved?.dirty
 if(pending)lock(true)
 if(update){lock(true);mode.textContent=tr('Saving to GitHub…')}
 const request=++session.request
 try{
  let snapshot=await session.sharedList(null,live&&!pending?{sha:session.sha}:null)
  if(session!==remote||session.request!==request)return
  session.failures=0
  session.retryAt=0
  if(pending){
   snapshot=await reconcile(session,snapshot)
   displayRemote(snapshot)
   if(session.conflict||!update)return
  }
  if(!update){
   if(dialog.open||account.open||panel.open||themes.open)return
   if(snapshot.sha!==session.sha){
    displayRemote(snapshot)
    await keepCopy(session,snapshot)
   }
   else mode.textContent=tr(snapshot.sha?'Shared via GitHub · Up to date':'Connected · Your first addition starts the shared list')
   return
  }
  if(snapshot.sha!==session.sha&&!update.themeOnly){
   displayRemote(snapshot)
   await keepCopy(session,snapshot)
   return notify('The list changed on another device. Check the update and retry.')
  }
  const rows=mutate(update,snapshot.rows,snapshot.meta)
  const saved=await session.sharedList({tasks:rows,meta:snapshot.meta,sha:snapshot.sha})
  lock(false)
  after?.()
  changes?.postMessage(saved.sha)
  const committed={sha:saved.sha,rows,meta:snapshot.meta}
  displayRemote(committed)
  lock(true)
  await keepCopy(session,committed)
 }catch(error){
  if(session!==remote||request!==session.request)return
  if(live){
   session.failures=(session.failures||0)+1
   session.retryAt=Date.now()+Math.min(60000,3000*2**session.failures)
  }
  mode.textContent=tr('Sync paused · Open Shared to refresh')
  if(update)notify(tr('Save unconfirmed.')+' '+message(error))
 }finally{if(update||pending)lock(false)}
}
$('#connect').onclick=()=>{
 $('#disconnect').hidden=!remote
 const login=deployed&&!remote
 $('#accountTitle').textContent=login?"Mapril's Club":tr('Our shared list')
 $('#connected').hidden=login
 $('#connected').textContent=deployed?'':tr('Shared access is available on the GitHub Pages site after deployment.')
 $('#closeAccount').hidden=login
 $('#forget').hidden=!remote?.sharedList.store||remote.sharedList.offlineOnly||!!remote.sharedList.store.saved?.dirty
 if(remote){
  $('#connected').textContent=remote.remembered?tr('Signed in until')+' '+displayDate(day(new Date(remote.remembered.expires))):tr('Only signed in for this tab.')
 }
 $('#credentials').hidden=!!remote||!deployed
 $('#openRepo').hidden=!deployed||!!remote?.sharedList.offlineOnly||!!remote?.conflict
 $('#openRepo').textContent=tr(remote?'Refresh':'Unlock')
 $('#closeAccount').textContent=tr('Close')
 $('#problem').textContent=''
 account.showModal()
 if(!remote&&deployed)phoneInput.focus()
}
dialog.onclose=()=>{$('dialog input').value='';$('dialog .primary').onclick=null}
account.onclose=()=>{phoneInput.value='';passphrase.value=''}
phoneInput.onkeydown=e=>{if(e.key==='Enter')passphrase.focus()}
passphrase.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#openRepo').click()}
account.oncancel=e=>{if(busy||deployed&&!remote)e.preventDefault()}
$('#closeAccount').onclick=()=>{if(!busy)account.close()}
$('#forget').onclick=async()=>{
 try{
  await remote.sharedList.store.remove()
  remote.sharedList.store=null
  if(remote.remembered){
   const saved=remote.remembered
   delete saved.offlineKey
   await sessionRecord(value=>value?.id===saved.id?saved:value)
  }
  $('#forget').hidden=true
  $('#connected').textContent=tr('Offline copy removed')
 }catch(error){$('#problem').textContent=message(error)}
}
$('#disconnect').onclick=()=>endSession()
$('#openRepo').onclick=async()=>{
 if(!deployed)return
 if(!remote&&!phoneInput.value)return phoneInput.focus()
 if(!remote&&!passphrase.value)return passphrase.focus()
 const session=remote||{request:0}
 const problem=$('#problem')
 lock(true)
 problem.textContent=tr('Opening shared list…')
 session.request++
 try{
  if(!remote){
   const opening=(navigator.onLine?unlockRepository:offlineLogin)(phoneInput.value,passphrase.value)
   passphrase.value=''
   session.sharedList=await opening
  }
  const snapshot=await openSnapshot(session)
  if(!remote){
   const saved=await rememberLogin(session).catch(()=>false)
   remote=session
   switchView()
   scheduleExpiry()
   if(!saved)notify(tr('Only signed in for this tab.'))
  }
  displayRemote(snapshot)
  account.close()
  themes.welcome()
 }catch(error){problem.textContent=tr(message(error))}
 finally{lock(false);if(account.open&&!remote)passphrase.focus()}
}
const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('mapril-changes:'+location.pathname):null
async function checkChanges(){
 const session=remote
 if(!session||session.polling||busy||document.hidden||!navigator.onLine||session.sharedList.offlineOnly||
    session.conflict||session.retryAt>Date.now()||dialog.open||account.open||panel.open||themes.open)return
 session.polling=true
 try{await sync(null,null,true)}
 finally{session.polling=false}
}
if(changes)changes.onmessage=e=>{if(remote&&remote.sha!==e.data)checkChanges()}
document.addEventListener('visibilitychange',checkChanges)
setInterval(checkChanges,3000)
// Read and update inside one transaction so simultaneous tabs keep each other's changes.
function save(update,after){
 if(remote)return sync(update,after)
 if(!db)return notify('Database unavailable. Allow site storage and reload.')
 try{
  const tx=db.transaction('lists',update?'readwrite':'readonly')
  const store=tx.objectStore('lists')
  const req=store.get('tasks')
  let next
  req.onsuccess=()=>{
   next=readBook(req.result||[])
   if(update){
    if(req.result)store.put(req.result,'previous')
    next.rows=mutate(update,next.rows,next.meta)
    store.put(book(next.rows,next.meta),'tasks')
   }
  }
  return new Promise(resolve=>{
  tx.oncomplete=()=>{
   resolve()
   if(remote)return
   tasks=next.rows
   meta=next.meta
   after?.()
   render()
  }
  tx.onabort=()=>{resolve();notify('Storage error. Changes could not be saved.')}
  })
 }catch{notify('Storage unavailable. Reload to reconnect.')}
}
function unavailable(){
 if(remote)return
 mode.textContent='Local storage unavailable'
 notify('Allow browser storage and reload to use Mapril’s Advantures.')
}
if(installRequired){
 $('#install').oncancel=e=>e.preventDefault()
 $('#install').showModal()
}else try{
 const open=indexedDB.open('daymark:'+new URL('.',location.href).pathname,1)
 open.onupgradeneeded=()=>open.result.createObjectStore('lists')
 open.onsuccess=()=>{db=open.result;if(deployed)resumeSession();else save()}
 open.onerror=()=>{unavailable();if(deployed)resumeSession()}
}catch{queueMicrotask(()=>{unavailable();if(deployed)resumeSession()})}
window.addEventListener('focus',()=>{if((!deployed||remote)&&!restoring&&(db||remote)&&!dialog.open&&!account.open&&!panel.open&&!themes.open)save()})
tabs.forEach((button,i)=>button.onclick=()=>{filter=i;render()})
$('.sort select').onchange=e=>{$('#sortLabel').textContent=e.target.value;render()}
$('#add').onsubmit=e=>{
 e.preventDefault()
 const title=input.value.trim()
 if(!title)return input.focus()
 const id=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
 merge([newAdventure(title,id)],()=>{
  resetFilters()
  if(input.value.trim()===title)input.value=''
  if(filter===2)filter=0
  input.focus()
 })
}
function promptAction(heading,detail,label,action,value){
 const field=$('dialog input'), ok=$('dialog .primary')
 $('#heading').textContent=heading
 $('dialog p').textContent=detail
 field.hidden=value===undefined
 field.value=value||''
 ok.textContent=label
 $('dialog button').onclick=()=>dialog.close()
 ok.onclick=()=>{
  if(!field.hidden&&!field.value.trim())return field.focus()
  dialog.close()
  action(field.value.trim())
 }
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)ok.click()}
 dialog.showModal()
 if(!field.hidden)field.select()
}
$('footer button').onclick=()=>promptAction('Clear done?','Remove finished adventures from this list? GitHub keeps earlier versions.','Clear',()=>save(rows=>rows.filter(t=>!t.done)))
function toggleMenu(show){
 $('#previous').hidden=!!remote||!db
 menu.hidden=!show
 $('#more').setAttribute('aria-expanded',show)
}
$('#more').onclick=()=>toggleMenu(menu.hidden)
document.addEventListener('click',e=>{if(!e.target.closest('#more'))toggleMenu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggleMenu(false);$('#more').focus()}})
$('#export').onclick=()=>downloadBook(book(tasks,meta))
function downloadBook(data){
 if(!db&&!remote)return unavailable()
 const link=document.createElement('a')
 link.download='mapril-'+new Date().toISOString().slice(0,10)+'.json'
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function previousBackup(){
 const request=db.transaction('lists').objectStore('lists').get('previous')
 request.onsuccess=()=>{
  if(!request.result)return notify(tr('No previous local version yet.'))
  const {rows,meta:details}=readBook(request.result)
  downloadBook(book(rows,details))
 }
}
$('#import').onclick=()=>$('#file').click()
$('#file').onchange=async e=>{
 const target=remote
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 try{
  const data=JSON.parse(await file.text())
  if(target!==remote||busy||account.open||panel.open)return
  importBook(readBook(data))
 }catch{notify('Choose a valid Mapril’s Advantures JSON backup.')}
}

initJournal()
if(deployed)mode.textContent=tr('Restoring session…')
window.addEventListener('pageshow',event=>{
 if(event.persisted&&remote)location.reload()
})
