'use strict'
// Stored dates stay ISO. The interface always uses the Solar Hijri calendar.
const solarFormatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{timeZone:'UTC',year:'numeric',month:'2-digit',day:'2-digit'})
function solarDate(iso){
 const parts=Object.fromEntries(solarFormatter.formatToParts(new Date(iso+'T12:00:00Z')).map(p=>[p.type,p.value]))
 return [parts.year.padStart(4,'0'),parts.month,parts.day].join('-')
}
function isoFromSolar(value){
 const pieces=value.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15)).split(/[-/]/)
 if(pieces.length!==3||!/^\d{4}$/.test(pieces[0])||!pieces.slice(1).every(p=>/^\d{1,2}$/.test(p)))return ''
 const year=Number(pieces[0])
 if(year<1000||year>3000)return ''
 const target=pieces.map(n=>n.padStart(2,'0')).join('-')
 let start=Date.UTC(year+621,2,17)/86400000,end=start+375
 while(start<=end){
  const mid=Math.floor((start+end)/2)
  const iso=new Date(mid*86400000).toISOString().slice(0,10)
  const formatted=solarDate(iso)
  if(formatted===target)return iso
  if(formatted<target)start=mid+1
  else end=mid-1
 }
 return ''
}
const choiceIcons={
 '':'—',Other:'✨',Travel:'✈️',Food:'🍜',Outdoors:'🏕️',Entertainment:'🎬',Romantic:'💗',Creative:'🎨',
 'At home':'🏡',Luxury:'💎',Challenges:'🏆','Personal growth':'🌱',Surprises:'🎁',Spontaneous:'⚡','Future us':'💌',
 Dreaming:'💭',Planning:'📝',Scheduled:'📅',Experienced:'✅','Do it again':'🔁',
 'Manual order':'⠿','All categories':'🗂️',Status:'📌',Priority:'🎯',Season:'🍂',Hearts:'💕','My likes':'❤️','Suggested by':'👥',
 Spring:'🌷',Summer:'☀️',Autumn:'🍁',Winter:'❄️','Any season':'🌍','Newest first':'🆕','Oldest first':'🕰️','Starred first':'⭐','A–Z':'🔤',
 Normal:'🔵',High:'🔥',Low:'🍃'
}
// Keep the native fields as the form's source of truth.
function enhanceMenus(form,toolbar=false){
 const controls=form.querySelectorAll('select')
 if(!controls.length)return
 let dismiss=null
 const close=()=>dismiss?.()
 form.addEventListener('pointerdown',e=>{if(!e.target.closest('.choice'))close()})
 form.addEventListener('focusin',e=>{if(!e.target.closest('.choice'))close()})
 if(!toolbar)panel.addEventListener('close',close,{once:true})
 for(const select of controls){
  const sort=select.closest('.sort')
  const label=toolbar?document.createElement('label'):select.parentElement
  const base='choice-'+(toolbar?'filter-'+(select.name||select.id||'sort'):select.name)
  const wrap=document.createElement('div')
  wrap.className='choice'
  if(toolbar){
   label.textContent=select.getAttribute('aria-label')
   label.hidden=true
   select.replaceWith(wrap)
  }else label.replaceWith(wrap)
  label.htmlFor=base
  label.id=base+'-label'
  select.hidden=true
  wrap.append(label,select)
  const trigger=document.createElement('button')
  trigger.type='button'
  trigger.id=base
  trigger.setAttribute('role','combobox')
  trigger.setAttribute('aria-labelledby',label.id)
  trigger.setAttribute('aria-expanded','false')
  trigger.setAttribute('aria-controls',base+'-list')
  const list=document.createElement('div')
  list.className='choiceList'
  list.id=base+'-list'
  list.setAttribute('role','listbox')
  list.setAttribute('aria-labelledby',label.id)
  list.hidden=true
  wrap.append(trigger,list)
  const values=Array.from(select.options)
  const optionMarkup=o=>'<span class="choiceIcon" aria-hidden="true">'+(choiceIcons[o.value||o.text]||(select.name==='author'?'👤':'✨'))+'</span><span>'+esc(toolbar||o.value?o.text:tr('Not set'))+'</span>'
  list.innerHTML=values.map((o,i)=>'<div role="option" id="'+base+'-'+i+'">'+optionMarkup(o)+icon('check')+'</div>').join('')
  const items=Array.from(list.children)
  let active=0,typed='',last=0
  function draw(){
   if(toolbar&&select.name==='author')items.forEach((el,i)=>el.children[1].textContent=values[i].text)
   trigger.innerHTML=sort?icon('sort')+'<span>'+(select.selectedIndex?esc(values[select.selectedIndex].text):'Sort')+'</span>':optionMarkup(values[select.selectedIndex])+'<svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 6 5 5 5-5"/></svg>'
   items.forEach((el,i)=>el.setAttribute('aria-selected',String(i===select.selectedIndex)))
  }
  if(toolbar)select.redraw=draw
  draw()
  select.addEventListener('change',draw)
  function highlight(i){
   active=Math.min(items.length-1,Math.max(i,0))
   items.forEach((item,j)=>item.classList.toggle('highlight',j===active))
   const item=items[active]
   trigger.setAttribute('aria-activedescendant',item.id)
   if(item.offsetTop<list.scrollTop)list.scrollTop=item.offsetTop
   if(item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=item.offsetTop+item.offsetHeight-list.clientHeight
  }
  function position(){
   const rect=trigger.getBoundingClientRect(),box=toolbar?{left:0,top:0,bottom:innerHeight,width:innerWidth,right:innerWidth}:panel.getBoundingClientRect()
   const below=box.bottom-rect.bottom-10,above=rect.top-box.top-10
   const up=below<Math.min(list.scrollHeight,240)&&above>below
   const width=Math.min(Math.max(rect.width,212),box.width-20)
   list.style.width=width+'px'
   list.style.left=Math.max(box.left+10,Math.min(persian?rect.right-width:rect.left,box.right-width-10))+'px'
   list.style.maxHeight=Math.min(270,Math.max(78,up?above:below))+'px'
   list.style.top=(up?rect.top-6-list.offsetHeight:rect.bottom+6)+'px'
  }
  function open(){
   if(!list.hidden)return
   close()
   trigger.focus({preventScroll:true})
   list.hidden=false
   trigger.setAttribute('aria-expanded','true')
   position()
   highlight(select.selectedIndex)
   const controller=new AbortController()
   const opts={signal:controller.signal}
   dismiss=()=>{
    controller.abort()
    list.hidden=true
    trigger.setAttribute('aria-expanded','false')
    trigger.removeAttribute('aria-activedescendant')
    typed=''
    dismiss=null
   }
   if(toolbar)document.body.addEventListener('scroll',close,opts)
   else panel.addEventListener('scroll',close,opts)
   panel.addEventListener('cancel',e=>{e.preventDefault();close()},opts)
   window.addEventListener('resize',position,opts)
   window.visualViewport?.addEventListener('resize',position,opts)
  }
  function pick(i){
   select.selectedIndex=i
   select.dispatchEvent(new Event('change',{bubbles:true}))
   close()
   trigger.focus({preventScroll:true})
  }
  trigger.onclick=()=>list.hidden?open():close()
  trigger.onblur=()=>{if(!list.hidden)close()}
  list.onmousedown=e=>e.preventDefault()
  list.onclick=e=>{
   const i=items.indexOf(e.target.closest('[role=option]'))
   if(i>=0)pick(i)
  }
  trigger.onkeydown=e=>{
   const key=e.key
   if(key==='Tab'){close();return}
   if(key==='Escape'&&list.hidden)return
   if(e.ctrlKey||e.metaKey||e.isComposing)return
   if(!['ArrowDown','ArrowUp','Home','End','Escape','Enter',' '].includes(key)&&key.length!==1)return
   e.preventDefault()
   if(key==='Escape'){e.stopPropagation();close();return}
   if(key==='Enter'||key===' '){if(list.hidden)open();else pick(active);return}
   open()
   if(key==='Home')highlight(0)
   else if(key==='End')highlight(items.length-1)
   else if(key.startsWith('Arrow'))highlight(active+(key==='ArrowDown'?1:-1))
   else{
    typed=(Date.now()-last<750?typed:'')+key.toLowerCase()
    last=Date.now()
    const found=values.findIndex(o=>o.text.toLowerCase().startsWith(typed))
    if(found>=0)highlight(found)
   }
  }
 }
}

const solarNumber=n=>Number(n).toLocaleString(persian?'fa-IR':'en-US',{useGrouping:false})
const solarInput=iso=>iso?solarDate(iso).replaceAll('-','/').replace(/\d/g,solarNumber):''
function enableSolarInputs(form){
 for(const field of form.querySelectorAll('input[type=date]')){
  const max=field.max,caption=field.parentElement.textContent
  const wrap=document.createElement('div')
  wrap.className='solarField'
  const label=field.parentElement
  label.replaceWith(wrap)
  const visible=document.createElement('input')
  visible.id=label.htmlFor='solar-'+field.name
  visible.type='text'
  visible.dir='ltr'
  visible.placeholder=persian?'۱۴۰۵/۰۱/۰۱':'1405/01/01'
  visible.autocomplete='off'
  visible.value=solarInput(field.value)
  visible.dataset.solar=field.name
  visible.required=field.required
  const button=document.createElement('button')
  button.type='button'
  button.setAttribute('aria-haspopup','dialog')
  button.setAttribute('aria-label',tr('Choose a date')+' · '+caption)
  button.innerHTML='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/><path fill="currentColor" stroke="none" d="M12 19c-8-5-2.4-9 0-6 2.4-3 8 1 0 6"/></svg>'
  field.type='hidden'
  field.hidden=true
  wrap.append(label,field,visible,button)
  visible.oninput=()=>{
   const value=isoFromSolar(visible.value)
   const invalid=visible.value.trim()&&(!value||(max&&value>max))
   visible.setCustomValidity(invalid?tr('Enter a valid Jalali date'):'')
   field.value=invalid?'':value
   if(!invalid)field.dispatchEvent(new Event('change'))
  }
  visible.onblur=()=>{if(field.value)visible.value=solarInput(field.value)}
  button.onclick=()=>openSolarCalendar(form,caption,field.value,max,iso=>{
   visible.value=solarInput(iso)
   visible.oninput()
  })
  visible.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();button.click()}}
 }
}
function openSolarCalendar(form,caption,value,max,choose){
 const picker=document.createElement('dialog')
 picker.className='solarPicker'
 picker.setAttribute('aria-labelledby','solarHeading')
 const words=(en,fa)=>persian?fa:en
 const months=words('Farvardin Ordibehesht Khordad Tir Mordad Shahrivar Mehr Aban Azar Dey Bahman Esfand','فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند').split(' ')
 const week=words('Sa Su Mo Tu We Th Fr','ش ی د س چ پ ج').split(' ')
 const today=day()
 let [year,month,focusDay]=solarDate(value||today).split('-').map(Number)
 let overview=false
 const number=solarNumber
 const isoAt=(y,m,d)=>isoFromSolar([y,m,d].join('/'))
 picker.innerHTML='<div class="solarBanner"><span aria-hidden="true">✦ ♡ ✦</span><h3 id="solarHeading">'+esc(caption)+'</h3><button type="button" class="solarClose" aria-label="'+esc(tr('Close'))+'">×</button></div>'+
 '<div class="solarNav"><button type="button" aria-label="'+esc(tr('Previous month or year'))+'">‹</button><button type="button" aria-live="polite"></button><button type="button" aria-label="'+esc(tr('Next month or year'))+'">›</button></div>'+
 '<div class="solarGrid"></div><div class="solarFoot"><button type="button">'+words('Clear','پاک کردن')+'</button><button type="button">'+icon('heart')+words('Today','امروز')+'</button></div>'
 form.append(picker)
 const grid=picker.querySelector('.solarGrid')
 const [prev,title,next]=picker.querySelectorAll('.solarNav button')
 function finish(iso){choose(iso);picker.close()}
 picker.onclose=()=>picker.remove()
 picker.querySelector('.solarClose').onclick=()=>picker.close()
 const [clear,now]=picker.querySelectorAll('.solarFoot button')
 clear.onclick=()=>finish('')
 now.onclick=()=>finish(today)
 const last=max?solarDate(max).split('-').map(Number):[3000,12,31]
 function shift(delta){
  const index=year*12+month-1+delta*(overview?12:1)
  year=Math.floor(index/12)
  month=index%12+1
  if(year===last[0])month=Math.min(month,last[1])
  draw()
 }
 prev.onclick=()=>shift(-1)
 next.onclick=()=>shift(1)
 title.onclick=()=>{overview=!overview;draw()}
 function draw(){
  title.textContent=overview?number(year):months[month-1]+' '+number(year)
  title.title=tr(overview?'Back to dates':'Choose month')
  prev.disabled=year<=1000&&(overview||month===1)
  next.disabled=year>=last[0]&&(overview||month>=last[1])
  grid.replaceChildren()
  grid.classList.toggle('monthView',overview)
  if(overview){
   months.forEach((name,index)=>{
    const b=document.createElement('button')
    b.type='button';b.textContent=name
    b.disabled=year===last[0]&&index+1>last[1]
    b.setAttribute('aria-pressed',String(index+1===month))
    b.onclick=()=>{month=index+1;overview=false;draw();title.focus()}
    grid.append(b)
   })
   return
  }
  const first=isoAt(year,month,1)
  const start=Date.parse(first)
  const offset=(new Date(start).getUTCDay()+1)%7
  const total=month<=6?31:month<12?30:isoAt(year,12,30)?30:29
  focusDay=Math.min(focusDay,total,year===last[0]&&month===last[1]?last[2]:31)
  for(const name of week){
   const h=document.createElement('span')
   h.textContent=name
   grid.append(h)
  }
  for(let i=0;i<offset;i++)grid.append(document.createElement('span'))
  for(let d=1;d<=total;d++){
   const iso=new Date(start+(d-1)*86400000).toISOString().slice(0,10)
   const b=document.createElement('button')
   b.type='button'
   b.dataset.day=String(d)
   b.disabled=!!max&&iso>max
   b.tabIndex=d===focusDay?0:-1
   b.setAttribute('aria-label',displayDate(iso))
   b.setAttribute('aria-pressed',String(iso===value))
   if(iso===today)b.setAttribute('aria-current','date')
   if(iso===value)b.innerHTML=icon('heart')
   b.append(number(d))
   b.onclick=()=>finish(iso)
   grid.append(b)
  }
 }
 grid.onkeydown=e=>{
  if(!e.target.dataset.day)return
  const step={ArrowLeft:persian?1:-1,ArrowRight:persian?-1:1,ArrowUp:-7,ArrowDown:7}[e.key]
  if(!step)return
  e.preventDefault()
  const current=isoAt(year,month,Number(e.target.dataset.day))
  const iso=new Date(Date.parse(current)+step*86400000).toISOString().slice(0,10)
  if(max&&iso>max)return
  const parts=solarDate(iso).split('-').map(Number)
  if(parts[0]<1000||parts[0]>3000)return
  ;[year,month,focusDay]=parts
  draw()
  grid.querySelector('[tabindex="0"]').focus()
 }
 draw()
 picker.showModal()
 grid.querySelector('[tabindex="0"]').focus({preventScroll:true})
}
