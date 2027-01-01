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
 c.click('#allowKisses')
 c.wait_for_selector('#kissPrompt',state='hidden')
 assert len(records['devices-1']['devices'])==1
 c.click('#settings')
 c.check('#quietKisses')
 c.get_by_text('Quiet hours updated.').wait_for()
 assert records['devices-1']['devices'][0]['quiet']
 c.uncheck('#quietKisses')
 c.wait_for_selector('#quietKisses:enabled')
 c.click('#cancel')
 a.click('#sendKiss')
 a.get_by_text('Kiss queued for Mehrnoosh',exact=False).wait_for()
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
 assert not errors,errors
 b.close()
server.shutdown()
print('Passed two-device notification opt-in, routing, preferences, cooldown, mutual kisses and unsubscribe.')
