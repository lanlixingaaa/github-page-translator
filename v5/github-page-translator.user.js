// ==UserScript==
// @name         GitHub Page Translator 中文阅读
// @version      5.0.0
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
  const main = () => document.querySelector('main,[role=main]') || document.body;
  const grants = new Set();
  const scope = () => location.pathname.split('/').slice(0, 3).join('/');
  function visible(e) {
    return e?.isConnected && e.getClientRects().length > 0 &&
      !e.closest('[hidden],[aria-hidden=true i],[inert],dialog:not([open])') &&
      e.checkVisibility({visibilityProperty:true,opacityProperty:true}) &&
      getComputedStyle(e).visibility === 'visible' && parseFloat(getComputedStyle(e).opacity)>0;
  }
  const legal = /^[\w.-]+\/[\w.-]+$/;
  const same = (v,id) => typeof v === 'string' && legal.test(v) && v.toLowerCase() === id.toLowerCase();
  function evidence(data,id) {
    let proof = false;
    const stack = [data];
    while (stack.length) {
      const obj = stack.pop();
      if (!obj || typeof obj !== 'object') continue;
      for (const [k,v] of Object.entries(obj)) {
        if (/^(?:is_?private|private|is_?internal|internal|repository_?private)$/i.test(k) && /^true$/i.test(v) ||
            /^(?:public|is_?public|repository_?public)$/i.test(k) && /^false$/i.test(v) ||
            /^(?:repository_?)?visibility$/i.test(k) && /^(private|internal)$/i.test(v)) return -1;
        if (v && typeof v === 'object') stack.push(v);
      }
      const owner = obj.ownerLogin ?? obj.owner?.login ?? obj.owner;
      const name = obj.name ?? obj.repoName;
      const ids = [obj.nameWithOwner,obj.nwo,obj.fullName,obj.full_name].filter(v=>typeof v==='string' && v.includes('/'));
      if (typeof owner === 'string' && typeof name === 'string') ids.push(`${owner}/${name}`);
      if (ids.length && ids.every(v=>same(v,id)) && (obj.isPrivate === false || obj.visibility === 'public')) proof = true;
    }
    return Number(proof);
  }
  // v5: account & management routes are never auto-translated (派单覆盖 spec §2.2.1/§2.4)。
  //    这些页面含邮箱、安全设置、token 名称等，翻译无用且扩大外发面。
  function blockedRoute() {
    let path;
    try { path = decodeURIComponent(location.pathname); } catch { return true; }
    if (/^\/(?:settings|notifications|login|sessions|account)(?:\/|$)/i.test(path)) return true;
    const sub = path.split('/')[3];
    if (sub && /^(?:settings|security)(?:\/|$)/i.test(sub)) return true;
    return false;
  }
  const headers = '#repository-container-header,header,.pagehead,[data-testid="repository-header"]';
  const badges = '.Label,[class*="Label"],[class*="badge" i],[itemprop="name"] ~ span,#repository-container-header span,[data-testid*="visibility" i],[aria-label="Private" i],[aria-label="Internal" i],[aria-label="Public" i]';
  function allowPersistentCache() {
    let path;
    try { path = decodeURIComponent(location.pathname); } catch { return false; }
    if (/%2f|%5c/i.test(location.pathname) || path.includes('//')) return false;
    if (/^\/(?:settings|notifications|login|sessions|orgs|enterprises|gist[s]?|account|dashboard|users|organizations|new|inbox)(?:\/|$)/i.test(path)) return false;
    const [, owner, repo, sub] = path.split('/');
    if (/^(settings|security|invitations|new|edit|delete|actions|projects|codespaces)$/i.test(sub) ||
        /\/(?:issues|discussions)\/new(?:\/|$)/i.test(path)) return false;
    const meta = key => all(`meta[name="octolytics-dimension-repository_${key}"]`).map(m => m.content);
    const flags = meta('public'), names = meta('nwo');
    const id = `${owner || ''}/${repo || ''}`;
    if (flags.some(v => v !== 'true') || names.some(v => !same(v,id))) return false;
    let proof = false;
    for (const s of all('script[type="application/json"],script[data-target*="embeddedData"],script[type="application/ld+json"]')) {
      if (!/private|internal|visibility|public|\\u/i.test(s.textContent)) continue;
      let data;
      try { data = JSON.parse(s.textContent); } catch { continue; }
      const result = evidence(data,id);
      if (result < 0) return false;
      if (result > 0) proof = true;
    }
    const candidates = all(badges);
    for (const e of candidates) {
      const labels = [e.textContent.trim(), e.ariaLabel?.trim()];
      if (labels.some(v=>/^(private|internal)$/i.test(v))) return false;
    }
    if (/^\/(?:explore|trending|sponsors|topics(?:\/[\w-]+)?)\/?$/.test(path)) return !flags.length && !names.length;
    if (!legal.test(id)) return false;
    // All negative signals have priority. Both home and deep links use the same proof.
    if (flags.length) return names.length > 0;
    if (proof) return true;
    return candidates.some(e => {
      if (e.textContent.trim() !== 'Public' && e.ariaLabel?.trim() !== 'Public') return false;
      const h = e.closest(headers);
      return !!h && visible(e) &&
        [...h.querySelectorAll('h1 a[href],strong a[href],[itemprop=name] a[href],a[itemprop=name],:scope > a[href],[aria-label*="breadcrumb" i] a[href]')].some(a=>a.origin===location.origin &&
          same(a.pathname.slice(1).replace(/\/$/,''),id) && visible(a));
    });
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
    'Files changed':'文件变更', Conversation:'对话', Checks:'检查', Assets:'附件', Compare:'比较',
    'Skip to content':'跳到正文','Navigation Menu':'导航菜单','Toggle navigation':'切换导航',
    'Search or jump to…':'搜索或跳转…','Search or jump to...':'搜索或跳转…','Search code, repositories, users, issues, pull requests...':'搜索代码、仓库、用户、议题、拉取请求…',
    Features:'功能', 'GitHub Copilot':'GitHub Copilot 编程助手', 'Customer stories':'客户案例',
    Documentation:'文档', Blog:'博客', Changelog:'更新日志', Community:'社区', Support:'支持',
    'View all features':'查看所有功能','By company size':'按公司规模','By use case':'按使用场景',
    'By industry':'按行业','By topic':'按主题','By type':'按类型', 'Startups':'初创企业',
    Topics:'主题',Trending:'趋势',Collections:'精选集',Sponsors:'赞助者', Sponsor:'赞助',
    'Your organizations':'我的组织','Your projects':'我的项目','Your stars':'我的收藏',
    'Create new':'新建','New repository':'新建仓库','Import repository':'导入仓库',
    'New organization':'新建组织','New project':'新建项目', Profile:'个人资料',Overview:'概览',
    'Code of conduct':'行为准则','Security policy':'安全策略',Contributing:'参与贡献',
    'Report repository':'举报仓库', 'No releases published':'暂无发布版本','No packages published':'暂无软件包',
    'Report abuse':'举报滥用',Stars:'收藏',Watchers:'关注者',Forks:'派生仓库',Other:'其他',
    stars:'次收藏',watching:'人关注',forks:'个派生仓库',History:'历史',Raw:'原始内容',Blame:'追溯',
    Files:'文件','File tree':'文件树',Name:'名称','Last commit message':'最近提交说明',
    'Last commit date':'最近提交日期','Latest commit':'最近提交','Folders and files':'文件夹与文件',
    'View all files':'查看全部文件','View all branches':'查看所有分支','Find a branch or tag':'查找分支或标签',
    'Switch branches/tags':'切换分支或标签',Default:'默认',Download:'下载','Download ZIP':'下载 ZIP',
    'Local':'本地',Clone:'克隆',Filter:'筛选','Filter by':'筛选条件','Sort by':'排序方式',
    Newest:'最新',Oldest:'最早','Most commented':'评论最多','Least commented':'评论最少',
    'Recently updated':'最近更新','Least recently updated':'最久未更新',Updated:'已更新',
    Type:'类型',Label:'标签',Project:'项目',Milestone:'里程碑',Assignee:'负责人',
    Development:'开发',Participants:'参与者',Reviewers:'审查者', 'No one assigned':'暂无负责人',
    'No milestone':'暂无里程碑','None yet':'暂无','No projects':'暂无项目',None:'无',
    'Review changes':'审查更改','Add a comment':'添加评论','Leave a comment':'发表评论',
    'Load more':'加载更多','Show more':'显示更多', 'Hide':'隐藏',Next:'下一页',Previous:'上一页',
    'Footer navigation':'页脚导航',Footer:'页脚', Terms:'条款',Privacy:'隐私', Status:'状态',
    Docs:'文档',Contact:'联系', 'Manage cookies':'管理 Cookie','Do not share my personal information':'请勿分享我的个人信息'
  }));
  const review = '.markdown-body,.comment-body,.js-comment-body,[data-testid="comment-body"]';
  const core = review+',.js-issue-title,.gh-header-title,[data-testid*="issue-title" i],[data-testid="issue-listitem-title-link"],main h1,main h3 a[href*="/issues/"],[data-testid="issue-body"]';
  const skip = [
    'pre,code,kbd,samp,script,style,svg,textarea,input,select,template,[contenteditable],[translate=no],.notranslate,#gpt-reader',
    '.blob-code,.blob-num,.react-code-lines,.react-code-text,.react-file-line,.react-line-numbers,.terminal,.console-output,.monaco-editor,.cm-editor',
    '[data-testid="code-lines-container"],[data-testid="read-only-cursor-text-area"],[data-line-number]',
    '.commit-ref,.branch-name,.user-mention,.author,[data-hovercard-type=user],[data-hovercard-type=repository],[itemprop=name]',
    '[data-testid*="branch" i]:not([role=dialog]),[data-testid*="ref" i]:not([role=dialog]),[aria-label*="branch" i]:not([role=dialog],dialog),#branch-select-menu',
    '[role=dialog][aria-label*="branch" i] [role=option],[role=dialog][aria-label*="branch" i] [role=menuitemradio]',
    'a[href*="/tree/"],a[href*="/commit/"],a[href*="/releases/tag/"],[role=rowheader],.react-directory-filename-column,.js-navigation-open',
    '[data-testid="comment-subject-author"],[data-testid="breadcrumbs-filename"],[data-testid="file-name"]'
  ].join(',');
  const technical = /https?:\/\/\S+|www\.\S+|[\w.+-]*@[\w.-]+|(?:[\w.-]+[\\/])+[\w.-]+|\b[0-9a-f]{7,40}\b|\bv?\d+(?:\.\d+)+(?:[-+][\w.-]+)?|`[^`]+`|#[0-9]+|\b[\w.-]+\.(?:[cm]?[jt]sx?|md|markdown|py|json|css|html|ya?ml|txt|sh|go|rs|java|toml|xml|png|svg|zip)\b/gi;
  const valid = (out, src) => typeof out === 'string' && out !== src && /[\u4e00-\u9fa5]/.test(out) &&
    !/\ufffd|bad gateway|internal server error|too many requests|^error\b|请求失败|翻译失败/i.test(out);
  const cache = new Map(GM_getValue('zh-Hans-v1', []));
  // v5: memory-only cache for non-public / uncertain pages. Never persisted.
  const memCache = new Map();
  function memRemember(key, value, stamp = Date.now()) {
    memCache.delete(key);
    memCache.set(key, [value, stamp]);
    while (memCache.size > 6000) memCache.delete(memCache.keys().next().value);
  }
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
    while (cache.size > 6000) cache.delete(cache.keys().next().value);
    save();
  }

  let page, paused = false, original = false, mode = 'normal';
  let active = 0, lastStart = -Infinity, cooldown = 0, limit = 2, timeouts = 0, kick, wake;
  const written = new WeakMap();
  const touched = new Set();
  const ready = p => p === page && p.url === route() && !p.pending && p.root === main() && p.root?.isConnected;
  const allowed = p => ready(p) && p.open && !paused && !original;
  function counters() {
    const {outboundCount, blockedCount, lastOutboundAt, cacheMode} = page;
    return Object.freeze({outboundCount, blockedCount, lastOutboundAt, cacheMode});
  }
  function report() {
    render();
    console.info('[GPT-Translator] ' + JSON.stringify({...counters(), state:status(), pending:page.pending,
      writes:page.writes, hits:page.hits, repeat:page.hits, coolingMs:Math.max(0, cooldown-Date.now()), limit}));
  }
  function trip(headers) {
    const retry = /^retry-after:\s*([^\r\n]+)/im.exec(headers || '')?.[1];
    const until = /^\d+$/.test(retry) ? Date.now() + Number(retry)*1000 : Date.parse(retry);
    cooldown = Math.max(cooldown, Date.now()+60000, until || 0);
    limit = 1;
    clearTimeout(wake);
    wake = setTimeout(() => {
      if (mode === 'normal' && allowed(page)) retryFailed();
    }, cooldown-Date.now()+10);
  }
  function sendTranslateRequest(p, jobs) {
    const manual = jobs[0].manual;
    const canSend = manual ? (p.open || grants.has(scope())) : allowed(p);
    if (!ready(p) || !canSend || Date.now() < cooldown) {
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
    for (const j of p.queue) {
      if (!j.manual) j.tier = Math.min(...j.nodes.map(n=>priority(p,n)));
    }
    p.queue.sort((a,b)=>a.tier-b.tier);
    const manual = p.queue[0].manual;
    while (p.queue.length && jobs.length < 35) {
      const j = p.queue[0];
      if (j.manual !== manual || size+j.src.length > 5000) break;
      p.queue.shift();
      if (!manual && (!allowed(p) || j.tier === Infinity)) {
        p.jobs.delete(j.src);
        j.finish(null);
        continue;
      }
      size += j.src.length;
      jobs.push(j);
    }
    if (!jobs.length) { if (p.queue.length) schedule(); return render(); }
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
      const ok = Array.isArray(data) && data.length === jobs.length && (manual || allowed(p));
      jobs.forEach((j, i) => {
        const value = ok && data[i]?.translations?.[0]?.text;
        if (valid(value, j.src)) {
          if (!manual && j.src.length <= 2000) {
            memRemember(j.key, value);
            if (p.cacheMode === 'persistent') remember(j.key, value);
          }
          j.finish(value);
        } else {
          // A technical name can be returned unchanged in an otherwise good batch.
          // Keep that name verbatim; never write unvalidated output.
          if (!ok || typeof value!=='string' || !value || value.includes('\ufffd') || manual) p.failed = true;
          else if (value===j.src && j.src.length<=2000 && !/\s/.test(value)) {
            memRemember(j.key, null);
            if (p.cacheMode === 'persistent') remember(j.key, null);
          }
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
    job = {src, nodes:[node], manual:false, tier:2};
    p.jobs.set(src, job);
    job.result = new Promise(resolve => { job.finish = resolve; });
    hash(src).then(key => {
      if (!allowed(p)) return job.finish(null);
      job.key = key;
      if (src.length <= 2000) {
        const mem = memCache.get(key);
        if (mem && Date.now()-mem[1] < 7*86400000 && (mem[0]===null || valid(mem[0], src))) {
          memCache.delete(key); memCache.set(key, mem);
          p.hits++;
          return job.finish(mem[0]);
        }
        if (p.cacheMode === 'persistent') {
          const hit = cache.get(key);
          if (mode === 'normal' && hit && Date.now()-hit[1] < 7*86400000 && (hit[0]===null || valid(hit[0], src))) {
            remember(key, ...hit);
            p.hits++;
            return job.finish(hit[0]);
          }
        }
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
  const element = n => n.nodeType === 1 ? n : n.parentElement;
  const read = n => n.nodeType === 1 ? n.getAttribute('placeholder') : n.data;
  function assign(n,value) {
    if (n.nodeType === 1) n.setAttribute('placeholder',value);
    else n.data = value;
  }
  function write(n, src, value) {
    if (read(n) !== src || !n.isConnected || excluded(n)) return;
    written.set(n, {src,value});
    touched.add(n);
    assign(n,value);
    page.writes++;
    if (!page.refresh) {
      page.refresh = requestAnimationFrame(()=>{page.refresh=0;render();});
    }
  }
  function restore() {
    for (const n of touched) {
      const record = written.get(n);
      if (read(n) === record.value) assign(n,record.src);
      written.delete(n);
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
  const diff = '.diff-table,.file-diff-split,[data-testid*="diff-line" i],[data-testid*="diff-code" i],[data-testid*="diff" i] tr,.diff-line';
  const command = /^(?:[$#>]\s|PS [^>]+>|(?:git|npm|pnpm|yarn|bun|curl|wget|pip3?|python3?|node|docker|sudo|cargo|go|cd|mkdir|echo|export|apt|brew|make|npx)\s+\S|(?:ERROR|WARN|INFO|DEBUG|TRACE)\b|\[\d\d:\d\d|\d{4}-\d\d-\d\d[T ]\d\d:)|^[\w.-]+\s*=\s*\S|(?:^|\n)\t\S/;
  function excluded(n) {
    const e = element(n);
    if (!e || (n.nodeType === 1 ? (e.matches(':focus,[type=password]') || e.parentElement?.closest(skip)) : e.closest(skip))) return true;
    // GitHub wraps whole diff tables (including inline reviews) in .highlight.
    if (e.closest(diff+',.highlight') && !e.closest(review)) return true;
    const text = read(n)?.trim();
    if (!text || /^(?:public|private|internal)$/i.test(text) || command.test(text)) return true;
    if (/^[\w.-]+(?:[\\/][\w.-]+)+$|^(?:[a-zA-Z0-9_-]+\.)+[a-zA-Z0-9_-]+$|^[\w.-]*[_][\w.-]+$/.test(text)) return true;
    if (e.closest('[role=treeitem]') && !e.closest('button')) return true;
    if (e.closest('a[href*="/blob/"]') &&
        e.closest('a')?.pathname?.endsWith('/'+encodeURIComponent(text))) return true;
    if (/\.txt$/i.test(location.pathname) && e.closest('.blob-wrapper,.react-code-view') &&
        !e.closest('button,nav,aside,.markdown-body') && (/^\s{2}|[={}\t]|^\[/.test(read(n)) ||
        !/(?:\p{L}+\s+){3}|[\u3040-\u30ff]{2,}/u.test(text))) return true;
    return false;
  }
  function priority(p,n) {
    const e = element(n);
    if (!n.isConnected || read(n) !== p.seen.get(n) || excluded(n) || !visible(e)) return Infinity;
    const r = e.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight+200 || r.right < 0 || r.left > innerWidth) return Infinity;
    if (r.bottom < 0 || r.top > innerHeight) return 3;
    return e.closest(core) ? 1 : 2;
  }
  function observe(p,n) {
    const e = element(n);
    if (!p.groups.has(e)) {
      p.groups.set(e,new Set());
      io.observe(e);
    }
    p.groups.get(e).add(n);
  }
  const io = new IntersectionObserver(entries => {
    const p = page;
    if (!allowed(p)) return;
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      io.unobserve(target);
      const group = p.groups.get(target) || [];
      p.groups.delete(target);
      for (const n of group) {
        if (element(n) !== target || priority(p,n) === Infinity) {
          p.seen.delete(n);
          continue;
        }
        const src = read(n), parts = segments(src);
        if (dict.has(src.trim())) {
          write(n,src,src.replace(src.trim(),dict.get(src.trim())));
          continue;
        }
        if (!parts.some(x => x.src)) continue;
        Promise.all(parts.map(x => x.src ? translate(p,x.src,n) : null)).then(values => {
          if (!allowed(p) || read(n)!==src || p.seen.get(n)!==src) return;
          if (parts.some(x=>x.src && !p.jobs.has(x.src))) {
            if (n.isConnected) observe(p,n);
            return;
          }
          if (!values.some(Boolean)) return;
          write(n, src, parts.map((x,i) => values[i] ? x.raw.replace(x.src,()=>values[i]) : x.raw).join(''));
        });
      }
    }
    render();
  }, {rootMargin:'200px 0px'});
  function collect(p,n) {
    const src = read(n);
    if (!src?.trim() || written.get(n)?.value === src || p.seen.get(n) === src || excluded(n)) return;
    if (!dict.has(src.trim()) && !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}]|[a-z]{2}/iu.test(src)) return;
    p.seen.set(n,src);
    if (dict.has(src.trim()) && visible(element(n))) {
      const r=element(n).getBoundingClientRect();
      if (r.bottom>=-200 && r.top<=innerHeight+200 && r.left<=innerWidth && r.right>=0) {
        p.local.push([n,src,src.replace(src.trim(),dict.get(src.trim()))]);
        return;
      }
    }
    observe(p,n);
  }
  function scan(root) {
    const p = page;
    if (!allowed(p) || !root?.isConnected) return;
    if (root.matches?.('input[placeholder],textarea[placeholder]')) {
      collect(p,root);
      p.local.splice(0).forEach(args=>write(...args));
      return;
    }
    if (root.closest?.(skip)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode:n => {
        if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
        if (n.matches('input[placeholder],textarea[placeholder]')) collect(p,n);
        return n.matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      }
    });
    let n;
    while ((n = walker.nextNode())) collect(p,n);
    // Batch layout reads before dictionary writes; no IO round trip for Tier 0.
    p.local.splice(0).forEach(args=>write(...args));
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
      groups:new WeakMap(),local:[],running:0,failed:false,writes:0,hits:0,cacheMode:null,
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
    debounce = setTimeout(settle, page.pending ? 270 : 45);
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
    const open = !blockedRoute();
    if (open && !root.innerText.trim()) return;
    const full = page.pending || root !== page.root || page.open !== open;
    if (full) {
      if (!page.pending) reset(false,false);
      page.pending = false;
      page.root = root;
      page.open = open;
      page.cacheMode = open ? (allowPersistentCache() ? 'persistent' : 'memory-only') : null;
      if (!open) page.blockedCount++;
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
    page.open = !blockedRoute();
    page.cacheMode = page.open ? (allowPersistentCache() ? 'persistent' : 'memory-only') : null;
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
    addEventListener('resize',()=>{dirty.add(document.body);settleLater();});
    for (const event of ['toggle','focusout','transitionend','animationend']) {
      document.addEventListener(event,e=>{dirty.add(e.target);settleLater();},true);
    }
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
          if (r.attributeName === 'placeholder') {
            if (written.get(r.target)?.value === read(r.target)) continue;
            page.seen.delete(r.target);
          }
          dirty.add(r.target);
        } else for (const n of r.addedNodes) dirty.add(n.nodeType === 1 ? n : n.parentElement);
      }
      if (update) settleLater();
    }).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['content','hidden','open','aria-busy','aria-label','aria-hidden','inert','aria-expanded','placeholder','data-turbo-preview','class','style']});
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
    <dialog><strong>受保护页面手动翻译确认</strong>
      <p>「当前为账户 / 设置等受保护页面，所选文本将发送至 Microsoft Edge 翻译服务（edge.microsoft.com）。是否确认翻译？」</p>
      <button id="no" autofocus>取消 / 不发送</button><button id="yes">确认发送</button>
    </dialog>`;
  document.documentElement.append(host);
  const $ = id => shadow.getElementById(id);
  const dialog = shadow.querySelector('dialog');
  const labels = {translating:'翻译中',translated:'已译',restored:'已还原 / 已暂停',
    'private-guarded':'受保护页面 · 不自动翻译','error-degraded':'接口异常或限流 · 已保留原文'};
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
      writes:page.writes,hits:page.hits,repeat:page.hits,lastStatus:page.lastStatus,kept:page.kept,limit,cooldownUntil:cooldown},null,2);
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
    s.p.queue.unshift({manual:true,tier:0,src:s.src,finish(value) {
      if (s !== selection) return;
      $('result').textContent = value || '暂时无法翻译，已保留原文';
      $('copy').hidden = !value;
    }});
    schedule();
  }
  $('go').onclick = e => {
    if (!e.isTrusted || !selection || !ready(selection.p)) return;
    if (!page.open && !grants.has(scope())) dialog.showModal();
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
