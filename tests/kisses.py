"""Exercise kiss UI and GitHub requests locally without sending a real push."""
import base64,json,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/'%server.server_port
records={'config':{'publicKey':'B'+'A'*86}}
writes=[]
def github(route):
 req=route.request
 if req.url.endswith('/repos/test/app'):result={'private':True}
 else:
  key=req.url.split('/kisses/')[1].split('.')[0]
  if req.method=='PUT':
   records[key]=json.loads(base64.b64decode(req.post_data_json['content']))
   writes.append(key)
  if key not in records:return route.fulfill(status=404,json={})
  result={'content':base64.b64encode(json.dumps(records[key]).encode()).decode(),'sha':'1'}
 route.fulfill(json=result)
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch()
 def device(n,w):
  p=b.new_page(viewport=dict(width=w,height=830))
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://api.github.com/**',github)
  p.set_default_timeout(5000)
  p.goto(url)
  p.wait_for_selector('#empty')
  p.evaluate("""async n=>{
    await save(()=>[])
    Object.defineProperty(window,'Notification',{value:{permission:'default',async requestPermission(){return this.permission='granted'}}})
    let active=null
    navigator.serviceWorker.getRegistration=async()=>({active:true,getNotifications:async()=>[],pushManager:{
      getSubscription:async()=>active,
      subscribe:async options=>active={options,unsubscribe:async()=>{active=null;return true},
       toJSON:()=>({endpoint:'https://web.push.apple.com/test-'+n,keys:{auth:'a',p256dh:'b'}})}
    }})
    const client=repositoryClient({repo:'test/app',token:'demo'})
    client.partner=n
    remote={remembered:{expires:Date.now()+600000},sharedList:client}
    meta.people[0].name='Arshiya'
    meta.people[1].nickname='Mehrnoosh'
    document.documentElement.classList.add('signed-in')
    mode.textContent=''
    render()
  }""",n)
  p.wait_for_selector('#kissPrompt')
  return p
 a=device(0,1200)
 a.click('#laterKisses')
 assert a.get_attribute('#sendKiss','aria-label')=='Send a Kiss to Mehrnoosh'
 a.click('#sendKiss')
 a.get_by_text('needs to enable',exact=False).wait_for()
 assert not writes
 c=device(1,390)
 # Hold both the native prompt and the registration write open independently.
 c.evaluate("""()=>{
  Notification.requestPermission=()=>new Promise(resolve=>{
   window.grantPermission=()=>resolve(Notification.permission='granted')
  })
  const original=remote.sharedList.kisses
  const pending=new Promise(resolve=>window.resumeRegistration=resolve)
  remote.sharedList.kisses=async(name,change)=>{
   if(name==='devices-1'&&change)await pending
   return original(name,change)
  }
 }""")
 assert c.evaluate("""()=>{
  document.querySelector('#allowKisses').click()
  return !document.querySelector('#kissPrompt').open && typeof grantPermission==='function'
 }""")
 c.evaluate('grantPermission()')
 assert 'devices-1' not in records
 c.click('#settings')
 assert c.is_disabled('#kissToggle') and not c.locator('#quietRow').count()
 assert not c.inner_text('#kissStatus')
 c.click('#cancel')
 c.evaluate('resumeRegistration()')
 c.locator('#toast').filter(has_text='Kiss notifications are on').wait_for()
 assert len(records['devices-1']['devices'])==1
 assert not {'quiet','zone'}.intersection(records['devices-1']['devices'][0])
 denied=device(1,375)
 denied.evaluate("Notification.requestPermission=async()=>Notification.permission='denied'")
 denied.click('#allowKisses')
 denied.locator('#toast').filter(has_text='device settings').wait_for()
 assert not denied.is_visible('#kissPrompt') and writes.count('devices-1')==1
 denied.close()
 # A failed write must allow an immediate retry without incrementing the count.
 a.evaluate("""()=>{
  const original=remote.sharedList.kisses
  remote.sharedList.kisses=async(name,change)=>{
   if(name==='request'){
    remote.sharedList.kisses=original
    throw Error('Write failed')
   }
   return original(name,change)
  }
 }""")
 a.click('#sendKiss')
 a.get_by_text('Kiss not confirmed. Write failed').wait_for()
 assert a.is_enabled('#sendKiss') and 'request' not in records
 # Hold the recipient lookup indefinitely to verify immediate UI feedback.
 a.evaluate("""()=>{
  const original=remote.sharedList.kisses
  const wait=new Promise(resolve=>window.finishLookup=resolve)
  remote.sharedList.kisses=async(name,change)=>{
   if(name==='devices-1')await wait
   return original(name,change)
  }
  const button=document.querySelector('#sendKiss')
  button.click()
  button.click()
 }""")
 assert 'Kiss sent to Mehrnoosh' in a.inner_text('#toast')
 assert a.is_disabled('#sendKiss') and 'request' not in records
 assert a.locator('.heartBurst').count()>0
 a.click('#settings')
 assert a.inner_text('#kissCount')=='0 sent today'
 a.evaluate('finishLookup()')
 a.get_by_text('1 sent today').wait_for()
 a.click('#cancel')
 assert records['request']['sender']==0
 a.click('#sendKiss')
 a.get_by_text('Wait a few seconds',exact=False).wait_for()
 assert writes.count('request')==1
 a.click('#settings')
 a.click('#kissToggle')
 a.get_by_text('Kiss notifications are on',exact=False).wait_for()
 c.click('#sendKiss')
 c.get_by_text('Two kisses crossed',exact=False).wait_for()
 assert records['request']['sender']==1
 c.click('#settings')
 c.click('#kissToggle')
 c.get_by_text('notifications are off',exact=False).wait_for()
 assert not records['devices-1']['devices']
 c.evaluate("""()=>{remote.sharedList.kisses=async()=>{throw Error('Registration failed')}}""")
 c.click('#kissToggle')
 c.get_by_text('Registration failed').wait_for()
 assert c.is_enabled('#kissToggle') and c.inner_text('#kissToggle')=='Enable'
 assert not errors,errors
 b.close()
server.shutdown()
print('Passed two-device notification opt-in, routing, preferences, cooldown, mutual kisses and unsubscribe.')
