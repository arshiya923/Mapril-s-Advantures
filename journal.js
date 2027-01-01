'use strict'
const categories=['Other','Travel','Food','Outdoors','Entertainment','Romantic','Creative','At home','Luxury','Challenges','Personal growth','Surprises','Spontaneous','Future us']
const stages=['Dreaming','Planning','Scheduled','Experienced','Do it again']
const seasons=['Any season','Spring','Summer','Autumn','Winter']
const priorities=['Normal','High','Low']
const palette=['Rose','Pine','Ocean','Plum','Amber']
const panel=document.querySelector('#panel')
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
const day=(date=new Date())=>new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
const me=()=>remote?.sharedList.partner??localUser
const who=(n)=>meta.people[n]?.nickname||tr(meta.people[n]?.name||'Together')
const displayDate=d=>d?new Intl.DateTimeFormat(persian?'fa-IR':'en-GB',{calendar:jalali?'persian':'gregory',dateStyle:'medium'}).format(new Date(d+'T12:00:00')):''
const interests=t=>[t.like0,t.like1]
const match=t=>t.like0&&t.like1
const concealed=t=>t.reveal>day()&&t.author!==me()
const profile=n=>'<span class="avatar '+esc(meta.people[n].color)+'">'+esc(meta.people[n].avatar)+'</span>'
function newMeta(){
 return {people:[{name:'Partner 1',nickname:'',avatar:'🌷',color:'Rose'},{name:'Partner 2',nickname:'',avatar:'🌿',color:'Pine'}],since:'',currency:'USD',letters:[],awards:[],goals:[],history:[]}
}
let meta=newMeta(),localUser=0,page='List'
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
   if(!palette.includes(user.color))user.color=palette[n]
   if(themes.valid(m.people[n].theme))user.theme=m.people[n].theme
  }
  for(const k of ['letters','goals','history']){
   if(!Array.isArray(m[k])||!m[k].every(e=>e&&typeof e.text==='string'&&typeof e.date==='string'&&(k==='goals'?/^\d{4}-\d{2}$/.test(e.date):isDate(e.date))&&[0,1].includes(e.author)))throw Error('Invalid journal')
   details[k]=m[k]
  }
  if(m.awards!==undefined){
   if(!Array.isArray(m.awards)||m.awards.some(a=>!a||typeof a.text!=='string'||typeof a.tag!=='string'||typeof a.category!=='string'||!Number.isSafeInteger(a.target)||a.target<1))throw Error('Invalid award')
   details.awards=m.awards
  }
  if(typeof m.since==='string'&&isDate(m.since))details.since=m.since
  if(typeof m.currency==='string')details.currency=m.currency.slice(0,10)
 }
 const rows=data.tasks.map(t=>{
  if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.title!=='string'||!t.title.trim()||t.title.length>500||typeof t.done!=='boolean'||typeof t.star!=='boolean'||!Number.isFinite(t.created))throw Error('Invalid adventure')
  ids.add(t.id)
  const row={...newAdventure(t.title,t.id),author:null,done:t.done,star:t.star,created:t.created}
  if(data.version===2){
   for(const key of adventureFields)if(typeof t[key]==='string')row[key]=t[key]
   const comments=t.comments??[]
   if(!Array.isArray(comments)||comments.some(c=>!c||![0,1].includes(c.author)||typeof c.text!=='string'||typeof c.date!=='string'||!isDate(c.date)))throw Error('Invalid comments')
   row.comments=comments.slice()
   for(const author of [0,1])if(t['comment'+author])row.comments.unshift({author,date:day(new Date(t.created)),text:String(t['comment'+author])})
   delete row.comment0
   delete row.comment1
   row.author=[0,1].includes(t.author)?t.author:null
   for(const key of ['like0','like1','first','random'])row[key]=t[key]===true
   for(const key of ['date','finished','reveal'])if(row[key]&&!isDate(row[key]))throw Error('Invalid date')
   for(const key of ['cover','before','after'])if(validPhoto(t[key]))row[key]=t[key]
   if(!categories.includes(row.category))row.category='Other'
  }
  if(t.done)row.stage='Experienced'
  else if(!stages.includes(row.stage)||row.stage==='Experienced')row.stage='Dreaming'
  return row
 })
 return {rows,meta:details}
}
const adventureFields='description category tags location city country lat lon budget date stage difficulty season priority links checklist notes0 notes1 comment0 comment1 duration venue mood distance reveal finished spent costDetails rating0 rating1 reflection0 reflection1 favorite again0 again1 saved0 saved1 target'.split(' ')
function isDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))}
function mutate(update,rows,details){
 if(update.themeOnly)return update(rows,details)
 const old=new Map(rows.map(t=>[t.id,JSON.stringify(t)]))
 const result=update(rows,details)
 const changed=result.find(t=>old.get(t.id)!==JSON.stringify(t))
 let text=tr('Updated our journal')
 if(result.length<old.size)text=tr('Removed adventures')
 if(changed)text=(old.has(changed.id)?tr('Updated'):tr('Added'))+' · '+(changed.reveal>day()?tr('Surprise'):changed.title)
 details.history.unshift({date:day(),author:me(),text})
 details.history.length=Math.min(details.history.length,60)
 return result
}
function importBook(snapshot){
 const ids=new Set(tasks.map(t=>t.id))
 const fresh=snapshot.rows.filter(t=>!ids.has(t.id))
 const restore=!tasks.length&&!meta.history.length
 if(!fresh.length&&!restore)return notify(tr('No new adventures'))
 promptAction(tr('Import backup?'),fresh.length+' '+tr('new adventures')+'. '+tr(restore?'Profiles and journal will also be restored.':'Existing entries and profiles stay unchanged.'),tr('Import'),()=>{
  save((rows,m)=>{
   if(restore&&!rows.length&&!m.history.length){
    const chosen=m.people.map(u=>u.theme)
    Object.assign(m,snapshot.meta)
    chosen.forEach((theme,i)=>{if(theme)m.people[i].theme=theme})
   }
   const known=new Set(rows.map(t=>t.id))
   return rows.concat(fresh.filter(t=>!known.has(t.id)))
  },()=>{filter=0;resetFilters();notify(tr('Backup imported'))})
 })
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
function group(title,body,open=false){
 return '<details '+(open?'open':'')+'><summary>'+esc(tr(title))+'</summary><div class="grid">'+body+'</div></details>'
}
function showPanel(title,body,onSave,saveText='Save'){
 panel.innerHTML='<form id="editor"><div class="line"><h2 id="panelTitle">'+esc(tr(title))+'</h2><button type="button" id="cancel" aria-label="Close">×</button></div>'+body+
 '<p role="alert" id="formError"></p>'+(onSave?'<div class="actions"><button class="primary">'+esc(tr(saveText))+'</button></div>':'')+'</form>'
 $('#cancel').onclick=()=>panel.close()
 const form=$('#editor')
 enableSolarInputs(form)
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
panel.onclose=()=>{if(!panel.open)panel.replaceChildren()}
function editProfiles(){
 const n=me(),u=meta.people[n]
 const body='<div class="partners">'+meta.people.map((person,i)=>'<button type="button" data-user="'+i+'" aria-pressed="'+(n===i)+'" '+(remote&&n!==i?'disabled':'')+'>'+profile(i)+esc(who(i))+'</button>').join('')+'</div>'+
 '<p>'+esc(tr(remote?'Editing your profile':'Choose who is using this device'))+'</p><div class="grid">'+
 field(u,'name','Name','text','required maxlength="32"')+field(u,'nickname','Nickname','text','maxlength="24"')+
 field(u,'avatar','Avatar',['🌷','🌿','🐻','🐱','🦊','🐼','🌙','☀️','🐧','🦋','🍓','🪐'])+field(u,'color','Color',palette)+
 field(meta,'since','Together since','date','max="'+day()+'"')+field(meta,'currency','Currency','text','maxlength="10" required')+'</div>'
 showPanel('Our profiles',body,v=>{
  if(!v.name.trim())throw Error(tr('Enter a name'))
  panel.close()
  save((rows,m)=>{
   m.people[n]={...m.people[n],name:v.name.trim(),nickname:v.nickname.trim(),avatar:v.avatar,color:v.color}
   m.since=v.since;m.currency=v.currency.trim()
   return rows
  })
 })
 for(const b of panel.querySelectorAll('[data-user]'))b.onclick=()=>{localUser=+b.dataset.user;render();editProfiles()}
}
function hasFilters(){return !!($('#query').value||$('#category').value||$('#matches').ariaPressed==='true'||[...$('#advanced').querySelectorAll('select')].some(s=>s.value))}
function resetFilters(){
 $('#query').value=''
 $('#matches').ariaPressed='false'
 document.querySelectorAll('#category,#advanced select').forEach(s=>s.selectedIndex=0)
}
function filtered(rows){
 const query=$('#query').value.trim().toLowerCase()
 const filters=[...$('#advanced').querySelectorAll('select')]
 return rows.filter(t=>{
  if(concealed(t))return !hasFilters()
  return (!$('#category').value||t.category===$('#category').value)&&
   ($('#matches').ariaPressed!=='true'||match(t))&&
   filters.every(s=>!s.value||(s.name==='heart'?t['like'+me()]:String(t[s.name])===s.value))&&
   [t.title,t.tags,t.description,t.location,t.city,t.country,t.category,tr(t.category),who(t.author)].join(' ').toLowerCase().includes(query)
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
 const label=[t.category==='Other'?'':tr(t.category),tr(t.stage),t.city||t.location,displayDate(t.date),t.priority==='High'?'↑ '+tr('High'):''].filter(Boolean).join(' · ')
 const lovers=interests(t).map((v,i)=>v?who(i):'').filter(Boolean)
 li.innerHTML='<button class="toggle">'+(t.done?icon('check'):'')+'</button>'+
 '<button class="entry">'+(t.cover?'<img alt="" src="'+t.cover+'">':'')+'<span><span class="task" dir="auto">'+esc(t.title)+'</span><small>'+esc(label)+'</small><small>'+
 (t.author===null?'':profile(t.author)) + esc(who(t.author))+
 (lovers.length?'<b> ♥ '+esc(match(t)?tr('Perfect match'):lovers.join(''))+'</b>':'')+'</small></span></button>'+
 '<div class="actions"><button class="square heart" aria-pressed="'+liked+'">'+icon('heart')+'</button><button class="square '+(t.star?'starred':'')+'">'+icon('star')+'</button><button class="square">'+icon('edit')+'</button><button class="square danger">'+icon('trash')+'</button></div>'
 const b=li.querySelectorAll('button')
 b.forEach((button,i)=>{
  button.title=tr([t.done?'Mark as planned':'Complete','Details',liked?'Unlike':'Like',t.star?'Unstar':'Star','Edit','Delete'][i])
  button.setAttribute('aria-label',button.title+' '+t.title)
 })
 const patch=fn=>save(rows=>{const item=rows.find(r=>r.id===t.id);if(item)fn(item);return rows})
 b[0].onclick=()=>patch(row=>{row.done=!row.done;row.stage=row.done?'Experienced':'Planning';row.finished=row.done?day():''})
 b[1].onclick=b[4].onclick=()=>editAdventure(t)
 b[2].onclick=()=>patch(row=>row['like'+me()]=!row['like'+me()])
 b[3].onclick=()=>patch(row=>row.star=!row.star)
 b[5].onclick=()=>save(rows=>rows.filter(r=>r.id!==t.id),()=>notify(tr('Adventure deleted'),()=>merge([t])))
 return li
}
function photoField(t,k,label){
 return '<div class="photo"><label>'+esc(tr(label))+'<input type="file" accept="image/*" data-image="'+k+'"></label>'+
 (t[k]?'<img alt="" src="'+t[k]+'">'+field({},'remove'+k,'Remove','checkbox'):'')+'</div>'
}
async function compress(file){
 const bitmap=await createImageBitmap(file)
 const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(bitmap.width*scale))
 canvas.height=Math.max(1,Math.round(bitmap.height*scale))
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
 bitmap.close()
 return canvas.toDataURL('image/jpeg',.71)
}
function editAdventure(item,scheduled){
 const t=item||newAdventure(input.value.trim()),n=me(),other=1-n
 if(!item&&scheduled){t.date=scheduled;t.stage='Scheduled'}
 const f=(...args)=>field(t,...args)
 const money=(k,l)=>f(k,l,'number','min="0" step="any"')
 const partnerText=key=>t[key+other]?'<p class="wide">'+esc(who(other))+' · '+esc(t[key+other])+'</p>':''
 const body='<p>'+esc(tr('Suggested by'))+' '+esc(who(t.author))+'</p>'+
 '<div class="grid"><div class="wide">'+f('title','Adventure','text','maxlength="500" required dir="auto"')+'</div>'+
 f('category','Category',categories)+f('stage','Status',stages)+f('date','Target date','date')+f('priority','Priority',priorities)+
 f('description','Description','textarea')+f('tags','Tags','text','maxlength="150"')+money('budget','Estimated cost')+'</div>'+
 group('Place & cover',f('location','Location')+f('city','City')+f('country','Country')+money('distance','Distance (km)')+f('lat','Latitude','number','step="any" min="-90" max="90"')+f('lon','Longitude','number','step="any" min="-180" max="180"')+photoField(t,'cover','Cover image'))+
 group('Planning',f('difficulty','Difficulty',['','Easy','Moderate','Hard'])+f('season','Season',seasons)+f('venue','Setting',['','Indoor','Outdoor'])+f('mood','Mood',['','Romantic','Relaxed','Playful','Adventurous'])+money('duration','Minutes')+
 f('reveal','Surprise reveal','date')+'<small class="wide">'+esc(tr('Surprises are hidden in the app only. Both partners have repository access.'))+'</small>'+
 f('links','Links','textarea')+'<div class="wide" id="resources"></div>'+f('checklist','Checklist · one item per line','textarea')+'<div id="checks" class="wide"></div>'+
 f('notes'+n,'My notes (shared)','textarea')+partnerText('notes'))+
 group('Comments',discussion(t))+
 group('Savings',money('target','Savings target')+money('saved'+n,'My contribution')+'<progress class="wide" id="funded" max="100"></progress><p class="wide" id="balance"></p>')+
 group('Memory book',f('finished','Experienced on','date','max="'+day()+'"')+money('spent','Actual cost')+f('costDetails','Expense breakdown','textarea')+
 f('rating'+n,'My rating',['','1','2','3','4','5'])+f('again'+n,'Do it again?',['','Yes','Maybe','No'])+partnerText('rating')+partnerText('again')+
 f('favorite','Favorite moment','textarea')+f('reflection'+n,'My reflection','textarea')+partnerText('reflection')+
 f('first','Our first','checkbox')+photoField(t,'before','Before photo')+photoField(t,'after','After photo'),t.done)
 showPanel(item?'Edit adventure':'New adventure',body,async(v,form)=>{
  if(!v.title.trim())throw Error(tr('Enter an adventure'))
  if((v.lat==='')!==(v.lon===''))throw Error(tr('Enter both coordinates'))
  if(v.reveal&&v.date&&v.reveal>v.date)throw Error(tr('Reveal the surprise by its target date.'))
  if(v.stage==='Scheduled'&&!v.date)throw Error(tr('Pick a target date'))
  const draft={...t,...v,title:v.title.trim(),first:!!v.first,done:v.stage==='Experienced'}
  if(v.reply.trim())draft.comments=[...(t.comments||[]),{text:v.reply.trim(),date:day(),author:n}]
  delete draft.reply
  draft.finished=draft.done?v.finished||day():''
  for(const el of form.querySelectorAll('[data-image]')){
   const k=el.dataset.image
   if(v['remove'+k])delete draft[k]
   if(el.files[0])draft[k]=await compress(el.files[0])
   delete draft['remove'+k]
  }
  if(!panel.open||form!==$('#editor'))return
  panel.close()
  save(rows=>{
   const i=rows.findIndex(r=>r.id===draft.id)
   if(i>=0)rows[i]=draft
   else if(!item)rows.push(draft)
   return rows
  },()=>{if(!item){input.value='';filter=0;resetFilters();if(page==='Home'&&!draft.date)page='List'}})
 })
 const fields=$('#editor').elements
 function balance(){
  const sum=Number(fields['saved'+n].value)+Number(t['saved'+other]||0)
  const goal=Number(fields.target.value)
  $('#funded').value=goal?Math.min(100,100*sum/goal):0
  $('#balance').textContent=who(other)+' · '+(t['saved'+other]||0)+' — '+tr('Together')+' '+sum.toLocaleString()+' / '+goal.toLocaleString()+' '+meta.currency+' · '+Math.max(0,goal-sum).toLocaleString()+' '+tr('remaining')
 }
 fields['saved'+n].oninput=fields.target.oninput=balance
 balance()
 function checklist(){
  const lines=fields.checklist.value.split('\n')
  $('#checks').replaceChildren()
  lines.forEach((line,i)=>{
   if(!line.trim())return
   const label=document.createElement('label'),box=document.createElement('input')
   label.className='tick'
   box.type='checkbox';box.checked=line.startsWith('[x] ')
   const title=line.replace(/^\[x\] /,'')
   label.append(box,document.createTextNode(title))
   box.onchange=()=>{lines[i]=(box.checked?'[x] ':'')+title;fields.checklist.value=lines.join('\n')}
   $('#checks').append(label)
  })
 }
 fields.checklist.oninput=checklist
 checklist()
 fields.links.oninput=()=>{
  $('#resources').replaceChildren()
  for(const value of fields.links.value.split(/\s+/))if(/^https:\/\//i.test(value)){
   const link=document.createElement('a')
   link.href=value;link.textContent=value;link.target='_blank';link.rel='noopener noreferrer'
   $('#resources').append(link)
  }
 }
 fields.links.oninput()
 fields.finished.onchange=()=>{if(fields.finished.value)fields.stage.value='Experienced'}
 if(item&&t.date){
  const button=document.createElement('button')
  button.type='button';button.textContent=tr('Add to calendar')
  button.onclick=()=>calendarFile(t)
  $('#editor .actions').prepend(button)
 }
}
function initJournal(){
 $('#profiles').onclick=editProfiles
 $('#details').onclick=()=>editAdventure()
 $('#query').oninput=$('#category').onchange=()=>render()
 $('#matches').onclick=e=>{e.currentTarget.ariaPressed=String(e.currentTarget.ariaPressed!=='true');render()}
 $('#filters').onclick=()=>{
  $('#advanced').hidden=!$('#advanced').hidden
  $('#filters').ariaExpanded=String(!$('#advanced').hidden)
 }
 $('#advanced').onchange=()=>render()
 initFeatures()
 fillFilters()
 render()
}
function fillFilters(){
 $('#category').innerHTML='<option value="">'+tr('All categories')+'</option>'+options(categories)
 $('#advanced').innerHTML=[['stage','Status',stages],['priority','Priority',priorities],['season','Season',seasons],['heart','Hearts',['My likes']]].map(([k,l,values])=>'<select aria-label="'+tr(l)+'" name="'+k+'"><option value="">'+tr(l)+'</option>'+options(values)+'</select>').join('')+
 '<select name="author" aria-label="Author"><option value="">'+tr('Suggested by')+'</option><option value="0"></option><option value="1"></option></select><button id="reset">'+tr('Reset')+'</button>'
 $('#reset').onclick=()=>{resetFilters();render()}
}
function renderExtras(){
 $('#profiles').innerHTML=profile(me())+'<span>'+esc(who(me()))+'</span> ⌄'
 $('#refine').hidden=!tasks.length
 if(!tasks.length){resetFilters();$('#advanced').hidden=true;$('#filters').ariaExpanded='false'}
 $('#advanced [name=author]').options[1].textContent=who(0)
 $('#advanced [name=author]').options[2].textContent=who(1)
 $('#filters').classList.toggle('selected',[...document.querySelectorAll('#advanced select')].some(s=>s.value))
 renderPage()
}
