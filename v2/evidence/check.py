"""Run from PowerShell: python -B check.py live|bench|fixture|mock|guards|controls|cool"""
import os, pathlib, sys, json, time, threading, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

source = pathlib.Path(__file__).resolve().parents[1]
if os.getenv('COMPARE_V1')=='1':
    source = pathlib.Path(r'F:\Workbench\artifacts\github-page-translator\v1')
src = (source/'github-page-translator.user.js').read_text(encoding='utf8')
scratch = pathlib.Path(r'F:\Workbench\opencode\_scratch\github-page-translator')
os.environ['TEMP'] = os.environ['TMP'] = str(scratch)
ext = next(pathlib.Path(os.environ['LOCALAPPDATA']).glob('Microsoft/Edge/User Data/Default/Extensions/iikmkjmpaadaobahmlepeloendndfphd/*'))
base = 'https://github.com/microsoft/vscode'
kind = sys.argv[1]
def log(**d):
    print(json.dumps(d, ensure_ascii=True),flush=True)

class Local(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        js = self.path.endswith('.user.js')
        self.send_response(200)
        self.send_header('Content-Type', 'application/javascript; charset=utf-8' if js else 'text/html')
        self.end_headers()
        self.wfile.write(src.encode() if js else b'<a href="/reader.user.js">install</a>')

def install():
    srv = ThreadingHTTPServer(('127.0.0.1',0),Local)
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    t = c.pages[0]
    t.goto('edge://extensions/?id='+ext.parent.name)
    t.wait_for_timeout(1800)
    switch = t.locator('standard-row').filter(has_text='Allow User Scripts').locator('fluent-switch')
    if not switch.evaluate('e=>e.checked'): switch.click()
    t.wait_for_timeout(2500)
    t.goto(f'http://127.0.0.1:{srv.server_port}/')
    t.click('a')
    for _ in range(60):
        t.wait_for_timeout(250)
        ask=next((x for x in c.pages if x.url.startswith('chrome-extension://'+ext.parent.name+'/ask.html')),None)
        if ask: break
    assert ask
    ask.locator('body').filter(has_text='GitHub Page Translator').wait_for()
    ask.locator('input[value=Install]').click()
    t.wait_for_timeout(2000)
    srv.shutdown()

get = """()=>JSON.parse(document.querySelector('#gpt-reader').shadowRoot.querySelector('#counts').textContent)"""
def stats(label, **extra):
    log(test=label, **page.evaluate(get), **extra)
def pause(ms): page.wait_for_timeout(ms)
def go(url):
    r=page.goto(url,wait_until='domcontentloaded',timeout=60000)
    page.locator('#gpt-reader').wait_for(state='attached',timeout=15000)
    return r.status
def live():
    page.add_init_script(r"""
      window.metrics={en:0,ja:0,ko:0,ru:0,bad:0,repeat:0,links:0};
      const previous=new WeakMap();
      new MutationObserver(rs=>{
        for(const r of rs){
          const n=r.target;
          if(!n.parentElement?.closest('main') || !/[\u4e00-\u9fa5]/.test(n.data) || n.data===r.oldValue)continue;
          if(previous.get(n)===r.oldValue)metrics.repeat++;
          previous.set(n,n.data);
          if(n.data.includes('�'))metrics.bad++;
          if(n.parentElement.closest('a[href]'))metrics.links++;
          if(!n.parentElement.closest('article,.markdown-body,p,h1,h2,h3'))continue;
          const old=r.oldValue;
          if(/[\u3040-\u30ff]/.test(old))metrics.ja++;
          else if(/[\uac00-\ud7af]/.test(old))metrics.ko++;
          else if(/[\u0400-\u04ff]/.test(old))metrics.ru++;
          else if(/[a-z]{2}/i.test(old))metrics.en++;
        }
      }).observe(document,{characterData:true,characterDataOldValue:true,subtree:true});
    """)
    log(home=go(base))
    pause(2500)
    for path in ['home','issues','detail','pulls','releases','settings','ja','ko','ru']:
        try:
            injected=False
            if path in ['settings','ja','ko','ru']:
                status=go('https://github.com/'+('settings' if path=='settings' else 'vuejs-translations/docs-'+path))
                log(sample=path,http=status,login=urlsplit(page.url).path=='/login')
            elif path!='home':
                sel='a[href*="/microsoft/vscode/issues/"]:visible' if path=='detail' else f'a[href="/microsoft/vscode/{path}"]:visible'
                links=page.locator(sel)
                idx=links.evaluate_all(r"""(es,detail)=>es.findIndex(a=>a.origin===location.origin&&(!detail||/^\/microsoft\/vscode\/issues\/\d+$/.test(a.pathname)))""",path=='detail')
                if idx<0:
                    injected=True
                    dest='/microsoft/vscode/'+('issues/1' if path=='detail' else path)
                    page.evaluate("""u=>{const a=document.createElement('a');a.id='test-link';a.href=u;document.body.prepend(a)}""",dest)
                    link=page.locator('#test-link')
                else: link=links.nth(idx)
                dest=link.evaluate("a=>a.pathname")
                page.evaluate("()=>{window.same=true;for(const k in metrics)metrics[k]=0;if(window.loads===undefined)document.addEventListener('turbo:load',()=>window.loads++);window.loads=0}")
                link.evaluate("a=>a.click()")
                page.wait_for_url(re.compile('https://github.com'+dest+r'([?#].*)?$'),timeout=35000,wait_until='domcontentloaded')
                pause(2100)
                log(click=path,same=page.evaluate('!!window.same'),turbo=page.evaluate('window.loads'),injected=injected)
            if path in ['home','ja','ko','ru']:
                page.evaluate(r"""lang=>{const paras=[...document.querySelectorAll('.markdown-body p,article p,article li')];
                  const re={ja:/[\u3040-\u30ff]/,ko:/[\uac00-\ud7af]/,ru:/[\u0400-\u04ff]/}[lang];
                  (paras.find(e=>re?.test(e.innerText))||paras[0])?.scrollIntoView({block:'center'})}""",path)
            pause(10500 if path=='settings' else 18700)
            stats(path,metrics=page.evaluate('window.metrics'),dom=page.evaluate(r"""()=>({
              main:!!document.querySelector('main'),
              meta:document.querySelector('meta[name$="repository_public"]')?.content==='true',
              match:document.querySelector('meta[name$="repository_nwo"]')?.content===location.pathname.split('/').slice(1,3).join('/'),
              han:[...document.querySelectorAll('main p,main h1,main h2,main h3,main a[href*="/issues/"],main a[href*="/pull/"]')].filter(e=>/[\u4e00-\u9fa5]/.test(e.innerText)).length,
              native:[...document.querySelectorAll('article p,.markdown-body p')].filter(e=>/[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/.test(e.innerText)).length
            })"""))
        except Exception as ex: log(path=path,error=type(ex).__name__)

def bench():
    # Measure each document against an empty script cache by installing in a
    # fresh context per command. Count actual changed README paragraphs only.
    page.add_init_script(r"""
      window.timing={};window.readings=[];
      window.trace=[];
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())if(e.duration>100)trace.push([Math.round(e.startTime),Math.round(e.duration)])
      }).observe({type:'longtask'});
      document.addEventListener('DOMContentLoaded',()=>{
        timing.dom=performance.now();
        new MutationObserver(records=>{
          for(const r of records){
            const e=r.target.parentElement;
            if(!e || !/[\u4e00-\u9fa5]/.test(r.target.data))continue;
            if(!timing.ui && e.closest('nav,header,button,.UnderlineNav'))timing.ui=performance.now()-timing.dom;
            if(e.closest('.markdown-body p,article p') && timing.scroll && !timing.first)
              timing.first=performance.now()-timing.scroll;
          }
        }).observe(document.body,{subtree:true,characterData:true});
      },true);
    """)
    for tag in ['cold','hot','revisit']:
        code=go(base)
        pause(4700)
        stats(tag+'BeforeScroll')
        page.evaluate("""()=>{
          const p=[...document.querySelectorAll('main .markdown-body p,main article p')]
            .find(n=>n.getClientRects().length && n.innerText.length>50);
          if(!p)return;
          timing.scroll=performance.now();p.scrollIntoView({block:'center',behavior:'instant'});
          timing.visible=p.getBoundingClientRect().top<innerHeight && p.getBoundingClientRect().bottom>0;
        }""")
        for _ in range(165):
            if page.evaluate('!!window.timing.first'):break
            pause(200)
        pause(1500)
        stats(tag,http=code,timing=page.evaluate('timing'),longTasks=page.evaluate('trace.slice(-12)'))
        if tag=='cold':pause(14000)

samples=[
 'You can change your display settings and restart the application to finish installing the latest update.',
 'Please include a short description and the steps needed to reproduce the problem when reporting a bug.',
 '画面の設定を変更した後、アプリを再起動すると新しい設定が反映されます。',
 '不具合を報告するときは、問題を再現するための手順と詳しい説明を記入してください。',
 '화면 설정을 변경한 다음 응용 프로그램을 다시 시작하면 새로운 설정이 적용됩니다.',
 '오류를 보고할 때는 문제를 재현하는 단계와 자세한 설명을 함께 작성해 주세요.',
 'Чтобы применить новые настройки экрана, перезапустите приложение после сохранения изменений.',
 'При отправке сообщения об ошибке опишите проблему и укажите действия для её воспроизведения.'
]
def html(content, badge='Public'):
    return f'''<!doctype html><meta charset="utf-8">
    <meta name="octolytics-dimension-repository_public" content="true">
    <meta name="octolytics-dimension-repository_nwo" content="microsoft/vscode">
    <div id="repository-container-header"><span class="Label">{badge}</span></div>
    <nav><button onclick="window.clicked=true">Issues</button></nav>
    <main><article>{content}</article></main>
    <script>window.start=performance.now();window.ui=null;window.cold=null;
    new MutationObserver(()=>{{
      if(!ui && document.querySelector('nav button').textContent==='议题')ui=performance.now()-start;
      if(!cold && [...document.querySelectorAll('.sample')].every(e=>/[\\u4e00-\\u9fa5]/.test(e.innerText)&&!e.innerText.includes('�')))cold=performance.now()-start
    }}).observe(document.body,{{subtree:true,characterData:true}})</script>'''
def fixture(content, badge='Public', url=base):
    page.unroute('https://github.com/**')
    page.route('https://github.com/**',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=html(content,badge)))
    go(url)
