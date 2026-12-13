// ==UserScript==
// @name         GitHub Page Translator 中文阅读
// @version      2.0.0
// @match        https://github.com/*
// @noframes
// @run-at       document-end
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @connect      edge.microsoft.com
// @connect      127.0.0.1
// ==/UserScript==
(() => {
  'use strict';
  const endpoint = 'https://edge.microsoft.com/translate/translatetext?to=zh-Hans&isEnterpriseClient=false';
  const route = () => location.pathname + location.search;
  const all = selector => Array.from(document.querySelectorAll(selector));
  const main = () => document.querySelector('main');
  const grants = new Set();
  const scope = () => location.pathname.split('/').slice(0, 3).join('/');
  function publicPage() {
    const path = location.pathname;
    if (/^\/(?:settings|notifications|login|sessions|orgs|enterprises|gist[s]?|account|dashboard|users|organizations|new|inbox)(?:\/|$)/i.test(path)) return false;
    const [, owner, repo, sub] = path.split('/');
    if (/^(settings|security|invitations|new|edit|delete|actions|projects|codespaces)$/i.test(sub) ||
        /\/(?:issues|discussions)\/new(?:\/|$)/.test(path)) return false;
    const meta = key => all(`meta[name="octolytics-dimension-repository_${key}"]`).map(m => m.content);
    const flags = meta('public'), names = meta('nwo');
    // GitHub preserves URL casing but emits the canonical owner/repo in meta.
    // Only the dual-proof landing page may use ASCII case equivalence.
    const id = `${owner}/${repo}`;
    const home = /^\/[\w.-]+\/[\w.-]+\/?$/.test(path);
    if (flags.some(v => v !== 'true') || names.some(v => v !== id &&
        !(home && /^[\w.-]+\/[\w.-]+$/.test(v) && v.toLowerCase() === id.toLowerCase()))) return false;
    for (const s of all('script[type="application/json"],script[data-target*="embeddedData"],script[type="application/ld+json"]')) {
      const text = s.textContent;
      if (/"(?:is_?private|private|is_?internal|internal|repository_?private)"\s*:\s*"?true|"(?:public|is_?public|repository_?public)"\s*:\s*"?false|"(?:repository_?)?visibility"\s*:\s*"(?:private|internal)"/i.test(text)) return false;
    }
    let badge = false;
    for (const e of all('.Label,[class*="Label"],[class*="badge" i],[itemprop="name"] ~ span,#repository-container-header span,[data-testid*="visibility" i],[aria-label="Private" i],[aria-label="Internal" i]')) {
      const label = e.textContent.trim();
      if (/^(private|internal)$/i.test(label) || /^(private|internal)$/i.test(e.getAttribute('aria-label'))) return false;
      if (label === 'Public' && e.closest('#repository-container-header,header,.pagehead,[data-testid="repository-header"]') &&
          e.getClientRects().length && e.checkVisibility({visibilityProperty:true,opacityProperty:true})) badge = true;
    }
    if (/^\/(?:explore|topics(?:\/[\w-]+)?)\/?$/.test(path)) return !flags.length && !names.length;
    if (!flags.length || !/^[\w.-]+\/[\w.-]+$/.test(`${owner || ''}/${repo || ''}`)) return false;
    if (!sub && path.split('/').slice(3).some(Boolean)) return false;
    return sub ? names.length > 0 : badge;
  }

  const dict = new Map(Object.entries({
    'Code':'代码', Issues:'议题', 'Pull requests':'拉取请求', Discussions:'讨论', Actions:'操作',
    Projects:'项目', Wiki:'维基', Security:'安全', Insights:'洞察', Settings:'设置', Releases:'发布',
    'Sign in':'登录','Sign up':'注册', Dashboard:'仪表盘', Explore:'探索', Marketplace:'市场',
    'View all':'查看全部', Notifications:'通知', Organizations:'组织', Repositories:'仓库',
    'Your profile':'个人资料','Your repositories':'我的仓库','Sign out':'退出登录', Help:'帮助',
    Product:'产品', Platform:'平台', Solutions:'解决方案', Resources:'资源', Pricing:'定价',
    'Open Source':'开源', Enterprise:'企业', Search:'搜索', About:'简介', License:'许可证',
    Contributors:'贡献者', Languages:'语言', Packages:'包', Activity:'活动', Branches:'分支',
    Tags:'标签', Commits:'提交', 'Go to file':'转到文件', 'Add file':'添加文件', 'Latest':'最新',
    'New issue':'新建议题','New pull request':'新建拉取请求', Open:'开放', Closed:'已关闭',
    Merged:'已合并', Draft:'草稿', Labels:'标签', Milestones:'里程碑', Assignees:'负责人',
    Author:'作者', Sort:'排序', Filters:'筛选', Watch:'关注', Fork:'派生', Star:'收藏',
    Edit:'编辑', Comment:'评论', Close:'关闭', Merge:'合并', 'Submit review':'提交审查',
    Save:'保存', Cancel:'取消', Copy:'复制', More:'更多', Preview:'预览', Write:'撰写',
    'Files changed':'文件变更', Conversation:'对话', Checks:'检查', Assets:'附件', Compare:'比较'
  }));
  const skip = 'pre,code,kbd,samp,script,style,svg,textarea,input,select,template,[contenteditable],[translate=no],.notranslate,.blob-wrapper,.blob-code,.diff-table,.file-diff-split,.js-file,.react-code-view,.commit-ref,.branch-name,.user-mention,.author,.Link--secondary[data-hovercard-type=user],[data-hovercard-type=user],[data-hovercard-type=repository],[itemprop=name],[data-testid*="branch" i],[aria-label*="branch" i],a[href*="/tree/"],a[href*="/commit/"],a[href*="/blob/"],a[href*="/releases/tag/"],[data-testid*="diff" i],.Label';
  const bodySelector = '.markdown-body,.comment-body,.js-comment-body,.js-issue-title,.gh-header-title,.release-header,.repository-content .f4,[data-testid*="issue-title" i],[data-testid*="issue-row" i] h3,main h1,main h2,main h3,main article,main p,main a[href*="/issues/"],main a[href*="/pull/"],main a[href*="/discussions/"],main [data-testid="list-row"] h3,main [data-testid="issue-body"],.release-entry .body';
  const uiSelector = 'nav,header,button,summary,[role=menu],[role=tab],[role=button],.UnderlineNav,main a,main h2,main h3,.State,.Counter,footer';
  const technical = /https?:\/\/\S+|www\.\S+|[\w.+-]*@[\w.-]+|(?:[\w.-]+\/)+[\w.-]+|\b[0-9a-f]{7,40}\b|\bv?\d+(?:\.\d+)+(?:[-+][\w.-]+)?|`[^`]+`|#[0-9]+|\b[\w.-]+\.(?:js|ts|md|py|json|css|html|yml|txt)\b/gi;
  const valid = (out, src) => typeof out === 'string' && out !== src && /[\u4e00-\u9fa5]/.test(out) &&
    !/\ufffd|bad gateway|internal server error|too many requests|^error\b|请求失败|翻译失败/i.test(out);
  const cache = new Map(GM_getValue('zh-Hans-v1', []));
  let saveTimer;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 80);
  }
  function flush() {
    if (saveTimer) GM_setValue('zh-Hans-v1', [...cache]);
    saveTimer = null;
  }
  addEventListener('pagehide', flush);
  async function hash(src) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(src));
    return 'zh-Hans:' + btoa(String.fromCharCode(...new Uint8Array(bytes)));
  }
  function remember(key, value, stamp = Date.now()) {
    cache.delete(key);
    cache.set(key, [value, stamp]);
    while (cache.size > 3000) cache.delete(cache.keys().next().value);
    save();
  }

  let page, paused = false, original = false, mode = 'normal';
  let active = 0, lastStart = -Infinity, cooldown = 0, limit = 2, timeouts = 0, kick, wake;
  const written = new WeakMap();
  const touched = new Set();
  const ready = p => p === page && p.url === route() && !p.pending && p.root === main() && p.root?.isConnected;
  const allowed = p => ready(p) && p.open && !paused && !original;
  function counters() {
    const {outboundCount, blockedCount, lastOutboundAt} = page;
    return Object.freeze({outboundCount, blockedCount, lastOutboundAt});
  }
  function report() {
    render();
    console.info('[GPT-Translator] ' + JSON.stringify({...counters(), state:status(), pending:page.pending,
      writes:page.writes, hits:page.hits, coolingMs:Math.max(0, cooldown-Date.now()), limit}));
  }
  function trip(headers) {
    const retry = /^retry-after:\s*([^\r\n]+)/im.exec(headers || '')?.[1];
    const until = /^\d+$/.test(retry) ? Date.now() + Number(retry)*1000 : Date.parse(retry);
    cooldown = Math.max(cooldown, Date.now()+60000, until || 0);
    limit = 1;
    clearTimeout(wake);
    wake = setTimeout(() => {
      if (mode === 'normal' && allowed(page) && publicPage()) retryFailed();
    }, cooldown-Date.now()+10);
  }
  function sendTranslateRequest(p, jobs) {
    const manual = jobs[0].manual;
    const open = ready(p) && publicPage();
    if (!ready(p) || (manual ? !(open && p.open || grants.has(scope())) : !allowed(p) || !open) ||
        Date.now() < cooldown) {
      p.blockedCount++;
      report();
      return Promise.resolve({status:-1});
    }
    if (mode === '429') return Promise.resolve({status:429});
    return new Promise(resolve => {
      const offline = mode === 'offline';
      try {
        GM_xmlhttpRequest({
          method:'POST', url:offline ? 'http://127.0.0.1:59999/' : endpoint, anonymous:true,
          headers:{'Content-Type':'application/json'}, timeout:15000,
          data:JSON.stringify(offline ? ['test'] : jobs.map(j => j.src)),
          onload:r => resolve(offline ? {status:0} : r), onerror:() => resolve({status:0}),
          onabort:() => resolve({status:0}), ontimeout:() => resolve({status:0, timedOut:true})
        });
        p.outboundCount++;
        p.lastOutboundAt = Date.now();
        report();
      } catch { resolve({status:0}); }
    });
  }
  function schedule(ms = 0) {
    clearTimeout(kick);
    kick = setTimeout(pump, ms);
  }
  async function pump() {
    const p = page;
    if (!p.queue.length || active >= limit || !ready(p)) return;
    const wait = 500 - (performance.now()-lastStart);
    if (wait > 0) return schedule(Math.ceil(wait));
    const jobs = [];
    let size = 0;
    const manual = p.queue[0].manual;
    while (p.queue.length && jobs.length < 20) {
      const j = p.queue[0];
      if (j.manual !== manual || size+j.src.length > 5000) break;
      p.queue.shift();
      if (!manual && (!allowed(p) || !j.nodes.some(n => n.isConnected && n.data === p.seen.get(n) &&
          !n.parentElement.closest(skip)))) {
        p.jobs.delete(j.src);
        j.finish(null);
        continue;
      }
      size += j.src.length;
      jobs.push(j);
    }
    if (!jobs.length) return render();
    active++;
    p.running++;
    const request = sendTranslateRequest(p, jobs);
    lastStart = performance.now();
    schedule();
    const r = await request;
    active--;
    p.running--;
    timeouts = r.timedOut ? timeouts+1 : 0;
    if (r.status === 403 || r.status === 429 || timeouts >= 2) trip(r.responseHeaders);
    else if (r.status === 200 && Date.now() >= cooldown) limit = 2;
    if (ready(p)) {
      p.lastStatus = r.status;
      let data;
      if (r.status === 200 && Date.now() >= cooldown) {
        try { data = JSON.parse(r.responseText); } catch {}
      }
      const ok = Array.isArray(data) && data.length === jobs.length && (manual || allowed(p) && publicPage());
      jobs.forEach((j, i) => {
        const value = ok && data[i]?.translations?.[0]?.text;
        if (valid(value, j.src)) {
          if (!manual) remember(j.key, value);
          j.finish(value);
        } else {
          // A technical name can be returned unchanged in an otherwise good batch.
          // Keep that name verbatim; never write unvalidated output.
          if (!ok || !value || value !== j.src || manual ||
              !data.some((d,k) => valid(d?.translations?.[0]?.text,jobs[k].src))) p.failed = true;
          p.kept++;
          j.finish(null);
        }
      });
      if (Date.now() < cooldown) p.queue.splice(0).forEach(j => j.finish(null));
      report();
    }
    schedule();
  }
  function translate(p, src, node) {
    let job = p.jobs.get(src);
    if (job) {
      job.nodes.push(node);
      return job.result;
    }
    job = {src, nodes:[node], manual:false};
    p.jobs.set(src, job);
    job.result = new Promise(resolve => { job.finish = resolve; });
    hash(src).then(key => {
      if (!allowed(p)) return job.finish(null);
      job.key = key;
      const hit = cache.get(key);
      if (mode === 'normal' && hit && Date.now()-hit[1] < 7*86400000 && valid(hit[0], src)) {
        remember(key, ...hit);
        p.hits++;
        return job.finish(hit[0]);
      }
      if (Date.now() < cooldown) {
        p.failed = true;
        return job.finish(null);
      }
      p.queue.push(job);
      if (p.queue.length === 1) schedule(25);
      render();
    });
    return job.result;
  }
  function write(n, src, value) {
    if (n.data !== src || !n.isConnected || n.parentElement.closest(skip)) return;
    written.set(n, {src,value});
    touched.add(n);
    n.data = value;
    page.writes++;
  }
  function restore() {
    for (const n of touched) {
      const record = written.get(n);
      if (n.data === record.value) n.data = record.src;
    }
    touched.clear();
  }
  function segments(text) {
    const parts = [];
    let pos = 0;
    function prose(s) {
      for (let i=0; i<s.length;) {
        let end = Math.min(i+5000,s.length);
        if (/[\uD800-\uDBFF]/.test(s[end-1]) && end<s.length) end--;
        const raw = s.slice(i,end), src = raw.trim();
        const foreign = /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/.test(src) ||
          (/[a-z]{2}/i.test(src) && !/[\u4e00-\u9fff]/.test(src));
        parts.push({raw,src:foreign ? src : ''});
        i=end;
      }
    }
    for (const m of text.matchAll(technical)) {
      prose(text.slice(pos,m.index));
      parts.push({raw:m[0]});
      pos=m.index+m[0].length;
    }
    prose(text.slice(pos));
    return parts;
  }
  const io = new IntersectionObserver(entries => {
    const p = page;
    if (!allowed(p) || !publicPage()) return;
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      io.unobserve(target);
      const group = p.groups.get(target) || [];
      p.groups.delete(target);
      for (const n of group) {
        if (!n.isConnected || n.parentElement !== target || target.closest(skip) ||
            getComputedStyle(target).visibility !== 'visible') continue;
        const src = n.data, parts = segments(src);
        if (!parts.some(x => x.src)) continue;
        Promise.all(parts.map(x => x.src ? translate(p,x.src,n) : null)).then(values => {
          if (!allowed(p) || !values.some(Boolean)) return;
          write(n, src, parts.map((x,i) => values[i] ? x.raw.replace(x.src,()=>values[i]) : x.raw).join(''));
          render();
        });
      }
    }
  }, {rootMargin:'0px'});
  function scan(root) {
    const p = page;
    if (!allowed(p) || !root?.isConnected) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode:n => n.nodeType === 1 ? (n.matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT
    });
    let n;
    while ((n = walker.nextNode())) {
      const e = n.parentElement, src = n.data, text = src.trim();
      if (!text || written.get(n)?.value === src || p.seen.get(n) === src || e.closest(skip)) continue;
      p.seen.set(n,src);
      if (dict.has(text) && e.closest(uiSelector) && !e.closest('.markdown-body,.comment-body')) {
        write(n,src,src.replace(text,dict.get(text)));
      } else if (e.closest(bodySelector) && !/\/(?:blob|commit|compare)\/|\/pull\/\d+\/files/.test(location.pathname)) {
        if (!p.groups.has(e)) {
          p.groups.set(e, new Set());
          io.observe(e);
        }
        p.groups.get(e).add(n);
      }
    }
  }

  // Keep a reference to the last settled main across history events, including
  // renders which happen before the URL changes.
  let baseline, targetURL, debounce, deadline;
  const dirty = new Set();
  function reset(pending, fresh = true) {
    io.disconnect();
    dirty.clear();
    clearTimeout(debounce);
    clearTimeout(deadline);
    deadline = null;
    hidePopup();
    page = {url:route(),pending,open:false,root:main(),queue:[],jobs:new Map(),seen:new WeakMap(),lastStatus:null,kept:0,
      groups:new WeakMap(),running:0,failed:false,writes:0,hits:0,
      ...(fresh ? {outboundCount:0,blockedCount:0,lastOutboundAt:null} : counters())};
    report();
  }
  function begin(target = route()) {
    targetURL = target;
    reset(true);
    settleLater();
  }
  function checkURL() {
    if (route() !== page.url) begin();
  }
  function settleLater() {
    clearTimeout(debounce);
    debounce = setTimeout(settle, 270);
    // Live counters and animations must not postpone a late header indefinitely.
    deadline ??= setTimeout(settle, 400);
  }
  function settle() {
    clearTimeout(debounce);
    clearTimeout(deadline);
    deadline = null;
    checkURL();
    const root = main();
    if (!host.isConnected) document.documentElement.append(host);
    if (targetURL && targetURL !== route()) return;
    if (!root || !root.querySelector(':not(script,style,template)') || root.matches('[aria-busy=true]') ||
        document.documentElement.hasAttribute('data-turbo-preview')) return;
    if (page.pending && baseline && root === baseline.root && baseline.anchors.length &&
        baseline.anchors.every(n => root.contains(n))) return;
    const open = publicPage();
    if (open && !root.innerText.trim()) return;
    const full = page.pending || root !== page.root || page.open !== open;
    if (full) {
      if (!page.pending) reset(false,false);
      page.pending = false;
      page.root = root;
      page.open = open;
      targetURL = null;
      for (const n of touched) if (!n.isConnected) touched.delete(n);
    }
    baseline = {root,anchors:[...root.querySelectorAll('h1,article,.markdown-body,[data-testid="list-row"],h2')].slice(0,12)};
    if (!baseline.anchors.length) baseline.anchors = [...root.children];
    if (allowed(page)) {
      if (full) scan(document.body);
      else for (const el of dirty) scan(el);
    }
    dirty.clear();
    if (full) report();
    avoid();
  }
  function retryFailed() {
    if (!ready(page)) return;
    reset(false,false);
    page.open = publicPage();
    if (allowed(page)) scan(document.body);
    report();
  }
  function listen() {
    for (const event of ['turbo:before-visit','turbo:visit','turbo:before-render','turbo:load','turbo:frame-load']) {
      document.addEventListener(event, e => {
        if (event === 'turbo:before-visit' || event === 'turbo:visit') {
          const url = new URL(e.detail?.url || location.href, location.href);
          begin(url.pathname+url.search);
        } else if (event === 'turbo:before-render' && !page.pending) begin();
        else { checkURL(); settleLater(); }
      }, true);
    }
    for (const key of ['pushState','replaceState']) {
      try {
        const history = unsafeWindow.history, fn = history[key];
        history[key] = function(...args) {
          const result = fn.apply(this,args);
          checkURL();
          return result;
        };
      } catch { /* URL poll remains available in isolated worlds */ }
    }
    addEventListener('popstate',checkURL,true);
    addEventListener('load',settleLater);
    addEventListener('resize',settleLater);
    setInterval(checkURL,300);
    new MutationObserver(records => {
      checkURL();
      let update = false;
      for (const r of records) {
        if (r.target === host || (r.type === 'characterData' && written.get(r.target)?.value === r.target.data)) continue;
        update = true;
        if (r.type === 'characterData') {
          // React may restore the original text on the very same node.
          // Reuse the resolved job; our own writes were excluded above.
          page.seen.delete(r.target);
          dirty.add(r.target.parentElement);
        }
        else if (r.type === 'attributes') {
          if (r.attributeName !== 'class') dirty.add(r.target);
        } else for (const n of r.addedNodes) dirty.add(n.nodeType === 1 ? n : n.parentElement);
      }
      if (update) settleLater();
    }).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['content','hidden','open','aria-busy','aria-label','data-turbo-preview','class','style']});
  }

  const host = document.createElement('div');
  host.id = 'gpt-reader';
  const shadow = host.attachShadow({mode:'open'});
  shadow.innerHTML = `
    <style>
      :host{all:initial;color-scheme:light dark;font:14px/1.5 system-ui,sans-serif}
      [hidden]{display:none!important}
      section,dialog{position:fixed;z-index:2147483646;border:1px solid #8995a580;
        background:Canvas;color:CanvasText;border-radius:14px;box-shadow:0 4px 24px #0002;
        padding:12px;max-width:min(340px,88vw);max-height:70vh;overflow:auto}
      #dock{right:16px;bottom:16px;padding:3px}
      #panel{padding:9px}
      button,select{font:inherit;cursor:pointer;border-radius:9px;border:1px solid #8995a580;
        background:Canvas;color:CanvasText;padding:5px 9px;margin:2px}
      select{max-width:270px}button:hover{background:#6784a92b}
      #badge,#yes{background:#09693d;color:white;border:0}
      #badge[data-state=error-degraded]{background:#993c10}
      #badge[data-state=private-guarded]{background:#49576b}
      pre,#result{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}
      #result{max-height:38vh;overflow:auto;user-select:text}
      summary{cursor:pointer;margin:7px}dialog::backdrop{background:#0006}
    </style>
    <section id="dock">
      <div id="panel" hidden>
        <button id="pause"></button><button id="restore"></button>
        <details><summary>调试与计数</summary>
          <pre id="counts"></pre>
          <label>故障模拟模式<br><select id="fault">
            <option value="normal">正常</option>
            <option value="offline">指向不可达 127.0.0.1:59999 模拟断网超时</option>
            <option value="429">注入模拟 HTTP 429 限流</option>
          </select></label>
          <p>自定义端点：预留（未启用）</p>
        </details>
      </div>
      <button id="badge"></button>
    </section>
    <section hidden id="pop"><div id="result"></div>
      <button id="go">翻译选文</button><button id="copy">复制</button><button id="close">关闭</button>
    </section>
    <dialog><strong>非公开内容外发风险提示</strong>
      <p>「当前页面可能包含非公开或私有仓库内容，所选文本将发送至第三方公共翻译接口。是否确认本次在该页面启用手动划词翻译？」</p>
      <button id="no" autofocus>取消 / 不发送</button><button id="yes">确认发送</button>
    </dialog>`;
  document.documentElement.append(host);
  const $ = id => shadow.getElementById(id);
  const dialog = shadow.querySelector('dialog');
  const labels = {translating:'翻译中',translated:'已译',restored:'已还原 / 已暂停',
    'private-guarded':'非公开页 · 默认关闭','error-degraded':'接口异常或限流 · 已保留原文'};
  function status() {
    if (page.pending || !page.open) return 'private-guarded';
    if (paused || original) return 'restored';
    if (page.failed || cooldown > Date.now()) return 'error-degraded';
    return page.queue.length || page.running ? 'translating' : 'translated';
  }
  function render() {
    const state = status();
    $('badge').dataset.state = state;
    $('badge').textContent = '译 · ' + (page.pending ? '等待页面' : labels[state]);
    $('pause').textContent = paused ? '开启自动翻译' : '暂停自动翻译';
    $('pause').disabled = !page.open;
    $('restore').textContent = original ? '切换译文' : '还原原文';
    $('counts').textContent = JSON.stringify({...counters(),state,pending:page.pending,
      writes:page.writes,hits:page.hits,lastStatus:page.lastStatus,kept:page.kept,limit,cooldownUntil:cooldown},null,2);
    requestAvoid();
  }
  let frame;
  function requestAvoid() {
    if (!frame) frame = requestAnimationFrame(avoid);
  }
  function avoid() {
    frame = 0;
    const dock = $('dock');
    dock.style.bottom = '16px';
    dock.style.right = '16px';
    const boxes = all('header,nav,button,[role=button],summary,input[type=submit],.UnderlineNav,[role=tablist],input[type=search]')
      .map(e => e.getBoundingClientRect()).filter(r => r.width && r.bottom > 0 && r.top < innerHeight);
    const {width,height} = dock.getBoundingClientRect();
    for (let right=16; right+width<=innerWidth; right+=width+6) {
      let bottom=16;
      while (bottom+height<=innerHeight) {
        const hit = boxes.find(r => r.left < innerWidth-right && r.right > innerWidth-right-width &&
          r.top < innerHeight-bottom && r.bottom > innerHeight-bottom-height);
        if (!hit) {
          dock.style.bottom = bottom+'px';
          dock.style.right = right+'px';
          return;
        }
        bottom = innerHeight-hit.top+6;
      }
    }
  }
  addEventListener('scroll',requestAvoid,{passive:true});
  addEventListener('resize',requestAvoid);
  new ResizeObserver(requestAvoid).observe($('dock'));
  $('badge').onclick = () => { $('panel').hidden = !$('panel').hidden; requestAvoid(); };
  $('pause').onclick = () => {
    paused = !paused;
    if (!paused) original = false;
    retryFailed();
  };
  $('restore').onclick = () => {
    original = !original;
    if (original) restore();
    else paused = false;
    retryFailed();
  };
  $('fault').onchange = e => {
    mode = e.target.value;
    restore();
    retryFailed();
  };
  let selection;
  function hidePopup() {
    selection = null;
    dialog.close();
    $('pop').hidden = true;
    $('result').textContent = '';
  }
  function offer(e) {
    if (!e.isTrusted || e.composedPath().includes(host)) return;
    hidePopup();
    const sel = getSelection();
    if (!ready(page) || !sel.rangeCount || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const el = range.commonAncestorContainer;
    if ((el.nodeType === 1 ? el : el.parentElement).closest(skip) ||
        range.cloneContents().querySelector(skip)) return;
    const src = sel.toString().trim();
    if (!src || src.length > 5000) return;
    selection = {src,p:page};
    const rect = range.getBoundingClientRect();
    $('pop').style.left = Math.max(4,Math.min(rect.left,innerWidth-370))+'px';
    $('pop').style.top = Math.max(4,Math.min(rect.bottom+6,innerHeight*0.4))+'px';
    $('go').hidden = $('pop').hidden = false;
    $('copy').hidden = true;
  }
  document.addEventListener('mouseup',offer);
  document.addEventListener('keyup',e => {
    if (e.key === 'Escape') hidePopup();
    else if (e.shiftKey) offer(e);
  });
  function manual() {
    const s = selection;
    if (!s || !ready(s.p)) return hidePopup();
    $('go').hidden = true;
    $('result').textContent = '翻译中…';
    s.p.queue.unshift({manual:true,src:s.src,finish(value) {
      if (s !== selection) return;
      $('result').textContent = value || '暂时无法翻译，已保留原文';
      $('copy').hidden = !value;
    }});
    schedule();
  }
  $('go').onclick = e => {
    if (!e.isTrusted || !selection || !ready(selection.p)) return;
    if (!(page.open && publicPage()) && !grants.has(scope())) dialog.showModal();
    else manual();
  };
  $('yes').onclick = e => {
    if (!e.isTrusted || !dialog.open || !selection || !ready(selection.p)) return;
    grants.add(scope());
    dialog.close();
    manual();
  };
  dialog.oncancel = $('no').onclick = $('close').onclick = hidePopup;
  $('copy').onclick = () => navigator.clipboard.writeText($('result').textContent);
  reset(true);
  listen();
  settle();
})();
