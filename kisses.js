'use strict'
const kisses=(()=>{
 const get=id=>document.getElementById(id)
 const send=get('sendKiss'),prompt=get('kissPrompt')
 const prefix='mapril-kisses:'+location.pathname+':'
 const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window
 const current=s=>s&&s===remote&&(!s.remembered||s.remembered.expires>Date.now())
 const online=s=>current(s)&&s.sharedList.kisses&&navigator.onLine
 const storage=n=>prefix+n
 const write=(n,value)=>localStorage.setItem(storage(n),JSON.stringify(value))
 function read(n){
  let state
  try{state=JSON.parse(localStorage.getItem(storage(n)))}catch{return {}}
  if(!state||typeof state!=='object')return {}
  if('quiet' in state||'zone' in state){
   delete state.quiet
   delete state.zone
   try{write(n,state)}catch{}
  }
  return state
 }
 const dayKey=()=>new Date().toLocaleDateString('en-CA')
 const enabled=n=>supported()&&Notification.permission==='granted'&&!!read(n).enabled
 const devices=n=>'devices-'+n
 const validKey=k=>typeof k==='string'&&/^B[A-Za-z0-9_-]{86}$/.test(k)
 const live=d=>d.expires>Date.now()&&d.subscription?.endpoint
 const feedback=(text)=>{
  if(prompt.open)get('kissError').textContent=text
  else if(get('panel').open&&get('kissStatus'))get('kissStatus').textContent=text
  else notify(text)
 }
 function burst(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const box=send.getBoundingClientRect()
  const wrap=document.createElement('span')
  wrap.className='heartBurst'
  wrap.setAttribute('aria-hidden','true')
  wrap.innerHTML=icon('heart').repeat(7)
  document.body.append(wrap)
  Array.from(wrap.children).forEach((el,i)=>{
   const x=box.left+box.width/2,y=box.top+box.height/2
   el.animate([{transform:'translate('+x+'px,'+y+'px) scale(.4)'},
    {transform:'translate('+(x+(i-3)*19)+'px,'+(y+64+i%3*18)+'px) rotate('+(i-3)*12+'deg)',opacity:0}],
    {duration:1100,delay:i*45,fill:'both',easing:'ease-out'})
  })
  setTimeout(()=>wrap.remove(),1600)
 }
 async function configure(s){
  if(!online(s))throw Error('Connect to the internet to set up kisses.')
  if(!s.kissConfig)s.kissConfig=s.sharedList.kisses('config').then(config=>{
   if(!validKey(config?.publicKey))throw Error('Kisses need setup in the private GitHub repository.')
   return config.publicKey
  }).catch(e=>{s.kissConfig=null;throw e})
  return s.kissConfig
 }
 function offer(s){
  if(!current(s)||!s.remembered||!supported()||Notification.permission!=='default'||read(me()).asked)return
  if(document.querySelector('dialog[open]')||document.hidden)return
  try{write(me(),{...read(me()),asked:true})}catch{return}
  get('kissIntro').textContent='Let '+who(1-me())+' send you kisses and get notified when they add an adventure or like yours. Their name may appear on your lock screen.'
  get('kissError').textContent=''
  prompt.showModal()
 }
 function check(s){
  if(!online(s)||s.kissChecked||!supported()||!s.remembered)return
  s.kissChecked=true
  configure(s).then(()=>{
   if(!current(s))return
   s.kissReady=true
   offer(s)
   if(enabled(me()))restore(s).catch(()=>{})
  }).catch(()=>{})
 }
 function render(){
  send.hidden=!remote
  send.disabled=!!remote?.sendingKiss
  if(!remote)return
  const label='Send a Kiss to '+who(1-me())
  send.title=label
  send.setAttribute('aria-label',label)
  send.querySelector('.kissLabel').textContent=label
  if(location.hash==='#kiss-'+me()||location.hash==='#reply-'+me()){
   const reply=location.hash.startsWith('#reply-')
   history.replaceState(null,'',location.pathname+location.search)
   const partner=me()
   setTimeout(()=>receive(partner,reply),350)
  }
  check(remote)
 }
 function receive(n,reply){
  if(!remote||me()!==n)return
  kissDucks()
  burst()
  notify('💋 '+who(1-n)+' sent you a kiss!')
  if(reply&&!document.querySelector('dialog[open]')){
   promptAction('Send a kiss back?','Send a kiss to '+who(1-n)+' now?','Send kiss',()=>{
    if(remote&&me()===n)send.click()
   })
  }
 }
 navigator.serviceWorker?.addEventListener('message',e=>{
  if(e.data?.type==='mapril-activity'&&remote&&me()===e.data.partner)checkChanges()
  if(e.data?.type==='mapril-kiss')receive(e.data.partner,e.data.reply)
 })
 for(const d of document.querySelectorAll('dialog'))d.addEventListener('close',()=>{
  if(remote?.kissReady)offer(remote)
 })
 async function registration(){
  const reg=await navigator.serviceWorker.getRegistration()
  if(!reg?.active)throw Error('Wait for Mapril to finish installing and try again.')
  return reg
 }
 async function updateDevice(s,sub,id){
  const n=s.sharedList.partner
  const record={id,subscription:sub.toJSON(),
   expires:s.remembered.expires}
  await s.sharedList.kisses(devices(n),old=>{
   if(!current(s))throw Error('Sign in again to continue.')
   const others=(old?.devices||[]).filter(d=>live(d)&&d.id!==id&&d.subscription.endpoint!==sub.endpoint)
    .map(({id,subscription,expires})=>({id,subscription,expires}))
   if(others.length>=8)throw Error('Turn off notifications on an older device first.')
   return {devices:[...others,record]}
  })
  if(current(s))write(n,{...read(n),id,enabled:true,asked:true})
 }
 async function restore(s){
  const n=s.sharedList.partner,state=read(n)
  const sub=await (await registration()).pushManager.getSubscription()
  if(!current(s)||!enabled(n))return
  if(!sub){write(n,{...state,enabled:false});paint();return}
  const result=await s.sharedList.kisses(devices(n))
  if(!current(s)||!enabled(n))return
  if(!result?.devices.some(d=>d.id===state.id&&d.subscription.endpoint===sub.endpoint&&live(d))){
   write(n,{...state,enabled:false})
   paint()
   notify('Enable kiss notifications again in Preferences.')
  }
 }
 async function enable(s){
  if(!supported())throw Error('Use a browser with Web Push. On iPhone, open the Home Screen app.')
  if(!s.remembered)throw Error('Sign in on a device that can remember your session.')
  if(!online(s))throw Error('Connect to the internet first.')
  // Ask directly from the tap so Safari keeps the user activation.
  const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission()
  if(permission==='default')throw Error('You can enable kiss notifications later in Preferences.')
  if(permission!=='granted')throw Error('Allow notifications for Mapril in your device settings.')
  if(!current(s))return
  const key=await configure(s)
  const reg=await registration()
  const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0))
  if(!current(s))return
  const n=me(),state=read(n)
  let sub=await reg.pushManager.getSubscription()
  if(!current(s))return
  if(sub&&(!state.enabled||new Uint8Array(sub.options.applicationServerKey).some((v,i)=>v!==bytes[i]))){
   await sub.unsubscribe()
   sub=null
  }
  if(!current(s))return
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
  try{
   await updateDevice(s,sub,state.id||crypto.randomUUID())
   if(!current(s)){await sub.unsubscribe();return}
  }catch(e){await sub.unsubscribe().catch(()=>{});throw e}
  feedback('Kiss notifications are on 💕')
 }
 async function disable(s,external=false){
  const n=s.sharedList.partner,state=read(n)
  if(!state.enabled)return
  write(n,{...state,enabled:false,asked:true})
  const reg=await registration()
  const sub=await reg.pushManager.getSubscription()
  if(sub)await sub.unsubscribe()
  if(reg.getNotifications)for(const note of await reg.getNotifications())if(note.tag?.startsWith('mapril-'))note.close()
  if(!external&&navigator.onLine&&s.sharedList.kisses){
   await s.sharedList.kisses(devices(n),old=>old&&({devices:old.devices.filter(d=>d.id!==state.id)}))
  }
 }
 function stop(s,external){
  if(prompt.open)prompt.close()
  if(s&&!external&&supported())disable(s).catch(()=>{})
 }
 async function toggle(button){
  const s=remote
  if(!current(s)||s.kissPending||button.disabled)return
  s.kissPending=true
  button.disabled=true
  paint()
  try{
   if(enabled(me())){await disable(s);if(current(s))feedback('Kiss notifications are off.')}
   else await enable(s)
  }catch(e){if(current(s))feedback(e.message||'Check your notification settings.')}
  finally{s.kissPending=false;button.disabled=false;paint()}
 }
 function paint(){
  if(!remote||!get('kissToggle'))return
  const on=enabled(me()),state=read(me())
  const button=get('kissToggle')
  button.disabled=!!remote.kissPending
  button.textContent=remote.kissPending?'Saving…':on?'Turn off':'Enable'
  get('kissCount').textContent=(state.day===dayKey()?state.count||0:0)+' sent today'
 }
 function preferences(){
  const section=document.createElement('section')
  section.id='kissPrefs'
  section.innerHTML='<div><span aria-hidden="true">💋</span><div><b>Partner notifications</b><small>Kisses, new adventures and likes</small><small id="kissCount"></small></div><button type="button" id="kissToggle"></button></div>'+
   '<small role="status" id="kissStatus"></small>'
  get('disconnect').before(section)
  paint()
  get('kissToggle').onclick=e=>toggle(e.currentTarget)
 }
 get('allowKisses').onclick=e=>{
  // Dismiss our invitation synchronously. Keep the native request in this tap.
  prompt.close()
  void toggle(e.currentTarget)
 }
 get('laterKisses').onclick=()=>prompt.close()
 send.onclick=()=>{
  const s=remote
  if(!online(s))return notify('Connect to the internet to send a kiss.')
  if(s.sendingKiss)return
  const n=me()
  const now=Date.now()
  if(now-(read(n).last||0)<10000)return notify('Wait a few seconds before sending another kiss.')
  s.sendingKiss=true
  send.disabled=true
  kissDucks()
  burst()
  notify('Kiss sent to '+who(1-n)+' 💋')
  void deliverKiss(s,n,now)
 }
 async function deliverKiss(s,n,now){
  const partner=1-n,client=s.sharedList
  try{
   await configure(s)
   if(!current(s))return
   const list=await client.kisses(devices(partner))
   if(!current(s))return
   if(!list?.devices?.some(live))throw Error(who(partner)+' needs to enable kiss notifications first.')
   const result=await client.kisses('request',old=>{
    if(!current(s))return
    const last=[old?.last?.[0]||0,old?.last?.[1]||0]
    if(now-last[n]<10000)throw Error('Wait a few seconds before sending another kiss.')
    last[n]=now
    return {id:crypto.randomUUID(),sender:n,at:now,last,mutual:now-last[partner]<60000}
   })
   if(!result||!current(s))return
   const state=read(n),day=dayKey()
   try{write(n,{...state,last:now,day,count:1+(state.day===day?state.count||0:0)})}catch{}
   paint()
   if(result.mutual){
    setTimeout(()=>{if(current(s))burst()},350)
    notify('Two kisses crossed paths! 💞')
   }
  }catch(e){
   if(current(s))feedback('Kiss not confirmed. '+(e.message||'Check your connection and try again.'))
  }finally{
   s.sendingKiss=false
   if(remote===s)send.disabled=false
  }
 }
 return {render,preferences,stop}
})()
