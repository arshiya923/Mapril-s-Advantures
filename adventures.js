'use strict'
function searchKey(value){
 return value.normalize('NFKD').toLowerCase().replace(/[كيى]/g,c=>c==='ك'?'ک':'ی')
  .replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15)).replace(/[\p{M}\p{Cf}\sـ]/gu,'')
}
function countdown(target){
 const remaining=Math.round((Date.parse(target)-Date.parse(day()))/86400000)
 return remaining<0?(-remaining===1?'Yesterday':-remaining+' days ago'):
  remaining===0?'Today ♥':remaining===1?'Tomorrow':remaining+' days to go'
}
function refreshDates(){
 for(const badge of document.querySelectorAll('.countdown'))badge.textContent=countdown(badge.dataset.target)
 drawWeather()
}
let midnight
function atMidnight(){
 clearTimeout(midnight)
 const next=new Date()
 next.setHours(24,0,1,0)
 midnight=setTimeout(()=>{refreshDates();renderTogether();atMidnight()},next-Date.now())
}
function initAdventures(){
 enableOrderDrag($('#adventures'))
 initDucks()
 restoreSort()
 drawWeather()
 atMidnight()
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){refreshDates();atMidnight()}
 })
}
function resetAdventures(){
 $('#gallery').close()
 clearUndo()
 restoreSort()
 drawWeather()
}
const settingKey=kind=>'mapril.'+kind+':'+location.pathname+':'+(remote?me():'local')
function preferenceValue(key,fallback){
 try{return localStorage.getItem(settingKey(key))||fallback}catch{return fallback}
}
function setPreference(key,value){
 try{localStorage.setItem(settingKey(key),value)}catch{}
}
function rememberSort(){setPreference('sort',$('.sort select').selectedIndex===4?'manual':'default')}
function restoreSort(){
 $('.sort select').selectedIndex=preferenceValue('sort','default')==='manual'?4:0
}
const manualOrder=(a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||b.created-a.created||a.id.localeCompare(b.id)
function arrangeAdventures(){
 const items=[...tasks].sort(manualOrder)
 const rows=items.map((t,i)=>'<div class="moveRow" data-pos="'+i+'"><span class="grip" aria-hidden="true">⠿</span><span '+titleAttributes(concealed(t)?'Surprise':t.title)+'>'+esc(concealed(t)?'Surprise':t.title)+'</span><button type="button" aria-label="Move up">↑</button><button type="button" aria-label="Move down">↓</button></div>').join('')
 showPanel('Reorder adventures','<p>Drag a handle, hold a title to move it, or use the arrows.</p><div id="moveList">'+rows+'</div>',()=>{
  const ranks=new Map(Array.from(list.children,(el,i)=>[items[el.dataset.pos].id,i]))
  if(remote)panel.close()
  return save(all=>all.map(t=>ranks.has(t.id)?{...t,rank:ranks.get(t.id)}:t),()=>{listPageIndex=0;if(!remote)panel.close()})
 },'Save order')
 const list=$('#moveList')
 enableOrderDrag(list,true)
 function move(row,dir){
  const other=dir<0?row.previousElementSibling:row.nextElementSibling
  if(!other)return
  if(dir<0)other.before(row)
  else other.after(row)
  row.scrollIntoView({block:'nearest'})
 }
 for(const row of list.children){
  row.querySelectorAll('button').forEach((btn,i)=>{
   btn.setAttribute('aria-label',btn.getAttribute('aria-label')+' '+row.children[1].textContent)
   btn.onclick=()=>{move(row,i?1:-1);btn.focus({preventScroll:true})}
  })
 }
}
function sortAdventures(rows,order){
 return rows.sort((a,b)=>{
  if(order===4)return manualOrder(a,b)
  if(order===3)return a.title.localeCompare(b.title)
  if(order===2&&a.star!==b.star)return b.star-a.star
  return order===1?a.created-b.created:b.created-a.created
 })
}
function savePageOrder(list){
 const ids=Array.from(list.children,li=>li.dataset.id)
 const visible=new Set(ids)
 const select=$('.sort select'),order=select.selectedIndex
 save(rows=>{
  const ordered=sortAdventures(rows.slice(),order)
  const existing=new Set(rows.map(t=>t.id))
  const next=ids.filter(id=>existing.has(id))
  let index=0
  const ranks=new Map(ordered.map((t,i)=>[visible.has(t.id)?next[index++]:t.id,i]))
  return rows.map(t=>({...t,rank:ranks.get(t.id)}))
 },()=>{
  select.selectedIndex=4
  rememberSort()
  select.redraw?.()
  notify('Order saved')
 })
}
// Keep the original touch target connected until release. Moving it mid-gesture
// can cancel touch events in WebKit. Shift siblings visually while dragging.
function enableOrderDrag(list,inPanel=false){
 let gesture,frame,hold,ignoreClickUntil=0
 const target=e=>e.target.closest(inPanel?'.moveRow':'.entry')
 const matches=e=>target(e)&&!(inPanel&&e.target.closest('button'))
 function lift(){
  const g=gesture
  if(!g||!g.row.isConnected)return
  const rect=g.row.getBoundingClientRect()
  g.active=true
  g.offset=g.y-rect.top
  g.height=rect.height
  g.others=Array.from(list.children).filter(el=>el!==g.row)
  g.index=Array.from(list.children).indexOf(g.row)
  g.row.classList.add('moving')
  list.classList.add('dragging')
  window.getSelection()?.removeAllRanges()
  frame=requestAnimationFrame(tick)
 }
 function start(e,x,y,touch,id){
  if(gesture||list.children.length<2||!matches(e))return
  const row=e.target.closest(inPanel?'.moveRow':'.row')
  gesture={row,x,y,start:y,id,touch,active:false}
  ignoreClickUntil=0
  if(touch){
   if(e.target.closest('.grip')){if(e.cancelable)e.preventDefault();lift()}
   else hold=setTimeout(lift,280)
  }
 }
 function position(scroll){
  const g=gesture
  const top=inPanel?panel.querySelector('.line').getBoundingClientRect().bottom:0
  const bottom=inPanel?panel.querySelector('.actions').getBoundingClientRect().top:window.innerHeight
  if(scroll&&Math.abs(g.y-g.start)>5){
   const step=g.y<top+36?-8:g.y>bottom-36?8:0
   if(step)(inPanel?panel:document.scrollingElement).scrollTop+=step
  }
  const pointer=Math.max(top,Math.min(bottom,g.y))
  const base=g.row.getBoundingClientRect().top-(g.delta||0)
  g.delta=pointer-g.offset-base
  g.row.style.transform='translateY('+g.delta+'px)'
  const center=pointer-g.offset+g.height/2
  let slot=0
  for(const el of g.others){
   const rect=el.getBoundingClientRect()
   if(center>rect.top-(g.shifts?.get(el)||0)+rect.height/2)slot++
  }
  g.slot=slot
  g.shifts=new Map()
  g.others.forEach((el,i)=>{
   const shift=i>=g.index&&i<slot?-g.height:i>=slot&&i<g.index?g.height:0
   g.shifts.set(el,shift)
   el.style.transform=shift?'translateY('+shift+'px)':''
  })
 }
 function tick(){
  if(!gesture?.active)return
  if(!gesture.row.isConnected||(inPanel&&!panel.open)){finish(true);return}
  position(true)
  frame=requestAnimationFrame(tick)
 }
 function finish(cancel){
  clearTimeout(hold)
  cancelAnimationFrame(frame)
  const g=gesture
  if(!g)return
  gesture=null
  if(!g.active)return
  ignoreClickUntil=performance.now()+450
  list.classList.remove('dragging')
  g.row.classList.remove('moving')
  for(const el of [g.row,...g.others])el.style.transform=''
  if(cancel||!g.row.isConnected||g.slot===undefined||g.slot===g.index||Math.abs(g.y-g.start)<5)return
  list.insertBefore(g.row,g.others[g.slot]||null)
  if(!inPanel)savePageOrder(list)
 }
 list.addEventListener('click',e=>{
  if(e.detail&&matches(e)&&performance.now()<ignoreClickUntil){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 for(const name of ['selectstart','contextmenu','dragstart']){
  list.addEventListener(name,e=>{if(matches(e))e.preventDefault()})
 }
 list.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){finish(true);return}
  const t=e.touches[0]
  start(e,t.clientX,t.clientY,true,t.identifier)
 },{passive:false})
 list.addEventListener('touchmove',e=>{
  const g=gesture,t=e.touches[0]
  if(!g?.touch)return
  if(e.touches.length!==1||t.identifier!==g.id||!e.cancelable){finish(true);return}
  if(!g.active){
   if(Math.hypot(t.clientX-g.x,t.clientY-g.start)>8)finish(true)
   return
  }
  e.preventDefault()
  g.y=t.clientY
 },{passive:false})
 list.addEventListener('touchend',e=>{
  if(!gesture?.touch)return
  if(gesture.active){
   if(e.cancelable)e.preventDefault()
   gesture.y=e.changedTouches[0].clientY
   position(false)
  }
  finish(false)
 },{passive:false})
 list.addEventListener('touchcancel',()=>finish(true))
 list.onpointerdown=e=>{
  if(e.pointerType==='touch'||e.button!==0||!matches(e))return
  e.preventDefault()
  start(e,e.clientX,e.clientY,false,e.pointerId)
  if(gesture?.id===e.pointerId)target(e).setPointerCapture(e.pointerId)
 }
 list.onpointermove=e=>{
  const g=gesture
  if(!g||g.touch||g.id!==e.pointerId)return
  if(!(e.buttons&1)){finish(true);return}
  if(!g.active&&Math.abs(e.clientY-g.start)>4){
   lift()
  }
  g.y=e.clientY
 }
 list.onpointerup=e=>{
  if(gesture?.touch||gesture?.id!==e.pointerId)return
  if(!gesture.active&&Math.abs(e.clientY-gesture.start)>4)lift()
  if(gesture.active){gesture.y=e.clientY;position(false)}
  finish(false)
 }
 list.onpointercancel=list.onlostpointercapture=e=>{
  if(!gesture?.touch&&gesture?.id===e.pointerId)finish(true)
 }
 if(inPanel)panel.addEventListener('close',()=>finish(true),{once:true})
 else window.addEventListener('blur',()=>finish(true))
}
let pendingUndo=[]
function preserveUndoPhoto(name,url){
 for(const {row} of pendingUndo){
  if(row.cover===name)row.cover=url
  if(row.photos)row.photos=row.photos.map(s=>s===name?url:s)
 }
}
let undoTimer
function clearUndo(){
 pendingUndo=[]
 clearTimeout(undoTimer)
 $('#undoBar').hidden=true
 $('#undoBar button').onclick=null
}
function deleteAdventures(items){
 const ids=new Set(items.map(t=>t.id))
 const session=remote
 let removed=[]
 return save(rows=>{
  removed=rows.flatMap((row,index)=>ids.has(row.id)?[{row,index}]:[])
  return rows.filter(row=>!ids.has(row.id))
 },()=>{
  if(!removed.length||session!==remote)return
  clearUndo()
  pendingUndo=removed
  const bar=$('#undoBar')
  bar.querySelector('span').textContent=removed.length===1?'Adventure deleted':removed.length+' adventures deleted'
  bar.hidden=false
  bar.querySelector('button').onclick=()=>{
   clearUndo()
   if(session!==remote)return
   save(rows=>{
    const existing=new Set(rows.map(t=>t.id))
    for(const {row,index} of removed)if(!existing.has(row.id))rows.splice(index,0,{...row,restored:true})
    return rows
   },()=>{addedAdventureId=removed[0].row.id;notify('Restored ♥')})
  }
  undoTimer=setTimeout(clearUndo,10000)
 })
}
function openPhotos(photos,start,captions=[]){
 const dialog=$('#gallery'),stage=$('#photoStage'),img=$('#photoStage img')
 const points=new Map()
 let index=start,z=1,x=0,y=0,origin,lastTap=0
 function transform(){
  const clamp=(v,max)=>Math.max(-max,Math.min(max,v))
  x=clamp(x,Math.max(0,(img.offsetWidth*z-stage.clientWidth)/2))
  y=clamp(y,Math.max(0,(img.offsetHeight*z-stage.clientHeight)/2))
  img.style.transform='translate('+x+'px,'+y+'px) scale('+z+')'
  $('#resetZoom').textContent=Math.round(z*100)+'%'
  $('#lessZoom').disabled=z<=1
  $('#moreZoom').disabled=z>=5
 }
 function zoom(value){
  z=Math.max(1,Math.min(5,value))
  if(z===1)x=y=0
  transform()
 }
 function show(i){
  index=(i+photos.length)%photos.length
  displayPhoto(img,photos[index],true)
  $('#photoCaption').textContent=captions[index]||''
  $('#photoCaption').hidden=!captions[index]
  img.alt='Adventure photo '+(index+1)
  $('#slideCount').textContent=(index+1)+' / '+photos.length
  $('#prevPhoto').disabled=$('#nextPhoto').disabled=photos.length<2
  zoom(1)
 }
 $('#prevPhoto').onclick=()=>show(index-1)
 $('#nextPhoto').onclick=()=>show(index+1)
 $('#closePhotos').onclick=()=>dialog.close()
 $('#lessZoom').onclick=()=>zoom(z-.5)
 $('#moreZoom').onclick=()=>zoom(z+.5)
 $('#resetZoom').onclick=()=>zoom(1)
 dialog.onkeydown=e=>{
  if(e.key==='ArrowLeft')show(index-1)
  if(e.key==='ArrowRight')show(index+1)
  if(e.key==='+')zoom(z+.5)
  if(e.key==='-')zoom(z-.5)
 }
 const distance=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 stage.onpointerdown=e=>{
  if(points.size===2)return
  stage.setPointerCapture(e.pointerId)
  points.set(e.pointerId,{x:e.clientX,y:e.clientY})
  origin={x,y,z,sx:e.clientX,sy:e.clientY,pinch:points.size===2?Math.max(1,distance()):0}
 }
 stage.onpointermove=e=>{
  if(!points.has(e.pointerId))return
  points.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(points.size===2)zoom(origin.z*distance()/origin.pinch)
  else if(z>1&&!origin.pinch){x=origin.x+e.clientX-origin.sx;y=origin.y+e.clientY-origin.sy;transform()}
 }
 stage.onpointerup=e=>{
  if(!points.delete(e.pointerId)||points.size||origin.pinch)return
  const dx=e.clientX-origin.sx,dy=e.clientY-origin.sy
  if(z===1&&Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy))show(index+(dx>0?-1:1))
  else if(Math.hypot(dx,dy)<9){
   if(Date.now()-lastTap<320){zoom(z>1?1:2.5);lastTap=0}
   else lastTap=Date.now()
  }
 }
 stage.onpointercancel=()=>points.clear()
 stage.onwheel=e=>{e.preventDefault();zoom(z+(e.deltaY>0?-.25:.25))}
 dialog.onclose=()=>{
  img.photoRequest=null
  $('#photoCaption').textContent=''
  img.removeAttribute('src')
  window.removeEventListener('resize',transform)
  points.clear()
  photos=[]
 }
 window.addEventListener('resize',transform)
 dialog.showModal()
 show(index)
}
function seasonalPreference(){
 const box=document.createElement('section')
 box.id='seasonPrefs'
 box.innerHTML='<b>Seasonal background</b><div></div>'
 $('#themePreference').after(box)
 const options=['Auto','Spring','Summer','Autumn','Winter','Rain','Off']
 const select=value=>{
  for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===value))
 }
 for(const name of options){
  const button=document.createElement('button')
  button.type='button'
  button.textContent=name
  button.onclick=()=>{setPreference('weather',name);select(name);drawWeather(name)}
  box.lastElementChild.append(button)
 }
 select(preferenceValue('weather','Auto'))
}
function drawWeather(mode=preferenceValue('weather','Auto')){
 const month=Number(solarDate(day()).slice(5,7))
 const season=mode==='Auto'?['Spring','Summer','Autumn','Winter'][Math.floor((month-1)/3)]:mode
 $('#together').dataset.outfit=season
 if($('#wardrobe div'))$('#wardrobe div').dataset.outfit=season
 updateCoupleExtras()
 const previous=$('#weather')
 if(previous?.dataset.season===season)return
 previous?.remove()
 const motifs={
  Rain:'<path stroke="#82baf5" stroke-width="2" stroke-linecap="round" d="M14 2L7 22"/>',
  Spring:'<path fill="#ec85ab" d="M10 23C-3 12 3 1 10 3L13 7 17 2C29 11 18 20 10 23Z"/><path stroke="#fff" opacity=".8" d="M10 22Q11 14 17 9" fill="none"/>',
  Summer:'<circle cx="12" cy="12" r="10" fill="#ffbc42" opacity=".25"/><path fill="#ffbf35" d="M12 0Q13 11 23 12Q13 13 12 24Q11 13 1 12Q11 11 12 0"/>',
  Autumn:'<path fill="#d47131" d="M2 22Q0 3 22 2Q22 24 2 22"/><path d="M1 23L17 7M8 16V9M12 12H18" fill="none" stroke="#ffcb64" stroke-width="1.5"/>',
  Winter:'<path fill="none" stroke="#72b7e3" stroke-linecap="round" stroke-width="1.7" d="M12 1V23M2 6L22 18M2 18L22 6M9 3L12 6 15 3M9 21L12 18 15 21M3 10L7 9 6 5M18 19L17 15 21 14M3 14L7 15 6 19M18 5L17 9 21 10"/>'
 }
 if(!Object.hasOwn(motifs,season))return
 const layer=document.createElement('div')
 layer.id='weather'
 layer.dataset.season=season
 layer.setAttribute('aria-hidden','true')
 const particles=matchMedia("(max-width: 600px)").matches?10:20
 for(let i=0;i<particles;i++){
  const bit=document.createElement('span')
  bit.style.left=(i*37%100)+'%'
  bit.style.width=9+(i*7%13)+'px'
  bit.style.animationDuration=17+i%9*2+'s'
  bit.style.animationDelay=-(i*13%37)+'s'
  bit.style.setProperty('--rest',(i*31%99)+'%')
  bit.innerHTML='<svg viewBox="0 0 24 24">'+motifs[season]+'</svg>'
  layer.append(bit)
 }
 document.body.prepend(layer)
}
function kissDucks(cuddle=false){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const couple=$('#together .couple')
 if(!couple||!couple.offsetWidth)return
 if(couple.busy)return
 couple.busy=true
 setTimeout(()=>{couple.busy=false},1800)
 const names=couple.querySelector('.names'),ducks=couple.querySelectorAll('.duckPet')
 const bounds=couple.getBoundingClientRect()
 const center=bounds.left+bounds.width/2
 const rain=cuddle&&$('#together').dataset.outfit==='Rain'
 const size=ducks[0].getBoundingClientRect().width
 const opts={duration:1700,easing:'ease-in-out'}
 names.animate([{opacity:1},{opacity:0,offset:.2},{opacity:0,offset:.78},{opacity:1}],opts)
 ducks.forEach((duck,i)=>{
  const side=i?-1:1,rect=duck.getBoundingClientRect()
  const dx=center-rect.left-rect.width/2-side*rect.width*.42
  const pose=(x,y,angle,scale=1)=>({transform:'translate('+x+'px,'+y+'px) rotate('+angle+'deg) scale('+scale+')'})
  const still=pose(0,0,0),hop=pose(dx*.53,-9,side*-6),touch=pose(dx,0,side*10)
  const hugY=rain?size*.45:5
  const hugX=dx+side*rect.width*.11
  const hug=pose(hugX,hugY,side*14)
  duck.animate(cuddle?[still,hop,hug,pose(hugX+(rain?0:4),hugY-2,side*14+(rain?0:5)),hug,hop,still]:
    [still,hop,touch,pose(dx,-3,side*13,1.06),touch,hop,still],opts)
 })
 if(rain){
  const canopy=document.createElement('span')
  canopy.className='umbrella'
  canopy.style.width=size*2.24+'px'
  const hats=[0,1].some(n=>outfitFor(n)==='Winter')
  canopy.style.top=(bounds.height/2-size*(hats?1.24:1.08))+'px'
  canopy.innerHTML=umbrellaArt
  couple.append(canopy)
  setTimeout(()=>canopy.remove(),1600)
  return
 }
 const heart=document.createElement('span')
 heart.className='kissPop'
 heart.textContent='♥'
 heart.setAttribute('aria-hidden','true')
 couple.append(heart)
 const effect=heart.animate([{transform:'translateY(4px) scale(.1)',opacity:0},{transform:'translateY(-13px) scale(1.3)',opacity:1,offset:.32},{transform:'translateY(-14px) scale(1.1)',opacity:1,offset:.65},{transform:'translateY(-30px) scale(.85)',opacity:0}],{delay:520,duration:850,fill:'both'})
 effect.onfinish=()=>heart.remove()
}