def panel():
    page.click('#badge')
    page.click('#panel summary')
def fixtures():
    fixture('<p id="sel">'+samples[0]+'</p>', 'Private')
    pause(10500)
    stats('private')
    for action in ['no','escape','yes']:
        page.locator('#sel').click(click_count=3)
        page.click('#go')
        page.locator('dialog').wait_for()
        if action=='escape': page.keyboard.press('Escape')
        else: page.click('#'+action)
        pause(11000 if action=='yes' else 300)
        stats(action,copy=page.locator('#copy').is_visible())
    def body(i):
        return ''.join(f'<p><a href="#sample" class="sample">{s} ({i})</a></p>' for s in samples)+'''<pre>Protected code</pre><code>Protected code</code>
        <p id="ids">@username microsoft/vscode 123abcdef v1.2.3 https://github.com</p>'''
    for i in [1,2,3,4,5,5]:
        fixture(body(i))
        try: page.wait_for_function("()=>window.cold>0",timeout=17000)
        except Exception: pass
        pause(600)
        page.click('nav button')
        stats('sample'+str(i),**page.evaluate(r"""()=>({ui,cold,button:!!window.clicked,
          protected:[...document.querySelectorAll('pre,code')].every(e=>e.textContent==='Protected code')&&document.querySelector('#ids').innerText==='@username microsoft/vscode 123abcdef v1.2.3 https://github.com',
          link:[...document.querySelectorAll('.sample')].every(e=>e.getAttribute('href')==='#sample'),
          translated:[...document.querySelectorAll('.sample')].map(e=>/[\u4e00-\u9fa5]/.test(e.innerText)&&!e.innerText.includes('�'))})"""))
    panel()
    page.click('#restore')
    stats('restore',original=page.locator('.sample').first.inner_text()==samples[0]+' (5)')
    page.click('#restore')
    pause(600)
    stats('switch')
    for fault in ['offline','429']:
        page.select_option('#fault',fault)
        pause(16500 if fault=='offline' else 2200)
        stats(fault,original=page.locator('.sample').first.inner_text()==samples[0]+' (5)')
    pause(6000)
    stats('cooldown')

