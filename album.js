'use strict'
const albumPath=/^photos\/[0-9a-f-]{36}\.jpg$/
function photoSource(value){return validPhoto(value)||typeof value==='string'&&albumPath.test(value)}
async function cachedPhoto(index,repo,key,name,value){
 if(!albumPath.test(name))throw Error('Invalid photo')
 const prefix='album:'+index+':',id=prefix+repo+':'+name
 const additionalData=new TextEncoder().encode(id)
 if(value===undefined){
  const record=await deviceRecord(id)
  if(!record)return null
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData},key,record.data)
  return new TextDecoder().decode(data)
 }
 if(value===null)return deviceRecord(id,()=>null)
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,new TextEncoder().encode(value))
 await deviceRecord(id,()=>({iv,data}))
 const tx=db.transaction('lists','readwrite'),entries=tx.objectStore('lists')
 const range=IDBKeyRange.bound('offline-'+prefix,'offline-'+prefix+'\uffff')
 const keys=entries.getAllKeys(range)
 keys.onsuccess=()=>{
  const old=keys.result.filter(k=>k!=='offline-'+id)
  for(const k of old.slice(0,Math.max(0,old.length-39)))entries.delete(k)
 }
}
const nearPhotos=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries)if(isIntersecting){
  nearPhotos.unobserve(target)
  target.photoRequest?.()
 }
},{rootMargin:'160px'})
function displayPhoto(img,source,immediate=false){
 nearPhotos.unobserve(img)
 img.removeAttribute('src')
 const session=remote
 const load=async()=>{
  try{
   const client=session?.sharedList
   const data=validPhoto(source)?source:await (client?.photo?client.photo(source):client?.store?.photo(source))
   if(!validPhoto(data))throw Error()
   if(img.photoRequest!==load||session!==remote)return
   img.src=data
   img.photoRequest=null
   img.classList.remove('unavailable')
  }catch{
   if(img.photoRequest===load){
    img.classList.add('unavailable')
    img.alt='Photo unavailable'
   }
  }
 }
 img.photoRequest=load
 if(immediate||validPhoto(source))load()
 else nearPhotos.observe(img)
}
window.addEventListener('online',()=>{
 for(const img of document.querySelectorAll('img.unavailable'))if(img.photoRequest)nearPhotos.observe(img)
})
function ratingControls(form,t){
 const n=me(),mine='stars'+n,theirs=t['stars'+(1-n)]
 let score=t[mine]||0
 const box=document.createElement('section')
 box.className='ratings wide'
 box.innerHTML='<strong>Your rating</strong><div role="group" aria-label="Your rating"></div><small></small>'
 const draw=()=>{
  Array.from(box.querySelector('div').children).forEach((button,i)=>{
   button.classList.toggle('filled',i<score)
   button.setAttribute('aria-pressed',String(i+1===score))
  })
  box.querySelector('small').textContent=(score?score+' / 5 · ':'')+who(1-n)+(theirs?' rated it '+theirs+' / 5':' hasn’t rated it yet')
 }
 for(let i=1;i<=5;i++){
  const button=document.createElement('button')
  button.type='button'
  button.innerHTML=icon('star')
  button.setAttribute('aria-label',i+' out of 5')
  button.onclick=()=>{score=score===i?0:i;draw()}
  box.querySelector('div').append(button)
 }
 const stage=form.elements.stage
 const toggle=()=>box.hidden=stage.value!=='Experienced'
 stage.addEventListener('change',toggle)
 form.querySelector('.photoField').before(box)
 draw()
 toggle()
 return (draft,current)=>{
  const other='stars'+(1-n)
  if(current?.[other])draft[other]=current[other]
  else delete draft[other]
  if(score)draft[mine]=score
  else delete draft[mine]
 }
}
function photoTools(tile,i,photos,captions,render){
 const bar=document.createElement('span')
 bar.className='photoTools'
 for(const dir of [-1,1]){
  const button=document.createElement('button')
  button.type='button'
  button.textContent=dir<0?'←':'→'
  button.disabled=i+dir<0||i+dir>=photos.length
  button.setAttribute('aria-label','Move photo '+(i+1)+(dir<0?' earlier':' later'))
  button.onclick=()=>{
   for(const items of [photos,captions])items.splice(i+dir,0,items.splice(i,1)[0])
   render()
   $('#photoGrid').children[i+dir].querySelector('.viewPhoto').focus({preventScroll:true})
  }
  bar.append(button)
 }
 const input=document.createElement('input')
 input.dir='auto'
 input.placeholder='Caption'
 input.maxLength=240
 input.setAttribute('aria-label','Caption for photo '+(i+1))
 input.value=captions[i]||''
 input.oninput=()=>captions[i]=input.value
 tile.append(bar,input)
 if(!i)tile.dataset.first='Cover'
}
function listOptions(){
 const box=document.createElement('section')
 box.id='listOptions'
 box.innerHTML='<strong>List appearance</strong>'
 for(const [key,label] of [['prints','Polaroid mode for completed adventures'],['infinite','Infinite scrolling']]){
  const line=document.createElement('label')
  const check=document.createElement('input')
  check.type='checkbox'
  check.checked=preferenceValue(key,'off')==='on'
  check.onchange=()=>{
   setPreference(key,check.checked?'on':'off')
   firstPage()
  }
  line.append(check,label)
  box.append(line)
 }
 $('#seasonPrefs').after(box)
}
let moreObserver
function moreAdventures(visible,end){
 const marker=$('#moreAdventures')
 moreObserver?.disconnect()
 marker.hidden=end>=visible.length
 if(marker.hidden){marker.onclick=null;return}
 const more=()=>{
  if(document.querySelector('dialog[open]')){
   document.addEventListener('close',()=>{
    if(marker.onclick===more&&!marker.hidden){
     moreObserver.unobserve(marker)
     moreObserver.observe(marker)
    }
   },{once:true,capture:true})
   return
  }
  if($('#adventures').classList.contains('dragging'))return
  moreObserver.disconnect()
  const next=Math.min(end+pageSize,visible.length)
  $('#adventures').append(...visible.slice(end,next).map(adventureRow))
  listPageIndex=Math.floor((next-1)/pageSize)
  footprints()
  moreAdventures(visible,next)
 }
 marker.onclick=more
 moreObserver=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)&&marker.onclick===more)more()
 },{rootMargin:'120px'})
 moreObserver.observe(marker)
}
function footprints(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const trail=document.createElement('div')
 trail.className='tracks'
 trail.setAttribute('aria-hidden','true')
 for(let i=0;i<6;i++){
  const step=document.createElement('span')
  step.innerHTML='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21Q9 14 2 6L9 9L12 1L15 9L22 6Q15 14 12 21Z"/></svg>'
  step.style.animationDelay=i*85+'ms'
  trail.append(step)
 }
 document.body.append(trail)
 setTimeout(()=>trail.remove(),1300)
}
const umbrellaArt='<svg aria-hidden="true" viewBox="0 0 120 65"><path d="M60 2v62" stroke="#986640" stroke-width="4" stroke-linecap="round"/><path d="M3 46Q9 8 60 7Q111 8 117 46Q103 36 89 46Q75 36 60 46Q45 36 31 46Q17 36 3 46Z" fill="#ed638b" stroke="#af365b" stroke-width="2"/><path d="M31 46Q35 14 60 7Q85 14 89 46Q75 36 60 46Q45 36 31 46" fill="#ffabc0"/><path fill="#fff6ef" d="M60 35C38 21 53 13 60 22C67 13 82 21 60 35Z"/></svg>'
function updateCoupleExtras(){
 const el=$('#together'),pair=el.querySelector('.couple')
 if(!pair)return
 const match=outfitFor(0)===outfitFor(1)&&!['Off','Auto'].includes(outfitFor(0))
 pair.classList.toggle('twins',match)
 const rain=el.dataset.outfit==='Rain'
 if(rain&&!pair.raining){
  pair.raining=true
  const cuddle=()=>{
   if(!pair.isConnected||!pair.raining||document.hidden)return
   if(document.querySelector('dialog[open]')){
    document.addEventListener('close',()=>setTimeout(cuddle,250),{capture:true,once:true})
    return
   }
   kissDucks(true)
  }
  setTimeout(cuddle,550)
 }
 if(!rain)pair.raining=false
}
