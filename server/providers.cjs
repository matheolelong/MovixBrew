'use strict';
// Adapted from movixstream/MovixOpenSource app-tv, CC BY-NC 4.0.
// Only direct media returned by public routes. Never forward cookies or credentials.
async function json(url,ms=2400){
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(ms)});
 if(res.status===202){await res.body?.cancel();return {pending:true}}
 if(!res.ok){await res.body?.cancel();throw Error('HTTP '+res.status)}
 const chunks=[];let size=0;
 for await(const part of res.body){if((size+=part.length)>2000000)throw Error('response limit');chunks.push(part)}
 return JSON.parse(Buffer.concat(chunks).toString())
}
function quality(value){
 const t=String(value||'');
 const match=t.match(/(?:^|[^\d])(2160|1440|1080|720|576|540|480|360|240)p?(?!\d)/i);
 return match?Number(match[1]):/\b(?:4k|uhd)\b/i.test(t)?2160:0
}
function parse(body,episode,provider,stats={}){
 const found=[];
 function add(raw,format='',lang='',hint=''){
  if(!raw)return;
  try{
   const u=new URL(raw);
   if(u.protocol!=='https:'||u.port||u.username||u.password||u.href.length>8192||!u.hostname.includes('.'))return;
   const hls=/m3u8|hls/i.test(format)||/\.m3u8$/i.test(u.pathname);
   if(!hls&&!/mp4/i.test(format)&&!u.pathname.toLowerCase().endsWith('.mp4')){
    stats.embeds=true;
    const host=u.hostname.toLowerCase().replace(/^www\./,'');
    if(/^(vidzy\.(?:org|cc)|playmogo\.com|dsvplay\.com|doply\.net|morencius\.com|dingtezuni\.com|jilliandescribecompany\.com|oneupload\.(?:to|net)|dropload\.(?:tv|io)|darkibox\.com|ansembed\.net|streamhihi\.com|doods\.to|fsvid\.lol|vidara\.(?:to|so)|veev\.(?:to|com|pro)|lulustream\.(?:com|sbs|site|st)|doodstream\.com|dood\.(?:to|so|sh|ws|re)|uqload\.(?:vc|cx|to|io|net|co|com|is|ws|bz|cc|pro)|voe\.sx|vidmoly\.(?:to|me|net|live|org)|video\.sibnet\.ru|supervideo\.tv)$/.test(host)
       &&u.pathname!=='/'&&!/\.(?:js|exe|apk|zip|html?\.zip)$/i.test(u.pathname)){
     found.push({height:quality(hint||lang),url:u.href,embed:true,host,rank:/vost|voeng/i.test(lang)?1:0})
    }else if(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)&&host.length<=120){
     const key=provider+' / '+host;
     const counts=stats.rejectedHosts||(stats.rejectedHosts={});
     if(counts[key]||Object.keys(counts).length<80)counts[key]=(counts[key]||0)+1
    }
    return}
   found.push({height:quality(hint||lang),url:u.href,hls,rank:/vost|voeng/i.test(lang)?1:0})
  }catch{}
 }
 const list=x=>Array.isArray(x)?x:[];
 function item(s,lang){
  if(typeof s==='string')return add(s,provider==='ibdov'?'hls':'',lang);
  if(!s)return;
  const hint=s.height||s.resolution||s.quality||s.label||s.name;
  add(s.m3u8Url,'hls',lang,hint);
  if(provider==='ibdov'){add(s.url,'hls',lang,hint);return}
  for(const raw of new Set([s.url,s.link,s.decoded_url,s.embed]))if(raw)add(raw,s.format||s.type||'',lang,hint)
 }
 for(const s of list(body?.sources))if(s)add(s.url,s.format||s.type||(['purstream','kisskh'].includes(provider)?'hls':''),s.name,s.height||s.resolution||s.quality||s.name);
 for(const [lang,entries] of Object.entries(body?.links||{}))for(const s of list(entries))item(s,lang);
 if(provider==='drama')for(const s of list(body?.data))item(s,'vostfr');
 const data=Array.isArray(body?.data)?body.data[0]:body?.data;
 for(const link of list(data?.links)){
  if(!link)continue;
  const url=typeof link==='string'?link:link.url||link.link;
  add(body.m3u8ByPlayer?.[url],'hls',link.language);item(link,link.language)
 }
 for(const s of list(body?.current_episode?.player_links).length?body.current_episode.player_links:list(body?.player_links))item(s,s?.language);
 const players=episode?(body?.episodes?.[episode]?.languages||body?.episodes?.[episode]):body?.players;
 for(const [lang,list] of Object.entries(players||{})){
  if(Array.isArray(list))for(const entry of list)item(entry,lang)
 }
 return found.sort((a,b)=>b.height-a.height||a.rank-b.rank)
}
async function sources(path,action,get=json,emit=()=>{},stats={},imdb=null,config={}){
 const movie=/^movie\/(\d+)$/.exec(path),tv=/^tv\/(\d+)$/.exec(path);
 const ep=/^(\d+)-(\d+)$/.exec(action);
 if(!movie&&!(tv&&ep))return Promise.resolve([]);
 const id=movie?'movie/'+movie[1]:'tv/'+tv[1],q=movie?'':'?season='+ep[2]+'&episode='+ep[1];
 const routes=['tmdb/'+id+q,'links/'+id+q,'wiflix/'+id+(movie?'':'/'+ep[2]+'?episode='+ep[1]),'j1f/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1]),'purstream/'+id+'/stream'+q,'fstream/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1])];
 routes.push('swiftflow/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1]),'cpasmal/'+id+(movie?'':'/'+ep[2]+'/'+ep[1]+'?episode='+ep[1]),'kisskh/'+id+q);
 if(movie)routes.push('ibdov/'+id);
 if(tv)routes.push('drama/'+id+q);
 const result=[],frames=[],seen=new Set();
 stats.ok=0;stats.failed=0;stats.pending=0;
 async function read(route){
  const provider=route.split('/')[0];
  try{
   const url='https://api.movix.men/api/'+route;
   let body=await get(url,4500);
   if(body?.pending){
    await new Promise(resolve=>setTimeout(resolve,900));
    body=await get(url,3500)
   }
   if(body?.pending){stats.pending++;return}
   const items=parse(body,ep?.[1],provider,stats);
   stats.ok++;
   for(const s of items)if(!seen.has(s.url)&&(s.embed?frames.length:result.length)<96){
    seen.add(s.url);const entry={...s,provider};if(s.embed){frames.push(entry)}else{result.push(entry);emit(entry)}
   }
  }catch(e){
   if(e.message==='HTTP 404')stats.ok++;
   else stats.failed++
  }
 }
 const jobs=routes.map(read);
 if(movie&&imdb)jobs.push(Promise.resolve(imdb).then(x=>/^tt\d+$/.test(x)?read('imdb/movie/'+x):null).catch(()=>{}));
 await Promise.all(jobs);
 // Optional account access is restricted to explicitly configured file codes.
 if(config.key&&config.files){
  const codes=new Map();
  for(const s of frames)if(s.host.startsWith('uqload.')){
   const code=/^\/(?:embed-)?([a-z0-9]{12})(?:\.html|\/|$)/i.exec(new URL(s.url).pathname)?.[1];
   if(code&&config.files.has(code))codes.set(code,s.rank)
  }
  await Promise.all([...codes].slice(0,2).map(async([code,rank])=>{
   try{
    const reply=await get('https://uqload.vc/api/file/direct_link?key='+encodeURIComponent(config.key)+'&hls=1&file_code='+code,2200);
    if(Number(reply.status)!==200||!reply.result)return;
    const r=reply.result;
    if(config.minutes&&Number(r.file_length)>0&&Number(r.file_length)<config.minutes*48)return;
    const versions=Array.isArray(r.versions)?r.versions.slice():[];
    versions.sort((a,b)=>Number(b.size)-Number(a.size));
    const links=[{url:r.hls_direct,hls:true},...versions.map(v=>({url:v.url,hls:false,height:quality(v.height||v.quality)}))];
    for(const link of links){
     if(!link.url||seen.has(link.url))continue;
     const u=new URL(link.url);
     if(u.protocol!=='https:'||u.port||u.username||u.password||!u.hostname.includes('.')||u.href.length>8192)continue;
     seen.add(link.url);
     const entry={...link,rank,provider:'uqload'};
     result.push(entry);emit(entry)
    }
   }catch{}
  }))
 }
 // Append only after all direct candidates, keeping previous indices stable.
 const priority=s=>s.host.startsWith('uqload.')?0:1;
 frames.sort((a,b)=>priority(a)-priority(b)||a.rank-b.rank||(b.height||0)-(a.height||0)||Number(b.host==="uqload.cx")-Number(a.host==="uqload.cx")||a.host.localeCompare(b.host)||a.url.localeCompare(b.url));
 const hosts=new Set();
 stats.direct=result.length;
 for(const entry of frames){
  if(hosts.has(entry.host))continue;
  hosts.add(entry.host);result.push(entry);emit(entry)
 }
 for(const entry of frames)if(!result.includes(entry)&&result.length<128){result.push(entry);emit(entry)}
 stats.integrated=result.length-stats.direct;
 return result
}
function order(a,b){
 const score=s=>s.height||(s.hls?650:500);
 const pref=s=>s.provider==='purstream'?0:s.provider==='uqload'?1:2;
 return Number(!!a.embed)-Number(!!b.embed)||(a.embed?0:score(b)-score(a)||a.rank-b.rank||pref(a)-pref(b))
}
module.exports={sources,json,parse,order};