def mock():
    page.add_init_script("""
      window.unsafeWindow=window;window.calls=[];window.running=0;window.peak=0;window.fault=0;
      window.GM_getValue=()=>[];window.GM_setValue=()=>{};
      window.GM_xmlhttpRequest=o=>{
        const data=JSON.parse(o.data);
        peak=Math.max(peak,++running);
        calls.push({at:performance.now(),items:data.length,chars:data.join('').length,timeout:o.timeout});
        const f=fault;
        setTimeout(()=>{
          running--;
          if(f==='timeout')o.ontimeout();
          else o.onload({status:f||200,responseHeaders:'Retry-After: 90',
            responseText:JSON.stringify(data.map(()=>({translations:[{text:'中文测试译文'}]})))});
        },850)
      };
      document.addEventListener('DOMContentLoaded',()=>{"""+src+"""});
    """)
    content='<p style="margin:0;line-height:10px">A simple sentence</p>'*5
    content+=''.join(f'<div style="line-height:10px">More content {i}</div>' for i in range(45))
    content+='<div style="margin-top:2000px" id="lazy">This section is further down the page</div>'
    fixture(content)
    pause(1050)
    stats('progress',written=page.evaluate("document.querySelectorAll('article div').length-[...document.querySelectorAll('article div')].filter(e=>e.innerText.includes('More')||e.id==='lazy').length"))
    pause(2000)
    stats('batches',peak=page.evaluate('peak'),calls=page.evaluate('calls'),lazy=page.evaluate("document.querySelector('#lazy').innerText.startsWith('This')"))
    page.locator('#lazy').scroll_into_view_if_needed()
    pause(1800)
    stats('scroll',changed=page.evaluate("document.querySelector('#lazy').innerText.includes('中文')"))
    page.evaluate("""()=>{let d=document.createElement('p');d.innerText='abcdefghijklm '.repeat(740);d.id='long';document.querySelector('article').append(d);d.scrollIntoView()}""")
    pause(3200)
    stats('long',calls=page.evaluate('calls.slice(4)'))
    for case in ['Private','Internal','false','noBadge','noMeta','payload','wrongOwner','settings','pending']:
        fixture('<p>Another example for reading</p>',case if case in ('Private','Internal','noBadge') else 'Public')
        # Use a new document with the negative features already present at injection.
        if case not in ('Private','Internal','noBadge'):
            page.unroute('https://github.com/**')
            doc=html('<p>Negative fixture text</p>')
            if case=='false':doc=doc.replace('content="true"','content="false"')
            if case=='noMeta':doc=doc.replace('repository_public','missing')
            if case=='payload':doc+='<script type="application/json">{"isPrivate":true}</script>'
            page.route('https://github.com/**',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=doc))
            go({'settings':'https://github.com/settings/profile','wrongOwner':'https://github.com/another/repo/issues'}.get(case,base))
            if case=='pending':
                page.wait_for_function('()=>calls.length===1')
                stats('beforePending',gmCalls=page.evaluate('calls.length'))
                page.evaluate("history.pushState({},'', '/microsoft/vscode/issues')")
        pause(1200)
        stats(case,gmCalls=page.evaluate('calls.length'))
    page.evaluate("""()=>{document.querySelector('main').innerHTML='<article>New issue details</article>'}""")
    pause(1600)
    stats('readyAfterReplace')
    page.evaluate("""()=>{history.replaceState({},'', '/microsoft/vscode/releases');document.querySelector('main').innerHTML='<article>New release details</article>'}""")
    pause(1800)
    stats('replaceState')
    page.evaluate("""()=>{const p=document.createElement('p');p.innerText='A newly expanded comment';document.querySelector('article').append(p)}""")
    pause(2300)
    stats('async')
    for fault in [403,'timeout']:
        fixture('<article id="area"></article>')
        page.evaluate("""f=>{fault=f;document.querySelector('#area').innerHTML=Array.from({length:45},(_,i)=>'<div style="line-height:10px">Batch item '+i+'</div>').join('')}""",fault)
        pause(2600)
        stats(str(fault),gmCalls=page.evaluate('calls.length'),cooling=page.evaluate('('+get+')().cooldownUntil-Date.now()'))

