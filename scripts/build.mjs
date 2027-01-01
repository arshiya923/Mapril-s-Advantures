import { relative, join, sep } from 'node:path'
import { createHash, randomBytes, pbkdf2Sync, createCipheriv } from 'node:crypto'
import { readFile, writeFile, mkdir, copyFile, readdir } from 'node:fs/promises'

import normalizePhone from '../phone.js'

const { MAPRIL_TOKEN: token, DATA_REPO: repo } = process.env
const since = process.env.TOGETHER_SINCE?.trim() || ''
if (since && (!/^\d{4}-\d{2}-\d{2}$/.test(since) || !Number.isFinite(Date.parse(since)) ||
    new Date(since).toISOString().slice(0,10)!==since || since>new Date(Date.now()+14*3600000).toISOString().slice(0,10)))
  throw Error('TOGETHER_SINCE must be a valid date in YYYY-MM-DD format, no later than today.')
const users = [1,2].map(n => {
  const phone = normalizePhone(process.env['USER_'+n+'_PHONE'])
  const password = process.env['USER_'+n+'_PASSWORD']
  if (!password || password.trim().length < 8) throw Error('Each user needs a unique random password of at least 8 characters.')
  return {phone,password}
})
if (users[0].phone === users[1].phone || users[0].password === users[1].password)
  throw Error('Use distinct phone numbers and distinct passwords.')
if (!/^github_pat_[a-zA-Z0-9_]+$/.test(token || '')) throw Error('Set MAPRIL_TOKEN to a fine-grained GitHub personal access token.')
if (!/^[a-z0-9-]+\/[a-z0-9_-][a-z0-9_.-]*$/i.test(repo || '')) throw Error('Set DATA_REPO to owner/repository.')

// No phone number or lookup hash is published. Each user unlocks one copy.
// Public, deployment-specific salts must stay stable when the token rotates.
// Each encryption still gets a new random GCM nonce.
const site = process.env.GITHUB_REPOSITORY_ID || repo
const entries = users.map(({phone,password},partner) => {
  const salt = createHash('sha256').update(JSON.stringify(['mapril-session-v1',site,partner])).digest().subarray(0,16)
  const iv = randomBytes(12)
  const key = pbkdf2Sync(JSON.stringify([phone,password]), salt, 600000, 32, 'sha512')
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const sealed = Buffer.concat([cipher.update(JSON.stringify({repo,token,since}), 'utf8'), cipher.final(), cipher.getAuthTag()])
  return {salt:salt.toString('base64'), iv:iv.toString('base64'), sealed:sealed.toString('base64')}
})
const vault = {version:2, entries}
const sensitive = [token,repo,...(since?[since]:[]),...users.flatMap(user => [user.phone,user.password])]

await mkdir('dist/icons/love',{recursive:true})
// Bundle in document order. Content hashes keep the installed app's scripts and styles paired.
const html = await readFile('index.html','utf8')
const scripts = /<script defer src="([\w-]+\.js)"><\/script>/g
const styles = /<link rel="stylesheet" href="([\w-]+\.css)">/g
async function bundle(pattern,extension,separator){
  const files = Array.from(html.matchAll(pattern),match=>match[1])
  if(!files.length)throw Error('Missing '+extension+' sources')
  const data = (await Promise.all(files.map(name=>readFile(name,'utf8')))).join(separator)
  const hash = createHash('sha256').update(data).digest('hex').slice(0,16)
  const file = 'mapril-'+hash+'.'+extension
  await writeFile('dist/'+file,data)
  return file
}
const js = await bundle(scripts,'js','\n;\n')
const css = await bundle(styles,'css','\n')
const page = html.replace('<html lang="en">','<html lang="en" data-shared>')
  .replace(scripts,'').replace(styles,'').replace('<link rel="manifest"', 
    '<link rel="stylesheet" href="'+css+'">\n<script defer src="'+js+'"></script>\n<link rel="manifest"')
const media = ['photo-worker.js','Estedad.woff2','Estedad-OFL.txt','manifest.webmanifest','icons/love/apple-touch-icon.png','icons/love/favicon-32.png','icons/love/favicon-48.png','icons/love/icon-192.png','icons/love/icon-512.png','icons/love/icon-1024.png','icons/love/icon-192.avif','icons/love/icon-1024.avif','icons/love/icon-192.webp','icons/love/icon-1024.webp']
const assets = ['index.html',js,css,'sw.js','vault.json',...media]
await writeFile('dist/index.html',page)
for(const asset of media)await copyFile(asset,'dist/'+asset)
const worker = await readFile('sw.js','utf8')
await writeFile('dist/sw.js',worker.replace('BUILD_VERSION',randomBytes(8).toString('hex')).replace('APP_SCRIPT',js).replace('APP_STYLE',css))
await writeFile('dist/vault.json', JSON.stringify(vault))
for (const entry of await readdir('dist',{recursive:true,withFileTypes:true})) {
  if(entry.isDirectory())continue
  const name=relative('dist',join(entry.parentPath,entry.name)).split(sep).join('/')
  if (!assets.includes(name)) throw Error('Unexpected deployment file. Build in a clean directory.')
  const content = await readFile('dist/'+name,'utf8')
  if (sensitive.some(value => content.includes(value))) throw Error('Plaintext credential detected. Deployment stopped.')
}
