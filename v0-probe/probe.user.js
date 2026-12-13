// ==UserScript==
// @name Stage0 GitHub probe
// @version 0.1
// @match https://github.com/microsoft/vscode*
// @match https://github.com/settings*
// @run-at document-start
// @grant GM_xmlhttpRequest
// @connect edge.microsoft.com
// @connect translate.googleapis.com
// @connect lingva.ml
// @connect 127.0.0.1
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  const log = obj => console.log('[GPT-Translator] '+JSON.stringify(obj));
  const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
  const base='/microsoft/vscode';
  const start=performance.now();
  let pending=true, epoch=0, active='', last='';
  function signals(doc,path) {
    const meta=[...doc.querySelectorAll('meta[name="octolytics-dimension-repository_public"]')].map(m=>m.content).filter(v=>['true','false'].includes(v));
    const badges=[...doc.querySelectorAll('#repository-container-header .Label, #repository-container-header [class*="Label"], [itemprop="name"] ~ span')]
      .filter(e=>doc!==document || (e.getClientRects().length && getComputedStyle(e).visibility==='visible'))
      .map(e=>e.textContent.trim()).filter(v=>['Public','Private','Internal'].includes(v));
    const deny=/^\/settings(?:\/|$)/.test(path)||meta.includes('false')||badges.some(v=>v!=='Public');
    return {badges,meta,open:!deny && (meta.includes('true')||badges.includes('Public'))};
  }
  const counters=()=>({outboundCount:0,blockedCount:0,lastOutboundAt:null});
  function sendTranslateRequest(allowed,count,options) {
    if(!allowed){count.blockedCount++;return Promise.resolve({status:-1});}
    return new Promise(resolve=>{
      const fail=()=>resolve({status:0});
      try{
        GM_xmlhttpRequest({...options,anonymous:true,timeout:12000,onload:resolve,onerror:fail,ontimeout:fail,onabort:fail});
        count.outboundCount++; count.lastOutboundAt=Date.now();
      }catch{fail();}
    });
  }
  const samples=[
    'Open the settings to change the display language.',
    'Save your changes before closing this window.',
    '新しい機能を利用するには、最新バージョンに更新してください。',
    '問題が解決しない場合は、詳しい手順を添えて報告してください。',
    '새로운 기능을 사용하려면 최신 버전으로 업데이트해 주세요.',
    '문제가 계속되면 오류가 발생한 과정을 자세히 알려 주세요.',
    'Сохраните изменения перед закрытием окна.',
    'Откройте настройки, чтобы изменить язык интерфейса.'
  ];
  async function testA(id) {
    const count=counters();
    for(const source of ['Google','Lingva','Edge']){
      const jobs=[...samples.map(s=>[s]),samples.slice(0,2),samples];
      if(source==='Edge') for(const n of [1000,5000,50000,50001]){
        const line='Save the file. '.repeat(66)+'Save now. ';
        jobs.push(Array.from({length:Math.floor(n/1000)},(_,i)=>line+(i===0&&n%1000?'!':'')));
      }
      for(const [i,items] of jobs.entries()){
        if(pending||epoch!==id||location.pathname!==base||!signals(document,base).open)return;
        const q=encodeURIComponent(items.join('\n'));
        const options=source==='Edge'?{method:'POST',url:'https://edge.microsoft.com/translate/translatetext?to=zh-Hans&isEnterpriseClient=false',headers:{'Content-Type':'application/json'},data:JSON.stringify(items)}
          :{method:'GET',url:source==='Google'?'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q='+q:'https://lingva.ml/api/v1/auto/zh-CN/'+q};
        const t=performance.now();
        const r=await sendTranslateRequest(true,count,options);
        const ms=Math.round(performance.now()-t);
        let out=[],detected=[];
        try{
          const d=JSON.parse(r.responseText);
          out=source==='Edge'?d.map(e=>e.translations[0].text):(source==='Google'?d[0].map(e=>e[0]).join(''):d.translation).trim().split(/\n+/);
          if(source==='Edge')detected=d.map(e=>e.detectedLanguage?.language).filter(v=>/^[a-z]{2}$/.test(v));
        }catch{}
        const ok=r.status===200&&out.length===items.length&&out.every((s,j)=>typeof s==='string'&&/[\u4e00-\u9fa5]/.test(s)&&s.trim()!==items[j]&&!/�|error|warning|错误代码/i.test(s));
        log({A:source,i,ms,status:r.status,n:items.length,chars:items.join('').length,ok,detected,
          zh:ok&&i<8?out[0].replace(/[^\u4e00-\u9fa5，。！？]/g,'').slice(0,65):undefined});
        if(!ok && (i>=10||r.status!==200||!out.length))break;
      }
    }
    log({done:'A',...count});
  }
  async function testC(){
    const options={url:'http://127.0.0.1:18793/count',method:'GET'};
    const make=(badge,meta,path='/fixture')=>{
      const doc=document.implementation.createHTMLDocument();
      const h=doc.createElement('div'); h.id='repository-container-header';
      const b=doc.createElement('span'); b.className='Label'; b.textContent=badge; h.append(b);doc.body.append(h);
      if(meta){const m=doc.createElement('meta');m.name='octolytics-dimension-repository_public';m.content=meta;doc.head.append(m);}
      return signals(doc,path);
    };
    const control=counters();
    const r=await sendTranslateRequest(make('Public','true').open,control,options);
    log({C:'control',status:r.status,...control});
    const cases=[make('Private','false'),make('Private','true'),make('Public','false'),make('Internal',''),make('',''),make('Public','true','/settings'),{open:false,pending:true}];
    const count=counters(),t=performance.now();
    for(const s of cases)await sendTranslateRequest(s.open,count,options);
    await wait(10200);
    const confirmed=false;
    await sendTranslateRequest(cases[0].open||confirmed,count,options);
    log({C:'negative',cases,elapsed:Math.round(performance.now()-t),...count});
  }
  function observe(){
    const path=location.pathname;
    if(!document.body||!path.startsWith(base)||active===path)return;
    active=path;
    const node=document.createElement('span');node.hidden=true;
    let writes=0,callbacks=0;
    const process=()=>{
      if(node.dataset.probed)return;
      node.dataset.probed='1';writes++;node.textContent='探针';
    };
    const mo=new MutationObserver(records=>{
      for(const rec of records)if(rec.target===node||[...rec.addedNodes].includes(node)){callbacks++;process();}
    });
    mo.observe(document.body,{subtree:true,childList:true,characterData:true});
    const t=performance.now();
    document.body.append(node);
    setTimeout(()=>{
      mo.disconnect();
      log({B:'write',path,elapsed:Math.round(performance.now()-t),writes,callbacks,retrigger:writes-1,connected:node.isConnected});
      node.remove();
    },5100);
  }
  function event(e){
    const path=location.pathname;
    if(e.type==='load'&&path==='/settings'&&location.hash==='#stage0-fixture'&&document.querySelector('#fixture-stage0')){
      const count=counters(),t=performance.now(),options={method:'GET',url:'http://127.0.0.1:18793/count'};
      const s=signals(document,path);
      sendTranslateRequest(s.open,count,options);
      document.querySelector('#fixture-stage0').addEventListener('click',async()=>{
        const consent=window.confirm('非公开内容外发风险提示：仅测试本地计数，确认发送空请求？');
        await sendTranslateRequest(consent,count,options);
        log({C:'settings-fixture',...s,consent,elapsed:Math.round(performance.now()-t),...count});
      },{once:true});
    }
    if(!/^\/microsoft\/vscode(?:\/(?:issues(?:\/\d+)?|pulls|releases))?$/.test(path)&&!/^\/settings/.test(path))return;
    if(['turbo:before-visit','turbo:before-render','turbo:visit'].includes(e.type)){pending=true;epoch++;}
    if(['load','turbo:load'].includes(e.type)&&!document.documentElement.hasAttribute('data-turbo-preview')){
      pending=false;
      observe();
      if(path===base&&location.hash==='#stage0'&&!last&&signals(document,path).open){
        last='run';testC();testA(epoch);
      }
    }
    log({B:e.type,path:path.startsWith('/settings')?'settings':path,ms:Math.round(performance.now()-start),pending,...signals(document,path),gm:typeof GM_xmlhttpRequest});
  }
  for(const type of ['DOMContentLoaded','turbo:before-visit','turbo:visit','turbo:before-render','turbo:render','turbo:load'])document.addEventListener(type,event);
  window.addEventListener('load',event);
  // Separate route evidence for client-side transitions without Turbo events.
  let recorded=false;
  setInterval(()=>{
    if(recorded||location.pathname!==base+'/releases')return;
    const content=document.querySelector('main a[href^="/microsoft/vscode/releases/tag/"]');
    if(!content||!content.getClientRects().length)return;
    recorded=true;
    log({B:'release-content',ms:Math.round(performance.now()-start),pending,...signals(document,location.pathname)});
    observe();
  },250);
  document.addEventListener('securitypolicyviolation',e=>log({B:'csp',directive:e.effectiveDirective}));
})();
