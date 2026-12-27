const {app,BrowserWindow,screen,globalShortcut,powerSaveBlocker,dialog}=require('electron')
const {base,route,media,direct,catalog}=require('./logic.cjs')
const http=require('node:http'),fs=require('node:fs'),os=require('node:os')
const {Readable}=require('node:stream'),{pipeline}=require('node:stream/promises')
const {WebSocketServer}=require('ws'),qr=require('qrcode')
const token=require('node:crypto').randomBytes(24).toString('hex')
const mobile=new Set(),wss=new WebSocketServer({noServer:true,maxPayload:4096})
let win,web,player,host,local,invite,serial=0,list=[],state={mode:'idle'},bounds
const send=(s,x)=>{if(s?.readyState===1)s.send(JSON.stringify(x))}
function update(x){Object.assign(state,x);for(const s of mobile)send(s,state)}
function closeWeb(){if(web){const w=web;web=null;w.destroy()}}
function stop(){
 serial++;list=[];closeWeb();state={mode:'idle'};send(player,{cmd:'stop'});update({})
}
async function api(path){
 const r=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('Serveur Movix • HTTP '+r.status)
 return r.json()
}
function choose(n){
 if(!Number.isInteger(n)||!list[n])return
 update({index:n,mode:'video',error:'',loading:true,time:0,duration:0,levels:[],failed:false})
 send(player,{cmd:'play',src:list[n],key:state.key,serial,index:n})
}
async function play(m){
 let path=route(m.id,m.ep)
 if(!path||!player)return
 stop();const stamp=serial
 update({mode:'loading',title:String(m.title).slice(0,120),key:m.id+':'+(m.ep||''),id:m.id})
 try{
  for(let i=0;i<24;i++){
   const d=await api(path)
   if(stamp!==serial)return
   const first=!list.length||!!state.failed&&!state.time&&state.index===list.length-1
   const next=list.length
   list=direct(d.items||[])
   update({sources:list.map(x=>x.label)})
   if(first&&list.length>next)choose(next)
   if(d.done||!d.sid||!/^[a-f0-9-]{36}$/.test(d.sid))break
   path='more?sid='+d.sid
   await new Promise(r=>setTimeout(r,500))
   if(stamp!==serial)return
  }
  if(!list.length)update({mode:'error',error:'Aucun flux direct disponible.'})
 }catch(e){if(serial===stamp&&!list.length)update({mode:'error',error:e.message})}
}
function browser(id){
 if(!route(id)||!id.startsWith('movie/'))return
 stop()
 const w=web=new BrowserWindow({...bounds,fullscreen:true,autoHideMenuBar:true,backgroundColor:'#090a0d',webPreferences:{partition:'movix-web',sandbox:true,contextIsolation:true,nodeIntegration:false}})
 const c=w.webContents
 c.setWindowOpenHandler(()=>({action:'deny'}))
 c.session.setPermissionRequestHandler((a,b,cb)=>cb(false))
 if(!c.session.listenerCount('will-download'))c.session.on('will-download',e=>e.preventDefault())
 for(const event of ['will-navigate','will-redirect'])c.on(event,(e,url)=>{if(!url.startsWith('https://movix.show/'))e.preventDefault()})
 w.on('closed',()=>{if(web===w){web=null;stop()}})
 update({mode:'web',title:'Movix • Mode web'})
 w.loadURL('https://movix.show/watch/'+id).catch(()=>{if(web===w)update({error:'Page inaccessible'})})
}
function pointer(m){
 if(!web||![m.x,m.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))return
 const [w,h]=web.getContentSize(),pos={x:Math.round((w-1)*m.x),y:Math.round((h-1)*m.y)}
 const input=e=>web.webContents.sendInputEvent({...pos,...e})
 input({type:'mouseMove'})
 if(m.click)for(const type of ['mouseDown','mouseUp'])input({type,button:'left',clickCount:1})
 if(m.scroll)input({type:'mouseWheel',deltaY:m.scroll>0?360:-360,deltaX:0})
}
async function command(s,m){
 if(m.cmd==='catalog'&&catalog(m.path,m.id)){
  try{send(s,{reply:m.seq,data:await api(m.path+'?id='+encodeURIComponent(m.id))})}
  catch(e){send(s,{reply:m.seq,error:e.message})}
 }else if(m.cmd==='play')await play(m)
 else if(m.cmd==='stop')stop()
 else if(m.cmd==='web')browser(m.id)
 else if(m.cmd==='pointer')pointer(m)
 else if(m.cmd==='source')choose(m.value)
 else if(web&&m.cmd==='volume'&&Number.isFinite(m.value))web.webContents.setAudioMuted(m.value===0)
 else if(state.mode==='video'&&['toggle','seek','volume','quality'].includes(m.cmd))send(player,{cmd:m.cmd,value:m.value})
}
function socket(s,pc){
 let ok=false
 const t=setTimeout(()=>s.close(),5000)
 s.on('error',()=>{})
 s.on('close',()=>{mobile.delete(s);if(player===s)player=null})
 s.on('message',raw=>{
  try{
   const m=JSON.parse(raw)
   if(!ok){
    if(m.token!==token)return s.close(4001)
    clearTimeout(t);ok=true
    if(pc){player=s;send(s,{cmd:'pair',...invite})}
    else{mobile.add(s);send(s,state)}
   }else if(pc){
    if(m.serial!==serial||m.index!==state.index)return
    if(m.failed&&!state.time&&list[m.index+1])choose(m.index+1)
    else update(m)
   }else command(s,m).catch(()=>send(s,{error:'Commande impossible'}))
  }catch{}
 })
}
function serve(pc){
 const server=http.createServer(async(req,res)=>{
  try{
   if(req.method!=='GET'||req.headers.host!==(pc?local:host)){res.writeHead(403);return res.end()}
   const path=req.url.slice(1)
   if(pc&&media(path)){
    const ctrl=new AbortController()
    res.on('close',()=>ctrl.abort())
    const r=await fetch(base+path,{redirect:'error',signal:ctrl.signal,headers:req.headers.range?{range:req.headers.range}:{}})
    for(const k of ['content-type','content-range','accept-ranges','content-length'])if(r.headers.has(k)&&!r.headers.has('content-encoding'))res.setHeader(k,r.headers.get(k))
    res.writeHead(r.status);return await pipeline(Readable.fromWeb(r.body),res)
   }
   const file=pc?({'':'screen.html','screen.js':'screen.js','hls.js':'node_modules/hls.js/dist/hls.min.js'})[path]:({'':'phone.html','phone.js':'phone.js','app.webmanifest':'app.webmanifest'})[path]
   if(typeof file!=='string'){res.writeHead(404);return res.end()}
   res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'text/javascript':'application/manifest+json','Cache-Control':'no-store','X-Frame-Options':'DENY'})
   res.end(fs.readFileSync(__dirname+'/'+file))
  }catch{if(!res.headersSent)res.writeHead(502);res.end()}
 })
 server.on('upgrade',(req,s,h)=>{
  const addr=pc?local:host
  if(req.headers.host!==addr||req.headers.origin!=='http://'+addr)return s.destroy()
  wss.handleUpgrade(req,s,h,ws=>socket(ws,pc))
 })
 return server
}
function relay(lan,online,key){
 const WS=require('ws')
 const s=new WS('wss://matheolelong.ddns.net:8081/salon/pc',{handshakeTimeout:8000,maxPayload:8192})
 const clients=new Map()
 function display(next){invite=next;send(player,{cmd:'pair',...invite})}
 let timer
 function alive(){clearTimeout(timer);timer=setTimeout(()=>s.terminate(),55000)}
 s.on('open',()=>{alive();send(s,{token:key})})
 s.on('ping',alive)
 s.on('error',()=>{})
 s.on('close',()=>{
  clearTimeout(timer)
  for(const client of clients.values())mobile.delete(client)
  display(lan);setTimeout(()=>relay(lan,online,key),5000)
 })
 s.on('message',raw=>{
  try{
   const m=JSON.parse(raw)
   if(m.registered){display(online);return}
   if(m.join){
    const client={readyState:1,send:raw=>send(s,{id:m.join,data:JSON.parse(raw)})}
    clients.set(m.join,client);mobile.add(client);send(client,state)
   }else if(m.leave){
    mobile.delete(clients.get(m.leave));clients.delete(m.leave)
   }else if(clients.has(m.id)&&m.data){
    const client=clients.get(m.id)
    command(client,m.data).catch(()=>send(client,{error:'Commande impossible'}))
   }
  }catch{}
 })
}
async function start(){
 const ip=Object.values(os.networkInterfaces()).flat().find(x=>x.family==='IPv4'&&x.address.startsWith('192.168.5.'))?.address
 if(!ip)throw Error('Connecte le PC au réseau 192.168.5.x puis relance Movix.')
 host=ip+':8795'
 const listen=(s,p,ip)=>new Promise((resolve,reject)=>s.once('error',reject).listen(p,ip,()=>resolve(s.address().port)))
 local='127.0.0.1:'+await listen(serve(true),0,'127.0.0.1')
 await listen(serve(false),8795,ip)
 const key=require('node:crypto').randomBytes(24).toString('hex')
 const url='https://matheolelong.ddns.net:8081/salon/'
 const lan={qr:await qr.toDataURL('http://'+host+'/#'+token,{width:440}),host:'Wi-Fi local • '+host}
 const online={qr:await qr.toDataURL(url+'#'+key,{width:440}),host:'En ligne • 4G / 5G ou Wi-Fi'}
 invite=lan;relay(lan,online,key)
 bounds=(screen.getAllDisplays().find(d=>d.id!==screen.getPrimaryDisplay().id)||screen.getPrimaryDisplay()).bounds
 win=new BrowserWindow({...bounds,fullscreen:true,autoHideMenuBar:true,backgroundColor:'#090a0d',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,autoplayPolicy:'no-user-gesture-required'}})
 win.on('closed',()=>app.quit())
 globalShortcut.register('CommandOrControl+Shift+Q',()=>app.quit())
 powerSaveBlocker.start('prevent-display-sleep')
 await win.loadURL('http://'+local+'/#'+token)
}
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(start).catch(e=>{dialog.showErrorBox('Movix',e.message);app.quit()})
