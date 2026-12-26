'use strict';
// Adapted from movixstream/MovixOpenSource app-tv, CC BY-NC 4.0.
// Only direct media returned by public routes. Never forward cookies or credentials.
async function json(url,ms=2400){
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(ms)});
 if(!res.ok){await res.body?.cancel();throw Error('HTTP '+res.status)}
 const chunks=[];let size=0;
 for await(const part of res.body){if((size+=part.length)>2000000)throw Error('response limit');chunks.push(part)}
 return JSON.parse(Buffer.concat(chunks).toString())
}
function parse(body,episode){
 const found=[];
 function add(raw,format='',lang=''){
  try{
   const u=new URL(raw);
   if(u.protocol!=='https:'||u.port||u.username||u.password||u.href.length>8192||!u.hostname.includes('.'))return;
   const hls=/m3u8|hls/i.test(format)||/\.m3u8$/i.test(u.pathname);
   if(!hls&&!/mp4/i.test(format)&&!u.pathname.toLowerCase().endsWith('.mp4'))return;
   found.push({url:u.href,hls,rank:/vost|voeng/i.test(lang)?1:0})
  }catch{}
 }
 for(const s of body?.sources||[])add(s.url,s.format,s.name);
 const data=Array.isArray(body?.data)?body.data[0]:body?.data;
 for(const link of data?.links||[]){
  const url=typeof link==='string'?link:link.url;
  add(body.m3u8ByPlayer?.[url],'hls',link.language);add(url,'',link.language)
 }
 for(const item of body?.current_episode?.player_links||body?.player_links||[]){
  add(item.m3u8Url,'hls',item.language);add(item.url,'',item.language)
 }
 const players=episode?(body?.episodes?.[episode]?.languages||body?.episodes?.[episode]):body?.players;
 for(const [lang,list] of Object.entries(players||{})){
  if(Array.isArray(list))for(const item of list){add(item.m3u8Url,'hls',lang);add(item.url,'',lang)}
 }
 return found.sort((a,b)=>a.rank-b.rank)
}
function sources(path,action,get=json){
 const movie=/^movie\/(\d+)$/.exec(path),tv=/^tv\/(\d+)$/.exec(path);
 const ep=/^(\d+)-(\d+)$/.exec(action);
 if(!movie&&!(tv&&ep))return Promise.resolve([]);
 const id=movie?'movie/'+movie[1]:'tv/'+tv[1],q=movie?'':'?season='+ep[2]+'&episode='+ep[1];
 const routes=['tmdb/'+id+q,'links/'+id+q,'wiflix/'+id+(movie?'':'/'+ep[2]+'?episode='+ep[1]),'j1f/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1]),'purstream/'+id+'/stream'+q,'fstream/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1])];
 const result=[],seen=new Set();
 return new Promise(resolve=>{
  let pending=routes.length;
  for(const path of routes)Promise.resolve().then(()=>get('https://api.movix.men/api/'+path,1800))
   .then(data=>{
    for(const s of parse(data,ep?.[1]))if(!seen.has(s.url)&&result.length<10){seen.add(s.url);result.push({...s,provider:path.split("/")[0]})}
    if(result.length)setTimeout(()=>resolve(result.slice()),200)
   }).catch(()=>{}).finally(()=>{if(!--pending)resolve(result.slice())})
 })
}
module.exports={sources,json,parse};