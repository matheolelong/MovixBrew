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
function parse(body,episode,provider,stats={}){
 const found=[];
 function add(raw,format='',lang=''){
  if(!raw)return;
  try{
   const u=new URL(raw);
   if(u.protocol!=='https:'||u.port||u.username||u.password||u.href.length>8192||!u.hostname.includes('.'))return;
   const hls=/m3u8|hls/i.test(format)||/\.m3u8$/i.test(u.pathname);
   if(!hls&&!/mp4/i.test(format)&&!u.pathname.toLowerCase().endsWith('.mp4')){
    stats.embeds=true;
    const host=u.hostname.toLowerCase().replace(/^www\./,'');
    if(/^(vidzy\.org|uqload\.(?:cx|to|io|net|co|com|is|ws|bz|cc)|voe\.sx|vidmoly\.(?:to|me|net)|video\.sibnet\.ru|supervideo\.tv)$/.test(host)
       &&u.pathname!=='/'&&!/\.(?:js|exe|apk|zip|html?\.zip)$/i.test(u.pathname)){
     found.push({url:u.href,embed:true,host,rank:/vost|voeng/i.test(lang)?1:0})
    }
    return}
   found.push({url:u.href,hls,rank:/vost|voeng/i.test(lang)?1:0})
  }catch{}
 }
 const list=x=>Array.isArray(x)?x:[];
 function item(s,lang){
  if(typeof s==='string')return add(s,'',lang);
  if(!s)return;
  add(s.m3u8Url,'hls',lang);
  add(s.url||s.link||s.decoded_url,s.format||s.type||'',lang)
 }
 for(const s of list(body?.sources))if(s)add(s.url,s.format||s.type||(['purstream','kisskh'].includes(provider)?'hls':''),s.name);
 for(const [lang,entries] of Object.entries(body?.links||{}))for(const s of list(entries))item(s,lang);
 if(provider==='drama')for(const s of list(body?.data))item(s,'vostfr');
 const data=Array.isArray(body?.data)?body.data[0]:body?.data;
 for(const link of list(data?.links)){
  if(!link)continue;
  const url=typeof link==='string'?link:link.url;
  add(body.m3u8ByPlayer?.[url],'hls',link.language);item(link,link.language)
 }
 for(const s of list(body?.current_episode?.player_links).length?body.current_episode.player_links:list(body?.player_links))item(s,s?.language);
 const players=episode?(body?.episodes?.[episode]?.languages||body?.episodes?.[episode]):body?.players;
 for(const [lang,list] of Object.entries(players||{})){
  if(Array.isArray(list))for(const entry of list)item(entry,lang)
 }
 return found.sort((a,b)=>a.rank-b.rank)
}
async function sources(path,action,get=json,emit=()=>{},stats={},imdb=null){
 const movie=/^movie\/(\d+)$/.exec(path),tv=/^tv\/(\d+)$/.exec(path);
 const ep=/^(\d+)-(\d+)$/.exec(action);
 if(!movie&&!(tv&&ep))return Promise.resolve([]);
 const id=movie?'movie/'+movie[1]:'tv/'+tv[1],q=movie?'':'?season='+ep[2]+'&episode='+ep[1];
 const routes=['tmdb/'+id+q,'links/'+id+q,'wiflix/'+id+(movie?'':'/'+ep[2]+'?episode='+ep[1]),'j1f/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1]),'purstream/'+id+'/stream'+q,'fstream/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1])];
 routes.push('swiftflow/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1]),'cpasmal/'+id+(movie?'':'/'+ep[2]+'/'+ep[1]+'?episode='+ep[1]),'kisskh/'+id+q);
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
   for(const s of items)if(!seen.has(s.url)&&result.length<16){
    seen.add(s.url);const entry={...s,provider};if(s.embed){if(frames.length<32)frames.push(entry)}else{result.push(entry);emit(entry)}
   }
  }catch(e){
   if(e.message==='HTTP 404')stats.ok++;
   else stats.failed++
  }
 }
 const jobs=routes.map(read);
 if(movie&&imdb)jobs.push(Promise.resolve(imdb).then(x=>/^tt\d+$/.test(x)?read('imdb/movie/'+x):null).catch(()=>{}));
 await Promise.all(jobs);
 // Append only after all direct candidates, keeping previous indices stable.
 const priority=s=>s.rank*10+(/^uqload/.test(s.host)?0:/^vidzy/.test(s.host)?1:2);
 frames.sort((a,b)=>priority(a)-priority(b));
 const hosts=new Set();
 for(const entry of frames){
  if(hosts.has(entry.host))continue;
  hosts.add(entry.host);result.push(entry);emit(entry)
 }
 for(const entry of frames)if(!result.includes(entry)&&result.length<20){result.push(entry);emit(entry)}
 return result
}
module.exports={sources,json,parse};