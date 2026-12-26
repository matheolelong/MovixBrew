'use strict';
const fs=require('node:fs'),http=require('node:http'),{randomUUID}=require('node:crypto');
const {sources,json,order}=require('./providers.cjs'),media=require('./media.cjs');
const key=process.env.MOVIX_TMDB_KEY||process.env.VITE_TMDB_API_KEY;
const origin=process.env.TV_ORIGIN||'https://matheolelong.ddns.net:8081';
const lan=process.env.TV_LAN||'192.168.5.';
if(!/^(?:192\.168\.\d+|10\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+)\.$/.test(lan))throw Error('TV_LAN');
const menus=[
 ['Tendances','trending/all/week'],['Films récents','movie/now_playing'],['Séries récentes','tv/on_the_air'],
 ['Films populaires','movie/popular'],['Séries populaires','tv/popular'],['Films les mieux notés','movie/top_rated'],
 ['Séries les mieux notées','tv/top_rated'],['Action','discover/movie',{with_genres:28}],['Comédies','discover/movie',{with_genres:35}],
 ['Animés','discover/tv',{with_genres:16,with_original_language:'ja'}],['Films d’animation','discover/movie',{with_genres:16,with_original_language:'ja'}],
 ['Films du moment','trending/movie/week'],['Séries du moment','trending/tv/week']
];
const pages=[[0,1,2,3,4,5,6,7,8,9],[11,1,3,5,7,8],[12,2,4,6],[9,10]];
const cache=new Map(),jobs=new Map(),sessions=new Map();
const disk=__dirname+'/.rows.json';
try{for(const [id,v] of JSON.parse(fs.readFileSync(disk)))cache.set(id,v)}catch{}
function cached(id,load){
 const hit=cache.get(id);
 if(hit&&Date.now()-hit.time<900000)return Promise.resolve(hit.data);
 if(!jobs.has(id)){
  jobs.set(id,Promise.resolve().then(load).then(data=>{
   if(cache.size>240)cache.delete(cache.keys().next().value);
   cache.set(id,{data,time:Date.now()});return data
  }).finally(()=>jobs.delete(id)));
 }
 if(hit){jobs.get(id).catch(()=>{});return Promise.resolve(hit.data)}
 return jobs.get(id)
}
const tmdb=(path,args={})=>json('https://api.themoviedb.org/3/'+path+'?'+new URLSearchParams({language:'fr-FR',api_key:key,...args}),5000);
function card(x,type){
 return {id:(x.media_type||type)+'/'+x.id,title:x.title||x.name,year:(x.release_date||x.first_air_date||'').slice(0,4),
 score:x.vote_average?x.vote_average.toFixed(1):'',desc:x.overview,img:x.poster_path,art:x.backdrop_path}
}
async function row(i){
 const [name,path,args]=menus[i];
 return cached('row'+i,async()=>{
  const d=await tmdb(path,{include_adult:false,...args});
  const items=d.results.filter(x=>!x.adult&&x.media_type!=='person').map(x=>card(x,path.includes('movie')?'movie':'tv'));
  if(!items.length)throw Error('empty');
  return {name,items}
 })
}
async function warm(){
 if(!key)return;
 for(let i=0;i<menus.length;i+=3)await Promise.allSettled(menus.slice(i,i+3).map((_,j)=>row(i+j)));
 try{fs.writeFileSync(disk+'.tmp',JSON.stringify([...cache].filter(([k])=>k.startsWith('row'))));fs.renameSync(disk+'.tmp',disk)}catch{}
}
const images=new Map();let bytes=0;
async function picture(path){
 if(images.has(path))return images.get(path);
 const response=await fetch('https://image.tmdb.org/t/p/'+path,{redirect:'error',signal:AbortSignal.timeout(6000),headers:{Accept:'image/jpeg,image/png'}});
 const type=response.headers.get('content-type');
 if(!response.ok||!['image/jpeg','image/png','image/webp'].includes(type))throw Error('image');
 const chunks=[];let size=0;
 for await(const part of response.body){if((size+=part.length)>4000000)throw Error('size');chunks.push(part)}
 if(images.has(path))return images.get(path);
 while(bytes+size>48000000){const first=images.keys().next().value;bytes-=images.get(first).body.length;images.delete(first)}
 bytes+=size;images.set(path,{type,body:Buffer.concat(chunks)});return images.get(path)
}
const routes={'/':['index.html','text/html'],'/ui.js':['ui.js','text/javascript'],'/tv.css':['tv.css','text/css'],'/hls.js':['node_modules/hls.js/dist/hls.min.js','text/javascript']};
async function handle(req,res){
 const peer=req.headers['x-movix-peer']||'';
 function send(code,data){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 if(!peer.startsWith(lan)||require('node:net').isIP(peer)!==4||req.headers.origin&&req.headers.origin!==origin)return send(403,{});
 const u=new URL(req.url,'http://localhost'),p=u.pathname,q=u.searchParams,id=q.get('id')||'';
 if(req.method!=='GET'&&req.method!=='HEAD')return send(405,{});
 if(Object.hasOwn(routes,p)){
  const [file,mime]=routes[p];const body=await fs.promises.readFile(__dirname+'/'+file);
  res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Cache-Control':p==='/hls.js'?'public,max-age=86400':'no-cache'});return res.end(body)
 }
 if(/^\/image\/(?:w342|w780|w1280)\/[\w-]{1,120}\.(jpg|png|webp)$/.test(p)){
  const {type,body}=await picture(p.slice(7));
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'private,max-age=86400'});return res.end(body)
 }
 const stream=/^\/media\/([\da-f-]{36})\/([\da-f-]{36}\.(?:m3u8|bin))$/.exec(p);
 if(stream){
  const s=sessions.get(stream[1]);if(!s||s.peer!==peer)return send(404,{});
  s.time=Date.now();return s.relay.serve(req,res,stream[2])
 }
 if(p==='/sources'&&/^(movie|tv)\/\d{1,10}$/.test(id)){
  const ep=q.get('ep')||'';
  if(id.startsWith('tv/')&&!/^\d{1,5}-\d{1,4}$/.test(ep))return send(400,{});
  const relay=media.create(),sid=randomUUID(),stats={},items=[];
  for(const [k,v] of sessions)if(sessions.size>=12&&v.done)sessions.delete(k);
  if(sessions.size>=12)return send(429,{error:'Trop de recherches en cours'});
  const session={relay,peer,time:Date.now(),items,stats,done:false};
  sessions.set(sid,session);
  let notify;
  const first=new Promise(resolve=>{notify=resolve});
  const staged=[];
  let published=false,delay;
  function flush(){
   clearTimeout(delay);
   for(const s of staged.splice(0).sort(order)){
    const quality=s.height?' · '+s.height+'p':'';
    if(s.embed){
     if(q.get('frames')==='1')items.push({label:(s.official?'Vidzy TV':s.host)+(s.rank?' · VO':'')+quality,embed:true,check:true,url:s.url});
    }else{
     const mediaId=relay.register(s.url,s.hls);
     items.push({label:s.provider+(s.rank?' · VO':'')+quality,height:s.height||0,hls:s.hls,url:'media/'+sid+'/'+mediaId})
    }
   }
   published=true;notify()
  }
  const details=cache.get(id)?.data;
  const config={vidzy:q.get('frames')==='1',minutes:details?.duration,key:process.env.UQLOAD_API_KEY,
   files:new Set((process.env.UQLOAD_ALLOWED_FILES||'').split(',').map(x=>x.trim()))};
  const lookup=sources(id,ep,json,s=>{
   staged.push(s);
   if(published)flush();
   else if(!delay&&!s.embed)delay=setTimeout(flush,s.height&&s.height<720?950:300)
  },stats,details?.imdb,config).finally(()=>{session.done=true;flush()});
  if(!q.has('progressive')){await lookup;return send(200,items)}
  await first;
  return send(200,{sid,items,stats,done:session.done})
 }
 if(p==='/check'){
  const session=sessions.get(q.get('sid')),item=session?.items[Number(q.get('n'))];
  if(!session||session.peer!==peer||!item?.embed)return send(404,{});
  session.checks??=new Map();
  if(!session.checks.has(item.url))session.checks.set(item.url,media.deadFrame(item.url));
  return send(200,{dead:await session.checks.get(item.url)})
 }
 if(p==='/more'){
  const sid=q.get('sid'),s=sessions.get(sid);
  if(!s||s.peer!==peer)return send(404,{});
  return send(200,{sid,items:s.items,stats:s.stats,done:s.done})
 }
 if(!key)return send(503,{error:'Clé TMDB manquante sur le serveur'});
 if(p==='/page'&&/^[0-3]$/.test(id)){
  const rows=await Promise.all(pages[id].map(i=>row(i).catch(()=>null)));
  return send(200,rows.filter(Boolean))
 }
 if(p==='/search'&&id.trim()&&id.length<=90){
  const d=await tmdb('search/multi',{query:id,include_adult:false});
  return send(200,d.results.filter(x=>['movie','tv'].includes(x.media_type)&&!x.adult).map(x=>card(x)))
 }
 if(p==='/details'&&/^(movie|tv)\/\d{1,10}$/.test(id)){
  return send(200,await cached(id,async()=>{
   const d=await tmdb(id,{append_to_response:'credits,similar'});
   return {imdb:d.imdb_id,...card(d,id.split('/')[0]),genres:d.genres.map(x=>x.name).join(' · '),duration:d.runtime,
    seasons:(d.seasons||[]).filter(s=>s.season_number&&s.episode_count).map(s=>s.season_number),
    cast:(d.credits?.cast||[]).slice(0,12).map(x=>({title:x.name,img:x.profile_path,desc:x.character})),
    similar:(d.similar?.results||[]).filter(x=>!x.adult).map(x=>card(x,id.split('/')[0]))}
  }))
 }
 if(p==='/season'&&/^tv\/\d{1,10}\/season\/\d{1,4}$/.test(id)){
  return send(200,await cached(id,async()=>(await tmdb(id)).episodes.map(e=>({title:e.episode_number+'. '+e.name,img:e.still_path,desc:e.overview,n:e.episode_number}))))
 }
 send(404,{})
}
http.createServer((req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(502);res.end()})).listen(Number(process.env.PORT||8792),'127.0.0.1');
warm();setInterval(warm,900000);
setInterval(()=>{for(const [id,s] of sessions)if(Date.now()-s.time>3600000)sessions.delete(id)},60000);
