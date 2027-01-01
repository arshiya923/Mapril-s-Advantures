"""Local end-to-end check. Uses disposable test credentials and a mock GitHub API."""
import base64
import json
import os
import secrets
import shutil
import subprocess
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
password = secrets.token_urlsafe(32)
second = secrets.token_urlsafe(32)
phone = '+12025550123'
other = '+12025550124'
token = 'github_pat_' + secrets.token_hex(32)
repo = 'example/mapril-private'
file = {}
photos = {}
commits = []
requests = []
errors = []
private = True

def github(route):
    request = route.request
    requests.append(request.url)
    if request.headers.get('authorization') != 'Bearer ' + token:
        errors.append('Incorrect authorization')
    result = {'private':private}
    status = 200
    if request.url.endswith('/contents/mapril.json'):
        if request.method == 'PUT':
            body = request.post_data_json
            if body.get('sha') != file.get('sha'):
                status = 409
            else:
                file.update(type='file',encoding='base64',sha=str(int(file.get('sha','0'))+1),content=body['content'])
                commits.append(body['message'])
                result = {'content':file}
        elif not file:
            status = 404
        else:
            result = file
    elif '/contents/kisses/' in request.url:
        status=404
    elif '/contents/photos/' in request.url:
        if request.method=='PUT':
            photos[request.url] = {'sha':secrets.token_hex(20),'encoding':'base64','content':request.post_data_json['content']}
        if request.method=='DELETE':
            assert request.post_data_json['sha']==photos[request.url]['sha']
            assert request.url.split('/contents/')[1] not in base64.b64decode(file['content']).decode()
            del photos[request.url]
        elif request.url in photos: result=photos[request.url]
        else: status=404
    elif not request.url.endswith('/repos/' + repo):
        errors.append('Unexpected endpoint')
    route.fulfill(status=status,json=result,headers={'Access-Control-Allow-Origin':'*'})