function duckPortrait(n){
 const tilted=n?'translate(76 51)':'translate(89 43) rotate(-15)'
 const eyes=[-17,17].map(x=>'<g transform="translate('+x+' 0)"><circle r="15" fill="#ffcb1d"/><path d="M-11 -1Q0 9 11 -1" fill="none" stroke="#64391d" stroke-width="5" stroke-linecap="round"/></g>').join('')
 const flowers=[-32,-11,11,32].map((x,i)=>'<g transform="translate('+x+' '+(Math.abs(x)>25?-29:-34)+')"><path d="M0 -4C-8 -19 -17 0 -6 1C-17 11 0 16 1 6C9 18 19 1 7 0C17 -12 1 -15 0 -4" fill="'+(i%2?'#fff2ed':'#ff8bb2')+'"/><circle r="4" fill="#e48a18"/></g>').join('')
 return '<button type="button" class="duckPet" data-duck="'+n+'" data-wear="'+outfitFor(n)+'" aria-label="'+esc('Cuddle with '+who(n)+'’s duck')+'">'+profile(n,'print print'+n)+
 '<svg aria-hidden="true" viewBox="0 0 150 171" class="duckFace"><g transform="'+tilted+'">'+
 '<g class="lids">'+eyes+'</g><g class="cheeks" fill="#ff6582"><ellipse cx="-38" cy="13" rx="12" ry="9"/><ellipse cx="38" cy="13" rx="12" ry="9"/></g>'+
 '<g class="tiara"><path d="M-36 -39L-16 -28L0 -51L16 -28L36 -39L29 -16H-29Z" fill="#ffcf42" stroke="#bf7424" stroke-width="3"/><path d="M0 -39L7 -30L0 -21L-7 -30Z" fill="#e84983"/></g>'+
 '<path class="heartClip" transform="translate(-33 -30) rotate(-20)" d="M0 15C-37 -9 -8 -24 0 -9C8 -24 37 -9 0 15" fill="#ee497d" stroke="#ffdee6" stroke-width="3"/>'+
 '<g class="blossoms">'+flowers+'</g>'+
 '<g class="shades" fill="#3b3652" stroke="#30263b" stroke-width="4"><path d="M-37 -11H-3Q-2 20 -20 16Q-36 16 -37 -11M3 -11H37Q36 16 20 16Q2 20 3 -11M-5 -6H6"/><path d="M-26 4l9-9M13 4l9-9" stroke="#aca4cd"/></g>'+
 '<g class="beanie"><path fill="currentColor" d="M-46 -18Q-43 -58 0 -57Q42 -58 46 -18Z"/><path d="M-24 -25Q-22 -49 -10 -53M0 -24V-55M24 -25Q22 -49 10 -53" fill="none" stroke="#fff" stroke-width="5" opacity=".4"/><rect x="-48" y="-30" width="96" height="17" rx="8" fill="#fff5e8"/><circle cy="-59" r="13" fill="#fff5e8"/></g></g>'+
 '<g class="bowTie" transform="translate(75 102)"><path d="M0 0L-26 -13Q-32 0 -26 13L0 0L26 -13Q32 0 26 13Z" fill="#b32054" stroke="#86113b" stroke-width="3"/><circle r="8" fill="#fc7b9f"/></g>'+
 '<g class="scarf" transform="'+(n?'translate(75 91)':'translate(78 88) rotate(-11)')+'" stroke="currentColor" stroke-linecap="round" fill="none"><path d="M24 1L38 40M16 3L12 31" stroke-width="14"/><path d="M-44 -2Q0 20 44 -2" stroke-width="18"/></g></svg><span class="snooze" aria-hidden="true">zᶻ</span><span class="here" aria-hidden="true"></span></button>'
}
function duckClock(){
 const hour=new Date().getHours()
 $('#together').classList.toggle('sleepy',hour>=23||hour<7)
}
function prepareDucks(el){
 duckClock()
 const pair=el.querySelectorAll('.duckPet')
 pair.forEach((pet,n)=>{
  let start=null,dragged=false,tapAt=0
  const blush=()=>{
   clearTimeout(pet.blushTimer)
   pet.classList.add('blush')
   reactDuck(pet,n)
   pet.blushTimer=setTimeout(()=>pet.classList.remove('blush'),1900)
  }
  pet.onclick=e=>{
   if(dragged&&e.detail)return
   blush()
   if(!e.detail||Date.now()-tapAt<380)kissDucks(true)
   tapAt=Date.now()
  }
  pet.onpointerdown=e=>{
   if(!e.isPrimary||e.button||pet.parentElement.busy)return
   dragged=false
   start=e.clientX
   pet.setPointerCapture(e.pointerId)
  }
  pet.onpointermove=e=>{
   if(start===null||!pet.hasPointerCapture(e.pointerId))return
   const dx=(e.clientX-start)*(n?-1:1)
   if(dx<6&&!dragged)return
   dragged=true
   const distance=Math.abs(pair[1].offsetLeft-pair[0].offsetLeft)
   pet.style.translate=(n?-1:1)*Math.max(0,Math.min(dx,distance-pet.offsetWidth*.72))+'px'
   pet.style.zIndex='3'
  }
  pet.onpointerup=pet.onlostpointercapture=pet.onpointercancel=e=>{
   if(start===null)return
   const hug=dragged&&e.type==='pointerup'&&(e.clientX-start)*(n?-1:1)>Math.abs(pair[1].offsetLeft-pair[0].offsetLeft)*.42
   start=null
   pet.style.translate=pet.style.zIndex=''
   if(hug){pair.forEach(p=>p.clickBlush());kissDucks(true)}
  }
  pet.clickBlush=blush
 })
 updateDuckStatus()
 if(remote)queueMicrotask(()=>duckPulse())
}

