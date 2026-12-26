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
// Keep every rendition and audio group, only change the initial preference.
function bestFirst(body){
 if(!body.includes('#EXT-X-STREAM-INF:'))return body;
 const lines=body.split(/\r?\n/),variants=[];
 for(let i=0;i<lines.length;i++){
  const tag=lines[i].trim();
  if(!tag.startsWith('#EXT-X-STREAM-INF:'))continue;
  const url=lines[i+1]?.trim();
  if(!url||url.startsWith('#'))return body;
  const size=/RESOLUTION=(\d+)x(\d+)/i.exec(tag);
  variants.push({index:i,tag,url,pixels:size?Number(size[1])*Number(size[2]):0,rate:Number(/(?:[:,])BANDWIDTH=(\d+)/.exec(tag)?.[1]||0)});
 }
 const ordered=variants.slice().sort((a,b)=>b.pixels-a.pixels||b.rate-a.rate);
 variants.forEach(({index},i)=>{lines[index]=ordered[i].tag;lines[index+1]=ordered[i].url});
 return lines.join('\n')
}
function rewrite(body,link){
 if(!body.trimStart().startsWith('#EXTM3U')||/#EXT-X-(?:SESSION-)?KEY:|#EXT-X-CONTENT-STEERING:/i.test(body))throw Error('unsupported playlist');
 let variant=false;
 return bestFirst(body).split(/\r?\n/).map(line=>{
  const t=line.trim();
  if(!t)return '';
  if(t[0]!=='#'){const out=link(t,variant);variant=false;return out}
  if(t.startsWith('#EXT-X-STREAM-INF:'))variant=true;
  return t.replace(/\bURI="([^"]+)"/g,(_,uri)=>'URI="'+link(uri,/^#EXT-X-(MEDIA|I-FRAME-STREAM-INF):/.test(t))+'"');
 }).join('\n');
}
function create(){
 const urls=new Map(),ids=new Map();
 function register(url,hls=false){
  const u=safe(url);
  if(ids.has(u.href))return ids.get(u.href);
  if(ids.size>=16000)throw Error('playlist limit');
  const id=randomUUID()+(hls||/\.m3u8$/i.test(u.pathname)?'.m3u8':'.bin');
  ids.set(u.href,id);urls.set(id,u.href);return id;
 }
 async function serve(req,res,id){
  const url=urls.get(id);
  if(!url){res.writeHead(404);res.end();return}
  const abort=new AbortController();
  res.once('close',()=>abort.abort());
  const range=id.endsWith('.m3u8')?undefined:req.headers.range;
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
    const out=rewrite(body,(uri,playlist)=>register(new URL(uri,r.finalURL).href,playlist));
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
 return {serve,register};
}
// An iframe load event also fires for HTTP errors. Only skip confirmed failures.
async function deadFrame(url,open=upstream){
 const abort=new AbortController();
 let r,timeout;
 const probe=async()=>{
  try{
   r=await open(url,undefined,abort.signal);
   if([404,410,522,523,525].includes(r.statusCode))return true;
   if(/^(deny|sameorigin)/i.test(r.headers['x-frame-options']||'')||/frame-ancestors\s+'(?:none|self)'\s*(?:;|$)/i.test(r.headers['content-security-policy']||''))return true;
   if(r.statusCode!==200||!/^text\/html/i.test(r.headers['content-type']||''))return null;
   let html='';
   r.setEncoding('utf8');
   for await(const part of r){html+=part;if(html.length>=131072)break}
   const visible=html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ');
   return /video you are looking for is not found|\bfile not found\b|cette vid(?:é|&eacute;)o est momentan(?:é|&eacute;)ment indisponible|this video is (?:temporarily unavailable|no longer available)|this file has been deleted/i.test(visible)
  }catch{return null}finally{r?.destroy()}
 };
 try{return await Promise.race([probe(),new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),3500)})])}
 finally{clearTimeout(timeout);abort.abort()}
}
module.exports={create,deadFrame,bestFirst};