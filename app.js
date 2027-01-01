'use strict'

const $=s=>document.querySelector(s)
const paths={
 progress:'M12 2a10 10 0 1 0 10 10M16 3l.1.05M20.8 7l.05.1M7.5 12l3 3 6-6',
 photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-5 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 leaf:'M4 20 15 9M6 18C-2 3 14 7 21 3c0 12-4 19-15 15Z',
 refresh:'M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
 signOut:'M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M9 12h12m-5-5 5 5-5 5',
 gear:'M10 2h4l.6 2.5 1.9 1.1 2.5-.7 2 3.5-1.9 1.8v3.6l1.9 1.8-2 3.5-2.5-.7-1.9 1.1L14 22h-4l-.6-2.5-1.9-1.1-2.5.7-2-3.5 1.9-1.8v-3.6L3 8.4l2-3.5 2.5.7 1.9-1.1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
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
const input=$('#title'), dialog=$('dialog'), toast=$('#toast')
let tasks=[], filter=0, db, timer
function celebrate(button){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const box=button.getBoundingClientRect()
 const burst=document.createElement('span')
 burst.className='heartBurst'
 burst.setAttribute('aria-hidden','true')
 burst.innerHTML=icon('heart').repeat(5)
 document.body.append(burst)
 const x=box.left+box.width/2,y=box.top+box.height/2
 Array.from(burst.children).forEach((heart,i)=>{
  const dx=(i-2)*17,dy=-80+Math.abs(i-2)*14
  heart.animate([
   {transform:'translate('+x+'px,'+y+'px) scale(.25)',opacity:0},
   {opacity:1,offset:.2},
   {transform:'translate('+(x+dx)+'px,'+(y+dy)+'px) rotate('+dx+'deg) scale(.85)',opacity:0}
  ],{duration:880,delay:i*45,easing:'ease-out',fill:'both'})
 })
 setTimeout(()=>burst.remove(),1150)
}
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
const pageSize=5
let listPageIndex=0
let addedAdventureId=null
function showAddedAdventure(id,done=false){
 resetFilters()
 if(filter&&done!==(filter===2))filter=0
 addedAdventureId=id
}
function firstPage(){listPageIndex=0;render()}
function turnPage(delta){
 footprints()
 listPageIndex+=delta
 render()
 $('#listPage nav').scrollIntoView({block:'start'})
}
$('#previousPage').onclick=()=>turnPage(-1)
$('#nextPage').onclick=()=>turnPage(1)
function render(){
 themes.refresh()
 if(remote||(!deployed&&db)){
  try{localStorage.setItem(launchKey,document.documentElement.dataset.theme)}catch{}
 }
 kisses.render()
 $('#ideas').hidden=tasks.length>0
 const active=tasks.filter(t=>!t.done).length
 tabs.forEach((button,i)=>{
  button.setAttribute('aria-pressed',filter===i)
  button.querySelector('span').textContent=[tasks.length,active,tasks.length-active][i]
 })
 const visible=filtered(tasks.filter(t=>!filter||t.done===(filter===2)))
 const order=$('.sort select').selectedIndex
 sortAdventures(visible,order)
 // Resolve the destination only after the saved rows are filtered and sorted.
 $('#arrange').hidden=order!==4||tasks.length<2
 const list=$('#adventures')
 const pages=Math.max(1,Math.ceil(visible.length/pageSize))
 const addedIndex=addedAdventureId===null?-1:visible.findIndex(t=>t.id===addedAdventureId)
 addedAdventureId=null
 const lostPage=listPageIndex>=pages
 if(addedIndex>=0)listPageIndex=Math.floor(addedIndex/pageSize)
 listPageIndex=Math.max(0,Math.min(listPageIndex,pages-1))
 const infinite=preferenceValue('infinite','off')==='on'
 const start=infinite?0:listPageIndex*pageSize
 const end=(listPageIndex+1)*pageSize
 list.querySelectorAll('img').forEach(img=>nearPhotos.unobserve(img))
 list.replaceChildren(...visible.slice(start,end).map(t=>adventureRow(t)))
 $('#pager').hidden=infinite||pages===1
 moreAdventures(visible,infinite?end:visible.length)
 $('#pager span').textContent='Page '+(listPageIndex+1)+' of '+pages
 $('#previousPage').disabled=listPageIndex===0
 $('#nextPage').disabled=listPageIndex===pages-1
 renderExtras()
 $('#empty').hidden=!!visible.length
 const empty=!tasks.length?['Where shall we start?','Add a dream of your own or pick an idea below.']:filter===1?['We did it all!','Time to dream up our next adventure.']:['Adventures to remember','Check off an adventure to save it here.']
 if(tasks.length&&hasFilters())empty.splice(0,2,'No matches','Change your search or filters to see more adventures.')
 $('#empty h2').textContent=empty[0]
 $('#empty p').textContent=empty[1]
 $('footer').hidden=!tasks.length
 $('footer span').textContent=(tasks.length-active)+' of '+tasks.length+' adventures together'
 translatePage()
 if(lostPage&&visible.length)$('#listPage nav').scrollIntoView({block:'nearest'})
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
 resetAdventures()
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
 render()
 offlineBanner()
 mode.textContent=remote?'Loading shared list…':'Saved on this device only'
}
function lock(value){
 busy=value
 $('#settings').disabled=value
 $('main').inert=value
 phoneInput.disabled=value
 passphrase.disabled=value
 $('#openRepo').disabled=value
}
function displayRemote(snapshot){
 remote.sha=snapshot.sha
 scheduleUpload(remote)
 tasks=snapshot.rows
 meta=snapshot.meta
 mode.textContent=''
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
 if(update&&session.sharedList.store)return queueEdit(session,update,after)
 if(session.conflict||!navigator.onLine)return offlineBanner()
 if(session.sharedList.offlineOnly)return resumeOnline()
 if(session.sharedList.store?.saved?.dirty)return scheduleUpload(session)
 if(update)lock(true)
 const request=++session.request
 try{
  let snapshot=await session.sharedList(null,live?{sha:session.sha}:null)
  if(session!==remote||session.request!==request)return
  session.failures=0
  session.retryAt=0
  if(!update){
   if(dialog.open||account.open||panel.open||themes.open||$('#adventures').classList.contains('dragging'))return
   if(snapshot.sha!==session.sha){
    await serialize(session,async()=>{
     if(remote!==session||request!==session.request||session.sharedList.store?.saved?.dirty)return
     displayRemote(snapshot)
     await keepCopy(session,snapshot)
    })
   }
   else mode.textContent=''
   return
  }
  if(snapshot.sha!==session.sha&&!update.themeOnly){
   displayRemote(snapshot)
   await keepCopy(session,snapshot)
   return notify('The list changed on another device. Check the update and retry.')
  }
  const rows=mutate(update,structuredClone(snapshot.rows),snapshot.meta)
  const saved=await session.sharedList({tasks:rows,meta:snapshot.meta,sha:snapshot.sha,names:snapshot.names,previous:snapshot.rows})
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
  mode.textContent=tr('Sync paused')
  if(update)notify(tr('Save unconfirmed.')+' '+message(error))
 }finally{if(update)lock(false)}
}
function openAccount(){
 $('#accountTitle').textContent="Mapril's Club"
 $('#credentials').hidden=false
 $('#openRepo').textContent='Unlock'
 $('#problem').textContent=''
 account.showModal()
 phoneInput.focus()
}
dialog.onclose=()=>{$('dialog input').value='';$('dialog .primary').onclick=null}
account.onclose=()=>{phoneInput.value='';passphrase.value=''}
phoneInput.onkeydown=e=>{if(e.key==='Enter')passphrase.focus()}
passphrase.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#openRepo').click()}
account.oncancel=e=>{if(busy||deployed&&!remote)e.preventDefault()}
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
  showReleaseNotes()
 }catch(error){problem.textContent=tr(message(error))}
 finally{lock(false);if(account.open&&!remote)passphrase.focus()}
}
const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('mapril-changes:'+location.pathname):null
const refreshList=$('#refreshList')
refreshList.onclick=async()=>{
 const session=remote
 if(!session||busy||refreshList.disabled)return
 if(!navigator.onLine)return notify('Connect to the internet to refresh.')
 if(session.conflict)return notify('Resolve your offline changes first.')
 refreshList.disabled=true
 refreshList.setAttribute('aria-busy','true')
 try{
  if(!session.polling)await sync()
 }finally{
  refreshList.disabled=false
  refreshList.removeAttribute('aria-busy')
 }
}
async function checkChanges(){
 const session=remote
 if(session?.sharedList.offlineOnly&&navigator.onLine&&!document.hidden&&!(session.retryAt>Date.now()))return resumeOnline()
 if(!session||refreshList.disabled||session.polling||busy||document.hidden||!navigator.onLine||session.sharedList.offlineOnly||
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
   finishLaunch()
   after?.()
   render()
  }
  tx.onabort=()=>{resolve();notify('Storage error. Changes could not be saved.')}
  })
 }catch{notify('Storage unavailable. Reload to reconnect.')}
}
function unavailable(){
 finishLaunch()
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
tabs.forEach((button,i)=>button.onclick=()=>{filter=i;firstPage()})
$('.sort select').onchange=()=>{rememberSort();firstPage()}
$('#arrange').onclick=arrangeAdventures
$('#add').onsubmit=e=>{
 e.preventDefault()
 const title=input.value.trim()
 if(!title)return input.focus()
 const id=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
 merge([newAdventure(title,id)],()=>{
  showAddedAdventure(id)
  if(input.value.trim()===title)input.value=''
  input.focus()
 })
}
function promptAction(heading,detail,label,action,value){
 const field=$('dialog input'), ok=$('dialog .primary')
 dialog.classList.toggle('deleting',label==='Delete'||label==='Clear')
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
 else $('dialog button').focus()
}
function downloadBook(data){
 if(!db&&!remote)return unavailable()
 const link=document.createElement('a')
 link.download='mapril-'+new Date().toISOString().slice(0,10)+'.json'
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
initJournal()
initAdventures()
initCompanions()
if(deployed)mode.textContent=tr('Restoring session…')
window.addEventListener('pageshow',event=>{
 if(event.persisted&&remote)location.reload()
})
