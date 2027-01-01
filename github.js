'use strict'
// Only send the unlocked credential to GitHub, and never follow redirects.
async function unlockRepository(number,password,remembered=null,existing=null) {
  if (!window.isSecureContext || !crypto.subtle) throw Error('Open the HTTPS version of this page.')
  const response = await fetch('./vault.json', {cache:'no-store',redirect:'error',credentials:'omit'})
  if (!response.ok) throw Error('The encrypted configuration is missing. Redeploy with GitHub Actions.')
  const vault = await response.json()
  if (vault.version !== 2 || vault.entries?.length !== 2) throw Error('Refresh to load the latest version.')
  const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))
  let material
  if (!remembered) {
    const input = new TextEncoder().encode(JSON.stringify([normalizePhone(number),password]))
    material = await crypto.subtle.importKey('raw', input, 'PBKDF2', false, ['deriveKey'])
  }
  const results = await Promise.all(vault.entries.map(async (entry,index) => {
    if (remembered && remembered.partner !== index) return null
    const key = remembered?.key ?? await crypto.subtle.deriveKey({
      name:'PBKDF2', salt:decode(entry.salt), iterations:600000, hash:'SHA-512'
    }, material, {name:'AES-GCM',length:256}, false, ['decrypt'])
    try {
      const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(entry.iv)},key,decode(entry.sealed))
      return {key,config:JSON.parse(new TextDecoder().decode(bytes))}
    } catch { return null }
  }))
  const result = results.find(Boolean)
  if (!result) {
    if (remembered) throw new SessionInvalid()
    throw Error('Check your phone number and password.')
  }
  const {key,config}=result
  const partner=results.indexOf(result)
  const create=!remembered&&!!db
  if(existing&&(existing.saved.repo!==config.repo||existing.saved.index!==partner))throw new SessionInvalid()
  const store=existing||await deviceStore(material,partner,create,config.repo,remembered?.offlineKey)
  if(create&&!store)throw Error(tr('This browser already has a copy for different credentials.'))
  if(remembered?.offlineKey&&!store&&await deviceRecord(partner))throw new SessionInvalid()
  if(store){store.loginSalt=vault.entries[partner].salt;store.since=config.since||''}
  return Object.assign(repositoryClient(config,store),{partner,store,key,since:config.since})
}

