'use strict';
const base='https://movix.show';
const sections=['/','/movies','/tv-shows','/anime','/anime/catalogue','/collections','/suggestion','/roulette','/cinegraph','/watchparty/list','/list-catalog','/wishboard','/live-tv','/calendar','/wrapped','/settings','/help','/search'];
function valid(path){
 return typeof path==='string' && (sections.includes(path)||/^\/(?:movie|tv|provider|watch\/movie)\/[0-9]{1,10}$/.test(path));
}
function identify(p){
 return /^\/(movie|tv)\/\d+$/.test(p)?'detail':p==='/search'?'search':'list';
}
// Only read the public catalogue rendered by the browser.
function collect(detail){
 const clean=s=>(s||'').replace(/\s+/g,' ').trim();
 const img=el=>{
   const url=el && ([el.src,el.currentSrc,el.dataset?.src].find(u=>u&&u.startsWith('https://image.tmdb.org/')));
   return url && /^https:\/\/image\.tmdb\.org\/t\/p\/[a-z0-9]+\/[\w.-]+$/i.test(url)?url:'';
 };
 if(detail){
  const h=document.querySelector('h1');
  const paragraphs=Array.from(document.querySelectorAll('p')).map(p=>clean(p.innerText));
  const images=Array.from(document.images).filter(i=>img(i));
  const cover=images.find(i=>i.naturalWidth>i.naturalHeight*1.35 && i.width>420);
  return {title:clean(h?.innerText||h?.querySelector('img')?.alt||document.title.split(' - Movix')[0]),
    desc:paragraphs.find(t=>t.length>70)||'',backdrop:img(cover),poster:img(images.find(i=>i.naturalHeight>i.naturalWidth&&i.width>80)),
    genres:Array.from(document.querySelectorAll('a[href*="genre="]')).slice(0,5).map(a=>clean(a.innerText)).join(' · '),
    episodes:Array.from(document.querySelectorAll('h3 button')).map(b=>clean(b.innerText)).filter(t=>/^\d+\./.test(t)).slice(0,50)};
 }
 const seen=new Set(),out=[];
 let group='À découvrir';
 for(const a of document.querySelectorAll('h2,a[href]')){
  if(a.tagName==='H2'){group=clean(a.innerText)||group;continue}
  if(a.origin!==location.origin||!/^\/(movie|tv)\/\d+$/.test(a.pathname)||seen.has(a.pathname))continue;
  const box=a.parentElement;
  const image=Array.from(box.querySelectorAll('img')).find(i=>img(i)&&i.alt)||box.querySelector('img');
  const title=clean(box.querySelector('h3,h2')?.innerText||a.getAttribute('aria-label')||image?.alt||a.innerText);
  if(!title||/plus d.infos|voir la fiche/i.test(title))continue;
  const parts=box.innerText.split('\n').map(clean).filter(Boolean);
  const year=parts.find(t=>/^(19|20)\d\d$/.test(t))||'';
  const score=parts.find(t=>/^\d[.,]\d$/.test(t))||'';
  const desc=parts.find(t=>t.length>55&&t!==title)||'';
  seen.add(a.pathname);
  out.push({path:a.pathname,title:title.slice(0,110),img:img(image),desc:desc.slice(0,550),year,score,group});
  if(out.length>=200)break;
 }
 return out;
}
function create(chromium){
 const cache=new Map();
 let browser,chain=Promise.resolve(),timer;
 async function read(p,q){
   if(!valid(p)||q.length>90)throw Error('invalid');
   const url=base+p+(p==='/search'?'?q='+encodeURIComponent(q):'');
   const hit=cache.get(url);if(hit&&hit.until>Date.now())return hit.data;
   clearTimeout(timer);
   if(!browser||!browser.isConnected())browser=await chromium.launch({executablePath:'/usr/bin/chromium',chromiumSandbox:true,headless:true});
   const tab=await browser.newPage({locale:'fr-FR',viewport:{width:1600,height:identify(p)==='detail'?950:2300},serviceWorkers:'block'});
   try{
    await tab.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.protocol!=='https:'||/^(localhost|127\.|0\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[)/i.test(u.hostname))return r.abort();
      if(r.request().isNavigationRequest()&&u.origin!==base)return r.abort();
      return r.continue();
    });
    await tab.goto(url,{waitUntil:'domcontentloaded',timeout:25000});
    const detail=identify(p)==='detail';
    await tab.waitForSelector(detail?'h1':'a[href^="/movie/"],a[href^="/tv/"]',{state:'attached',timeout:10000}).catch(()=>{});
    const sampled=new Map();
    function merge(rows){
     for(const m of rows){
      const old=sampled.get(m.path);
      if(!old||(!old.img&&m.img)||(!old.desc&&m.desc&&m.img))sampled.set(m.path,m);
     }
    }
    if(!detail&&p!=='/search'){
     await tab.waitForSelector('.carousel-card img[src*="tmdb.org"]',{timeout:1400,state:'attached'}).catch(()=>{});
     merge(await tab.evaluate(collect,false));
     // Move the visible rows across first. Lazy cards outside the viewport
     // otherwise lose their <img> when the vertical scroll advances.
     for(let band=0;band<4;band++){
      if(band)await tab.evaluate(()=>window.scrollBy(0,1600));
      await tab.waitForTimeout(210);
      for(let step=0;step<6;step++){
       merge(await tab.evaluate(collect,false));
       const moved=await tab.evaluate(()=>{
        const rails=new Set();
        for(const card of document.querySelectorAll('.carousel-card')){
         const rect=card.getBoundingClientRect();
         if(rect.bottom<=0||rect.top>=innerHeight)continue;
         let rail=card.parentElement;
         while(rail&&rail!==document.body){
          if(rail.clientWidth>500&&rail.scrollWidth>rail.clientWidth+10&&getComputedStyle(rail).overflowX!=='visible'){rails.add(rail);break}
          rail=rail.parentElement;
         }
        }
        let changed=false;
        for(const rail of rails){
         const before=rail.scrollLeft;
         rail.style.scrollBehavior='auto';rail.style.scrollSnapType='none';
         rail.scrollLeft+=rail.clientWidth*0.85;
         if(rail.scrollLeft>before+1)changed=true;
        }
        return changed;
       });
       if(!moved)break;
       await tab.waitForTimeout(155);
      }
      merge(await tab.evaluate(collect,false));
     }
    }
    await tab.waitForTimeout(p==='/search'?1150:detail?450:240);
    const final=await tab.evaluate(collect,detail);
    if(!detail)merge(final);
    const data=detail?final:Array.from(sampled.values()).slice(0,200);
    if(!detail&&!data.length)console.warn('Empty catalogue',await tab.evaluate(()=>[document.title.slice(0,90),document.querySelectorAll('a[href]').length,document.querySelectorAll('h2').length,document.body.innerText.slice(0,100)]));
    if(detail?data.title:data.length){
     if(cache.size>=80)cache.delete(cache.keys().next().value);
     cache.set(url,{until:Date.now()+600000,data});
    }
    return data;
   }finally{
     await tab.close().catch(()=>{});
     timer=setTimeout(()=>{if(browser)browser.close().catch(()=>{});browser=null},45000);timer.unref();
   }
 }
 const pending=new Map();
 return (p,q='')=>{const key=p+'?'+q;
 if(pending.has(key))return pending.get(key);
 const hit=cache.get(base+p+(p==='/search'?'?q='+encodeURIComponent(q):''));
 if(hit&&hit.until>Date.now())return Promise.resolve(hit.data);
 const job=chain.then(()=>read(p,q)).finally(()=>pending.delete(key));pending.set(key,job);chain=job.catch(()=>{});return job};
}
module.exports={valid,identify,collect,create,base};