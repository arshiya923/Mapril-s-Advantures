'use strict'
const prefsKey='mapril.preferences.'+location.pathname
let persian=false,jalali=false,dark=false
try{({persian=false,jalali=false,dark=false}=JSON.parse(localStorage.getItem(prefsKey)||'{}'))}catch{}
let mapYear='',mapCategory='',mapState='',memoryFilter='',reviewYear=day().slice(0,4),picked='',zoom=1
const pages=['List','Home','Date jar','Map','Memories','Us']
const textButton=(id,text)=>'<button type="button" id="'+id+'">'+esc(tr(text))+'</button>'
const heading=title=>'<h3>'+esc(tr(title))+'</h3>'
const subtitle=t=>'<p>'+esc(t)+'</p>'
const stat=(value,title)=>'<div><strong>'+esc(value)+'</strong><small>'+esc(tr(title))+'</small></div>'
const bar=body=>'<div class="bar">'+body+'</div>'
function initFeatures(){
 $('#pages').onclick=e=>{
  if(!e.target.dataset.page)return
  page=e.target.dataset.page
  picked=''
  render()
 }
 $('#other').onclick=e=>{
  const button=e.target.closest('button[data-id]')
  if(button){
   const t=tasks.find(r=>r.id===button.dataset.id)
   if(t&&!concealed(t))editAdventure(t)
  }
 }
 $('#menu').insertAdjacentHTML('afterbegin',textButton('settings','Preferences')+textButton('people','Our profiles'))
 $('#menu').insertAdjacentHTML('beforeend',textButton('previous','Previous local backup'))
 $('#previous').onclick=previousBackup
 $('#people').onclick=editProfiles
 $('#settings').onclick=preferences
 applyPrefs()
 if(deployed&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notify(tr('Offline mode unavailable')))
}
function renderPage(){
 $('#pages').innerHTML=pages.map(p=>'<button data-page="'+p+'" aria-pressed="'+(page===p)+'">'+tr(p)+'</button>').join('')
 $('#other').hidden=page==='List'
 $('#listPage').hidden=page!=='List'
 $('#other').replaceChildren()
 if(page==='List')return
 const all=tasks.filter(t=>!concealed(t))
 const done=all.filter(t=>t.done).sort((a,b)=>(b.finished||'').localeCompare(a.finished||''))
 const planned=all.filter(t=>!t.done)
 $('#other').innerHTML='<h1>'+tr(page==='Home'?'Our story':page)+'</h1><div id="content"></div>'
 if(page==='Home')home(all,done,planned)
 if(page==='Date jar')dateJar(planned)
 if(page==='Memories')memories(done)
 if(page==='Us')ourSpace(done)
 if(page==='Map')atlas(all)
}
const unique=(rows,key)=>new Set(rows.map(r=>r[key]?.trim().toLowerCase()).filter(Boolean)).size
function most(rows,get){
 const counts=new Map()
 for(const r of rows){const k=get(r);if(k)counts.set(k,(counts.get(k)||0)+1)}
 return [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]||'—'
}
function summary(done){
 const expenses=done.reduce((sum,t)=>sum+(Number(t.spent)||0),0)
 const season=t=>t.finished?['Winter','Spring','Summer','Autumn'][Math.floor((Number(t.finished.slice(5,7))%12)/3)]:''
 const suggest=[0,1].map(i=>done.filter(t=>t.author===i).length)
 return '<div class="stats">'+stat(tr(most(done,t=>t.category)),'Top category')+stat(unique(done,'city'),'Cities')+
 stat(expenses.toLocaleString()+' '+meta.currency,'Spent')+stat(tr(most(done,season)),'Top season')+
 stat(done.reduce((n,t)=>n+Number(t.distance||0),0).toLocaleString()+' km','Distance')+stat(suggest[0]+' / '+suggest[1],who(0)+' / '+who(1))+'</div>'
}
function relationship(){
 if(!meta.since)return bar(textButton('setDate','Set our anniversary'))
 const today=day()
 let next=today.slice(0,4)+meta.since.slice(4)
 if(next<today)next=String(Number(today.slice(0,4))+1)+meta.since.slice(4)
 return '<div class="line">'+subtitle(Math.round((Date.parse(today)-Date.parse(meta.since))/86400000)+' '+tr('days together')+' · '+Math.round((Date.parse(next)-Date.parse(today))/86400000)+' '+tr('days until our anniversary'))+textButton('setDate','Edit')+'</div>'
}
function card(t,detail=''){
 return '<button class="card" data-id="'+esc(t.id)+'">'+(t.cover?'<img alt="" src="'+t.cover+'">':'')+'<span><strong>'+esc(t.title)+'</strong><small>'+esc([tr(t.category),t.location||t.city,detail].filter(Boolean).join(' · '))+'</small></span></button>'
}
function home(all,done,planned){
 const next=planned.filter(t=>t.date&&t.date>=day()).sort((a,b)=>a.date.localeCompare(b.date))
 const memoriesToday=done.filter(t=>t.finished&&t.finished<day()&&t.finished.slice(4)===day().slice(4))
 const savings=planned.filter(t=>Number(t.target)>0)
 const stars=done.filter(t=>t.star||+t.rating0===5||+t.rating1===5)
 const month=shownDay(day()).slice(0,7)
 const future=planned.filter(t=>t.category==='Future us')
 const overdue=planned.filter(t=>t.date&&t.date<day())
 const countdown=t=>Math.round((Date.parse(t.date)-Date.parse(day()))/86400000)
 const label=t=>displayDate(t.date)+' · '+(countdown(t)===0?tr('Today'):countdown(t)+' '+tr('days left'))
 $('#content').innerHTML=relationship()+'<div class="stats">'+stat(all.length,'Dreams')+stat(done.length,'Memories')+stat(planned.filter(match).length,'Perfect matches')+'</div>'+
 '<progress max="'+(all.length||1)+'" value="'+done.length+'"></progress>'+
 heading('Coming up')+(next.map(t=>card(t,label(t))).join('')||subtitle(tr('Set a target date on an adventure to see it here.')))+
 bar(textButton('roll','Pick a date')+textButton('plan','New adventure'))+calendarGrid(all)+
 (overdue.length?heading('Ready to reschedule')+overdue.map(t=>card(t,displayDate(t.date))).join(''):'')+
 heading('Future us')+future.map(t=>card(t,displayDate(t.date))).join('')+bar(textButton('future','Add a long-term dream'))+
 (memoriesToday.length?heading('On this day')+memoriesToday.map(t=>card(t,displayDate(t.finished))).join(''):'')+
 (savings.length?heading('Savings')+savings.map(savingsCard).join(''):'')+
 heading('Our numbers')+summary(done)+subtitle(done.filter(t=>shownDay(t.finished).startsWith(month)).length+' '+tr('this month')+' · '+tr('Busiest year')+' '+most(done,t=>shownDay(t.finished).slice(0,4)))+
 (stars.length?heading('Favorites')+stars.map(t=>card(t)).join(''):'')
 $('#setDate').onclick=editProfiles
 bindCalendar()
 $('#future').onclick=()=>{editAdventure();$('#editor [name=category]').value='Future us'}
 $('#roll').onclick=()=>{page='Date jar';render()}
 $('#plan').onclick=()=>editAdventure()
}
function dateJar(rows){
 const f=(...args)=>field({},...args)
 const limit=(key,label)=>f(key,label,'number','min="0" step="any"')
 $('#content').innerHTML='<div class="jar"><div id="wheel">♥</div><div id="pick"></div></div>'+
 '<div class="grid">'+limit('time','Minutes')+limit('cost','Budget')+limit('km','Distance (km)')+
 f('place','Setting',['','Indoor','Outdoor'])+f('vibe','Mood',['','Romantic','Relaxed','Playful','Adventurous'])+f('mutual','Perfect matches','checkbox')+'</div>'+
 '<button class="primary" id="spin">'+tr('Surprise us')+'</button> '+textButton('commit','Let’s do it')
 $('#commit').hidden=true
 const get=k=>$('#content [name="'+k+'"]')
 $('#spin').onclick=()=>{
  const pool=rows.filter(t=>{
   for(const [k,key] of [['time','duration'],['cost','budget'],['km','distance']]){
    if(get(k).value!==''&&(!t[key]||Number(t[key])>Number(get(k).value)))return false
   }
   return (!get('mutual').checked||match(t))&&(!get('place').value||get('place').value===t.venue)&&(!get('vibe').value||get('vibe').value===t.mood)
  })
  if(pool.length>1&&picked)pool.splice(0,pool.length,...pool.filter(t=>t.id!==picked))
  const pick=pool[Math.floor(Math.random()*pool.length)]
  picked=pick?.id
  $('#commit').hidden=!pick
  $('#pick').innerHTML=pick?card(pick):subtitle(tr('No plans fit. Try fewer filters or add a new adventure.'))
  if(pick){
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('#wheel').animate([{transform:'rotate(0deg)'},{transform:'rotate(1080deg)'}],{duration:900,easing:'ease-out'})
   $('#spin').textContent=tr('Reroll')
  }
 }
 $('#commit').onclick=()=>save(list=>{
  const t=list.find(t=>t.id===picked)
  if(t){t.date=day();t.stage='Scheduled';t.random=true}
  return list
 },()=>{page='Home';notify(tr('Scheduled for today'))})
}
function memories(done){
 const years=[...new Set([shownDay(day()).slice(0,4),...done.map(t=>shownDay(t.finished).slice(0,4)).filter(Boolean)])].sort().reverse()
 if(!years.includes(reviewYear))reviewYear=shownDay(day()).slice(0,4)
 const list=done.filter(t=>memoryFilter==='Firsts'?t.first:memoryFilter==='Again'?t.again0==='Yes'||t.again1==='Yes':memoryFilter==='Year in review'?shownDay(t.finished).startsWith(reviewYear):true)
 const yearly=memoryFilter==='Year in review'
 const months=Array.from({length:12},(_,i)=>list.filter(t=>+shownDay(t.finished).slice(5,7)===i+1).length)
 $('#content').innerHTML=bar('<select id="memoryFilter" aria-label="Memories">'+options(['Timeline','Firsts','Again','Year in review'],memoryFilter)+'</select>'+(yearly?'<select id="year">'+options(years,reviewYear)+'</select>':''))+
 (yearly?recap(list,reviewYear)+summary(list)+'<div class="months">'+months.map((v,i)=>'<span><b>'+v+'</b>'+new Intl.DateTimeFormat(persian?'fa-IR':'en',{calendar:jalali?'persian':'gregory',month:'short'}).format(new Date(2024,jalali?i+3:i,15))+'</span>').join('')+'</div>':'')+
 (list.map(t=>'<article>'+card(t,displayDate(t.finished))+'<div class="photos">'+[t.before,t.after].map((src,i)=>src?'<figure><img alt="" src="'+src+'"><figcaption>'+tr(i?'After':'Before')+'</figcaption></figure>':'').join('')+'</div>'+
 (t.favorite?subtitle('“'+t.favorite+'”'):'')+[0,1].map(n=>t['rating'+n]||t['reflection'+n]?subtitle(who(n)+' '+(t['rating'+n]?'★ '+t['rating'+n]+' · ':'')+(t['reflection'+n]||'')):'').join('')+
 '<button class="again" data-repeat="'+esc(t.id)+'">'+tr('Plan again')+'</button></article>').join('')||subtitle(tr('Your completed adventures will appear here.')))
 $('#memoryFilter').onchange=e=>{memoryFilter=e.target.value;renderPage()}
 if($('#printYear'))$('#printYear').onclick=()=>window.print()
 if(yearly)$('#year').onchange=e=>{reviewYear=e.target.value;renderPage()}
 document.querySelectorAll('[data-repeat]').forEach(b=>b.onclick=()=>{
  const old=done.find(t=>t.id===b.dataset.repeat)
  const t=newAdventure(old.title)
  for(const k of ['category','location','lat','lon','country','city','description','tags','budget','duration','mood','venue'])if(old[k])t[k]=old[k]
  t.stage='Do it again'
  merge([t],()=>notify(tr('Added to the list')))
 })
}
function ourSpace(done){
 const today=day()
 const weekSet=new Set(done.filter(t=>t.finished&&t.finished<=today&&Date.parse(t.finished)>Date.parse(today)-364*86400000).map(t=>Math.floor((Date.parse(today)-Date.parse(t.finished))/604800000)))
 const badges=[['🌱','The Beginning',done.length,1],['💕','Double Digits',done.length,10],['🌍','Explorers',unique(done,'city'),5],['🍕','Foodies',done.filter(t=>t.category==='Food').length,10],['🌅','Early Birds',done.filter(t=>/sunrise|طلوع/i.test(t.title+' '+t.tags)).length,1],['🎲','Spontaneous Souls',done.filter(t=>t.random).length,5],['📸','Memory Keepers',done.reduce((s,t)=>s+[t.cover,t.before,t.after].filter(Boolean).length,0),50],['🏆','The Century',done.length,100],['🗓','52 dates challenge',weekSet.size,52]]
 const goals=meta.goals.map((g,i)=>{
  const count=done.filter(t=>(g.solar&&t.finished?solarDate(t.finished):t.finished)?.startsWith(g.date)&&(!g.category||g.category===t.category)).length
  return '<div class="line">'+subtitle(g.text+' · '+g.date+' · '+count+' / '+g.target)+'<button data-goal="'+i+'">'+tr('Remove')+'</button></div>'
 })
 $('#content').innerHTML=relationship()+bar(textButton('write','Love note or time capsule')+textButton('goal','New challenge')+textButton('createAward','Custom achievement'))+
 meta.letters.map((e,i)=>'<article><small>'+esc(who(e.author))+' · '+esc(displayDate(e.date))+'</small>'+subtitle(e.date<=today?e.text:'💌 '+tr('Sealed until the date above'))+(e.author===me()?'<button data-letter="'+i+'">'+tr('Remove')+'</button>':'')+'</article>').join('')+
 heading('Challenges')+goals.join('')+'<div class="badges">'+badgesPanel(done)+badges.map(([icon,name,v,max])=>'<div class="'+(v>=max?'won':'')+'">'+icon+' '+tr(name)+'<small>'+Math.min(v,max)+' / '+max+'</small><progress value="'+v+'" max="'+max+'"></progress></div>').join('')+'</div>'+
 heading('Activity')+meta.history.map(e=>subtitle(displayDate(e.date)+' · '+who(e.author)+' · '+e.text)).join('')
 $('#setDate').onclick=editProfiles
 bindAwards()
 $('#write').onclick=()=>showPanel('Love note or time capsule','<div class="grid">'+field({},'text','Message','textarea','required')+field({date:today},'date','Open on','date','required')+'</div>'+subtitle(tr('Surprises are hidden in the app only. Both partners have repository access.')),v=>record('letters',v))
 $('#goal').onclick=()=>showPanel('New challenge','<div class="grid">'+field({},'text','Challenge','text','required maxlength="100"')+field({date:shownDay(today).slice(0,7)},'date','Month',jalali?'text':'month','required')+field({target:1},'target','Target','number','required min="1"')+field({},'category','Category',['',...categories])+'</div>',v=>{
  if(jalali){
   const first=isoFromSolar(v.date+'-01')
   if(!first)throw Error(tr('Enter a valid Jalali date'))
   v.date=solarDate(first).slice(0,7)
   v.solar=true
  }
  record('goals',v)
 })
 function record(k,v){
  panel.close()
  save((list,m)=>{m[k].unshift({...v,author:me()});return list})
 }
 for(const b of document.querySelectorAll('[data-goal],[data-letter]'))b.onclick=()=>promptAction(tr('Remove')+'?','',tr('Remove'),()=>save((list,m)=>{
  const k=b.hasAttribute('data-goal')?'goals':'letters'
  m[k].splice(+(b.dataset.goal??b.dataset.letter),1)
  return list
 }))
}
function calendarFile(t){
 const clean=t.title.replace(/[\\;,]/g,'\\$&').replace(/[\r\n]+/g,' ')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mapril//Adventures//EN','BEGIN:VEVENT','UID:'+uid()+'@mapril','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;VALUE=DATE:'+t.date.replaceAll('-',''),'SUMMARY:'+clean,'END:VEVENT','END:VCALENDAR','']
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}))
 link.download='adventure.ics'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function atlas(all){
 const places=all.filter(t=>t.location||t.country||t.city||(t.lat&&t.lon)||t.category==='Travel')
 const pinned=t=>t.lat&&t.lon&&Number.isFinite(+t.lat)&&Number.isFinite(+t.lon)
 const yearOf=t=>shownDay(t.finished||t.date).slice(0,4)
 const years=[...new Set(places.map(yearOf).filter(Boolean))]
 if(!years.includes(mapYear))mapYear=''
 const shown=places.filter(t=>(!mapState||t.done===(mapState==='Visited'))&&(!mapYear||yearOf(t)===mapYear)&&(!mapCategory||t.category===mapCategory))
 const visited=all.filter(t=>t.done)
 $('#content').innerHTML=bar('<select aria-label="Year" id="mapYear"><option value="">'+tr('All years')+'</option>'+options(years,mapYear)+'</select><select id="mapCategory" aria-label="Category"><option value="">'+tr('All categories')+'</option>'+options(categories,mapCategory)+'</select><select id="mapState" aria-label="Travel status"><option value="">'+tr('All places')+'</option>'+options(['Travel wishlist','Visited'],mapState)+'</select>'+textButton('smaller','−')+textButton('larger','+'))+
 '<div id="viewport" dir="ltr"><div id="world"></div></div>'+subtitle('● '+tr('Planned')+'    🟢 '+tr('Visited'))+
 '<div class="stats">'+stat(unique(visited,'city'),'Cities')+stat(unique(visited,'country'),'Countries')+stat(shown.filter(pinned).length,'Pins')+'</div>'+
 (!shown.some(pinned)?subtitle(tr('Add latitude and longitude in Place & cover to drop a pin.')):'')+
 shown.map(t=>card(t,[t.country,displayDate(t.finished||t.date),!pinned(t)?tr('No coordinates'):''].filter(Boolean).join(' · '))).join('')
 const world=$('#world')
 function rescale(mult){
  const view=$('#viewport'),x=(view.scrollLeft+view.clientWidth/2)/world.offsetWidth,y=(view.scrollTop+view.clientHeight/2)/world.offsetHeight
  zoom=Math.min(16,Math.max(1,zoom*mult))
  world.style.width=(100*zoom)+'%'
  view.scrollLeft=x*world.offsetWidth-view.clientWidth/2
  view.scrollTop=y*world.offsetHeight-view.clientHeight/2
 }
 for(const t of shown.filter(pinned)){
  const pin=document.createElement('button')
  pin.dataset.id=t.id;pin.title=t.title;pin.setAttribute('aria-label',t.title)
  pin.className=t.done?'pin visited':'pin'
  pin.style.left=(Number(t.lon)+180)/3.6+'%'
  pin.style.top=(90-Number(t.lat))/1.8+'%'
  world.append(pin)
 }
 $('#mapState').onchange=e=>{mapState=e.target.value;renderPage()}
 $('#mapYear').onchange=e=>{mapYear=e.target.value;renderPage()}
 $('#mapCategory').onchange=e=>{mapCategory=e.target.value;renderPage()}
 $('#larger').onclick=()=>rescale(2)
 $('#smaller').onclick=()=>rescale(.5)
 rescale(1)
}
function preferences(){
 showPanel('Preferences','<button id="themePreference" type="button"></button><div class="grid">'+field({persian},'persian','فارسی','checkbox')+field({jalali},'jalali','Jalali dates','checkbox')+'</div>',v=>{
  persian=!!v.persian;jalali=!!v.jalali
  try{localStorage.setItem(prefsKey,JSON.stringify({dark,persian,jalali}))}catch{}
  panel.close();applyPrefs();fillFilters();render()
 })
 themes.preference()
}
const translations={
 'Choose your theme':'پوسته خود را انتخاب کنید','Theme':'پوسته','Change theme':'تغییر پوسته','Light':'روشن','Dark':'تیره','Romantic':'عاشقانه','Preview':'پیش‌نمایش','Back to themes':'بازگشت به پوسته‌ها','Use theme':'انتخاب پوسته','Saving…':'در حال ذخیره…','Theme saved':'پوسته ذخیره شد','Save failed. Try again.':'ذخیره نشد. دوباره تلاش کنید.','Previous theme':'پوسته قبلی','Next theme':'پوسته بعدی','Your theme':'پوسته شما','Theme filters':'فیلتر پوسته‌ها',
 'Sign out':'خروج از حساب','Stay signed in for 5 years':'تا ۵ سال وارد بمانید','Anyone using this browser can open your list.':'هر کسی که از این مرورگر استفاده کند می‌تواند فهرست شما را ببیند.','Signed in until':'ورود معتبر تا','Session ended. Sign in again.':'نشست پایان یافت. دوباره وارد شوید.','Only signed in for this tab.':'ورود فقط برای این زبانه است.','Restoring session…':'در حال بازیابی نشست…',

 'Memory':'خاطره','days left':'روز مانده','All places':'همه مکان‌ها','Travel wishlist':'مقصدهای آینده','No coordinates':'بدون مختصات','Add a long-term dream':'افزودن آرزوی بلندمدت','Ready to reschedule':'نیاز به برنامه‌ریزی دوباره','Export my version':'ذخیره نسخه من','Use GitHub version':'استفاده از نسخه گیت‌هاب','GitHub changed while you were offline. Your edits are safe here.':'فهرست گیت‌هاب تغییر کرده است. تغییرات آفلاین اینجا محفوظ است.','Export your version first to keep a copy.':'ابتدا نسخه خود را ذخیره کنید.','Discard offline edits?':'تغییرات آفلاین کنار گذاشته شود؟','Are you sure?':'مطمئنی؟','Star':'ستاره','Unstar':'حذف ستاره','Details':'جزئیات','Mark as planned':'بازگشت به برنامه','Enter a name':'نام را وارد کنید','Enter an adventure':'عنوان ماجراجویی را وارد کنید','Enter both coordinates':'هر دو مختصات را وارد کنید','Pick a target date':'تاریخ هدف را انتخاب کنید','Import backup?':'نسخه پشتیبان بازیابی شود؟','Import':'بازیابی','new adventures':'ماجراجویی تازه','Backup imported':'نسخه پشتیبان بازیابی شد','No new adventures':'ماجراجویی جدیدی وجود ندارد','Undo':'بازگردانی','Sync paused · Open Shared to refresh':'همگام‌سازی متوقف شد. فهرست مشترک را به‌روز کنید.','Saving to GitHub…':'در حال ذخیره در گیت‌هاب…','Shared via GitHub · Up to date':'همگام با گیت‌هاب','Connected · Your first addition starts the shared list':'متصل شد. اولین ماجراجویی را اضافه کنید.',

 'Keep an encrypted offline copy on this device':'ذخیره نسخه رمزگذاری شده روی این دستگاه','Remove offline copy':'حذف نسخه آفلاین','Offline copy removed':'نسخه آفلاین حذف شد','On this device':'روی این دستگاه','Waiting to sync':'در انتظار همگام‌سازی','Offline · Saved on this device':'آفلاین · روی این دستگاه ذخیره شد','Lock and unlock online to sync your edits.':'برای همگام‌سازی پس از اتصال دوباره وارد شوید.',
 'Today':'امروز','Plan this day':'برنامه برای امروز','Tag contains':'برچسب شامل','Custom achievement':'دستاورد دلخواه','Photos':'عکس‌ها','Print recap':'چاپ مرور سال','Enter a valid Jalali date':'تاریخ شمسی معتبر وارد کنید','Comments':'گفت‌وگو','Add a comment':'افزودن دیدگاه',
 'Previous local backup':'نسخه محلی قبلی','No previous local version yet.':'نسخه محلی قبلی وجود ندارد.','Opening shared list…':'در حال باز کردن فهرست…','Check your phone number and password.':'شماره و گذرواژه را بررسی کنید.','Surprise':'غافلگیری','Added to the list':'به فهرست افزوده شد','Scheduled for today':'برای امروز برنامه‌ریزی شد','The Beginning':'آغاز','Double Digits':'دو رقمی','Explorers':'کاوشگران','Foodies':'شکم‌گردها','Early Birds':'سحرخیزها','Spontaneous Souls':'دل‌های آزاد','Memory Keepers':'حافظان خاطره','The Century':'صدتایی','52 dates challenge':'چالش ۵۲ قرار','Sealed until the date above':'تا تاریخ بالا بسته است','Updated our journal':'دفتر ما به‌روز شد','Removed adventures':'ماجراجویی‌ها حذف شدند','Adventure deleted':'ماجراجویی حذف شد','Rose':'صورتی','Pine':'سبز','Ocean':'آبی','Plum':'بنفش','Amber':'کهربایی','We did it all!':'همه را انجام دادیم!','Time to dream up our next adventure.':'وقت آرزوی بعدی است.','Adventures to remember':'خاطرات ما','Check off an adventure to save it here.':'ماجراجویی‌ها را پس از انجام علامت بزنید.',

 'List':'فهرست','Home':'خانه','Date jar':'قرعه‌کشی','Map':'نقشه','Memories':'خاطرات','Us':'ما','Our story':'داستان ما','Just the two of us':'فقط من و تو','Our bucket list':'آرزوهای ما','Our next adventure…':'ماجراجویی بعدی…','Add':'افزودن','All':'همه','Done':'انجام شده','To do':'پیش رو','Both':'هر دو','Filters':'فیلترها','Sort':'مرتب‌سازی','Newest first':'جدیدترین','Oldest first':'قدیمی‌ترین','Starred first':'ستاره‌دارها','A–Z':'الفبایی','Shared list':'مشترک','Shared':'مشترک','Saved on this device only':'فقط روی این دستگاه','Search adventures':'جستجوی ماجراجویی‌ها','Where shall we start?':'از کجا شروع کنیم؟','Add a dream of your own or pick an idea below.':'آرزویی بنویس یا از این ایده‌ها انتخاب کن.','Picnic at sunset':'پیک‌نیک هنگام غروب','Take a pottery class':'کلاس سفالگری','See the northern lights':'تماشای شفق قطبی','Our profiles':'نمایه‌های ما','Preferences':'تنظیمات','Export backup':'ذخیره نسخه پشتیبان','Import backup':'بازیابی نسخه پشتیبان','Dark mode':'حالت تاریک','Jalali dates':'تاریخ شمسی','Dates are entered in the Gregorian calendar.':'تاریخ‌ها را به میلادی وارد کنید.','Choose who is using this device':'کاربر دستگاه را انتخاب کن','Editing your profile':'ویرایش نمایه شما','Name':'نام','Nickname':'نام مستعار','Avatar':'تصویر','Color':'رنگ','Together since':'با هم از','Currency':'واحد پول','Save':'ذخیره','Suggested by':'پیشنهاد از','Together':'با هم','Partner 1':'نفر اول','Partner 2':'نفر دوم','Adventure':'ماجراجویی','New adventure':'ماجراجویی جدید','Edit adventure':'ویرایش ماجراجویی','Category':'دسته','All categories':'همه دسته‌ها','Other':'سایر','Travel':'سفر','Food':'غذا','Outdoors':'طبیعت','Entertainment':'سرگرمی','Romantic':'عاشقانه','Creative':'خلاقانه','At home':'در خانه','Luxury':'لوکس','Challenges':'چالش‌ها','Personal growth':'رشد فردی','Surprises':'غافلگیری','Spontaneous':'بدون برنامه','Future us':'آینده ما','Dreaming':'آرزو','Planning':'برنامه‌ریزی','Scheduled':'زمان‌بندی شده','Experienced':'تجربه شده','Do it again':'تکرار کنیم','Status':'وضعیت','Priority':'اولویت','Normal':'معمولی','High':'بالا','Low':'پایین','Target date':'تاریخ هدف','Description':'توضیحات','Tags':'برچسب‌ها','Estimated cost':'هزینه تقریبی','Place & cover':'مکان و عکس','Location':'محل','Country':'کشور','City':'شهر','Latitude':'عرض جغرافیایی','Longitude':'طول جغرافیایی','Distance (km)':'فاصله (کیلومتر)','Cover image':'عکس روی جلد','Difficulty':'سختی','Season':'فصل','Any season':'تمام فصل‌ها','Spring':'بهار','Summer':'تابستان','Autumn':'پاییز','Winter':'زمستان','Setting':'محیط','Indoor':'داخل','Outdoor':'بیرون','Mood':'حال و هوا','Playful':'بازیگوش','Relaxed':'آرام','Adventurous':'ماجراجویانه','Minutes':'دقیقه','Surprise reveal':'زمان غافلگیری','Links':'پیوندها','Checklist · one item per line':'فهرست کارها، هر مورد یک خط','My notes (shared)':'یادداشت من (مشترک)','My comment':'نظر من','Savings':'پس‌انداز','Savings target':'هدف پس‌انداز','My contribution':'سهم من','Memory book':'دفتر خاطرات','Experienced on':'تاریخ تجربه','Actual cost':'هزینه نهایی','Expense breakdown':'ریز هزینه‌ها','My rating':'امتیاز من','Do it again?':'دوباره انجام دهیم؟','Favorite moment':'بهترین لحظه','My reflection':'خاطره من','Our first':'اولین تجربه','Before photo':'عکس قبل','After photo':'عکس بعد','Add to calendar':'افزودن به تقویم','Reset':'بازنشانی','Perfect match':'علاقه مشترک','Hearts':'علاقه‌ها','My likes':'علاقه‌های من','Perfect matches':'علاقه‌های مشترک','Dreams':'آرزوها','Coming up':'برنامه‌های پیش رو','Set our anniversary':'ثبت سالگرد','Set a target date on an adventure to see it here.':'برای دیدن برنامه‌ها تاریخ هدف را تعیین کن.','Our numbers':'آمار ما','Top category':'دسته محبوب','Top season':'فصل محبوب','Cities':'شهرها','Countries':'کشورها','Pins':'نشان‌ها','Spent':'مجموع هزینه','Distance':'فاصله','Pick a date':'انتخاب برنامه','Surprise us':'غافلگیرمان کن','Let’s do it':'بریم','Reroll':'دوباره','Budget':'بودجه','All years':'همه سال‌ها','Visited':'رفته‌ایم','Planned':'پیش رو','Add latitude and longitude in Place & cover to drop a pin.':'در بخش مکان و عکس مختصات وارد کن.','Timeline':'خط زمانی','Firsts':'اولین‌ها','Again':'دوباره','Year in review':'مرور سال','Plan again':'برنامه‌ریزی دوباره','Your completed adventures will appear here.':'تجربه‌های تکمیل‌شده را اینجا می‌بینی.','Activity':'فعالیت‌ها','Love note or time capsule':'نامه عاشقانه یا کپسول زمان','New challenge':'چالش جدید','Message':'پیام','Open on':'تاریخ بازگشایی','Challenge':'چالش','Month':'ماه','Target':'هدف','Remove':'حذف','Clear done':'پاک کردن انجام‌شده‌ها','Our shared list':'فهرست مشترک ما','Phone number':'شماره تلفن','Password':'گذرواژه','Unlock':'ورود','Use local list':'فهرست محلی','Lock list':'قفل فهرست','Refresh':'به‌روزرسانی','Close':'بستن','Edit':'ویرایش','Delete':'حذف','Like':'دوست دارم','Unlike':'حذف علاقه','Complete':'تکمیل','Easy':'آسان','Hard':'سخت','Moderate':'متوسط','Yes':'بله','No':'خیر','Maybe':'شاید','No matches':'موردی پیدا نشد','Change your search or filters to see more adventures.':'جستجو یا فیلترها را تغییر بده.','days together':'روز با هم','days until our anniversary':'روز تا سالگرد','this month':'این ماه','Busiest year':'فعال‌ترین سال','remaining':'باقی‌مانده','Favorites':'محبوب‌ها','Cancel':'لغو','Updated':'ویرایش','Added':'افزودن','Before':'قبل','After':'بعد','Update':'به‌روزرسانی','No plans fit. Try fewer filters or add a new adventure.':'برنامه‌ای پیدا نشد. فیلترها را کمتر کن یا ماجراجویی اضافه کن.','Surprises are hidden in the app only. Both partners have repository access.':'غافلگیری‌ها فقط در برنامه پنهان‌اند. هر دو نفر به مخزن دسترسی دارند.'
}
function tr(key){return persian&&Object.hasOwn(translations,key)?translations[key]:key}
const labels=new Map()
function applyPrefs(){
 const root=document.documentElement
 root.lang=persian?'fa':'en';root.dir=persian?'rtl':'ltr'
 themes.refresh()
 for(const node of document.querySelectorAll('#date,.hero h1,#menu button,#add button,nav button,.sort option,#filters span,#ideas button,#accountTitle,#credentials label,#credentials span,#deviceNote,#forget,#disconnect,footer button')){
  for(const child of node.childNodes)if(child.nodeType===3&&child.nodeValue.trim()){
   if(!labels.has(child))labels.set(child,child.nodeValue.trim())
   child.nodeValue=tr(labels.get(child))
  }
 }
 $('#passphrase').placeholder=persian?'گذرواژه شما':'Your personal password'
 $('#query').placeholder=tr('Search adventures')
 $('#title').placeholder=tr('Our next adventure…')
 $('#matches').textContent='♥ '+tr('Both')
 $('#sortLabel').textContent=$('.sort select').selectedIndex?$('.sort select').selectedOptions[0].textContent:tr('Sort')
}
function translatePage(){
 $('#status').textContent=tr(remote?'Shared':'Shared list')
 if(!remote&&db)$('#mode').textContent=tr('Saved on this device only')
 if(!persian)return
 if(remote)$('#mode').textContent=tr($('#mode').textContent)
 for(const el of document.querySelectorAll('#empty h2,#empty p'))el.textContent=tr(el.textContent)
 $('footer span').textContent=tasks.filter(t=>t.done).length+' از '+tasks.length+' ماجراجویی'
}
