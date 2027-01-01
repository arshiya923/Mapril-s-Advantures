'use strict'
const categories=['Other','Travel','Food','Outdoors','Entertainment','Romantic','Creative','At home','Luxury','Challenges','Personal growth','Surprises','Spontaneous','Future us']
const stages=['Dreaming','Planning','Scheduled','Experienced','Do it again']
const seasons=['Any season','Spring','Summer','Autumn','Winter']
const priorities=['Normal','High','Low']
const panel=document.querySelector('#panel')
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
const day=(date=new Date())=>new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
const me=()=>remote?.sharedList.partner??0
const who=(n)=>meta.people[n]?.nickname||tr(meta.people[n]?.name||'Together')
const shamsiDate=new Intl.DateTimeFormat('en-GB',{calendar:'persian',year:'numeric',month:'long',day:'numeric'})
function displayDate(d){
 if(!d)return ''
 const {day,month,year}=Object.fromEntries(shamsiDate.formatToParts(new Date(d+'T12:00:00')).map(p=>[p.type,p.value]))
 return [day,month,year].join(' ')
}
function titleAttributes(value){
 const first=value.match(/\p{Letter}/u)?.[0]||''
 return /\p{Script=Arabic}/u.test(first)?'lang="fa" dir="rtl"':'dir="auto"'
}
const interests=t=>[t.like0,t.like1]
const match=t=>t.like0&&t.like1
const concealed=t=>t.reveal>day()&&t.author!==me()
function profile(n,frame='avatar'){
 const avatar=meta.people[n].avatar
 const custom=frame==='avatar'&&avatar&&avatar!==['🌷','🌿'][n]
 const size=frame==='avatar'?192:1024
 const src='icons/love/icon-'+size
 const image='<picture><source type="image/avif" srcset="'+src+'.avif"><source type="image/webp" srcset="'+src+'.webp"><img decoding="async" alt="" class="duck'+n+'" src="'+src+'.png"></picture>'
 return '<span aria-hidden="true" class="'+frame+'">'+(custom?esc(avatar):image)+'</span>'
}
function newMeta(){
 return {people:[{name:'Partner 1',nickname:'',avatar:'🌷'},{name:'Partner 2',nickname:'',avatar:'🌿'}],since:'',currency:'USD'}
}
let meta=newMeta()
function newAdventure(title,id=uid()){
 return {title,id,author:me(),created:Date.now(),done:false,star:false,category:'Other',stage:'Dreaming',priority:'Normal',season:'Any season',like0:false,like1:false}
}
function book(rows,details){return {version:2,tasks:rows,meta:details}}
function validPhoto(url){return typeof url==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(url)}
function readBook(data){
 if(Array.isArray(data))data={version:1,tasks:data}
 if(![1,2].includes(data.version)||!Array.isArray(data.tasks))throw Error('Invalid list')
 const details=newMeta(),ids=new Set()
 if(data.version===2){
  const m=data.meta
  if(!m||m.people?.length!==2)throw Error('Invalid profiles')
  for(const [n,user] of details.people.entries()){
   for(const k of Object.keys(user))if(typeof m.people[n][k]==='string')user[k]=m.people[n][k].slice(0,40)
   if(outfits.has(m.people[n].outfit))user.outfit=m.people[n].outfit
   if(themes.valid(m.people[n].theme))user.theme=m.people[n].theme
  }
  if(typeof m.since==='string'&&isDate(m.since))details.since=m.since
  if(typeof m.currency==='string')details.currency=m.currency.slice(0,10)
 }
 const rows=data.tasks.map(t=>{
  if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.title!=='string'||!t.title.trim()||t.title.length>500||typeof t.done!=='boolean'||typeof t.star!=='boolean'||!Number.isFinite(t.created))throw Error('Invalid adventure')
  ids.add(t.id)
  const row={...newAdventure(t.title,t.id),author:null,done:t.done,star:t.star,created:t.created}
  if(data.version===2){
   if(Number.isSafeInteger(t.rank))row.rank=t.rank
   if(t.restored===true)row.restored=true
   for(const key of adventureFields)if(typeof t[key]==='string')row[key]=t[key]
   const comments=t.comments??[]
   if(!Array.isArray(comments)||comments.some(c=>!c||![0,1].includes(c.author)||typeof c.text!=='string'||typeof c.date!=='string'||!isDate(c.date)))throw Error('Invalid comments')
   row.comments=comments.slice()
   for(const author of [0,1])if(t['comment'+author])row.comments.unshift({author,date:day(new Date(t.created)),text:String(t['comment'+author])})
   delete row.comment0
   delete row.comment1
   row.author=[0,1].includes(t.author)?t.author:null
   for(const key of ['like0','like1'])row[key]=t[key]===true
   for(const key of ['date','finished','reveal'])if(row[key]&&!isDate(row[key]))throw Error('Invalid date')
   if(t.cover&&!photoSource(t.cover))throw Error('Invalid photo')
   if(t.cover)row.cover=t.cover
   for(const k of ['stars0','stars1'])if(Number.isInteger(t[k])&&t[k]>=1&&t[k]<=5)row[k]=t[k]
   if(Array.isArray(t.captions))row.captions=t.captions.map(c=>typeof c==='string'?c.slice(0,240):'')
   if(t.photos!==undefined){
    if(!Array.isArray(t.photos)||!t.photos.every(photoSource))throw Error('Invalid photos')
    row.photos=t.photos.slice()
   }
   if(!categories.includes(row.category))row.category='Other'
  }
  if(t.done)row.stage='Experienced'
  else if(!stages.includes(row.stage)||row.stage==='Experienced')row.stage='Dreaming'
  return row
 })
 return {rows,meta:details}
}
const adventureFields='description category tags location city country lat lon budget date stage difficulty season priority links checklist notes0 notes1 comment0 comment1 duration venue mood distance reveal finished spent costDetails saved0 saved1 target'.split(' ')
function isDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))}
function mutate(update,rows,details){
 return update(rows,details)
}
function options(values,selected){
 return values.map(v=>'<option value="'+esc(v)+'" '+(selected===v?'selected':'')+'>'+esc(tr(v))+'</option>').join('')
}
function field(obj,key,label,type='text',extra=''){
 const val=esc(obj[key])
 const props=' name="'+key+'" '+extra
 const control=Array.isArray(type)?'<select'+props+'>'+options(type,obj[key])+'</select>':
 type==='textarea'?'<textarea maxlength="2500" rows="3" dir="auto"'+props+'>'+val+'</textarea>':
 '<input type="'+type+'" value="'+val+'"'+props+(type==='checkbox'&&obj[key]?' checked':'')+'>'
 return '<label class="'+(type==='textarea'?'wide':type==='checkbox'?'tick':'')+'">'+esc(tr(label))+control+'</label>'
}
function showPanel(title,body,onSave,saveText='Save'){
 panel.innerHTML='<form id="editor"><div class="line"><h2 id="panelTitle">'+(title==='Preferences'?icon('gear'):'')+esc(tr(title))+'</h2><button type="button" id="cancel" aria-label="Close">×</button></div>'+body+
 '<p role="alert" id="formError"></p>'+(onSave?'<div class="actions"><button class="primary">'+esc(tr(saveText))+'</button></div>':'')+'</form>'
 $('#cancel').onclick=()=>panel.close()
 const form=$('#editor')
 enableSolarInputs(form)
 enhanceMenus(form)
 form.addEventListener('invalid',e=>{
  const section=e.target.closest('details')
  if(section)section.open=true
 },true)
 form.onsubmit=async e=>{
  e.preventDefault()
  if(!onSave)return
  const button=form.querySelector('.primary')
  button.disabled=true
  try{await onSave(Object.fromEntries(new FormData(form)),form)}
  catch(error){$('#formError').textContent=error.message}
  finally{button.disabled=false}
 }
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
panel.onclose=()=>{
 if(panel.open)return
 panel.querySelectorAll('img').forEach(img=>nearPhotos.unobserve(img))
 panel.replaceChildren()
}
function hasFilters(){return !!($('#query').value||$('#category').value||[...$('#advanced').querySelectorAll('select')].some(s=>s.value))}
function resetFilters(){
 $('#query').value=''
 listPageIndex=0
 document.querySelectorAll('#category,#advanced select').forEach(s=>s.selectedIndex=0)
}
function filtered(rows){
 const query=searchKey($('#query').value)
 const filters=[...$('#advanced').querySelectorAll('select')]
 return rows.filter(t=>{
  if(concealed(t))return !hasFilters()
  return (!$('#category').value||t.category===$('#category').value)&&
   filters.every(s=>!s.value||(s.name==='heart'?t['like'+me()]:String(t[s.name])===s.value))&&
   searchKey([t.title,t.tags,t.description,t.location,t.city,t.country,t.category,tr(t.category),who(t.author)].join(' ')).includes(query)
 })
}
function adventureRow(t){
 const li=document.createElement('li')
 li.className='row'+(t.done?' done':'')
 li.dataset.id=t.id
 if(concealed(t)){
  li.textContent='🎁 '+tr('Surprise')+' · '+displayDate(t.reveal)
  return li
 }
 const liked=t['like'+me()]
 const label=[t.category==='Other'?'':tr(t.category),tr(t.stage),costLevels.includes(t.budget)?t.budget:'',displayDate(t.date),t.priority==='High'?'↑ '+tr('High'):''].filter(Boolean).join(' · ')
 const lovers=interests(t).map((v,i)=>v?who(i):'').filter(Boolean)
 li.innerHTML='<button class="toggle">'+(t.done?icon('check'):'')+'</button>'+
 '<button class="entry"><span><span class="task" '+titleAttributes(t.title)+'>'+esc(t.title)+'</span><small>'+esc(label)+'</small><small class="adventureAuthor">'+
 (t.author===null?'':profile(t.author)) + esc(who(t.author))+
 (lovers.length?'<b> ♥ '+esc(match(t)?tr('Perfect match'):lovers.join(''))+'</b>':'')+'</small></span></button>'+
 '<div class="actions"><button class="square heart" aria-pressed="'+liked+'">'+icon('heart')+'</button><button class="square '+(t.star?'starred':'')+'">'+icon('star')+'</button><button class="square">'+icon('edit')+'</button><button class="square danger">'+icon('trash')+'</button></div>'
 const b=li.querySelectorAll('button')
 b.forEach((button,i)=>{
  button.title=tr([t.done?'Mark as planned':'Complete','Details',liked?'Unlike':'Like',t.star?'Unstar':'Star','Edit','Delete'][i])
  button.setAttribute('aria-label',button.title+' '+t.title)
 })
 const patch=fn=>save(rows=>{const item=rows.find(r=>r.id===t.id);if(item)fn(item);return rows})
 b[0].onclick=()=>{if(!t.done)celebrate(b[0]);patch(row=>{row.done=!row.done;row.stage=row.done?'Experienced':'Planning';row.finished=row.done?day():''})}
 b[4].onclick=()=>editAdventure(t)
 b[1].onclick=()=>editAdventure(t)
 if(t.done){
  const scores=[0,1].filter(n=>t['stars'+n]).map(n=>who(n)+' ★ '+t['stars'+n])
  if(scores.length){
   const line=document.createElement('small')
   line.className='scoreLine'
   line.textContent=scores.join(' · ')
   b[1].firstElementChild.append(line)
  }
 }
 const photos=[t.cover,...(t.photos||[])].filter(Boolean)
 if(photos.length){
  const group=document.createElement('div')
  group.className='illustratedEntry'
  if(t.done&&preferenceValue('prints','off')==='on')group.classList.add('polaroid')
  const preview=document.createElement('button')
  preview.type='button'
  preview.className='albumPreview'
  preview.setAttribute('aria-label','View '+photos.length+(photos.length===1?' photo':' photos')+' for '+t.title)
  const thumbnail=document.createElement('img')
  thumbnail.alt=''
  thumbnail.decoding='async'
  if(photos.length===1)displayPhoto(thumbnail,photos[0])
  preview.append(thumbnail)
  const note=document.createElement('span')
  note.dir='auto'
  note.className='printNote'
  note.textContent=t.captions?.[0]||t.title
  if(group.classList.contains('polaroid'))preview.append(note)
  let current=0,swiped=false
  if(photos.length>1){
   const dots=document.createElement('span')
   dots.className='albumDots'
   dots.setAttribute('aria-hidden','true')
   const count=Math.min(5,photos.length)
   dots.innerHTML='<span></span>'.repeat(count)
   preview.append(dots)
   thumbnail.draggable=false
   let origin
   function showPhoto(next){
    current=(next+photos.length)%photos.length
    displayPhoto(thumbnail,photos[current],next!==0)
    preview.title=t.captions?.[current]||''
    note.textContent=preview.title||t.title
    const first=Math.min(Math.max(0,current-2),photos.length-count)
    Array.from(dots.children).forEach((dot,i)=>dot.classList.toggle('active',first+i===current))
    preview.setAttribute('aria-label','Open photo '+(current+1)+' of '+photos.length+' for '+t.title)
   }
   showPhoto(0)
   preview.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    swiped=false
    origin={x:e.clientX,y:e.clientY,id:e.pointerId}
    preview.setPointerCapture(e.pointerId)
   }
   preview.onpointercancel=preview.onlostpointercapture=()=>{origin=null}
   preview.onpointerup=e=>{
    if(origin?.id!==e.pointerId)return
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y
    origin=null
    if(Math.abs(dx)>Math.max(24,Math.abs(dy))){
     swiped=true
     showPhoto(current+(dx<0?1:-1))
    }
   }
   preview.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault()
     showPhoto(current+(e.key==='ArrowLeft'?-1:1))
    }
   }
  }
  preview.onclick=e=>{
   if(swiped&&e.detail){swiped=false;return}
   openPhotos(photos,current,t.captions)
  }
  b[1].before(group)
  group.append(preview,b[1])
 }
 if(t.date&&!t.done){
  const badge=document.createElement('small')
  badge.className='countdown'
  badge.dataset.target=t.date
  badge.textContent=countdown(t.date)
  b[1].querySelector('span').append(badge)
 }
 b[2].onclick=()=>{if(!liked)celebrate(b[2]);patch(row=>row['like'+me()]=!row['like'+me()])}
 b[3].onclick=()=>patch(row=>row.star=!row.star)
 b[5].onclick=()=>promptAction('Delete adventure?',
  '“'+t.title+'” will be removed from your list.'+(t.cover||t.photos?.length?' Photos used only here will also be deleted.':''),
  'Delete',()=>deleteAdventures([t]))
 return li
}
function photoBlob(file){
 return new Promise(resolve=>{
  let worker
  const finish=value=>{clearTimeout(timer);worker?.terminate();resolve(value)}
  const timer=setTimeout(()=>finish(null),30000)
  try{
   worker=new Worker('./photo-worker.js')
   worker.onmessage=e=>finish(e.data)
   worker.onerror=e=>{e.preventDefault();finish(null)}
   worker.postMessage(file)
  }catch{finish(null)}
 })
}
function encodedPhoto(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onerror=()=>reject(reader.error)
  reader.onload=()=>resolve(reader.result)
  reader.readAsDataURL(blob)
 })
}
async function compress(file){
 const result=await photoBlob(file)
 if(result)return encodedPhoto(result)
 const bitmap=await createImageBitmap(file)
 const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(bitmap.width*scale))
 canvas.height=Math.max(1,Math.round(bitmap.height*scale))
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
 bitmap.close()
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.78))
 if(!blob)throw Error('Photo unavailable')
 return encodedPhoto(blob)
}
const costLevels=['$','$$','$$$']
function editAdventure(item){
 const t=item||newAdventure(input.value.trim())
 const f=(...args)=>field(t,...args)
 const photos=[t.cover,...(t.photos||[])].filter(Boolean)
 const captions=photos.map((_,i)=>t.captions?.[i]||'')
 const costs=costLevels.map(level=>'<button type="button" dir="ltr" aria-pressed="'+(t.budget===level)+'">'+level+'</button>').join('')
 let budget=t.budget||'', processing=false
 const by=t.author===null?icon('heart'):profile(t.author)
 const body='<p class="byline">'+esc(tr('Suggested by'))+' <bdi>'+esc(who(t.author))+'</bdi>'+by+'</p>'+
 '<div class="grid"><div class="wide">'+f('title','Adventure','text','maxlength="500" required dir="auto"')+'</div>'+
 f('category','Category',categories)+f('stage','Status',stages)+f('date','Target date','date')+f('priority','Priority',priorities)+
 f('description','Description','textarea')+f('tags','Tags','text','maxlength="150"')+
 '<div class="costField" role="group" aria-labelledby="costLabel"><span id="costLabel">'+esc(tr('Estimated cost'))+'</span><div>'+costs+'</div></div>'+
 '<div class="photoField wide"><span>'+esc(tr('Photos'))+'</span><div id="photoGrid"></div>'+
 '<input type="file" id="photoFiles" accept="image/*" multiple hidden><button id="addPhotos" type="button">'+icon('plus')+esc(tr('Add photos'))+'</button></div></div>'
 showPanel(item?'Edit adventure':'New adventure',body,async(v,form)=>{
  if(!v.title.trim())throw Error(tr('Enter an adventure'))
  if(v.stage==='Scheduled'&&!v.date)throw Error(tr('Pick a target date'))
  const draft={...t,...v,title:v.title.trim(),done:v.stage==='Experienced'}
  if(processing)return
  if(budget)draft.budget=budget
  else delete draft.budget
  draft.finished=draft.done?t.finished||day():''
  if(captions.some(Boolean))draft.captions=captions.slice()
  else delete draft.captions
  if(photos.length)draft.cover=photos[0]
  else delete draft.cover
  if(photos.length>1)draft.photos=photos.slice(1)
  else delete draft.photos
  if(!panel.open||form!==$('#editor'))return
  panel.close()
  save(rows=>{
   const i=rows.findIndex(r=>r.id===draft.id)
   applyRating(draft,rows[i])
   if(i>=0)rows[i]=draft
   else if(!item)rows.push(draft)
   return rows
  },()=>{if(!item){input.value='';showAddedAdventure(draft.id,draft.done)}})
 })
 const form=$('#editor'),grid=$('#photoGrid'),files=$('#photoFiles'),add=$('#addPhotos')
 const applyRating=ratingControls(form,t)
 const costButtons=form.querySelectorAll('.costField button')
 for(const btn of costButtons)btn.onclick=()=>{
  budget=budget===btn.textContent?'':btn.textContent
  for(const option of costButtons)option.setAttribute('aria-pressed',String(option.textContent===budget))
 }
 function renderPhotos(){
  grid.querySelectorAll('img').forEach(img=>nearPhotos.unobserve(img))
  grid.replaceChildren()
  photos.forEach((src,i)=>{
   const tile=document.createElement('div')
   const img=document.createElement('img')
   displayPhoto(img,src)
   img.alt=tr('Photo')+' '+(i+1)
   const remove=document.createElement('button')
   remove.type='button'
   remove.setAttribute('aria-label',tr('Remove')+' '+img.alt)
   remove.textContent='×'
   remove.onclick=()=>{photos.splice(i,1);captions.splice(i,1);renderPhotos();add.focus({preventScroll:true})}
   const view=document.createElement('button')
   view.type='button'
   view.className='viewPhoto'
   view.setAttribute('aria-label','View photo '+(i+1))
   view.onclick=()=>openPhotos(photos,i,captions)
   view.append(img)
   tile.append(view,remove)
   photoTools(tile,i,photos,captions,renderPhotos)
   grid.append(tile)
  })
 }
 renderPhotos()
 add.onclick=()=>files.click()
 files.onchange=async()=>{
  const selected=Array.from(files.files)
  files.value=''
  if(!selected.length||processing)return
  const submit=form.querySelector('.primary'),error=form.querySelector('#formError')
  processing=submit.disabled=add.disabled=true
  error.textContent=''
  try{
   for(const [i,file] of selected.entries()){
    if(!panel.open||!form.isConnected)break
    add.textContent='Compressing '+(i+1)+' of '+selected.length+'…'
    try{photos.push(await compress(file));captions.push('');renderPhotos()}
    catch{error.textContent=tr('Could not read this photo')+' · '+file.name}
   }
  }finally{
   processing=submit.disabled=add.disabled=false
   add.innerHTML=icon('plus')+'Add photos'
  }
 }
 if(item&&t.date){
  const button=document.createElement('button')
  button.type='button';button.textContent=tr('Add to calendar')
  button.onclick=()=>calendarFile(t)
  $('#editor .actions').prepend(button)
 }
}
function initJournal(){
 $('#details').onclick=()=>editAdventure()
 $('#query').oninput=$('#category').onchange=firstPage
 $('#filters').onclick=()=>{
  $('#advanced').hidden=!$('#advanced').hidden
  $('#filters').ariaExpanded=String(!$('#advanced').hidden)
 }
 $('#advanced').onchange=firstPage
 initFeatures()
 fillFilters()
 enhanceMenus($('#listPage'),true)
 render()
}
function fillFilters(){
 $('#category').innerHTML='<option value="">'+tr('All categories')+'</option>'+options(categories)
 $('#advanced').innerHTML=[['stage','Status',stages],['priority','Priority',priorities],['season','Season',seasons],['heart','Hearts',['My likes']]].map(([k,l,values])=>'<select aria-label="'+tr(l)+'" name="'+k+'"><option value="">'+tr(l)+'</option>'+options(values)+'</select>').join('')+
 '<select name="author" aria-label="Author"><option value="">'+tr('Suggested by')+'</option><option value="0"></option><option value="1"></option></select><button id="reset">'+tr('Reset')+'</button>'
 $('#reset').onclick=()=>{resetFilters();render()}
}
function renderExtras(){
 renderTogether()
 $('#refine').hidden=!tasks.length
 if(!tasks.length){resetFilters();$('#advanced').hidden=true;$('#filters').ariaExpanded='false'}
 $('#advanced [name=author]').options[1].textContent=who(0)
 $('#advanced [name=author]').options[2].textContent=who(1)
 for(const select of document.querySelectorAll('#listPage select'))select.redraw?.()
 $('#filters').classList.toggle('selected',[...document.querySelectorAll('#advanced select')].some(s=>s.value))
}