function updateDuckStatus(){
 const partner=remote&&preferenceValue('presence','off')==='on'&&navigator.onLine&&remote.duckUntil>Date.now()?1-me():-1
 document.querySelectorAll('#together .duckPet').forEach((pet,i)=>{
  pet.classList.toggle('present',partner===i)
  pet.title=who(i)+(partner===i?' · Recently active':'')+' · Tap to blush, double-tap or drag to cuddle'
  pet.setAttribute('aria-label',pet.title)
 })
}
function duckPreferences(){
 const box=document.createElement('section')
 box.id='duckPrefs'
 box.innerHTML='<strong>Shared presence</strong><p>Show a green dot for recent activity. While open, this app updates a timestamp about once a minute in a dedicated private GitHub issue. Repository members can see the history.</p><button type="button"></button><small role="status"></small>'
 $('#seasonPrefs').after(box)
 const button=box.querySelector('button')
 button.onclick=async()=>{
  const session=remote
  if(!session)return
  if(preferenceValue('presence','off')==='on'){
   setPreference('presence','off')
   session.duckUntil=0
   session.duckError=''
   updateDuckStatus()
  }else{
   button.disabled=true
   await duckPulse(true)
   button.disabled=false
  }
  presenceLabel()
 }
 presenceLabel()
}
function presenceLabel(){
 const button=$('#duckPrefs button')
 if(!button||!remote)return
 const on=preferenceValue('presence','off')==='on'
 button.textContent=on?'Turn off presence':'Enable presence'
 button.setAttribute('aria-pressed',on)
 $('#duckPrefs small').textContent=remote.duckError||''
}
async function duckPulse(create=false){
 const s=remote
 const active=()=>s===remote&&!document.hidden&&navigator.onLine&&!s.sharedList.offlineOnly&&(create||preferenceValue('presence','off')==='on')
 if(!s||s.duckChecking)return
 if(!active()){
  if(create)s.duckError='Connect to the internet to enable presence.'
  return
 }
 if(!create&&(s.duckRetry>Date.now()||s.duckNext>Date.now()))return
 s.duckNext=Date.now()+15000
 s.duckChecking=true
 try{
  const last=await s.sharedList.presence(create,active)
  if(!active())return
  if(last===undefined)throw Error()
  if(create)setPreference('presence','on')
  s.duckError=''
  s.duckRetry=0
  const wasHere=s.duckUntil>Date.now()
  s.duckUntil=Math.min(last||0,Date.now())+95000
  updateDuckStatus()
  if(!wasHere&&s.duckUntil>Date.now()&&!document.querySelector('dialog[open]'))kissDucks(true)
 }catch{
  s.duckRetry=Date.now()+300000
  s.duckError='Presence unavailable. Check your connection, private repository Issues and token Issues write access.'
 }finally{s.duckChecking=false;presenceLabel()}
}
function initDucks(){
 const tick=()=>{duckClock();updateDuckStatus();if(!document.hidden)duckPulse()}
 setInterval(tick,20000)
 document.addEventListener('visibilitychange',tick)
 window.addEventListener('online',tick)
 window.addEventListener('offline',updateDuckStatus)
}
