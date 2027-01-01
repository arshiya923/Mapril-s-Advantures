'use strict'
// Stored dates stay ISO. Calendar boundaries and labels follow the device preference.
const solarFormatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{timeZone:'UTC',year:'numeric',month:'2-digit',day:'2-digit'})
function solarDate(iso){
 const parts=Object.fromEntries(solarFormatter.formatToParts(new Date(iso+'T12:00:00Z')).map(p=>[p.type,p.value]))
 return [parts.year.padStart(4,'0'),parts.month,parts.day].join('-')
}
function shownDay(iso){return iso&&jalali?solarDate(iso):iso||''}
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
function enableSolarInputs(form){
 if(!jalali)return
 for(const field of form.querySelectorAll('input[type=date]')){
  const max=field.max,iso=field.value
  const visible=document.createElement('input')
  visible.type='text'
  visible.dir='ltr'
  visible.placeholder='1405/01/01'
  visible.autocomplete='off'
  visible.value=shownDay(iso).replaceAll('-','/')
  visible.dataset.solar=field.name
  visible.required=field.required
  visible.setAttribute('aria-label',field.parentElement.textContent+' · '+tr('Jalali dates'))
  field.type='hidden'
  field.before(visible)
  visible.oninput=()=>{
   const value=isoFromSolar(visible.value)
   const invalid=visible.value.trim()&&(!value||(max&&value>max))
   visible.setCustomValidity(invalid?tr('Enter a valid Jalali date'):'')
   field.value=value
   field.dispatchEvent(new Event('change'))
  }
 }
}
let monthAnchor=''
function calendarGrid(items){
 const target=monthAnchor||day()
 const prefix=shownDay(target).slice(0,7)
 const first=jalali?isoFromSolar(prefix+'-01'):prefix+'-01'
 const offset=(new Date(first).getUTCDay()+(jalali?1:0))%7
 const at=i=>new Date(Date.parse(first)+i*86400000).toISOString().slice(0,10)
 const title=new Intl.DateTimeFormat(persian?'fa-IR':'en',{month:'long',year:'numeric',timeZone:'UTC',calendar:jalali?'persian':'gregory'}).format(new Date(first))
 const cells=Array.from({length:7},(_,i)=>'<small>'+new Intl.DateTimeFormat(persian?'fa-IR':'en',{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2024,0,(jalali?6:7)+i)))+'</small>')
 cells.push(...Array(offset).fill('<span></span>'))
 let i=0
 for(;i<32&&shownDay(at(i)).startsWith(prefix);i++){
  const date=at(i)
  const plans=items.filter(t=>(t.done?t.finished:t.date)===date)
  cells.push('<button type="button" data-day="'+date+'" class="'+(plans.length?'event ':'')+(date===day()?'today':'')+'" aria-pressed="'+(date===target)+'" title="'+esc(plans.map(t=>t.title).join(' · '))+'">'+(i+1)+(plans.length?'<b>•</b>':'')+'</button>')
 }
 const selected=items.filter(t=>(t.done?t.finished:t.date)===target)
 return '<div class="calendar"><div class="line"><button data-day="'+at(-1)+'" aria-label="Previous month">‹</button><strong>'+esc(title)+'</strong><button data-day="'+at(i)+'" aria-label="Next month">›</button></div><div class="dates">'+cells.join('')+'</div><div class="line"><small>'+esc(displayDate(target))+'</small>'+textButton('today','Today')+textButton('planDay','Plan this day')+'</div>'+selected.map(t=>card(t,tr(t.stage))).join('')+'</div>'
}
function bindCalendar(){
 for(const button of document.querySelectorAll('[data-day]'))button.onclick=()=>{monthAnchor=button.dataset.day;renderPage()}
 $('#today').onclick=()=>{monthAnchor='';renderPage()}
 $('#planDay').onclick=()=>editAdventure(null,monthAnchor||day())
}
function savingsCard(t){
 const sum=Number(t.saved0||0)+Number(t.saved1||0)
 const percent=Math.min(100,Math.round(100*sum/Number(t.target)))
 const amount=v=>Number(v).toLocaleString(persian?'fa-IR':'en',{maximumFractionDigits:2})
 return '<article class="savings">'+card(t,displayDate(t.date))+'<div class="line"><strong>'+esc(amount(sum)+' / '+amount(t.target)+' '+meta.currency)+'</strong><b>'+percent+'%</b></div><progress max="100" value="'+percent+'"></progress>'+subtitle([0,1].map(i=>who(i)+' · '+amount(t['saved'+i]||0)).join('   /   ')+' · '+amount(Math.max(0,t.target-sum))+' '+tr('remaining'))+'</article>'
}
function discussion(t){
 return '<div class="wide thread">'+(t.comments||[]).map(c=>'<div><small>'+esc(who(c.author))+' · '+esc(displayDate(c.date))+'</small><p dir="auto">'+esc(c.text)+'</p></div>').join('')+'</div>'+field({},'reply','Add a comment','textarea')
}
function badgesPanel(done){
 return (meta.awards||[]).map((a,i)=>{
  const count=done.filter(t=>(!a.category||t.category===a.category)&&(!a.tag||t.tags?.toLowerCase().includes(a.tag.toLowerCase()))).length
  const won=count>=a.target
  return '<div class="'+(won?'won':'')+'">'+(won?'🏅 ':'☆ ')+esc(a.text)+'<small>'+esc([tr(a.category||'All'),a.tag].filter(Boolean).join(' · '))+'</small><small>'+count+' / '+a.target+'</small><progress value="'+count+'" max="'+a.target+'"></progress><button data-award="'+i+'">'+tr('Remove')+'</button></div>'
 }).join('')
}
function bindAwards(){
 $('#createAward').onclick=()=>showPanel('Custom achievement','<div class="grid">'+field({},'text','Name','text','required maxlength="80"')+field({target:1},'target','Target','number','required min="1" max="10000"')+field({},'category','Category',['',...categories])+field({},'tag','Tag contains','text','maxlength="60"')+'</div>',v=>{
  if(!v.text.trim())throw Error(tr('Enter a name'))
  panel.close()
  save((rows,m)=>{m.awards.push({...v,target:Number(v.target),author:me()});return rows})
 })
 for(const b of document.querySelectorAll('[data-award]'))b.onclick=()=>promptAction(tr('Remove')+'?','',tr('Remove'),()=>save((rows,m)=>{m.awards.splice(Number(b.dataset.award),1);return rows}))
}
function recap(rows,year){
 const favorites=rows.filter(t=>t.favorite||t.star||match(t))
 const photos=rows.flatMap(t=>[t.after,t.before,t.cover].filter(Boolean).map(src=>({src,t})))
 const highlights=favorites.length?favorites:rows
 const current=highlights[0]
 return '<section class="recap"><small>'+esc(year)+' · '+tr('Year in review')+'</small><h2>'+rows.length+' '+tr(rows.length===1?'Memory':'Memories')+'</h2>'+
 (current?subtitle(current.favorite||current.title):'')+
 '<div class="film">'+photos.map(({src,t})=>'<button data-id="'+esc(t.id)+'"><img loading="lazy" src="'+src+'" alt="'+esc(t.title)+'"></button>').join('')+'</div>'+
 '<div class="line">'+subtitle(unique(rows,'country')+' '+tr('Countries')+' · '+photos.length+' '+tr('Photos'))+(rows.length?textButton('printYear','Print recap'):'')+'</div></section>'
}
