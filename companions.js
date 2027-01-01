'use strict'
const outfits=new Map([['Auto','Seasonal'],['Off','Bare'],['Spring','Flower crown'],['Summer','Shades'],['Autumn','Scarf'],['Winter','Beanie'],['Royal','Tiara'],['Date','Bow tie'],['Sweet','Heart clip']])
function outfitFor(n){
 const value=meta.people[n].outfit
 return outfits.has(value)?value:'Auto'
}
function wardrobe(){
 const n=me(),section=document.createElement('details')
 section.id='wardrobe'
 section.innerHTML='<summary>Duck wardrobe <span></span></summary><div></div><small role="status"></small>'
 $('#themePreference').after(section)
 const grid=section.querySelector('div')
 const status=section.querySelector('small')
 const choose=value=>{
  section.querySelector('summary span').textContent=outfits.get(value)
  for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.wear===value))
 }
 const sample=document.createElement('template')
 sample.innerHTML=duckPortrait(n)
 for(const [id,label] of outfits){
  const b=document.createElement('button')
  b.type='button'
  b.dataset.wear=id
  b.innerHTML='<span class="fitting" aria-hidden="true">'+sample.content.firstChild.innerHTML+'</span>'+label
  b.onclick=async()=>{
   if(grid.inert||id===outfitFor(n))return
   grid.inert=true
   choose(id)
   let saved=false
   try{
    await save((rows,m)=>{m.people[n].outfit=id;return rows},()=>{saved=true})
   }finally{
    grid.inert=false
    status.textContent=saved?'Outfit saved':'Could not save. Please try again.'
    if(!saved)choose(outfitFor(n))
   }
  }
  grid.append(b)
 }
 choose(outfitFor(n))
 grid.dataset.outfit=$('#together').dataset.outfit
}
function reactDuck(pet,n){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 pet.reaction?.cancel()
 const poses=n?['none','rotate(-14deg) scale(.94)','rotate(6deg)','none']:['none','translateY(-9px) rotate(9deg)','translateY(0) scale(1.06,.94)','translateY(-4px)','none']
 pet.reaction=pet.animate(poses.map(transform=>({transform})),{duration:620,easing:'ease-in-out'})
}
function milestoneLabel(since,today,days){
 if(!since||days<1)return ''
 const a=solarDate(since),b=solarDate(today)
 const years=Number(b.slice(0,4))-Number(a.slice(0,4))
 const lastDay=a.endsWith('12-30')&&b.endsWith('12-29')&&!isoFromSolar(b.slice(0,4)+'-12-30')
 if(years>0&&(a.slice(4)===b.slice(4)||lastDay))return years+' '+(years===1?'year':'years')+' together'
 if(days===365||days%100===0)return days.toLocaleString('en-US')+' days together'
 return ''
}
function updateMilestone(el,since,days){
 const today=day(),label=milestoneLabel(since,today,days)
 const existing=el.querySelector('.specialDay')
 if(!label){existing?.remove();return}
 if(existing?.dataset.day===today){existing.play?.();return}
 existing?.remove()
 const badge=document.createElement('div')
 badge.className='specialDay'
 badge.textContent='✦  '+(label.includes('days')?'Happy '+days+'-day milestone!':'Happy anniversary · '+label)+'  ♥'
 badge.dataset.day=today
 el.append(badge)
 const key=since+'|'+today
 const party=()=>{
  if(badge.played||!badge.isConnected||document.hidden||document.querySelector('dialog[open]')||preferenceValue('anniversary','')===key)return
  badge.played=true
  setPreference('anniversary',key)
  celebrate(badge)
  kissDucks(true)
 }
 badge.play=party
 setTimeout(party,450)
}
const launchKey='mapril.launchTheme:'+location.pathname
function finishLaunch(){
 $('#launch')?.remove()
}
function initCompanions(){
 const splash=$('#launch')
 if(installRequired)finishLaunch()
 else{
  let last
  try{last=localStorage.getItem(launchKey)}catch{}
  themes.launchTheme(splash,last)
  setTimeout(finishLaunch,12000)
 }
 document.addEventListener('visibilitychange',()=>$('.specialDay')?.play?.())
 document.addEventListener('close',()=>setTimeout(()=>{
  const badge=$('.specialDay')
  if(badge?.isConnected)badge.play?.()
 },100),true)
 initPull()
}
function initPull(){
 const indicator=$('#swimmer'),text=indicator.lastElementChild
 let start=null,pulling=false,loading=false,amount=0
 function reset(){
  start=null
  pulling=false
  amount=0
  indicator.hidden=true
  indicator.classList.remove('swimming')
 }
 document.addEventListener('touchstart',e=>{
  if(loading)return
  reset()
  if(!remote||window.scrollY>0||e.touches.length!==1||document.querySelector('dialog[open]')||e.target.closest('button,input,select,textarea,a,[contenteditable]'))return
  const t=e.touches[0]
  start={x:t.clientX,y:t.clientY}
 },{passive:true})
 document.addEventListener('touchmove',e=>{
  if(!start)return
  if(e.touches.length!==1||!e.cancelable||window.scrollY>0)return reset()
  const dy=e.touches[0].clientY-start.y
  if(!pulling&&(dy<=0||Math.abs(e.touches[0].clientX-start.x)>dy))return reset()
  e.preventDefault()
  if(!pulling)indicator.firstElementChild.innerHTML=profile(me(),'print')
  pulling=true
  amount=Math.max(0,dy)
  indicator.hidden=false
  indicator.style.translate='-50% '+Math.min(36,amount*.8-60)+'px'
  text.textContent=amount>=90?'Release to refresh':'Pull to refresh'
 },{passive:false})
 document.addEventListener('touchcancel',()=>{if(!loading)reset()})
 document.addEventListener('touchend',async()=>{
  if(!start)return
  if(amount<90||!remote||document.querySelector('dialog[open]'))return reset()
  start=null
  loading=true
  indicator.classList.add('swimming')
  text.textContent='Refreshing…'
  try{await Promise.all([refreshList.onclick(),new Promise(resolve=>setTimeout(resolve,650))])}
  finally{loading=false;reset()}
 })
}
