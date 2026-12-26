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
 const players=episode?body?.episodes?.[episode]?.languages:body?.players;
 for(const [lang,list] of Object.entries(players||{})){
  if(Array.isArray(list))for(const item of list){add(item.m3u8Url,'hls',lang);add(item.url,'',lang)}
 }
 return found.sort((a,b)=>a.rank-b.rank)
}
function sources(path,action,get=json){
 const movie=/^\/watch\/movie\/(\d+)$/.exec(path),tv=/^\/tv\/(\d+)$/.exec(path);
 const ep=/^(\d+)\. S(\d+) · /.exec(action);
 if(!movie&&!(tv&&ep))return Promise.resolve([]);
 const id=movie?'movie/'+movie[1]:'tv/'+tv[1],q=movie?'':'?season='+ep[2]+'&episode='+ep[1];
 const routes=['links/'+id+q,'purstream/'+id+'/stream'+q,'fstream/'+id+(movie?'':'/season/'+ep[2]+'?episode='+ep[1])];
 const result=[],seen=new Set();
 return new Promise(resolve=>{
  let pending=routes.length;
  for(const path of routes)Promise.resolve().then(()=>get('https://api.movix.men/api/'+path,1800))
   .then(data=>{
    for(const s of parse(data,ep?.[1]))if(!seen.has(s.url)&&result.length<10){seen.add(s.url);result.push(s)}
    if(result.length)resolve(result)
   }).catch(()=>{}).finally(()=>{if(!--pending)resolve(result)})
 })
}
const plans={
 '/':[['À la une','trending/all/week'],['Films populaires','movie/popular'],['Séries populaires','tv/popular'],['Les mieux notés','movie/top_rated']],
 '/movies':[['Tendances','trending/movie/week'],['Au cinéma','movie/now_playing'],['Populaires','movie/popular'],['Les mieux notés','movie/top_rated']],
 '/tv-shows':[['Tendances','trending/tv/week'],['En cours','tv/on_the_air'],['Populaires','tv/popular'],['Les mieux notées','tv/top_rated']],
 '/anime':[['Séries animées','discover/tv'],['Films d’animation','discover/movie']]
};
function catalog(fallback,key=process.env.MOVIX_TMDB_KEY||process.env.VITE_TMDB_API_KEY,get=json){
 if(!key)return fallback;
 const call=(route,args={})=>get('https://api.themoviedb.org/3/'+route+'?'+new URLSearchParams({language:'fr-FR',api_key:key,...args}));
 const image=path=>path?'https://image.tmdb.org/t/p/w500'+path:'';
 return async(p,q)=>{
  try{
   if(/^\/(movie|tv)\/\d+$/.test(p)){
    const d=await call(p.slice(1));
    return {title:d.title||d.name,poster:image(d.poster_path),backdrop:image(d.backdrop_path),desc:d.overview,genres:d.genres.map(g=>g.name).join(' · '),
     seasons:(d.seasons||[]).filter(s=>s.season_number>0&&s.episode_count>0).map(s=>({n:s.season_number,count:s.episode_count}))}
   }
   const rows=p==='/search'&&q?[['Recherche','search/multi']]:plans[p];
   if(rows){
    const data=(await Promise.all(rows.map(async([group,route])=>{
     const args=p==='/anime'?{with_genres:16,with_original_language:'ja'}:q?{query:q}:{};
     const d=await call(route,{include_adult:'false',...args});
     return d.results.filter(x=>!x.adult&&x.media_type!=='person').map(x=>{
      const type=x.media_type||(x.title?'movie':'tv');
      return {group,path:'/'+type+'/'+x.id,title:x.title||x.name,year:(x.release_date||x.first_air_date||'').slice(0,4),
       desc:x.overview,img:image(x.poster_path),backdrop:image(x.backdrop_path),score:Number(x.vote_average||0).toFixed(1)}
     })
    }).map(job=>job.catch(()=>null))));
    if(data.some(Boolean)&&(p==='/search'||data.flat().some(Boolean)))return data.flat().filter(Boolean)
   }
  }catch{}
  return fallback(p,q)
 }
}
module.exports={sources,catalog,parse};
