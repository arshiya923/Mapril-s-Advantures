"""Layout regression checks for mobile, tablet and desktop. No live credentials or network required."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).resolve().parents[1]
phones=[(320,568),(375,667),(375,812),(390,844),(393,852),(402,874),(414,896),(430,932),(440,956),(360,800),(412,915)]
tablets=[(744,1133),(768,1024),(810,1080),(820,1180),(834,1194),(1024,1366),(512,768)]
desktop=[(1280,720),(1366,768),(1440,900),(1920,1080),(2560,1440)]
sizes=phones+tablets+[(h,w) for w,h in phones+tablets]+desktop
errors=[]
with sync_playwright() as pw:
 for engine in sys.argv[1:] or ['chromium']:
  b=getattr(pw,engine).launch()
  p=b.new_page(viewport=dict(width=390,height=844),reduced_motion='reduce',has_touch=True)
  p.set_default_timeout(4000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto((root/'index.html').as_uri())
  p.wait_for_selector('#empty')
  def check(name,selectors):
   result=p.evaluate("""selectors=>{
    const issues=[]
    if(document.body.clientHeight!==innerHeight)issues.push('height '+innerHeight+' vs '+document.body.clientHeight)
    for(const el of document.querySelectorAll(selectors)){
     if(!el.getClientRects().length)continue
     const r=el.getBoundingClientRect()
     if(el.scrollWidth>el.clientWidth+2||r.left<-1||r.right>innerWidth+1)
      issues.push((el.id||el.className||el.tagName)+':'+el.scrollWidth+'/'+el.clientWidth)
     if(el.tagName==='DIALOG'&&(r.top< -1||r.bottom>innerHeight+1))issues.push('dialog height')
    }
    return issues
   }""",selectors)
   if result:errors.append((engine,w,h,name,result[:6]))
  def resize_check(name,sel):
   global w,h
   for w,h in sizes:
    p.set_viewport_size(dict(width=w,height=h))
    check(name,sel)
  for target in ['install','account']:
   p.evaluate("""id=>{document.querySelector('#credentials').hidden=false;document.querySelector('#accountTitle').textContent="Mapril's Club";document.getElementById(id).showModal()}""",target)
   resize_check(target,'dialog[open],#credentials')
   p.evaluate("document.querySelector('dialog[open]').close()")
  p.evaluate("""()=>{meta.since='2020-03-21';meta.people[0].name='Alexandra';meta.people[1].name='Christopher';render()}""")
  p.evaluate("meta.people[0].avatar='☁️';meta.people[1].avatar='✨';render()")
  for i in range(2):
   duck=p.locator(f'#together .print{i} img.duck{i}')
   duck.wait_for(state='visible')
   assert duck.evaluate('async img=>{await img.decode();return img.naturalWidth===1024 && img.naturalHeight===1024}')
  p.evaluate("document.documentElement.classList.add('signed-in');mode.textContent=''")
  assert p.is_visible('header #refreshList') and not p.is_visible('.syncLine')
  resize_check('empty','body,header,main,#together,.couple,.names,#add,nav,#empty')
  p.evaluate("""()=>{tasks=Array.from({length:25},(_,i)=>newAdventure('A very long adventure '+'a'.repeat(52)));render();document.querySelector('#filters').click()}""")
  resize_check('list','body,header,main,#refine,#advanced,nav,.row:first-child,.row:first-child .entry,#pager,footer')
  for page in range(1,5):
   assert p.locator('.row').count()==5
   assert p.inner_text('#pager span')==f'Page {page} of 5'
   p.click('#nextPage')
  assert p.locator('.row').count()==5 and p.is_disabled('#nextPage')
  p.evaluate('tasks=tasks.slice(0,20);render()')
  assert p.inner_text('#pager span')=='Page 4 of 4'
  p.fill('#query','missing')
  assert p.is_hidden('#pager')
  p.fill('#query','')
  assert p.inner_text('#pager span')=='Page 1 of 4'
  p.evaluate("editAdventure(tasks[0])")
  resize_check('editor','#panel,#editor,.grid,.choice,.solarField,.costField,.byline,#editor button')
  p.evaluate("document.querySelector('.solarField button').click()")
  resize_check('calendar','.solarPicker,.solarNav,.solarGrid,.solarFoot')
  p.evaluate("document.querySelector('.solarPicker').close();panel.close()")
  p.evaluate("remote={sharedList:{partner:0}};preferences()")
  resize_check('preferences','#panel,#editor,#themePreference,#disconnect')
  p.evaluate("document.querySelector('#themePreference').click()")
  resize_check('themes','#themeDialog,#themeBody,.themeTop,#themeFilters,#themeCards,.themeCard,#themeActions,.useTheme,.stepTheme')
  p.evaluate("document.querySelector('#tryTheme').click()")
  resize_check('preview','#themeDialog,#themeActions,.useTheme,.stepTheme')
  if engine!='firefox':
   for w,h in [(320,568),(375,667),(390,844),(844,390),(667,375),(820,1180),(1194,834)]:
    p=b.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce')
    p.set_default_timeout(3000)
    p.goto((root/'index.html').as_uri())
    p.wait_for_selector('#empty')
    p.fill('#title','Trip')
    p.tap('#details')
    p.locator('#editor [role=combobox]').first.tap()
    p.locator('.choiceList:visible [role=option]').nth(1).tap()
    p.tap('.solarField button')
    p.locator('.solarGrid button:enabled').nth(8).tap()
    assert p.input_value('[data-solar]')
    p.tap('#editor .actions .primary')
    p.wait_for_selector('.entry')
    for key,idx in [('category',0),('priority',0),('sort',1)]:
     if key=='priority':p.tap('#filters')
     p.tap('#choice-filter-'+key)
     assert p.locator('#choice-filter-'+key+'-'+str(idx)+' span').last.is_visible()
     p.tap('#choice-filter-'+key+'-'+str(idx))
    assert p.eval_on_selector('.sort select','s=>s.selectedIndex')==1
    p.tap('.danger')
    p.tap('#confirmAction button:first-child')
    assert p.locator('.entry').count()==1
    p.tap('#settings')
    p.tap('#themePreference')
    p.wait_for_selector('#themeCards')
    p.close()
  b.close()
  print(engine,len(sizes),'viewport sizes checked',flush=True)
if errors:
 print('Issues:',len(errors),flush=True)
 for err in errors[:24]:print(err)
 sys.exit(1)
