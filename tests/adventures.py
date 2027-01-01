"""Exercise the local list, manual order, mobile gestures and calendar without GitHub."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 for browser in ['webkit','chromium','firefox']:
  b=getattr(pw,browser).launch()
  p=b.new_page(viewport={'width':390,'height':844},has_touch=True)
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
  assert p.locator('.countdown').first.inner_text()=='Today ♥'
  p.fill('#query','دوچرخه سواري كيش 12')
  assert p.locator('.row').count()==1
  p.fill('#query','')
  pet=p.locator('.duckPet').first
  pet.tap()
  assert pet.evaluate("d=>d.classList.contains('blush')")
  p.evaluate("document.querySelector('.duckPet').click()")
  assert p.is_visible('.kissPop')
  p.tap('#settings')
  p.locator('#seasonPrefs button').nth(1).tap()
  assert p.get_attribute('#weather','data-season')=='Spring'
  p.tap('#cancel')
  p.tap('#choice-filter-sort')
  p.tap('#choice-filter-sort-4')
  p.tap('#arrange')
  grip=p.locator('.grip')
  title=p.locator('.moveRow span[dir]').first
  assert title.evaluate("e=>getComputedStyle(e).userSelect==='none'||getComputedStyle(e).webkitUserSelect==='none'")
  box=title.bounding_box()
  p.mouse.move(box['x']+3,box['y']+10)
  p.mouse.down()
  p.mouse.move(box['x']+box['width']-3,box['y']+10,steps=5)
  p.mouse.up()
  assert p.evaluate("getSelection().toString()")==''
  r=grip.first.bounding_box()
  t=grip.nth(2).bounding_box()
  p.mouse.move(r['x']+12,r['y']+12)
  p.mouse.down()
  p.mouse.move(t['x']+12,t['y']+35,steps=5)
  p.wait_for_timeout(200)
  assert p.evaluate("getSelection().toString()")==''
  p.mouse.up()
  assert 'Trip 1' in p.locator('.moveRow').first.inner_text()
  p.tap('#editor .primary')
  p.wait_for_selector('#panel',state='hidden')
  p.reload()
  p.wait_for_selector('.row')
  assert p.locator('.task').first.inner_text()=='Trip 1'
  assert p.get_attribute('#weather','data-season')=='Spring'
  p.tap('.row .danger')
  p.tap('#confirmAction .primary')
  p.tap('#undoBar button')
  p.get_by_text('Trip 1',exact=True).wait_for()
  p.tap('.entry')
  p.set_input_files('#photoFiles',[str(root/'icons/love/icon-192.png'),str(root/'icons/love/icon-512.png')])
  p.wait_for_selector('#photoGrid div:nth-child(2) img')
  p.tap('.viewPhoto')
  p.wait_for_selector('#gallery[open]')
  p.evaluate("""()=>{
   const stage=document.querySelector('#photoStage')
   stage.setPointerCapture=()=>{}
   const fire=(type,id,x)=>stage.dispatchEvent(new PointerEvent('pointer'+type,{pointerId:id,clientX:x,clientY:220,pointerType:'touch'}))
   fire('down',1,310);fire('up',1,95)
   fire('down',2,100);fire('down',3,200);fire('move',3,300);fire('up',2,100);fire('up',3,300)
  }""")
  assert p.inner_text('#slideCount')=='2 / 2' and p.inner_text('#resetZoom')=='200%'
  p.tap('#closePhotos')
  p.tap('#editor .primary')
  p.wait_for_selector('.albumDots')
  assert p.locator('.albumDots span').count()==2
  assert not p.locator('footer button').count()
  album=p.locator('.albumPreview')
  album.scroll_into_view_if_needed()
  box=album.bounding_box()
  p.mouse.move(box['x']+box['width']-15,box['y']+30)
  p.mouse.down()
  p.mouse.move(box['x']+15,box['y']+30,steps=5)
  p.mouse.up()
  assert not p.is_visible('#gallery')
  assert p.is_visible('.albumDots span:nth-child(2).active')
  p.tap('.albumDots')
  assert p.inner_text('#slideCount')=='2 / 2'
  p.tap('#closePhotos')
  p.tap('.illustratedEntry .entry')
  p.tap('#photoGrid button[aria-label^="Remove"]')
  p.tap('#editor .primary')
  p.wait_for_selector('.albumDots',state='detached')
  assert p.locator('.albumPreview').count()==1
  assert not errors,errors
  b.close()
  print(browser,'adventure checks passed',flush=True)
