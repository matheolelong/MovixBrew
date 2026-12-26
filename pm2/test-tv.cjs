'use strict';
const {sources,catalog,parse}=require('./tv-api.cjs');
async function run(){
 const assert=(x)=>{if(!x)throw Error('TV V2 regression')};
 const a='https://cdn.example/a.m3u8',b='https://cdn.example/b.mp4';
 const calls=[];
 const hits=await sources('/watch/movie/131634','',async url=>{
  calls.push(url);
  if(url.includes('/links/'))return {data:[{links:['https://example.org/embed']}],m3u8ByPlayer:{'https://example.org/embed':a}};
  if(url.includes('/fstream/'))return {players:{VFF:[{m3u8Url:a},{url:b}]}};
  throw Error('502')
 });
 assert(calls.length===3&&hits.length===2&&hits[0].hls&&!hits[1].hls);
 const episode=await sources('/tv/42','3. S2 · Épisode 3',async url=>{
  assert(url.includes('episode=3'));
  if(url.includes('season/2'))return {episodes:{3:{languages:{VF:[{m3u8Url:a}]}}}};
  return {}
 });
 assert(episode.length===1&&episode[0].url===a);
 assert(!parse({sources:[{url:'http://localhost/b.mp4'},{url:'https://example.org/embed'}]}).length);
 const rows=catalog(()=>['fallback'],'key',async url=>url.includes('/tv/42?')?{genres:[],seasons:[{season_number:2,episode_count:3}]}:{results:[{id:1,title:'Film',poster_path:'/poster.jpg'}]});
 assert((await rows('/',''))[0].path==='/movie/1');
 assert((await rows('/tv/42','')).seasons[0].count===3);
 assert((await catalog(()=>['fallback'],'key',async()=>{throw Error('offline')})('/movies',''))[0]==='fallback');
 console.log('TV V2 OK')
}
run().catch(e=>{console.error(e);process.exitCode=1});
