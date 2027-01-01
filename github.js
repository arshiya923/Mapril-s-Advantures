'use strict'
// Only send the unlocked credential to GitHub, and never follow redirects.
async function unlockRepository(number,password,remembered=null) {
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
  const store=await deviceStore(material,partner,create,config.repo,remembered?.offlineKey)
  if(create&&!store)throw Error(tr('This browser already has a copy for different credentials.'))
  if(remembered?.offlineKey&&!store&&await deviceRecord(partner))throw new SessionInvalid()
  if(store){store.loginSalt=vault.entries[partner].salt;store.since=config.since||''}
  return Object.assign(repositoryClient(config),{partner,store,key,since:config.since})
}

function repositoryClient({repo,token}) {
  if (!/^[a-z0-9-]+\/[a-z0-9_-][a-z0-9_.-]*$/i.test(repo)) throw Error('Invalid repository configuration.')
  const root = 'https://api.github.com/repos/' + repo
  const path = '/contents/mapril.json'
  let validator, retryAt=0
  const unchanged=Symbol('unchanged')
  async function request(suffix,body,etag) {
    const response = await fetch(root + suffix,{
      method:body?'PUT':'GET', credentials:'omit', cache:'no-store', redirect:'error',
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
  const keys=['cover','before','after']
  function remember(name,url){
    byFile.set(name,url)
    byImage.set(url,name)
  }
  async function photosFromRepo(data){
    if(data.version!==2||!Array.isArray(data.tasks))return
    for(const item of data.tasks)for(const key of keys){
      const name=item[key]
      if(!name||validPhoto(name))continue
      if(!/^photos\/[0-9a-f-]{36}\.jpg$/.test(name))throw Error('Invalid photo reference.')
      if(!byFile.has(name)){
        const image=await request('/contents/'+name)
        if(image.encoding!=='base64'||!image.content)throw Error('Unable to load a photo.')
        const url='data:image/jpeg;base64,'+image.content.replace(/\s/g,'')
        if(!validPhoto(url))throw Error('Invalid photo.')
        remember(name,url)
      }
      item[key]=byFile.get(name)
    }
  }
  async function photosToRepo(rows){
    const result=rows.map(row=>({...row}))
    for(const item of result)for(const key of keys){
      const url=item[key]
      if(!url)continue
      if(!validPhoto(url)||url.length>1200000)throw Error('Invalid or oversized image.')
      if(!byImage.has(url)){
        const name='photos/'+crypto.randomUUID()+'.jpg'
        await request('/contents/'+name,{message:'Add a memory photo',content:url.split(',')[1]})
        remember(name,url)
      }
      item[key]=byImage.get(url)
    }
    return result
  }
  return async function sharedList(payload,watch) {
    // Only revalidate the file on idle checks. Always verify privacy before writes.
    let changed
    if(watch){
      if(Date.now()<retryAt)throw Error('Waiting for GitHub')
      const etag=validator?.sha===watch.sha?validator?.etag:null
      changed=await request(path,null,etag)
      if(changed===unchanged||(changed&&changed.sha===watch.sha))return {sha:watch.sha}
    }
    const info = await request('')
    if (info.private !== true) throw Error('Sharing requires a private repository.')
    if (!payload) {
      const file = watch?changed:await request(path)
      if (!file) return {sha:null,rows:[],meta:newMeta()}
      try {
        if (file.type!=='file'||file.encoding!=='base64'||!file.sha) throw Error()
        const bytes = Uint8Array.from(atob(file.content), c=>c.charCodeAt(0))
        const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
        await photosFromRepo(data)
        const {rows,meta}=readBook(data)
        return {sha:file.sha,rows,meta}
      } catch {
        throw Error('Could not open the list or one of its photos. The files were left unchanged.')
      }
    }
    const bytes = new TextEncoder().encode(JSON.stringify(book(await photosToRepo(payload.tasks),payload.meta)))
    if (bytes.length>950000) throw Error('List too large to sync. Export a backup.')
    let binary = ''
    for (let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
    const body = {message:'Update our bucket list', content:btoa(binary)}
    if (payload.sha) body.sha=payload.sha
    const result = await request(path,body)
    return {sha:result.content.sha}
  }
}
