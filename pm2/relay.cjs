'use strict';
// A single playback session. Never accept an upstream URL from a client.
const https=require('node:https'),dns=require('node:dns').promises;
const {pipeline}=require('node:stream/promises');
const {randomUUID}=require('node:crypto');
function publicIP(ip){
 const [a,b,c]=ip.split('.').map(Number);
 return a>0&&a<224&&a!==10&&a!==127&&!(a===100&&b>=64&&b<=127)&&
 !(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&
 !(a===192&&(b===168||b===0||b===88&&c===99))&&
 !(a===198&&(b===18||b===19||b===51&&c===100))&&!(a===203&&b===0&&c===113);
}
function safe(url){
 const u=new URL(url);
 if(u.protocol!=='https:'||u.port||u.username||u.password||!u.hostname.includes('.')||u.href.length>8192)throw Error('origin');
 return u;
}
async function upstream(url,range,signal,hops=0){
 const u=safe(url);
 const {address}=await dns.lookup(u.hostname,{family:4});
 if(!publicIP(address))throw Error('origin');
 const response=await new Promise((resolve,reject)=>{
  const req=https.get(u,{agent:false,family:4,lookup:(_,opts,cb)=>opts?.all?cb(null,[{address,family:4}]):cb(null,address,4),
   signal,headers:range?{Range:range}:{}},resolve);
  req.setTimeout(15000,()=>req.destroy(Error('timeout')));
  req.on('error',reject);
 });
 if([301,302,303,307,308].includes(response.statusCode)&&response.headers.location){
  response.destroy();
  if(hops>=3)throw Error('redirect limit');
  return upstream(new URL(response.headers.location,u).href,range,signal,hops+1);
 }
 response.finalURL=u.href;
 return response;
}
function rewrite(body,link){
 if(!body.trimStart().startsWith('#EXTM3U')||/#EXT-X-(?:SESSION-)?KEY:|#EXT-X-CONTENT-STEERING:/i.test(body))throw Error('unsupported playlist');
 return body.split(/\r?\n/).map(line=>{
  const t=line.trim();
  if(!t)return '';
  if(t[0]!=='#')return link(t);
  return t.replace(/\bURI="([^"]+)"/g,(_,uri)=>'URI="'+link(uri)+'"');
 }).join('\n');
}
function create(page){
 const players=new Map(),errors=new WeakMap(),manifests=new WeakMap(),urls=new Map(),ids=new Map();
 const ready=new WeakMap(),separateAudio=new WeakSet();
 let generation=0;
 async function inspect(response,frame,epoch){
  const url=response.url(),documentURL=frame.url();
  safe(url);
  if(Number(response.headers()['content-length'])>1500000)return;
  const body=await response.text();
  if(body.length>1500000||generation!==epoch||frame.isDetached()||frame.url()!==documentURL)return;
  rewrite(body,uri=>safe(new URL(uri,url).href).href);
  if(/#EXT-X-MEDIA:.*TYPE=AUDIO.*URI=/i.test(body)){separateAudio.add(frame);ready.delete(frame);return}
  if(separateAudio.has(frame))return;
  const duration=Array.from(body.matchAll(/^#EXTINF:([\d.]+)/gm))
   .reduce((sum,m)=>sum+Number(m[1]),0);
  // Only accept long VOD media playlists. Master playlists can also point to ads.
  if(!(duration>60)||!body.includes('#EXT-X-ENDLIST')||!/^\s*[^#\s]/m.test(body))return;
  if(/#EXT-X-(?:I-FRAMES-ONLY|BYTERANGE)|\.aac(?:[?#\s]|$)/im.test(body))return;
  ready.set(frame,{url,epoch});
 }
 async function early(frame){
  const hit=ready.get(frame);
  if(!hit)return null;
  const eligible=await frame.evaluate(()=>{
   const videos=Array.from(document.querySelectorAll('video'));
   return !videos.some(v=>v.mediaKeys)&&videos.some(v=>v.clientWidth>=240&&v.clientHeight>=120&&
    (!Number.isFinite(v.duration)||v.duration>60));
  });
  if(!eligible||hit.epoch!==generation||ready.get(frame)!==hit)return null;
  const id=register(hit.url,true);
  return {path:'media/'+id,hls:true};
 }
 if(page)page.on('framenavigated',frame=>{separateAudio.delete(frame);ready.delete(frame);manifests.delete(frame);errors.delete(frame)});
 if(page)page.on('response',response=>{
  try{
   const kind=response.request().resourceType();
   if(kind==='document'||kind==='media'){
    const frame=response.frame();
    if([403,502].includes(response.status()))errors.set(frame,String(response.status()));
    else if(response.ok())errors.delete(frame);
   }
   if(response.status()!==200||response.request().method()!=='GET')return;
   const type=response.headers()['content-type']||'';
   const candidate=/mpegurl/i.test(type)||/\.m3u8(?:[?#]|$)/i.test(response.url());
   if(candidate||(['xhr','fetch'].includes(kind)&&/^(?:text\/plain|application\/octet-stream)/i.test(type)&&Number(response.headers()['content-length'])>0&&Number(response.headers()['content-length'])<512000))
    inspect(response,response.frame(),generation).catch(()=>{});
   if(!/mpegurl/i.test(type)&&!(/\.m3u8(?:[?#]|$)/i.test(response.url())))return;
   const frame=response.frame();
   if(!manifests.has(frame))manifests.set(frame,response.url());
  }catch{}
 });
 function register(url,hls=false){
  const u=safe(url);
  if(ids.has(u.href))return ids.get(u.href);
  if(ids.size>=16000)throw Error('playlist limit');
  const id=randomUUID()+(hls||/\.m3u8$/i.test(u.pathname)?'.m3u8':'.bin');
  ids.set(u.href,id);urls.set(id,u.href);return id;
 }
 async function source(frame){
  const m=await frame.evaluate(()=>{
   const v=Array.from(document.querySelectorAll('video')).filter(v=>v.readyState>=1&&v.clientWidth>=240&&v.clientHeight>=120).sort((a,b)=>b.clientWidth-a.clientWidth)[0];
   if(!v||v.mediaKeys)return null;
   return {src:v.currentSrc,duration:v.duration};
  });
  if(!m||!(m.duration>60&&Number.isFinite(m.duration)))return null;
  const url=m.src.startsWith('https:')?m.src:manifests.get(frame);
  if(!url)return null;
  try{safe(url)}catch{return null}
  const hls=url===manifests.get(frame)||/\.m3u8(?:[?#]|$)/i.test(url);
  const id=register(url,hls);
  if(frame.parentFrame()){
   try{
    const embed=safe(frame.url());
    if(embed.origin!=='https://movix.show'&&embed.pathname!=='/'&&!embed.hash)players.set(id,embed.href)
   }catch{}
  }
  await frame.evaluate(()=>document.querySelectorAll('video').forEach(v=>v.pause()));
  return {path:'media/'+id,hls};
 }
 async function serve(req,res,id){
  const url=urls.get(id);
  if(!url){res.writeHead(404);res.end();return}
  const abort=new AbortController();
  res.once('close',()=>abort.abort());
  const range=req.headers.range;
  if(range&&!/^bytes=(?:\d+-\d*|-\d+)$/.test(range)){res.writeHead(416);res.end();return}
  const r=await upstream(url,range,abort.signal);
  try{
   if(r.statusCode===416){res.writeHead(416);res.end();return}
   if(![200,206].includes(r.statusCode))throw Error('upstream HTTP '+r.statusCode);
   const mime=(r.headers['content-type']||'').split(';')[0].toLowerCase();
   res.setHeader('X-Content-Type-Options','nosniff');
   res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
   if(id.endsWith('.m3u8')||mime.includes('mpegurl')){
    let body='';r.setEncoding('utf8');
    for await(const part of r){body+=part;if(body.length>1500000)throw Error('playlist limit')}
    const out=rewrite(body,uri=>register(new URL(uri,r.finalURL).href));
    res.setHeader('Content-Type','application/vnd.apple.mpegurl');res.end(out);return;
   }
   if(!/^(video\/(mp4|mp2t|webm|iso.segment)|audio\/(aac|mp4|mpeg)|application\/octet-stream|text\/vtt)$/.test(mime))throw Error('unsupported media type');
   res.statusCode=r.statusCode;
   res.setHeader('Content-Type',mime);
   for(const name of ['content-length','content-range','accept-ranges'])if(r.headers[name])res.setHeader(name,r.headers[name]);
   if(req.method==='HEAD'){res.end();return}
   await pipeline(r,res);
  }finally{r.destroy()}
 }
 return {serve,source,early,
  exportSource(path){const url=urls.get(path.slice(6));return url?{url,player:players.get(path.slice(6)),hls:path.endsWith('.m3u8')}:null},
  restore({url,hls}){return {path:'media/'+register(url,hls),hls,cached:true}},
  error:frame=>errors.get(frame),reset(){generation++;for(const frame of page?.frames()||[]){separateAudio.delete(frame);ready.delete(frame);errors.delete(frame);manifests.delete(frame)}players.clear();urls.clear();ids.clear()}};
}
module.exports={create,publicIP,rewrite};
