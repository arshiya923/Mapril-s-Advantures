"""Touch drag regression for the main list and full reorder dialog."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 for browser in ['chromium']:
  b=getattr(pw,browser).launch()
  p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
  p.set_default_timeout(4000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto((root/'index.html').as_uri())
  p.wait_for_selector('#launch',state='detached')
  p.wait_for_selector('#empty')
  p.evaluate("""save((rows,m)=>{
   m.people[0].name='Arshiya';m.people[1].name='Mehrnoosh';m.people[0].theme='42'
   return Array.from({length:8},(_,i)=>({...newAdventure(i?'Trip '+i:'دوچرخه‌سواری کیش ۱۲'),created:100-i,date:day()}))
  })""")

  c=p.context.new_cdp_session(p)
  def send(kind,x,y):
   c.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind in ('touchEnd','touchCancel') else [dict(x=x,y=y)]))
  def drag(selector,index,delay=600,cancel=False):
   rows=p.locator(selector)
   r=rows.first.bounding_box()
   t=rows.nth(index).bounding_box()
   x=r['x']+r['width']*.75
   y=r['y']+r['height']/2
   end=t['y']+t['height']/2+8
   send('touchStart',x,y)
   p.wait_for_timeout(delay)
   for i in range(1,9):send('touchMove',x,y+(end-y)*i/8)
   p.wait_for_timeout(85)
   assert not p.evaluate('getSelection().toString()')
   send('touchCancel' if cancel else 'touchEnd',x,end)
  p.wait_for_selector('.task')
  p.locator('.task').first.evaluate("el=>el.scrollIntoView({block:'center'})")
  p.wait_for_timeout(200)
  before=p.locator('.task').all_text_contents()
  drag('.task',2,cancel=True)
  assert before==p.locator('.task').all_text_contents()
  drag('.task',2)
  p.wait_for_selector("#arrange");assert p.evaluate("document.querySelector('.sort select').selectedIndex===4")
  assert p.locator('.task').all_text_contents()==before[1:3]+before[:1]+before[3:]
  assert not p.is_visible('#panel')
  p.reload()
  p.wait_for_selector('#launch',state='detached')
  assert p.locator('.task').first.inner_text()=='Trip 1'
  p.locator('.task').first.evaluate("el=>el.scrollIntoView({block:'center'})")
  p.wait_for_timeout(250)
  old=p.evaluate('scrollY')
  drag('.task',1,delay=0)
  p.wait_for_timeout(300)
  assert p.evaluate('scrollY')<old
  p.tap('#arrange')
  drag('.moveRow span[dir]',2)
  assert 'Trip 2' in p.locator('.moveRow').first.inner_text()
  p.tap('#editor .primary')
  p.wait_for_selector('#panel',state='hidden')
  p.reload()
  p.wait_for_selector('#launch',state='detached')
  assert p.locator('.task').first.inner_text()=='Trip 2'
  p.tap('.task')
  p.wait_for_selector('#panel[open]')
  assert not errors,errors
  print('Main list and dialog touch hold, cancel, scroll, save, reload, tap and selection checks passed')
  b.close()