def guards():
    page.add_init_script("""
      window.unsafeWindow=window;window.calls=0;window.saved=[];
      window.GM_getValue=()=>Array.from({length:3000},(_,i)=>['entry'+i,['缓存',Date.now()]]);
      window.GM_setValue=(k,v)=>{saved=v};
      window.GM_xmlhttpRequest=o=>{
        calls++;
        setTimeout(()=>o.onload({status:200,responseText:JSON.stringify(JSON.parse(o.data).map(
            ()=>({translations:[{text:'测试回填'}]})))}),800);
      };
      document.addEventListener('DOMContentLoaded',()=>{"""+src+"""});
    """)
    fixture('<p>Late header content here</p>', 'Waiting')
    pause(600)
    stats('missingBadge',gmCalls=page.evaluate('calls'))
    page.evaluate("""()=>{
      const b=document.querySelector('.Label');b.style.visibility='hidden';b.textContent='Public';
    }""")
    pause(750)
    stats('hiddenBadge',gmCalls=page.evaluate('calls'))
    page.evaluate("document.querySelector('.Label').style.visibility='visible'")
    pause(1800)
    stats('visibleBadge',gmCalls=page.evaluate('calls'))
    page.evaluate("document.querySelector('article p').firstChild.data='Late header content here'")
    pause(1200)
    stats('restoredBySite',gmCalls=page.evaluate('calls'),han=page.evaluate("/[一-龥]/.test(document.querySelector('article p').innerText)"))
    fixture('<p>Cache capacity check here</p><button style="position:fixed;bottom:18px;right:18px" id="action">Comment</button>')
    pause(2000)
    stats('capacity',**page.evaluate("""()=>{
      const a=document.querySelector('#action').getBoundingClientRect();
      const b=document.querySelector('#gpt-reader').shadowRoot.querySelector('#dock').getBoundingClientRect();
      return {size:saved.length,oldestGone:saved[0][0]==='entry1',
        hashed:saved.at(-1)[0].startsWith('zh-Hans:'),clear:a.top>=b.bottom||a.left>=b.right}}"""))
    # Seed the real hash of this fixture with a timestamp on each side of the TTL.
    key=page.evaluate("saved.at(-1)[0]")
    for age in (6,8):
        page.unroute('https://github.com/**')
        doc=html('<p>Cache capacity check here</p>')+f"""<script>
        window.GM_getValue=()=>[['{key}',['缓存命中',Date.now()-{age}*86400000]]]
        </script>"""
        page.route('https://github.com/**',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=doc))
        go(base)
        pause(1600)
        stats('days'+str(age),gmCalls=page.evaluate('calls'))
    fixture(''.join(f'<div style="line-height:10px">Queued sentence {i}</div>' for i in range(48)))
    page.wait_for_function('()=>window.calls===1')
    page.evaluate("""()=>{
      document.dispatchEvent(new CustomEvent('turbo:before-visit',{detail:{url:'/other/name/issues'}}));
      history.pushState({},'', '/other/name/issues');
      document.querySelector('main').innerHTML='<article><p>New confidential fixture</p></article>';
    }""")
    pause(1800)
    stats('crossOwnerStaleMeta',totalGM=page.evaluate('calls'),unchanged=page.evaluate("document.querySelector('article p').innerText.startsWith('New')"))
    page.evaluate("""()=>{
      document.querySelector('meta[name$="repository_nwo"]').content='other/name';
      document.querySelector('meta[name$="repository_public"]').content='false';
      document.querySelector('.Label').innerText='Private';
      document.dispatchEvent(new Event('turbo:load'));
    }""")
    pause(10500)
    stats('crossOwnerPrivate',totalGM=page.evaluate('calls'))
    fixture('<p>One more test here</p>')
    pause(1900)
    page.evaluate("""()=>{
      history.pushState({},'', '/microsoft/vscode/issues');
      document.querySelector('main').innerHTML='<article><p>Another test</p></article>';
    }""")
    pause(2200)
    stats('history',gmCalls=page.evaluate('calls'))
    page.evaluate("""()=>{history.back()}""")
    pause(500)
    stats('popstate',gmCalls=page.evaluate('calls'))
    page.evaluate("""()=>{document.querySelector('main').innerHTML='<article><p>Reading again</p></article>'}""")
    pause(2100)
    stats('popReady',gmCalls=page.evaluate('calls'))
    page.evaluate("""()=>{
      history.__proto__.pushState.call(history,{},'', '/microsoft/vscode/releases');
    }""")
    pause(650)
    stats('poll',gmCalls=page.evaluate('calls'))
    page.evaluate("""()=>{document.querySelector('main').innerHTML='<article><p>Release message</p></article>'}""")
    pause(2300)
    stats('pollReady',gmCalls=page.evaluate('calls'))

