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
const assets = ['index.html','styles.css','Estedad.woff2','Estedad-OFL.txt','extras.js','offline.js','sessions.js','themes.js','kisses.js','adventures.js','themes.css','journal.js','features.js','manifest.webmanifest','sw.js','icons/love/apple-touch-icon.png','icons/love/favicon-32.png','icons/love/favicon-48.png','icons/love/icon-192.png','icons/love/icon-512.png','icons/love/icon-1024.png','phone.js','github.js','app.js','vault.json']
const html = await readFile('index.html','utf8')
await writeFile('dist/index.html',html.replace('<html lang="en">','<html lang="en" data-shared>'))
for (const asset of assets.slice(1,-1)) await copyFile(asset,'dist/'+asset)
const worker = await readFile('sw.js','utf8')
await writeFile('dist/sw.js',worker.replace('BUILD_VERSION',randomBytes(8).toString('hex')))
await writeFile('dist/vault.json', JSON.stringify(vault))
for (const entry of await readdir('dist',{recursive:true,withFileTypes:true})) {
  if(entry.isDirectory())continue
  const name=relative('dist',join(entry.parentPath,entry.name)).split(sep).join('/')
  if (!assets.includes(name)) throw Error('Unexpected deployment file. Build in a clean directory.')
  const content = await readFile('dist/'+name,'utf8')
  if (sensitive.some(value => content.includes(value))) throw Error('Plaintext credential detected. Deployment stopped.')
}
