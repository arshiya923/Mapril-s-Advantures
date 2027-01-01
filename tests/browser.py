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
                result = {'content':file}
        elif not file:
            status = 404
        else:
            result = file
    elif '/contents/photos/' in request.url:
        if request.method=='PUT':
            photos[request.url] = {'encoding':'base64','content':request.post_data_json['content']}
        result=photos[request.url]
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

def choose(p,theme):
    p.wait_for_selector('#themeDialog[open]')
    assert p.locator('.themeCard').count()==28
    p.click('[data-theme-id="'+theme+'"]')
    p.click('#tryTheme')
    assert p.locator('#themeDialog').bounding_box()['height']<160
    assert p.locator('html').get_attribute('data-theme')==theme
    p.click('#applyTheme')
    p.wait_for_selector('#themeDialog',state='hidden')
    p.wait_for_selector('#connect:enabled')
    assert p.locator('html').get_attribute('data-theme')==theme

def add(p,title):
    p.fill('#title',title)
    p.press('#title','Enter')
    p.get_by_text(title,exact=True).wait_for()

with tempfile.TemporaryDirectory() as temp:
    for asset in ('index.html','styles.css','world.svg','extras.js','offline.js','sessions.js','themes.js','themes.css','journal.js','features.js','manifest.webmanifest','sw.js','icons/love/apple-touch-icon.png','icons/love/favicon-32.png','icons/love/favicon-48.png','icons/love/icon-192.png','icons/love/icon-512.png','icons/love/icon-1024.png','phone.js','app.js','github.js'):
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
        assert p.locator('.task').count()==0
        title = 'Café in Paris 🥐'
        add(p,title)
        p.click('#profiles')
        assert p.locator('#panelTitle svg').count()==1 and p.locator('#pages svg').count()==6
        assert not p.locator('[name=since],[name=currency]').count()
        assert 'Editing your profile' not in p.inner_text('#editor')
        assert p.evaluate("remote.sharedList.since==='2020-03-21'")
        assert p.eval_on_selector('.partners','el=>Math.abs(el.children[1].getBoundingClientRect().right-el.getBoundingClientRect().right)<1')
        p.fill('[name=name]','April')
        p.click('#editor .primary')
        p.get_by_text('April',exact=True).first.wait_for()
        p.click('.heart')
        p.wait_for_selector('.heart[aria-pressed=true]')
        p.click('.entry')
        p.locator('summary').first.click()
        p.fill('[name=lat]','48.86')
        p.fill('[name=lon]','2.35')
        p.fill('[name=city]','Paris')
        p.select_option('#editor [name=category]','Food')
        p.set_input_files('[data-image=cover]',dict(name='test.png',mimeType='image/png',buffer=p.screenshot()))
        p.click('#editor .primary')
        p.wait_for_selector('.entry img')
        assert len(photos)==1
        q = page(browser,url,1440)
        unlock(q,second,'۰۰۱۲۰۲۵۵۵۰۱۲۴')
        choose(q,'26')
        q.get_by_text(title,exact=True).wait_for()
        assert p.locator('html').get_attribute('data-theme')=='22'
        q.click('#more')
        q.click('#settings')
        q.click('#themePreference')
        q.click('[data-group=Romantic]')
        assert q.locator('.themeCard:visible').count()==8
        q.click('[data-theme-id="25"]')
        q.click('#dismissTheme')
        assert q.locator('html').get_attribute('data-theme')=='26'
        q.click('#themePreference')
        choose(q,'27')
        q.click('#editor .primary')
        assert [user['theme'] for user in json.loads(base64.b64decode(file['content']))['meta']['people']]==['22','27']
        q.reload()
        q.wait_for_selector('html[data-theme="27"]')
        assert not q.is_visible('#themeDialog')
        assert q.evaluate('remote.sharedList.partner')==1
        q.wait_for_selector('.entry img')
        assert 'April' in q.inner_text('.entry')
        assert q.locator('.heart').get_attribute('aria-pressed')=='false'
        q.click('.heart')
        q.get_by_text('Perfect match',exact=False).wait_for()
        q.click('#matches')
        q.click('.toggle')
        q.wait_for_selector('.done')
        p.wait_for_selector('.done',timeout=8500)
        p.fill('#title','Tokyo')
        p.press('#title','Enter')
        p.get_by_text('Tokyo',exact=True).wait_for()
        q.click('#matches')
        q.get_by_text('Tokyo',exact=True).wait_for(timeout=8500)
        saved=json.loads(base64.b64decode(file['content']))
        assert len(saved['tasks'])==2 and saved['tasks'][0]['cover'].startswith('photos/')
        assert saved['tasks'][0]['like0'] and saved['tasks'][0]['like1']
        assert [r['author'] for r in saved['tasks']]==[0,0]
        q.fill('#query','paris')
        assert q.locator('.entry').count()==1
        q.fill('#query','')
        q.click('[data-page=Map]')
        q.wait_for_selector('.pin.visited')
        q.click('[data-page=Memories]')
        q.wait_for_selector('article')
        q.click('[data-page="Date jar"]')
        q.click('#spin')
        q.wait_for_selector('#commit')
        q.click('#commit')
        q.wait_for_selector('#roll')
        q.click('[data-page=Us]')
        q.wait_for_selector('.badges')
        p.click('#connect')
        p.click('#disconnect')
        p.wait_for_selector('#phone')
        assert not p.input_value('#passphrase') and not p.input_value('#phone')
        q.reload()
        q.get_by_text('Tokyo',exact=True).wait_for()
        q.click('#connect')
        q.get_by_text('Signed in until',exact=False).wait_for()
        q.click('#disconnect')
        q.reload()
        q.wait_for_selector('#passphrase')
        # Test an old list, its first write and the new offline local mode.
        previous={'version':1,'tasks':[dict(id='original',created=1,star=True,title='Older idea',done=False)]}
        file.update(content=base64.b64encode(json.dumps(previous).encode()).decode(),sha='100')
        unlock(q,second,other)
        choose(q,'07')
        q.get_by_text('Older idea',exact=True).wait_for()
        q.click('.heart')
        q.wait_for_selector('.heart[aria-pressed=true]')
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
        p.click('#more')
        with p.expect_download() as download:
            p.click('#previous')
        backup=json.loads(download.value.path().read_text(encoding='utf8'))
        assert [t['title'] for t in backup['tasks']]==['Keep local']
        p.reload()
        p.get_by_text('Offline adventure',exact=True).wait_for()
        p.click('#more')
        p.click('#settings')
        p.click('#themePreference')
        for width in (320,390,768,1440):
            p.set_viewport_size({'width':width,'height':840})
            p.evaluate('''()=>{
              for(const card of document.querySelectorAll('.themeCard')){
                card.click()
                if(document.documentElement.dataset.theme!==card.dataset.themeId ||
                   card.scrollWidth>card.clientWidth+1 || !document.querySelector('#land'))throw Error(card.dataset.themeId)
                if(+card.dataset.themeId>=21 && !getComputedStyle(document.body,'::before').backgroundImage.includes('data:image/'))throw Error('missing pattern')
              }
            }''')
            assert p.eval_on_selector('#themeBody','el=>el.scrollWidth===el.clientWidth')
        choose(p,'12')
        for pref in ('jalali','persian'):
            p.check('[name='+pref+']')
        p.click('#editor .primary')
        assert p.locator('html').get_attribute('dir')=='rtl'
        for width in (320,390,768,1440):
            p.set_viewport_size({'width':width,'height':840})
            for section in ('Home','Map','Us','Memories','Date jar','List'):
                p.click('[data-page="'+section+'"]')
                assert p.evaluate('document.documentElement.scrollWidth')<=width,(width,section)
        p.context.set_offline(False)
        # Independent encrypted snapshot, offline unlock and replay.
        r=page(browser,url,390)
        unlock(r)
        choose(r,'14')
        r.wait_for_selector('.entry')
        r.evaluate('navigator.serviceWorker.ready.then(() => true)')
        r.context.set_offline(True)
        r.reload()
        r.wait_for_selector('.entry')
        assert r.locator('html').get_attribute('data-theme')=='14'
        assert r.evaluate("remote.sharedList.since==='2020-03-21'")
        r.click('#more')
        r.click('#settings')
        r.click('#themePreference')
        choose(r,'24')
        r.click('#editor .primary')
        add(r,'Away from Wi-Fi')
        r.reload()
        r.get_by_text('Away from Wi-Fi',exact=True).wait_for()
        r.context.set_offline(False)
        r.reload()
        r.get_by_text('Away from Wi-Fi',exact=True).wait_for()
        assert r.locator('html').get_attribute('data-theme')=='24'
        assert 'Away from Wi-Fi' in base64.b64decode(file['content']).decode()
        # A divergent GitHub list is never overwritten.
        r.context.set_offline(True)
        r.wait_for_function('!navigator.onLine')
        add(r,'Unsynced memory')
        file['sha']='201'
        r.context.set_offline(False)
        r.get_by_text('Use GitHub version',exact=True).wait_for()
        assert 'Unsynced memory' not in base64.b64decode(file['content']).decode()
        r.get_by_text('Use GitHub version',exact=True).click()
        r.click('dialog[open] .primary')
        r.get_by_text('Unsynced memory',exact=True).wait_for(state='detached')
        r.click('#connect')
        r.click('#forget')
        r.get_by_text('Offline copy removed').wait_for()
        p = browser.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto((root/'index.html').as_uri())
        p.wait_for_selector('#empty')
        L=p.locator
        p.set_default_timeout(2500)
        p.set_viewport_size(dict(width=390,height=830))
        p.click('#more')
        p.click('#settings')
        p.check('[name=jalali]')
        p.click('#editor .primary')
        p.click('[data-page=Home]')
        p.locator('.calendar').scroll_into_view_if_needed()
        
        p.click('#planDay')
        p.fill('[name=title]','Road trip')
        p.fill('[data-solar=date]','1405/01/01')
        assert p.input_value('[name=date]')=='2026-03-21'
        p.get_by_text('Comments',exact=True).click()
        p.fill('[name=reply]','Looking forward to this')
        p.get_by_text('Savings',exact=True).click()
        p.fill('[name=target]','100')
        p.fill('[name=saved0]','65')
        p.click('#editor .primary')
        p.wait_for_selector('.savings')
        p.click('[data-page=List]')
        p.click('.entry')
        p.get_by_text('Comments',exact=True).click()
        p.get_by_text('Looking forward to this').wait_for()
        p.click('#cancel')
        p.click('.toggle')
        p.wait_for_selector('.done')
        p.click('[data-page=Us]')
        p.click('#createAward')
        p.fill('[name=text]','The roadies')
        p.click('#editor .primary')
        p.wait_for_selector('[data-award]')
        assert 'won' in L('[data-award]').locator('..').get_attribute('class')
        p.click('[data-page=Memories]')
        p.select_option('#memoryFilter','Year in review')
        p.wait_for_selector('#printYear')
        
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
        twin=ctx.new_page()
        twin.goto(url)
        twin.wait_for_selector('.entry')
        tab.click('#connect')
        tab.click('#disconnect')
        twin.wait_for_selector('.entry',state='detached')
        twin.reload()
        twin.wait_for_selector('#passphrase')
        unlock(twin,second,other)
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