def controls():
    page.add_init_script("""
      window.unsafeWindow=window;window.calls=0;window.items=0;window.writes=0;
      window.GM_getValue=()=>[];window.GM_setValue=()=>{};
      window.GM_xmlhttpRequest=o=>{
        calls++;
        const data=JSON.parse(o.data);items+=data.length;
        setTimeout(()=>o.onload({status:200,responseText:JSON.stringify(data.map(
            ()=>({translations:[{text:'有效译文'}]})))}),250);
      };
      document.addEventListener('DOMContentLoaded',()=>{
      window.initial=document.querySelector('#fixed').innerHTML;
      new MutationObserver(rs=>{writes+=rs.length}).observe(document.querySelector('article'),{subtree:true,characterData:true});
      """+src+"""});
    """)
    fixture('''<div id="fixed"><pre>Preformatted text</pre><code>Source code</code>
      <p>简体中文正文</p><p>123</p><p>🙂</p><p>@handle</p><p>feature/branch</p>
      <p>abcdef012345</p><p>v2.7.5</p><p>https://github.com</p><p class="branch-name">main</p>
      <input value="Draft text"><textarea>Draft text</textarea><p contenteditable>Draft text</p>
      <div class="blob-code">Code viewer</div><div class="diff-table">Changed code</div></div>
      <p id="start">Visible sentence here</p>''')
    pause(2800)
    def record(label):
        stats(label,**page.evaluate("""()=>({calls,items,mutations:writes,protected:initial===document.querySelector('#fixed').innerHTML})"""))
    record('stable')
    page.click('#badge')
    page.click('#pause')
    page.evaluate("""()=>{const p=document.createElement('p');p.innerText='New paragraph after pause';document.querySelector('article').append(p)}""")
    pause(1100)
    record('paused')
    page.click('#pause')
    pause(2200)
    record('resume')
    page.click('#restore')
    pause(1200)
    record('original')
    page.click('#restore')
    pause(5600)
    record('again')