def page(browser, url, width):
    p = browser.new_page(viewport={'width':width,'height':820})
    p.set_default_timeout(5000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://api.github.com/**',github)
    p.goto(url)
    p.wait_for_selector('#passphrase')
    assert p.evaluate('document.documentElement.scrollWidth') == width
    return p

def unlock(p, value=password, number='+1 (202) 555-0123'):
    p.fill('#phone',number)
    p.fill('#passphrase',value)
    p.press('#passphrase','Enter')

def synced(p):
    for _ in range(240):
        if p.evaluate("remote && !remote.uploading && !remote.sharedList.store?.saved?.dirty"): return
        p.wait_for_timeout(50)
    raise AssertionError(p.inner_text('#mode')+p.inner_text('#offlineStatus'))

def choose(p,theme):
    p.wait_for_selector('#themeDialog[open]')
    assert p.locator('.themeCard').count()==43
    p.click('[data-theme-id="'+theme+'"]')
    p.click('#tryTheme')
    assert p.locator('#themeDialog').bounding_box()['height']<160
    assert p.locator('html').get_attribute('data-theme')==theme
    p.click('#applyTheme')
    p.wait_for_selector('#themeDialog',state='hidden')
    p.wait_for_selector('#settings:enabled')
    if p.evaluate('remote && navigator.onLine'): synced(p)
    assert p.locator('html').get_attribute('data-theme')==theme

def add(p,title):
    p.fill('#title',title)
    p.press('#title','Enter')
    p.get_by_text(title,exact=True).wait_for()

with tempfile.TemporaryDirectory() as temp:
    for asset in ('album.js','companions.js','photo-worker.js','index.html','styles.css','Estedad.woff2','Estedad-OFL.txt','extras.js','offline.js','sessions.js','themes.js','kisses.js','adventures.js','themes.css','journal.js','features.js','manifest.webmanifest','sw.js','icons/love/apple-touch-icon.png','icons/love/favicon-32.png','icons/love/favicon-48.png','icons/love/icon-192.png','icons/love/icon-512.png','icons/love/icon-1024.png','icons/love/icon-192.avif','icons/love/icon-1024.avif','icons/love/icon-192.webp','icons/love/icon-1024.webp','phone.js','app.js','github.js'):
        (Path(temp)/asset).parent.mkdir(exist_ok=True,parents=True)
        shutil.copy(root/asset,Path(temp)/asset)
    env = dict(os.environ,TOGETHER_SINCE='2020-03-21',USER_1_PHONE=phone,USER_1_PASSWORD=password,USER_2_PHONE=other,USER_2_PASSWORD=second,MAPRIL_TOKEN=token,DATA_REPO=repo)
    subprocess.run(['node',root/'scripts/build.mjs'],cwd=temp,env=env,check=True)
    public = Path(temp)/'dist'
    for asset in public.rglob('*'):
        if asset.is_dir(): continue
        assert not any(s.encode() in asset.read_bytes() for s in (phone,other,password,second,token,repo,'2020-03-21'))
    server = ThreadingHTTPServer(('127.0.0.1',0), partial(SimpleHTTPRequestHandler,directory=str(public)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url = 'http://127.0.0.1:%d/' % server.server_port
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for ua,standalone in [('iPhone',False),('Macintosh',False),('iPhone',True)]:
            ios=browser.new_page(user_agent=ua,viewport={'width':375,'height':720})
            ios.set_default_timeout(4500)
            ios.add_init_script("Object.defineProperties(navigator,{platform:{value:'MacIntel'},maxTouchPoints:{value:5},standalone:{value:"+json.dumps(standalone)+"}})")
            ios.goto(url)
            ios.wait_for_selector('#phone' if standalone else '#install')
            ios.keyboard.press('Escape')
            assert ios.is_visible('#phone')==standalone
            assert ios.is_visible('#install')!=standalone
            assert ios.evaluate('document.documentElement.scrollWidth')==375
            ios.close()
        p = page(browser,url,390)
        assert p.inner_text('#accountTitle')=="Mapril's Club"
        assert p.locator('#remember,#keep').count()==0 and not p.is_visible('#closeAccount')
        assert p.eval_on_selector('main','el=>getComputedStyle(el).filter.includes("blur")')
        assert p.eval_on_selector('.clubIcon','el=>el.naturalWidth===192 && el.offsetWidth>0')
        assert p.eval_on_selector('.brand img','el=>el.naturalWidth===192')
        unlock(p,'wrong')
        p.get_by_text('Check your phone number and password.').wait_for()
        unlock(p,password,other)
        p.get_by_text('Check your phone number and password.').wait_for()
        p.wait_for_selector('#openRepo:enabled')
        assert not requests
        private = False
        unlock(p)
        p.get_by_text('requires a private repository',exact=False).wait_for()
        private = True
        p.keyboard.press('Escape')
        assert p.is_visible('#phone')
        unlock(p)
        p.wait_for_selector('#account',state='hidden')
        choose(p,'22')
        p.click('#releaseNotes button')
        assert p.locator('.task').count()==0
        title = 'Café in Paris 🥐'
        initial_sha=int(file['sha'])
        add(p,title)
        p.click('.heart')
        p.wait_for_selector('.heart[aria-pressed=true]')
        p.click('.heart')
        p.wait_for_selector('.heart[aria-pressed=false]')
        assert int(file['sha'])==initial_sha
        synced(p)
        assert int(file['sha'])==initial_sha+1
        assert commits[-1]=='Mapril alert 0 added'
        assert p.locator('#together time').get_attribute('datetime')=='2020-03-21'
        assert not p.locator('#menu,#connect,#import,#export,#people').count()
        assert p.is_visible('#settings svg')
        assert p.inner_text('#mode')=='' and p.is_visible('#refreshList svg')
        with p.expect_request('https://api.github.com/**'):
            p.get_by_role('button',name='Refresh list').click()
        p.wait_for_selector('#refreshList:enabled')
        assert not p.locator('#pages,#other,#profiles,[data-page]').count()
        assert p.evaluate("remote.sharedList.since==='2020-03-21'")
        assert p.locator('.names bdi').all_text_contents()==['Partner 1','Partner 2']
        assert p.locator('.print img').count()==2
        p.click('.names')
        assert not p.locator('dialog[open]').count()
        p.click('.heart')
        p.wait_for_selector('.heart[aria-pressed=true]')
        p.click('.entry')
        assert p.is_visible('.byline .avatar img.duck0')
        assert p.is_visible('.print0 img.duck0') and p.is_visible('.print1 img.duck1')
        assert p.evaluate("parseFloat(getComputedStyle(document.querySelector('.print0 img')).left)<parseFloat(getComputedStyle(document.querySelector('.print1 img')).left)")
        assert not p.locator('#editor details').count()
        assert p.locator('#editor [role=combobox]').count()==3
        p.click('#choice-category')
        p.click('#choice-category-list [role=option]:has-text("Food")')
        p.click('#choice-priority')
        p.keyboard.press('ArrowDown')
        p.keyboard.press('Enter')
        assert p.input_value('#editor [name=priority]')=='High'
        p.click('#choice-stage')
        p.keyboard.press('Escape')
        assert p.is_visible('#editor')
        p.locator('.costField button').nth(1).click()
        p.set_input_files('#photoFiles',[dict(name='test.png',mimeType='image/png',buffer=p.screenshot()),dict(name='other.png',mimeType='image/png',buffer=p.locator('#editor').screenshot())])
        p.wait_for_selector('#photoGrid div:nth-child(2) img')
        p.click('#editor .primary')
        p.wait_for_selector('.albumPreview img')
        synced(p)
        assert len(photos)==2
        assert commits[-1]=='Update our bucket list'
        assert p.locator('.albumDots span').count()==2
        p.click('.albumDots')
        p.click('#nextPhoto')
        assert p.inner_text('#slideCount')=='2 / 2'
        p.click('#closePhotos')
        q = page(browser,url,1440)
        unlock(q,second,'۰۰۱۲۰۲۵۵۵۰۱۲۴')
        choose(q,'26')
        q.click('#releaseNotes button')
        q.get_by_text(title,exact=True).wait_for()
        assert p.locator('html').get_attribute('data-theme')=='22'
        q.click('#settings')
        q.click('#themePreference')
        q.click('[data-group=Romantic]')
        assert q.locator('.themeCard:visible').count()==23
        q.click('[data-theme-id="25"]')
        q.click('#dismissTheme')
        assert q.locator('html').get_attribute('data-theme')=='26'
        q.click('#themePreference')
        choose(q,'27')
        q.click('#cancel')
        assert [user['theme'] for user in json.loads(base64.b64decode(file['content']))['meta']['people']]==['22','27']
        q.reload()
        q.wait_for_selector('html[data-theme="27"]')
        assert not q.is_visible('#themeDialog')
        assert q.evaluate('remote.sharedList.partner')==1
        q.wait_for_selector('.albumPreview img')
        assert 'Partner 1' in q.inner_text('.entry')
        assert q.locator('.heart').get_attribute('aria-pressed')=='false'
        q.click('.heart')
        q.get_by_text('Perfect match',exact=False).wait_for()
        assert not q.locator('#matches').count()
        q.click('.toggle')
        q.wait_for_selector('.done')
        p.wait_for_selector('.done',timeout=8500)
        assert 'Mapril alert 1 liked' in commits
        p.fill('#title','Tokyo')
        p.press('#title','Enter')
        p.get_by_text('Tokyo',exact=True).wait_for()
        assert not q.locator('#matches').count()
        q.get_by_text('Tokyo',exact=True).wait_for(timeout=8500)
        saved=json.loads(base64.b64decode(file['content']))
        assert len(saved['tasks'])==2 and saved['tasks'][0]['cover'].startswith('photos/')
        assert saved['tasks'][0]['budget']=='$$' and saved['tasks'][0]['photos'][0].startswith('photos/')
        assert saved['tasks'][0]['like0'] and saved['tasks'][0]['like1']
        assert [r['author'] for r in saved['tasks']]==[0,0]
        q.fill('#query','paris')
        assert q.locator('.entry').count()==1
        q.fill('#query','')
        p.click('#settings')
        p.click('#disconnect')
        p.wait_for_selector('#phone')
        assert not p.input_value('#passphrase') and not p.input_value('#phone')
        q.reload()
        q.get_by_text('Tokyo',exact=True).wait_for()
        q.click('#settings')
        assert q.is_visible('#disconnect') and not q.locator('#manageSession,[name=persian],#editor .primary').count()
        q.click('#disconnect')
        q.reload()
        q.wait_for_selector('#passphrase')
        # Test an old list, its first write and the new offline local mode.
        # A fresh login must remove only retired fields and skip retired photo downloads.
        legacy=json.loads(base64.b64decode(file['content']))
        original=json.loads(json.dumps(legacy))
        legacy['meta'].update(letters=[{}],goals=[{}],history=[{}],awards=[{}])
        legacy['tasks'][0].update(before='removed.jpg',favorite='memory',reflection1='gone',rating1='4',first=True)
        file.update(content=base64.b64encode(json.dumps(legacy).encode()).decode(),sha='98')
        unlock(q,second,other)
        q.wait_for_selector('.entry')
        assert json.loads(base64.b64decode(file['content']))==original
        # Pause a write and keep using the list. Only one of the two photos is shared.
        q.evaluate("""()=>{
          const client=remote.sharedList
          const wait=new Promise(resolve=>window.releaseWrite=resolve)
          remote.sharedList=Object.assign(async(...args)=>{
            if(args[0]){window.writing=true;await wait}
            return client(...args)
          },client)
          return save(rows=>{rows[1].cover=rows[0].cover;return rows})
        }""")
        for _ in range(100):
            if q.evaluate('!!window.writing'): break
            q.wait_for_timeout(40)
        assert q.evaluate('!!window.writing && !busy')
        add(q,'Another idea')
        row=q.locator('.row').filter(has_text=title)
        row.locator('.danger').click()
        assert title in q.inner_text('#actionDetail')
        q.click('#confirmAction button:first-child')
        assert row.count()==1 and len(photos)==2
        row.locator('.danger').click()
        q.click('#confirmAction .primary')
        row.wait_for(state='detached')
        q.evaluate('releaseWrite()')
        synced(q)
        assert len(photos)==1 and 'Another idea' in base64.b64decode(file['content']).decode()
        q.context.set_offline(True)
        q.locator('.row').filter(has_text='Tokyo').locator('.danger').click()
        q.click('#confirmAction .primary')
        q.get_by_text('Tokyo',exact=True).wait_for(state='detached')
        assert len(photos)==1
        q.context.set_offline(False)
        synced(q)
        assert not photos
        q.click('#undoBar button')
        q.get_by_text('Tokyo',exact=True).wait_for()
        synced(q)
        assert len(photos)==1 and commits[-1]=='Update our bucket list'
        q.locator('.row').filter(has_text='Tokyo').locator('.danger').click()
        q.click('#confirmAction .primary')
        q.get_by_text('Tokyo',exact=True).wait_for(state='detached')
        synced(q)
        assert not photos
        # Check the actual shared-list controls across a page boundary.
        q.click('#choice-filter-sort')
        q.click('#choice-filter-sort-1')
        for i in range(4):add(q,'Page test '+str(i))
        assert q.is_hidden('#pager') and q.locator('.row').count()==5
        add(q,'Page test 4')
        assert q.inner_text('#pager span')=='Page 2 of 2'
        synced(q)
        assert q.locator('.task').all_text_contents()==['Page test 4']
        q.fill('#title','Page test 5')
        q.click('#details')
        q.click('#editor .primary')
        q.get_by_text('Page test 5',exact=True).wait_for()
        q.fill('#query','Page test')
        assert q.inner_text('#pager span')=='Page 1 of 2'
        q.click('#nextPage')
        q.click('.row .danger')
        q.click('#confirmAction .primary')
        q.wait_for_selector('#pager',state='hidden')
        assert q.locator('.row').count()==5
        q.fill('#query','')
        assert q.inner_text('#pager span')=='Page 1 of 2'
        q.locator('.row .danger').first.click()
        q.click('#confirmAction .primary')
        q.wait_for_selector('#pager',state='hidden')
        synced(q)
        assert q.locator('.row').count()==5 and q.is_hidden('#pager')
        assert len(json.loads(base64.b64decode(file['content']))['tasks'])==5
        q.click('#settings')
        q.click('#disconnect')
        q.wait_for_selector('#passphrase')
        previous={'version':1,'tasks':[dict(id='original',created=1,star=True,title='Older idea',done=False)]}
        file.update(content=base64.b64encode(json.dumps(previous).encode()).decode(),sha='100')
        unlock(q,second,other)
        choose(q,'07')
        q.get_by_text('Older idea',exact=True).wait_for()
        q.click('.heart')
        q.wait_for_selector('.heart[aria-pressed=true]')
        synced(q)
        updated=json.loads(base64.b64decode(file['content']))
        assert updated['version']==2 and updated['tasks'][0]['star'] and updated['tasks'][0]['author'] is None
        p.evaluate('navigator.serviceWorker.ready.then(() => true)')
        p.context.set_offline(True)
        p.reload()
        p.wait_for_selector('#phone')
        unlock(p)
        p.get_by_text('Tokyo',exact=True).wait_for()
        p.close()
        p=browser.new_page()
        p.goto((root/'index.html').as_uri())
        p.wait_for_selector('#empty')
        add(p,'Keep local')
        add(p,'Offline adventure')
        p.reload()
        p.get_by_text('Offline adventure',exact=True).wait_for()
        p.click('#settings')
        p.click('#themePreference')
        for width in (320,390,768,1440):
            p.set_viewport_size({'width':width,'height':840})
            p.evaluate('''()=>{
              for(const card of document.querySelectorAll('.themeCard')){
                card.click()
                if(document.documentElement.dataset.theme!==card.dataset.themeId ||
                   card.scrollWidth>card.clientWidth+1 || !document.querySelector('#land'))throw Error(card.dataset.themeId)
                const info=document.querySelector('#together')
                if(info.scrollWidth>info.clientWidth+1||!getComputedStyle(info).backgroundImage.includes('gradient'))throw Error('card '+card.dataset.themeId)
                if(+card.dataset.themeId>=21 && !getComputedStyle(document.body,'::before').backgroundImage.includes('data:image/'))throw Error('missing pattern')
              }
            }''')
            assert p.eval_on_selector('#themeBody','el=>el.scrollWidth===el.clientWidth')
        choose(p,'12')
        assert not p.locator('[name=persian],#disconnect').count()
        p.click('#cancel')
        for width in (320,390,768,1440):
            p.set_viewport_size({'width':width,'height':840})
            assert p.evaluate('document.documentElement.scrollWidth')<=width
        p.context.set_offline(False)
        # Independent encrypted snapshot, offline unlock and replay.
        r=page(browser,url,390)
        unlock(r)
        choose(r,'14')
        r.click('#releaseNotes button')
        r.wait_for_selector('.entry')
        r.evaluate('navigator.serviceWorker.ready.then(() => true)')
        r.context.set_offline(True)
        r.reload()
        r.wait_for_selector('.entry')
        assert r.evaluate('''async()=> (await document.fonts.load('600 18px Estedad','فارسی')).some(face=>face.status==='loaded')''')
        assert r.locator('html').get_attribute('data-theme')=='14'
        assert r.evaluate("remote.sharedList.since==='2020-03-21'")
        r.click('#settings')
        r.click('#themePreference')
        choose(r,'24')
        r.click('#cancel')
        add(r,'Away from Wi-Fi')
        r.reload()
        r.get_by_text('Away from Wi-Fi',exact=True).wait_for()
        r.context.set_offline(False)
        synced(r)
        r.reload()
        r.get_by_text('Away from Wi-Fi',exact=True).wait_for()
        assert r.locator('html').get_attribute('data-theme')=='24'
        assert 'Away from Wi-Fi' in base64.b64decode(file['content']).decode()
        # Merge two additions, including one from the other device.
        r.context.set_offline(True)
        r.wait_for_function('!navigator.onLine')
        add(r,'Unsynced memory')
        otherbook=json.loads(base64.b64decode(file['content']))
        otherbook['tasks'].append(dict(id='partner-trip',title='Partner trip',star=False,created=100,done=False))
        file.update(sha='201',content=base64.b64encode(json.dumps(otherbook).encode()).decode())
        r.context.set_offline(False)
        synced(r)
        r.get_by_text('Partner trip',exact=True).wait_for()
        assert 'Unsynced memory' in base64.b64decode(file['content']).decode()
        # Incompatible titles require an explicit resolution.
        r.context.set_offline(True)
        r.wait_for_function('!navigator.onLine')
        r.evaluate("save(rows=>{rows.find(t=>t.id==='partner-trip').title='Offline title';return rows})")
        otherbook=json.loads(base64.b64decode(file['content']))
        next(t for t in otherbook['tasks'] if t['id']=='partner-trip')['title']='Online title'
        file.update(sha='203',content=base64.b64encode(json.dumps(otherbook).encode()).decode())
        r.context.set_offline(False)
        r.get_by_text('Use GitHub version',exact=True).wait_for()
        assert 'Offline title' not in base64.b64decode(file['content']).decode()
        r.get_by_text('Use GitHub version',exact=True).click()
        r.click('dialog[open] .primary')
        r.get_by_text('Online title',exact=True).wait_for()
        r.click('#settings')
        r.click('#disconnect')
        r.wait_for_selector('#phone')
        assert not r.evaluate('sessionRecord()')
        p = browser.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto((root/'index.html').as_uri())
        p.wait_for_selector('#empty')
        L=p.locator
        p.set_default_timeout(2500)
        p.set_viewport_size(dict(width=390,height=830))
        p.click('#settings')
        assert not p.locator('[name=jalali]').count()
        p.click('#cancel')
        p.click('#details')
        p.fill('[name=title]','Road trip')
        p.fill('[data-solar=date]','1405/01/01')
        assert p.input_value('[name=date]')=='2026-03-21'
        p.click('.solarField button')
        p.get_by_text('Farvardin 1405',exact=True).wait_for()
        p.click('.solarNav button:first-child')
        assert p.locator('.solarGrid [data-day]').count()==29
        p.click('.solarNav button:last-child')
        p.click('[data-day="2"]')
        assert p.input_value('[name=date]')=='2026-03-22'
        p.click('#editor .primary')
        p.wait_for_selector('.entry')
        p.click('.entry')
        assert p.input_value('[data-solar=date]')=='1405/01/02'
        p.click('#cancel')
        p.click('.toggle')
        p.wait_for_selector('.done')
        p.close()
        assert not errors,errors
        browser.close()
        # Preserve the Chromium profile over actual process restarts.
        def launch_profile():
            ctx=pw.chromium.launch_persistent_context(str(Path(temp)/'profile'),headless=True)
            ctx.set_default_timeout(7000)
            ctx.route('https://api.github.com/**',github)
            return ctx
        ctx=launch_profile()
        tab=ctx.pages[0]
        tab.clock.set_fixed_time('2027-05-01T12:00:00Z')
        tab.goto(url)
        unlock(tab)
        tab.click('#releaseNotes button')
        tab.wait_for_selector('.entry')
        assert tab.evaluate('async()=>{const s=await sessionRecord();return !s.key.extractable && s.expires===Date.parse("2032-05-01T12:00:00Z") && !s.token && !s.password}')
        ctx.close()
        token='github_pat_'+secrets.token_hex(32)
        env['MAPRIL_TOKEN']=token
        subprocess.run(['node',root/'scripts/build.mjs'],cwd=temp,env=env,check=True)
        ctx=launch_profile()
        tab=ctx.pages[0]
        tab.clock.set_fixed_time('2032-05-01T11:59:59Z')
        tab.goto(url)
        tab.wait_for_selector('.entry')
        assert tab.evaluate('remote.sharedList.partner')==0
        assert tab.locator('html').get_attribute('data-theme')=='24'
        assert not tab.is_visible('#themeDialog')
        tab.clock.set_fixed_time('2032-05-01T12:00:00Z')
        tab.reload()
        tab.wait_for_selector('#passphrase')
        assert not tab.evaluate('sessionRecord()')
        unlock(tab)
        tab.wait_for_selector('.entry')
        assert not tab.is_visible('#releaseNotes')
        twin=ctx.new_page()
        twin.goto(url)
        twin.wait_for_selector('.entry')
        tab.click('#settings')
        tab.click('#disconnect')
        twin.wait_for_selector('.entry',state='detached')
        twin.reload()
        twin.wait_for_selector('#passphrase')
        unlock(twin,second,other)
        twin.click('#releaseNotes button')
        twin.wait_for_selector('.entry')
        assert twin.evaluate('remote.sharedList.partner')==1
        assert twin.locator('html').get_attribute('data-theme')=='07'
        env['USER_2_PASSWORD']=secrets.token_urlsafe(32)
        subprocess.run(['node',root/'scripts/build.mjs'],cwd=temp,env=env,check=True)
        twin.reload()
        twin.wait_for_selector('#passphrase')
        assert not twin.evaluate('sessionRecord()')
        ctx.close()
        assert not errors,errors
    server.shutdown()
print('Passed deployment, unlock, private repository, sync, conflict and lock checks.')
