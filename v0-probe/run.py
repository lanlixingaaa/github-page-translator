import os, pathlib, threading, json, time, re, sys
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).parent
scratch = pathlib.Path(r'F:\Workbench\opencode\_scratch\github-page-translator')
os.environ['TMP'] = os.environ['TEMP'] = str(scratch)
ext = next(pathlib.Path(os.environ['LOCALAPPDATA']).glob('Microsoft/Edge/User Data/Default/Extensions/iikmkjmpaadaobahmlepeloendndfphd/*'))
hits = 0
class Local(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        global hits
        if self.path == '/probe.user.js':
            data = (root/'probe.user.js').read_bytes()
        elif self.path == '/count':
            hits += 1
            data = b'1'
        else:
            data = b'<a href="/probe.user.js">install</a>'
        self.send_response(200)
        self.send_header('Content-Type','application/javascript; charset=utf-8' if self.path.endswith('.js') else 'text/html')
        self.end_headers()
        self.wfile.write(data)

srv=ThreadingHTTPServer(('127.0.0.1',18793),Local)
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(str(scratch/str(time.time_ns())),channel='msedge',headless=True,args=['--load-extension='+str(ext),'--disable-extensions-except='+str(ext),'--disk-cache-size=1','--lang=en-US'])
    t=c.pages[0]
    t.goto('edge://extensions/?id='+ext.parent.name)
    t.wait_for_timeout(1800)
    switch=t.locator('standard-row').filter(has_text='Allow User Scripts').locator('fluent-switch')
    if not switch.evaluate('e=>e.checked'): switch.click()
    t.goto('http://127.0.0.1:18793/')
    t.click('a')
    for _ in range(60):
        t.wait_for_timeout(250)
        ask=next((x for x in c.pages if x.url.startswith('chrome-extension://'+ext.parent.name+'/ask.html')),None)
        if ask: break
    assert ask
    ask.locator('body').filter(has_text='Stage0 GitHub probe').wait_for()
    ask.locator('input[value=Install]').click()
    page=c.new_page()
    page.wait_for_timeout(2000)
    rows=[]
    def emit(**d):
        rows.append(d)
        print(json.dumps(d,ensure_ascii=True),flush=True)
    def console(m):
        if m.text.startswith('[GPT-Translator] '):
            d=json.loads(m.text.split(' ',1)[1])
            if d.get('C'): d['sentinel']=hits
            emit(**d)
    page.on('console',console)
    emit(edge=page.evaluate("navigator.userAgent.split('Edg/').pop()"),tm=ext.name,date=time.strftime('%Y-%m-%dT%H:%M:%S%z'))
    if '--fixture' in sys.argv:
        page.route('https://github.com/settings*',lambda route:route.fulfill(content_type='text/html',body='''<!doctype html>
          <meta name="octolytics-dimension-repository_public" content="false">
          <div id="repository-container-header"><span class="Label">Private</span></div>
          <button id="fixture-stage0">Test</button>'''))
        page.goto('https://github.com/settings#stage0-fixture')
        page.on('dialog',lambda dialog:dialog.dismiss())
        page.wait_for_timeout(10500)
        page.click('#fixture-stage0')
        page.wait_for_timeout(1000)
        emit(afterReject=hits)
        c.close()
        sys.exit()
    base='https://github.com/microsoft/vscode'
    nav_only='--nav' in sys.argv
    r=page.goto(base+('' if nav_only else '#stage0'),wait_until='domcontentloaded',timeout=60000)
    policy=r.headers.get('content-security-policy','')
    emit(home=r.status,csp={s.split()[0]:[v for v in s.split()[1:] if 'nonce' not in v and 'sha' not in v] for s in policy.split(';') if s.strip().startswith(('connect-src','script-src'))})
    for _ in range(360):
        page.wait_for_timeout(500)
        if nav_only and any(x.get('B')=='write' for x in rows): break
        if any(x.get('done') for x in rows) and any(x.get('C')=='negative' for x in rows): break
        if _>30 and not any(x.get('gm') for x in rows):break
    emit(sentinel=hits)
    for suffix in ['issues','detail','pulls','releases']:
        sel='a[href*="/microsoft/vscode/issues/"]:visible' if suffix=='detail' else f'a[href="/microsoft/vscode/{suffix}"]:visible'
        try:
            links=page.locator(sel)
            link=None
            for _ in range(16):
                idx=links.evaluate_all("""(es,detail)=>es.findIndex(a=>a.origin===location.origin&&(!detail||/^\\/microsoft\\/vscode\\/issues\\/\\d+$/.test(a.pathname)))""",suffix=='detail')
                if idx>=0:
                    link=links.nth(idx)
                    break
                page.wait_for_timeout(500)
            if not link:
                dest='/microsoft/vscode/'+('issues/1' if suffix=='detail' else suffix)
                emit(injectedLink=dest)
                page.evaluate("""path=>{const a=document.createElement('a');a.id='stage-link';a.href=path;a.textContent='Probe';document.body.prepend(a)}""",dest)
                link=page.locator('#stage-link')
            dest=link.evaluate('a=>a.pathname')
            page.evaluate('window.__stage0=true')
            before=len(rows)
            link.evaluate('a=>a.click()')
            page.wait_for_url(re.compile('https://github.com'+dest+r'([?#].*)?$'),timeout=35000,wait_until='domcontentloaded')
            for _ in range(80):
                page.wait_for_timeout(500)
                if any(x.get('B')=='write' and x.get('path')==dest for x in rows[before:]): break
            emit(click=suffix,sameDocument=page.evaluate('window.__stage0===true'))
        except Exception as ex: emit(click=suffix,error=type(ex).__name__)
    r=page.goto('https://github.com/settings',wait_until='domcontentloaded',timeout=45000)
    emit(settings=r.status,login=urlsplit(page.url).path=='/login',sentinel=hits)
    c.close()