def cool():
    page.add_init_script("""
      window.unsafeWindow=window;window.times=[];
      window.GM_getValue=()=>[];window.GM_setValue=()=>{};
      window.GM_xmlhttpRequest=o=>{
        times.push(Date.now());
        if(times.length===1){o.onload({status:429});return}
        o.onload({status:200,responseText:JSON.stringify(JSON.parse(o.data).map(
            ()=>({translations:[{text:'已恢复翻译'}]})))});
      };
      document.addEventListener('DOMContentLoaded',()=>{"""+src+"""});
    """)
    fixture('<p>Cooldown verification sentence</p>')
    pause(1500)
    stats('trip',calls=page.evaluate('times.length'))
    page.evaluate("""()=>{const p=document.createElement('p');p.textContent='Additional reading material';document.querySelector('article').append(p)}""")
    pause(56500)
    stats('beforeEnd',calls=page.evaluate('times.length'))
    pause(5200)
    stats('recovered',calls=page.evaluate('times.length'),interval=page.evaluate('times[1]-times[0]'))

def audit():
    page.add_init_script(r"""
    window.m={repeat:0,ui:0,body:0};
    const seen=new WeakMap();
    window.sel=location.pathname.endsWith('/issues')?'main a[href*="/issues/"]':location.pathname.endsWith('/pulls')?'main a[href*="/pull/"]':'article p,.markdown-body p';
    document.addEventListener('DOMContentLoaded',()=>m.dom=performance.now());
    new MutationObserver(rs=>{
      for(const r of rs){
        const n=r.target,e=n.parentElement;
        if(!e||!/[一-龥]/.test(n.data)||n.data===r.oldValue)continue;
        if(seen.get(n)===r.oldValue)m.repeat++;
        seen.set(n,n.data);
        if(e.closest('nav,header,button,.UnderlineNav') && /代码|议题|登录|拉取请求|注册/.test(n.data)){
          m.ui++;if(m.dom)m.uiMs??=Math.round(performance.now()-m.dom)
        }
        if(e.closest(sel)&&/[a-z]{2}/i.test(r.oldValue)){
          m.body++;m.firstMs??=Math.round(performance.now()-(m.scroll||m.dom))
        }
      }
    }).observe(document,{characterData:true,characterDataOldValue:true,subtree:true});
    """)
    for path in sys.argv[2:] or ['home']:
        if path.isdigit():
            page.set_viewport_size(dict(width=int(path),height=760))
            path='home'
        url=base if path=='home' else 'https://github.com/'+path[1:] if path.startswith('@') else base+'/'+path
        code=go(url)
        pause(1800)
        assert urlsplit(page.url).path==urlsplit(url).path
        stats('initial',url=url,http=code,**page.evaluate("""()=>({
          width:innerWidth,meta:document.querySelector('meta[name$="repository_public"]')?.content,
          nwo:document.querySelector('meta[name$="repository_nwo"]')?.content===location.pathname.split('/').slice(1,3).join('/'),
          sameIgnoringCase:document.querySelector('meta[name$="repository_nwo"]')?.content.toLowerCase()===location.pathname.split('/').slice(1,3).join('/').toLowerCase(),
          badges:[...document.querySelectorAll('span')].filter(e=>e.textContent.trim()==='Public').map(e=>[e.className,!!e.closest('#repository-container-header,header,.pagehead,[data-testid="repository-header"]'),e.checkVisibility()]),
          para:document.querySelectorAll(sel).length,skip:document.querySelector('article p')?.closest('[translate=no],.notranslate')?.tagName
        })"""))
        page.evaluate("""path=>{
          if(path==='home'||path.startsWith('@')){
            m.scroll=performance.now();
            [...document.querySelectorAll(sel)].find(e=>e.innerText.length>50)?.scrollIntoView({block:'center',behavior:'instant'})
          }
        }""",path)
        pause(12500)
        stats('end',url=url,**page.evaluate(r"""()=>({
          ...m,elapsedMs:Math.round(performance.now()-(m.scroll||m.dom)),
          visibleHan:[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().bottom>0&&e.getBoundingClientRect().top<innerHeight&&/[一-龥]/.test(e.innerText)).length
        })"""))

with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(str(scratch/str(time.time_ns())),channel='msedge',headless=True,
      args=['--load-extension='+str(ext),'--disable-extensions-except='+str(ext),'--disk-cache-size=1','--lang=en-US'])
    try:
        if kind not in ('mock','guards','controls','cool'): install()
        page=c.new_page()
        page.set_default_timeout(6000)
        log(edge=page.evaluate("navigator.userAgent.split('Edg/').pop()"),tm=ext.name,kind=kind,date=time.strftime('%Y-%m-%dT%H:%M:%S%z'))
        if kind=='settings':
            go('https://github.com/settings')
            pause(10500)
            stats('settings',login=urlsplit(page.url).path=='/login')
        elif kind=='combined':
            audit()
            page=c.new_page()
            fixtures()
        elif kind=='audit': audit()
        elif kind=='live': live()
        elif kind=='bench': bench()
        elif kind=='fixture': fixtures()
        elif kind=='guards': guards()
        elif kind=='controls': controls()
        elif kind=='cool': cool()
        else: mock()
    finally: c.close()
