'use strict';
const http=require('node:http'), fs=require('node:fs'), {spawn}=require('node:child_process');
const {chromium}=require('playwright-core');
const catalog=require('./catalog.cjs');
const tvApi=require('./tv-api.cjs');
const lists=tvApi.catalog(catalog.create(chromium)),details=tvApi.catalog(catalog.create(chromium));
let candidates=[],preload=null;
function prepareMovie(p){
 if(!preload||preload.p!==p||Date.now()-preload.time>30000)
  preload={p,time:Date.now(),job:tvApi.sources(p,'')};
 return preload.job
}
function nextDirect(){
 while(candidates.length){
  try{quick=relay.restore(candidates.shift());return true}catch{}
 }
 return false
}
const shelves=require('./shelves.cjs').create(lists,fs);
const readCatalog=(p,q)=>catalog.identify(p)==='list'?shelves.get(p,q):details(p,q);
const readers=require('./readers.cjs').create(process.env.MOVIX_DIRECT_TEMPLATE);

let quick=null,prepared='';
let target='/',intent='',opening=false;
process.chdir(__dirname);
const origin='https://matheolelong.ddns.net:8081';
const cidr=fs.readFileSync('lan.conf','utf8').trim();
if(!cidr.endsWith('.0/24')||require('node:net').isIP(cidr.slice(0,-3))!==4||! /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(cidr))throw Error('lan.conf: private IPv4 /24 required');
const prefix=cidr.slice(0,-4);
const port=Number(process.env.PORT||8791);
const dir=process.env.MOVIX_RUN+'/';
if(!process.env.MOVIX_RUN||!process.env.DISPLAY)throw Error('Use start.sh');
const keys={13:'Enter',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',415:'MediaPlayPause',19:'MediaPlayPause',10252:'MediaPlayPause',412:'MediaTrackPrevious',417:'MediaTrackNext'};
function route(ip,method,path,prefix){
 if(typeof ip!=='string'||!prefix||!ip.startsWith(prefix)||!/^(?:0|[1-9]\d?|1\d\d|2[0-4]\d|25[0-5])$/.test(ip.slice(prefix.length)))return 403;
 if(method==='POST' && /^\/key\/(13|37|38|39|40|8|10009|415|19|10252|412|417)$/.test(path))return 'key';
 if(method==='POST'&&path==='/control')return 'control';
 if(method==='POST'&&path==='/open')return 'open';
 if(method!=='GET'&&method!=='HEAD')return 405;
 if(path==='/')return 'tv.html';
 if(path==='/cinema.js')return 'cinema.js';
 if(path==='/player.html')return 'player.html';
 if(/^\/image\/[a-zA-Z0-9_-]{1,100}\.(jpg|png|webp)$/.test(path))return 'image';
 if(path==='/catalog')return 'catalog';
 if(/^\/media\/[a-f0-9-]{36}\.(bin|m3u8)$/.test(path))return 'media';
 if(path==='/ready')return 'ready';
 if(path==='/hls.js')return 'node_modules/hls.js/dist/hls.min.js';
 if(/^\/(live\.m3u8|s\d+\.ts)$/.test(path))return dir+path.slice(1);
 return 404;
}
let browser,page,relay,directMode=false,encoder,starting,last=0,queue=Promise.resolve(),failure='';
async function captureArea(){
 const session=await page.context().newCDPSession(page);
 try{
  const {windowId}=await session.send('Browser.getWindowForTarget');
  await session.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'fullscreen'}});
 }catch(err){console.warn('Window fullscreen unavailable',err.name)}
 finally{await session.detach()}
 await page.waitForFunction(()=>innerHeight===720&&innerWidth===1280,null,{timeout:1300}).catch(()=>{});
 const [x,y,w,h]=await page.evaluate(()=>[screenX,screenY+outerHeight-innerHeight,innerWidth,innerHeight]);
 if(w<640||h<360||x<0||y<0||x+w>1280||y+h>720)throw Error('Invalid capture geometry');
 console.log('Movix viewport',x,y,w,h);
 return w+'x'+h+' -framerate 25 -i '+process.env.DISPLAY+'+'+x+','+y;
}
function encode(area){
 const args='-nostdin -hide_banner -loglevel warning -thread_queue_size 512 -f x11grab -draw_mouse 0 -video_size '+area+' -thread_queue_size 512 -f pulse -i tv.monitor -vf scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1 -c:v libx264 -preset ultrafast -tune zerolatency -profile:v main -pix_fmt yuv420p -b:v 3500k -maxrate 5000k -bufsize 7000k -g 25 -keyint_min 25 -sc_threshold 0 -c:a aac -ac 2 -ar 48000 -b:a 128k -af aresample=async=1 -f hls -hls_time 1 -hls_list_size 6 -hls_delete_threshold 3 -hls_flags delete_segments+independent_segments+temp_file -hls_start_number_source epoch -hls_segment_filename '+dir+'s%d.ts '+dir+'live.m3u8';
 encoder=spawn('ffmpeg',args.split(' '),{stdio:'inherit'});
 encoder.once('error',err=>{failure='FFmpeg : '+err.code;console.error(failure)});
 encoder.once('close',code=>{encoder=null;if(code)failure='FFmpeg indisponible ('+code+')'});
}
async function start(){
 failure='';
 if(!browser){
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',chromiumSandbox:true,headless:false,args:['--kiosk','--start-fullscreen','--force-device-scale-factor=1','--no-first-run','--disable-notifications','--autoplay-policy=no-user-gesture-required','--disable-session-crashed-bubble','--window-size=1280,720','--window-position=0,0']});
 browser.on('disconnected',()=>{browser=null;page=null});
 }
 if(!page||page.isClosed()){
 const context=await browser.newContext({viewport:null,locale:'fr-FR',acceptDownloads:false,serviceWorkers:'block'});
 await context.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(req.isNavigationRequest() && !req.frame().parentFrame() && u.origin!=='https://movix.show')return route.abort();
   if(/^(localhost|127\.|0\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[)/i.test(u.hostname))return route.abort();
   return route.continue();
 });
 await context.addInitScript({path:'index.js'});
 await context.addInitScript(function(){
  if(window.top!==window)return;
  window.addEventListener('keydown',function(e){
   if(e.keyCode!==13 || !document.fullscreenElement)return;
   var video=document.fullscreenElement.querySelector('video') || document.querySelector('video');
   if(video){ e.preventDefault();e.stopImmediatePropagation();if(video.paused)video.play().catch(function(){});else video.pause(); }
  },true);
 });
 page=await context.newPage();
 if(directMode)relay=require('./relay.cjs').create(page);
 context.on('page',p=>{if(p!==page)p.close().catch(()=>{})});
 page.on('pageerror',err=>console.warn('Page',err.name,String(err.message).replace(/https?:\/\/[^ ]+/g,'[url]').slice(0,140)));
 const embed=directMode&&!intent&&readers.player(target);
 if(embed){

  const tab=page;
  try{
   await tab.evaluate(url=>{
    const f=document.createElement('iframe');
    f.setAttribute('sandbox','allow-scripts allow-same-origin');
    f.allow='autoplay; fullscreen';
    f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0';
    f.src=url;document.body.appendChild(f);
   },embed);
   for(let i=0;i<12;i++){
    await tab.waitForTimeout(350);
    const state=await control(tab,'state','',relay);
    if(state.direct){quick={...state.direct,cached:true};return}
    if(state.readerError)break;
    if(i===1||i===6)await control(tab,'advance','',relay);
   }
  }catch{console.warn('Lecteur direct indisponible')}

  readers.remove(target);relay.reset();
 }
 await page.goto(catalog.base+target,{waitUntil:'domcontentloaded',timeout:45000});
 if(intent){
   const label=intent==='trailer'?'Bande-annonce':intent;
   const control=page.getByRole('button',{name:label,exact:true}).first();
   await control.click({timeout:8000}).catch(()=>console.warn('Choix manuel requis'));
 }
 if(target.startsWith('/tv/')&&!intent)await page.getByRole('heading',{name:'Épisodes',exact:true}).first().scrollIntoViewIfNeeded({timeout:4000}).catch(()=>{});
 }
 await page.bringToFront();
 if(!directMode&&!encoder){fs.rmSync(dir+'live.m3u8',{force:true});encode(await captureArea())}
}
function wake(){
 if(quick||failure)return;
 if(!starting && (!page||page.isClosed()||(!directMode&&!encoder))){
 starting=start().catch(async err=>{failure='Erreur de chargement : '+err.name;console.error(failure,String(err.message).split('\n')[0]);if(browser)await browser.close().catch(()=>{})}).finally(()=>{starting=null});
 }
}
async function command(k){
 if(!page||page.isClosed())return;
 if(k===8||k===10009){
 if(await page.evaluate(()=>!!document.fullscreenElement)){await page.keyboard.press('Escape');return}
 if(await page.evaluate(()=>/INPUT|TEXTAREA/.test(document.activeElement.tagName))){await page.keyboard.press('Escape');return}
 if(page.url()==='https://movix.show/')return;
 await page.goBack({waitUntil:'commit',timeout:5000});return}
 if(k>=400){
 await page.evaluate(code=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:code,which:code,cancelable:true})),k);return;
 }
 await page.keyboard.press(keys[k]);
}
const {control}=require('./controls.cjs');
const pictures=new Map();
async function picture(key){
 if(pictures.has(key))return pictures.get(key);
 const task=(async()=>{
  const response=await fetch('https://image.tmdb.org/t/p/'+key,{redirect:'error',signal:AbortSignal.timeout(10000)});
  const mime=(response.headers.get('content-type')||'').split(';')[0];
  if(!response.ok||!['image/jpeg','image/webp','image/png'].includes(mime))throw Error('image');
  const data=Buffer.from(await response.arrayBuffer());
  if(data.length>800000)pictures.delete(key);
  return {mime,data};
 })();
 if(pictures.size>=90)pictures.delete(pictures.keys().next().value);
 pictures.set(key,task);
 try{return await task}catch(err){pictures.delete(key);throw err}
}
const types={html:'text/html; charset=utf-8',js:'application/javascript',ts:'video/mp2t',m3u8:'application/vnd.apple.mpegurl'};
http.createServer((req,res)=>{
 const path=req.url.split('?')[0],r=route(req.headers['x-movix-peer'],req.method,path,prefix);
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Frame-Options','DENY');
 function done(code,data){res.statusCode=code;res.end(data)}
 if(typeof r==='number')return done(r,r===403?'Movix : acces reserve au reseau local.':'Requete invalide');
 if(r==='tv.html' && req.method==='GET' && req.headers.origin==='http://127.0.0.1:8081'){
   res.setHeader('Access-Control-Allow-Origin','http://127.0.0.1:8081');
 }else if(req.headers.origin && req.headers.origin!==origin)return done(403,'Origine refusee');
 const params=new URL(req.url,'http://localhost').searchParams;
 if(r==='image'){
   const size=params.get('large')==='1'?'w780':'w342';
   picture(size+'/'+path.slice(7)).then(({mime,data})=>{
     res.setHeader('Cache-Control','private, max-age=86400');
     res.setHeader('Content-Type',mime);done(200,data);
   }).catch(()=>done(502));return;
 }
 if(r==='catalog'){
   const p=params.get('p')||'/',q=params.get('q')||'';
   if(!catalog.valid(p)||q.length>90||p.startsWith('/watch/'))return done(400);
   res.setHeader('Content-Type','application/json; charset=utf-8');
   readCatalog(p,q).then(data=>done(200,JSON.stringify(data))).catch(err=>{console.warn('Catalogue',err.name);done(err.name==='CatalogueVerification'?503:502,'{}')});
   return;
 }
 if(r==='media'){
  if(!relay)return done(404);
  last=Date.now();
  relay.serve(req,res,path.slice(7)).catch(e=>{
   if(res.destroyed)return;
   console.warn('Direct',/^upstream HTTP|^unsupported/.test(e.message)?e.message:e.code||'unavailable');
   if(res.headersSent)res.destroy();else done(502);
  });return;
 }
 if(r==='control'){
   if(req.headers['x-movix-key']!=='1')return done(403);
   const op=params.get('op'),label=params.get('label')||'';
   if(!['confirmed','expired','state','advance','play','pause','select','toggle','next','prev','expand','restore','menu'].includes(op)||label.length>65)return done(400);
   if(opening||starting)return done(409);
   if(op==='confirmed'&&relay&&target.startsWith('/watch/movie/')){
    const saved=relay.exportSource(label);
    if(!saved)return done(409);
    readers.remember(target,saved);
    last=Date.now();return done(200,'{}')
   }
   if(quick){
    last=Date.now();
    if(op==='state')return done(200,JSON.stringify({direct:quick,list:[]}));
    if(op==='expired'&&label===quick.path){
     readers.forget(target);quick=null;
     if(nextDirect())return done(200,'{}');
     if(/^\d+\. S\d+ · /.test(intent)){failure='Sources épuisées';return done(200,JSON.stringify({endedSources:true}))}
     relay=null;if(page){readers.remove(target);const old=page;page=null;old.context().close().catch(()=>{})}wake();return done(200,'{}')
    }
    return done(409)
   }
   if(!page)return done(409);
   if(op==='advance'&&!target.startsWith('/watch/movie/')&&!/^\d+\. /.test(intent))return done(400);
   last=Date.now();
   res.setHeader('Content-Type','application/json; charset=utf-8');
   control(page,op,label,relay).then(data=>done(200,JSON.stringify(data))).catch(()=>done(409));return;
 }
 if(r==='open'){
   if(req.headers['x-movix-key']!=='1')return done(403);
   const p=params.get('p'),a=params.get('a')||'';
   if(!catalog.valid(p)||a.length>180||a&&a!=='trailer'&&!/^\d+\. /.test(a))return done(400);
   const pre=params.get('prepare')==='1';
   if(pre){
    if(!p.startsWith('/watch/movie/')||a||params.get('cinema')!=='1')return done(400);
    if(!readers.get(p))prepareMovie(p);
    return done(202);
   }

   if(opening||starting)return done(409);
   prepared='';
   opening=true;last=Date.now();
   (async()=>{
    if(encoder){const proc=encoder;await new Promise(resolve=>{proc.once('close',resolve);proc.kill('SIGTERM')})}
    if(browser&&directMode&&params.get('cinema')==='1'&&browser.isConnected()){
     // Keep the process warm, with a fresh isolated context for each title.
     await Promise.all(browser.contexts().map(ctx=>ctx.close()));
    }else if(browser){await browser.close();browser=null}
    directMode=params.get('cinema')==='1'&&(p.startsWith('/watch/movie/')||/^\d+\. /.test(a));
    relay=null;target=p;intent=a;failure='';page=null;
    quick=null;
    candidates=[];
    if(directMode){
     const saved=!a&&readers.get(p);
     candidates=await (a?tvApi.sources(p,a):prepareMovie(p));
     preload=null;
     if(saved)candidates=[saved,...candidates.filter(s=>s.url!==saved.url)];
     relay=require('./relay.cjs').create(null);
     if(!nextDirect())relay=null;
     if(!quick&&/^\d+\. S\d+ · /.test(a)){
      failure='Aucune source directe pour cet épisode';return done(200,'ok')
     }
    }
    wake();done(200,quick?JSON.stringify(quick):'ok');
   })().catch(e=>{console.error(e.name);done(500)}).finally(()=>{opening=false});
   return;
 }
 if(r==='key' && req.headers['x-movix-key']!=='1')return done(403);
 last=Date.now();
 if(directMode&&typeof r==='string'&&r.startsWith(dir)&&/\.(m3u8|ts)$/.test(r))return done(404);
 if(req.method==='GET' && r==='ready'&&!failure&&!opening)wake();
 if(r==='tv.html'&&!starting)failure='';
 if(r==='ready')return done(200,failure||(!starting&&(directMode?!!relay:encoder&&fs.existsSync(dir+'live.m3u8'))?'yes':'wait'));
 if(r==='key'){
 const k=Number(path.slice(5));
 queue=queue.then(()=>command(k)).catch(e=>console.warn(e.name));return done(204);
 }
 fs.readFile(r,(err,data)=>{
 if(err)return done(404);
 res.setHeader('Content-Type',types[r.split('.').pop()]);
 if(r==='tv.html'){
  const first=shelves.peek('/');
  if(first)data=Buffer.from(data.toString().replace('/*INITIAL_ROWS*/null',()=>JSON.stringify(first).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')));
 }
 res.setHeader('Content-Length',data.length);done(200,data)
 })
}).listen(port,'127.0.0.1',()=>console.log('Movix ready on loopback',port));
shelves.warm();setInterval(shelves.warm,11*60*1000);
setInterval(async()=>{
 if(!starting&&Date.now()-last>90000){
 relay=null;quick=null;prepared='';candidates=[];preload=null;
 if(encoder)encoder.kill();
 if(browser)await browser.close().catch(()=>{});
 for(const name of fs.readdirSync(dir))if(/^(live\.m3u8|s\d+\.ts)(\.tmp)?$/.test(name))fs.rmSync(dir+name,{force:true});
 }
},10000);

async function stop(){
 if(encoder)encoder.kill('SIGTERM');
 if(browser)await browser.close().catch(()=>{});
 process.exit(0);
}
process.on('SIGINT',stop);
process.on('SIGTERM',stop);