function repositoryClient({repo,token},store) {
  if (!/^[a-z0-9-]+\/[a-z0-9_-][a-z0-9_.-]*$/i.test(repo)) throw Error('Invalid repository configuration.')
  const root = 'https://api.github.com/repos/' + repo
  const path = '/contents/mapril.json'
  let validator, retryAt=0
  const unchanged=Symbol('unchanged')
  async function request(suffix,body,etag,method=body?'PUT':'GET') {
    const response = await fetch(root + suffix,{
      method, credentials:'omit', cache:'no-store', redirect:'error',
      referrerPolicy:'no-referrer', signal:AbortSignal.timeout(18000),
      headers:{...(etag?{'If-None-Match':etag}:{}),Authorization:'Bearer '+token, Accept:'application/vnd.github+json','Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    })
    if(response.status===304&&etag)return unchanged
    if(response.status===403||response.status===429){
      const reset=response.headers.get('x-ratelimit-remaining')==='0'?Number(response.headers.get('x-ratelimit-reset'))*1000:0
      retryAt=Math.max(reset||0,Date.now()+1000*(Number(response.headers.get('retry-after'))||60))
    }
    if (response.status===404 && suffix===path && !body) return null
    if (response.status===404 && suffix.startsWith('/contents/kisses/') && !body)return null
    if (response.status===404 && suffix.startsWith('/contents/photos/') && method!=='PUT')return null
    if (!response.ok) throw Error(({
      401:'GitHub rejected the token. Renew it and redeploy.',
      403:'Check repository permissions and GitHub rate limits.',
      404:'Check DATA_REPO and the token’s repository access.',
      409:'Someone else updated the list. Refresh and retry.',
      422:'Refresh the list and check branch permissions before retrying.'
    })[response.status] || 'GitHub is unavailable. Try again later.')
    const data=await response.json()
    if(suffix===path&&!body)validator={sha:data.sha,etag:response.headers.get('etag')}
    return data
  }
  // Keep photos in the unlocked session only. Each upload uses an immutable filename.
  const byFile=new Map(), byImage=new Map()
  const photoPath=albumPath
  function references(rows){
    const names=new Set()
    for(const row of rows)for(const [item,key] of photoSlots(row)){
      if(photoPath.test(item[key]))names.add(item[key])
    }
    return names
  }
  async function cleanup(names){
    for(const name of names){
      if(!photoPath.test(name))throw Error('Invalid photo reference.')
      const file=await request(path)
      if(!file||file.encoding!=='base64')throw Error('Could not verify photo references.')
      const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0))))
      if(data.version!==2||!Array.isArray(data.tasks))throw Error('Unexpected list format.')
      if(references(data.tasks).has(name))continue
      const photo=await request('/contents/'+name)
      if(photo){
        if(!photo.sha)throw Error('Missing photo version.')
        await request('/contents/'+name,{sha:photo.sha,message:'Remove an unused adventure photo'},null,'DELETE')
      }
      if(photo?.content){
        const backup='data:image/jpeg;base64,'+photo.content.replace(/\s/g,'')
        removedImages.set(name,backup)
        preserveUndoPhoto(name,backup)
        setTimeout(()=>removedImages.delete(name),60000)
      }
      store?.photo(name,null).catch(()=>{})
      if(byImage.get(byFile.get(name))===name)byImage.delete(byFile.get(name))
      byFile.delete(name)
    }
  }
  function* photoSlots(item){
    yield [item,'cover']
    if(item.photos!==undefined){
      if(!Array.isArray(item.photos))throw Error('Invalid photos')
      for(let i=0;i<item.photos.length;i++)yield [item.photos,i]
    }
  }
  function remember(name,url){
    byFile.set(name,url)
    byImage.set(url,name)
  }
  const inflight=new Map(),removedImages=new Map()
  async function fetchPhoto(name){
    const cached=await store?.photo(name).catch(()=>null)
    if(validPhoto(cached))return cached
    const image=await request('/contents/'+name)
    if(image?.encoding!=='base64'||!image.content)throw Error('Unable to load photo')
    const url='data:image/jpeg;base64,'+image.content.replace(/\s/g,'')
    if(!validPhoto(url))throw Error('Invalid photo')
    store?.photo(name,url).catch(()=>{})
    return url
  }
  sharedList.photo=name=>{
    if(!photoPath.test(name))throw Error('Invalid photo')
    if(byFile.has(name))return byFile.get(name)
    if(!inflight.has(name))inflight.set(name,fetchPhoto(name).then(url=>{
      remember(name,url)
      return url
    }).finally(()=>inflight.delete(name)))
    return inflight.get(name)
  }
  sharedList.canonicalPhotos=rows=>{
    for(const task of rows)for(const [item,key] of photoSlots(task)){
      const url=removedImages.get(item[key])||item[key]
      if(byImage.has(url))item[key]=byImage.get(url)
    }
  }
  async function photosToRepo(rows){
    const result=rows.map(row=>row.photos?{...row,photos:row.photos.slice()}:{...row})
    for(const task of result)for(const [item,key] of photoSlots(task)){
      const url=removedImages.get(item[key])||item[key]
      if(!url||photoPath.test(url))continue
      if(!validPhoto(url)||url.length>1200000)throw Error('Invalid or oversized image.')
      if(!byImage.has(url)){
        const name='photos/'+crypto.randomUUID()+'.jpg'
        await request('/contents/'+name,{message:'Add an adventure photo',content:url.split(',')[1]})
        remember(name,url)
        store?.photo(name,url).catch(()=>{})
      }
      item[key]=byImage.get(url)
    }
    return result
  }
  // Remove only retired fields. Preserve unknown keys, original cover paths and list data.
  function retireSections(data){
    if(data.version!==2||!data.meta||!Array.isArray(data.tasks)||store?.saved?.dirty)return null
    let modified=false
    function strip(record,fields){
      for(const field of fields)if(Object.hasOwn(record,field)){
        delete record[field]
        modified=true
      }
    }
    strip(data.meta,['letters','goals','awards','history'])
    for(const task of data.tasks)strip(task,['first','random','before','after','rating0','rating1','reflection0','reflection1','favorite','again0','again1'])
    return modified?JSON.stringify(data):null
  }
  let checked=false
  async function sharedList(payload,watch) {
    // Only revalidate the file on idle checks. Always verify privacy before writes.
    let changed
    if(watch){
      if(Date.now()<retryAt)throw Error('Waiting for GitHub')
      const etag=checked&&validator?.sha===watch.sha?validator?.etag:null
      changed=await request(path,null,etag)
      if(changed===unchanged||(checked&&changed&&changed.sha===watch.sha))return {sha:watch.sha}
    }
    const info = await request('')
    if (info.private !== true) throw Error('Sharing requires a private repository.')
    if (!payload) {
      const file = watch?changed:await request(path)
      if (!file) return {sha:null,rows:[],meta:newMeta()}
      let snapshot,cleaned
      try {
        if (file.type!=='file'||file.encoding!=='base64'||!file.sha) throw Error()
        const bytes = Uint8Array.from(atob(file.content), c=>c.charCodeAt(0))
        const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
        cleaned=retireSections(data)
        const names=references(data.tasks)
        for(const [url,name] of byImage)if(!names.has(name))byImage.delete(url)
        const {rows,meta}=readBook(data)
        snapshot={sha:file.sha,rows,meta,names:[...names]}
      } catch {
        throw Error('Could not open the list or one of its photos. The files were left unchanged.')
      }
      if(cleaned&&!store?.saved?.dirty){
        const saved=await writeList(cleaned,file.sha,'Remove retired sections from Mapril')
        snapshot.sha=saved.sha
      }
      checked=true
      return snapshot
    }
    const rows=await photosToRepo(payload.tasks)
    const used=references(rows)
    const removed=(payload.names||[]).filter(name=>!used.has(name))
    if(removed.length&&payload.prepare)await payload.prepare(removed)
    const result=await writeList(JSON.stringify(book(rows,payload.meta)),payload.sha,activityMessage(payload.previous,rows,sharedList.partner))
    if(removed.length&&!payload.prepare)await cleanup(removed)
    return result
  }
  sharedList.cleanup=cleanup
  // Only touch purpose-created presence issues. No list commits or Actions runs.
  let nextPulse=0
  sharedList.presence=async(create,active)=>{
    if(Date.now()<retryAt||!active())return
    const info=await request('')
    if(!info.private||!info.has_issues)throw Error('Enable Issues in the private data repository.')
    const issues=await request('/issues?state=open&sort=updated&direction=desc&per_page=100')
    const n=sharedList.partner
    const title=i=>'Mapril duck presence '+(i+1)
    const find=i=>issues.find(t=>!t.pull_request&&Number.isSafeInteger(t.number)&&t.title===title(i)&&/^Mapril presence v1 [0-9]{13}$/.test(t.body))
    const mine=find(n),other=find(1-n)
    if(!active())return
    if(!mine&&!create)throw Error('Enable presence again to set up the private issue.')
    if(create||Date.now()>=nextPulse){
      const body='Mapril presence v1 '+Date.now()
      if(mine)await request('/issues/'+mine.number,{body},null,'PATCH')
      else await request('/issues',{title:title(n),body},null,'POST')
      nextPulse=Date.now()+55000
    }
    return other?Date.parse(other.updated_at):0
  }
  // Separate files prevent a notification from overwriting pending adventures.
  sharedList.kisses=async(name,change)=>{
    if(!/^(config|devices-[01]|request)$/.test(name))throw Error('Invalid notification file.')
    if((await request('')).private!==true)throw Error('Notifications require a private repository.')
    const file='/contents/kisses/'+name+'.json'
    const old=await request(file)
    const previous=old?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(old.content),c=>c.charCodeAt(0)))):null
    if(!change)return previous
    const next=change(previous)
    if(!next)return
    const bytes=new TextEncoder().encode(JSON.stringify(next))
    if(bytes.length>48000)throw Error('Notification settings are too large.')
    await request(file,{message:name==='request'?'Send a kiss':'Update notification settings',
      content:btoa(String.fromCharCode(...bytes)),...(old?{sha:old.sha}:{})})
    return next
  }
  return sharedList
  async function writeList(json,sha,message){
    const bytes = new TextEncoder().encode(json)
    if (bytes.length>950000) throw Error('List too large to sync. Export a backup.')
    let binary = ''
    for (let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
    const body = {message, content:btoa(binary)}
    if (sha) body.sha=sha
    const result = await request(path,body)
    return {sha:result.content.sha}
  }
}

// Use the existing private list commit to trigger one notification per batch.
// Titles, photo paths and names never go into the commit message.
function activityMessage(previous,rows,partner){
 const normal='Update our bucket list'
 if(!previous||![0,1].includes(partner))return normal
 const before=new Map(previous.map(t=>[t.id,t]))
 const added=rows.some(t=>!before.has(t.id)&&t.author===partner&&!t.restored)
 const key='like'+partner
 const liked=rows.some(t=>t.author===1-partner&&t[key]&&before.has(t.id)&&!before.get(t.id)[key])
 if(!added&&!liked)return normal
 return 'Mapril alert '+partner+' '+(added&&liked?'both':added?'added':'liked')
}
