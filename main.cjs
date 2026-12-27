const {app,BrowserWindow,screen,globalShortcut,powerSaveBlocker,dialog}=require('electron')
const {advance,home,allowed,point,qualifies,control,base,catalog,route,episode}=require('./logic.cjs')
const http=require('node:http'),fs=require('node:fs'),os=require('node:os')
const {WebSocketServer}=require('ws'),qr=require('qrcode')
const token=require('node:crypto').randomBytes(24).toString('hex')
const mobile=new Set(),wss=new WebSocketServer({noServer:true,maxPayload:4096})
let win,web,host,invite,bounds,target,prior,busy=false,mode='idle',error='',nav=0
const send=(s,x)=>{if(s?.readyState===1)s.send(JSON.stringify(x))}
let title='',generation=0,expanded=false
function status(){return {mode,error,title}}
async function api(path){
 const r=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('Serveur Movix • HTTP '+r.status)
 return r.json()
}

function update(x=status()){for(const s of mobile)send(s,x)}
function run(frame,action='read',value=0){
 return frame.executeJavaScript('('+control.toString()+')('+JSON.stringify(action)+','+JSON.stringify(value)+')',action!=='read')
}
let startup=null
function arm(){startup={until:Date.now()+45000,stage:0}}
async function advanceOnce(frames,stamp){
 const job=startup,c=web.webContents
 if(!job||!allowed(c.getURL()))return false
 if(Date.now()>job.until){startup=null;return false}
 const root=c.mainFrame
 for(const frame of [root,...frames.filter(f=>f.parent===root)]){
  if(job!==startup||stamp!==nav)return true
  if(frame!==root&&job.stage>=3)break
  let result
  try{result=await frame.executeJavaScript('('+advance.toString()+')('+job.stage+','+(frame===root)+')',true)}catch{continue}
  if(job!==startup||stamp!==nav)return true
  if(result==='playing'){startup=null;return false}
  if(result==='wait')return true
  if([1,2,3].includes(result)){
   job.stage=result
   if(result===3)startup=null
   return true
  }
 }
 return false
}
async function scan(){
 if(busy||!web||web.isDestroyed()||mode==='idle')return
 busy=true
 const stamp=nav
 try{
  const frames=web.webContents.mainFrame.framesInSubtree.slice(0,30)
  if(await advanceOnce(frames,stamp))return
  const found=await Promise.all(frames.map(async frame=>{
   try{const v=await run(frame);if(v)return {frame,v}}catch{}
  }))
  if(stamp!==nav)return
  const best=found.filter(Boolean).sort((a,b)=>Number(qualifies(b.v))-Number(qualifies(a.v))||b.v.area-a.v.area)[0]
  if(!best){if(target)update({...status(),absent:true});prior=null;target=null;return}
  const {frame,v}=best
  target=frame
  if(!expanded&&qualifies(v)&&prior?.frame===frame&&v.time>prior.v.time+.08){
   startup=null;expanded=true;showTV();run(frame,'full').catch(()=>{})
  }
  prior=best
  if(mode==='tv')update({...status(),time:v.time,duration:v.duration,paused:v.paused})
 }finally{busy=false}
}
function showTV(){
 if(mode!=='loading')return
 mode='tv';web.show();web.setFullScreen(true);web.focus();win.hide();update()
}
function clear(){
 startup=null;generation++;nav++;target=prior=null;expanded=false;error='';title='';mode='idle'
 win.show();web.hide();web.setFullScreen(false);web.webContents.stop()
}
function stop(){
 clear();update();web.webContents.loadURL('about:blank').catch(()=>{})
}
async function launch(m){
 const url=route(m.id,m.ep)
 if(!url)return
 clear()
 const stamp=generation
 title=String(m.title||'Movix').slice(0,160)
 if(m.ep){const [ep,season]=m.ep.split('-');title+=' · S'+season+' É'+ep}
 mode='loading';update()
 web.setBounds(bounds)
 setTimeout(()=>{if(stamp===generation)showTV()},4500)
 const c=web.webContents
 try{
  await c.loadURL(url)
  if(stamp!==generation)return
  if(!m.ep){arm();return}
  const [n,season]=m.ep.split('-').map(Number)
  for(let i=0;i<32&&generation===stamp;i++){
   if(expanded||c.getURL().split(/[?#]/)[0].replace(/\/$/,'')!==url)return
   if(await c.executeJavaScript('('+episode.toString()+')('+n+','+season+')',true)==='ok'){if(stamp===generation)arm();return}
   await new Promise(r=>setTimeout(r,300))
  }
  if(stamp===generation){error='Sélectionne la saison '+season+' et l’épisode '+n+' sur le PC avec le pavé tactile.';update()}
 }catch(e){if(stamp===generation&&e.code!=='ERR_ABORTED'){error='Ouverture impossible. Essaie Recharger.';update()}}
}
function pointer(m){
 const p=point(m,...web.getContentSize())
 if(!p||mode!=='tv')return
 const mouse=(type,data={})=>web.webContents.sendInputEvent({type,...p,...data})
 web.focus();mouse('mouseMove')
 if(m.click){startup=null;mouse('mouseDown',{button:'left',clickCount:1});mouse('mouseUp',{button:'left',clickCount:1})}
 if(m.scroll)mouse('mouseWheel',{deltaX:0,deltaY:m.scroll>0?360:-360})
}
async function command(s,m){
 const c=web.webContents
 switch(m.cmd){
  case 'catalog':
   if(!catalog(m.path,m.id)||typeof m.path!=='string'||!Number.isSafeInteger(m.seq))return
   try{send(s,{reply:m.seq,data:await api(m.path+'?id='+encodeURIComponent(m.id))})}
   catch(e){send(s,{reply:m.seq,error:e.message})}
   return
  case 'play':return launch(m)
  case 'stop':return stop()
  case 'tv':return showTV()
  case 'pointer':return pointer(m)
  case 'reload':if(mode!=='idle'){expanded=false;arm();c.reload()}break
  case 'position':case 'full':case 'toggle':case 'seek':case 'volume':
   if(m.cmd==='toggle')startup=null
   if(!target)return send(s,{...status(),error:'Utilise le pavé tactile pour cliquer sur le lecteur du PC.'})
   if(m.cmd==='volume'&&!(Number.isFinite(m.value)&&m.value>=0&&m.value<=1))return
   if(m.cmd==='position'&&(!Number.isFinite(m.value)||m.value<0))return
   if(m.cmd==='seek'&&![10,-10].includes(m.value))return
   await run(target,m.cmd,Number(m.value)||0);break
 }
}
function displayPair(){
 if(!win||win.isDestroyed())return
 win.webContents.executeJavaScript('document.querySelector("img").src='+JSON.stringify(invite.qr)+';document.querySelector("small").textContent='+JSON.stringify(invite.host+' • Ctrl + Maj + Q pour quitter')).catch(()=>{})
}
function serve(){
 const server=http.createServer((req,res)=>{
  const path=new Map([['/','phone.html'],['/phone.js','phone.js'],['/app.webmanifest','app.webmanifest']]).get(req.url)
  if(!path||req.headers.host!==host){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.js')?'text/javascript':'application/manifest+json','Cache-Control':'no-store','X-Frame-Options':'DENY'})
  res.end(fs.readFileSync(__dirname+'/'+path))
 })
 server.on('upgrade',(req,s,h)=>{
  if(req.headers.host!==host||req.headers.origin!=='http://'+host)return s.destroy()
  wss.handleUpgrade(req,s,h,ws=>{
   const t=setTimeout(()=>ws.close(),5000)
   ws.on('error',()=>{})
   ws.on('close',()=>{clearTimeout(t);mobile.delete(ws)})
   ws.on('message',raw=>{
    try{
     const m=JSON.parse(raw)
     if(!mobile.has(ws)){
      if(m.token!==token)return ws.close(4001)
      clearTimeout(t);mobile.add(ws);send(ws,status())
     }else command(ws,m).catch(()=>send(ws,{...status(),error:'Commande indisponible'}))
    }catch{ws.close()}
   })
  })
 })
 return server
}
function relay(lan,online,key){
 const WS=require('ws')
 const s=new WS('wss://matheolelong.ddns.net:8081/salon/pc',{handshakeTimeout:8000,maxPayload:8192})
 const clients=new Map()
 function display(next){invite=next;displayPair()}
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
    const client={readyState:1,get bufferedAmount(){return s.bufferedAmount},send:raw=>send(s,{id:m.join,data:JSON.parse(raw)})}
    clients.set(m.join,client);mobile.add(client);send(client,status())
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
 await listen(serve(),8795,ip)
 const key=require('node:crypto').randomBytes(24).toString('hex')
 const url='https://matheolelong.ddns.net:8081/salon/'
 const lan={qr:await qr.toDataURL('http://'+host+'/#'+token,{width:440}),host:'Wi-Fi local • '+host}
 const online={qr:await qr.toDataURL(url+'#'+key,{width:440}),host:'En ligne • 4G / 5G ou Wi-Fi'}
 invite=lan
 bounds=(screen.getAllDisplays().find(d=>d.id!==screen.getPrimaryDisplay().id)||screen.getPrimaryDisplay()).bounds
 win=new BrowserWindow({...bounds,fullscreen:true,autoHideMenuBar:true,backgroundColor:'#090a0d',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,autoplayPolicy:'no-user-gesture-required'}})
 win.on('closed',()=>app.quit())
 globalShortcut.register('CommandOrControl+Shift+Q',()=>app.quit())
 powerSaveBlocker.start('prevent-display-sleep')
 await win.loadFile('screen.html')
 displayPair()
 web=new BrowserWindow({x:bounds.x,y:bounds.y,width:412,height:760,frame:false,show:false,backgroundColor:'#090a0d',webPreferences:{partition:'salon-website',sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}})
 const c=web.webContents
 c.setWindowOpenHandler(()=>({action:'deny'}))
 c.session.setPermissionRequestHandler((a,b,cb)=>cb(a===c&&b==='fullscreen'))
 c.session.setPermissionCheckHandler((a,b)=>a===c&&b==='fullscreen')
 c.session.on('will-download',e=>e.preventDefault())
 for(const event of ['will-navigate','will-redirect'])c.on(event,(e,url)=>{if(!allowed(url))e.preventDefault()})
 c.on('did-start-navigation',(_,url,same,main)=>{if(main&&!same){expanded=false;nav++;target=prior=null;error='';update()}})
 c.on('did-fail-load',(_,code,msg,url,main)=>{if(mode!=='idle'&&main&&code!==-3){error='Movix inaccessible • '+code;update()}})
 c.on('render-process-gone',()=>{error='Navigateur arrêté. Recharge la page.';update()})
 web.on('closed',()=>app.quit())
 relay(lan,online,key)
 
 setInterval(()=>scan().catch(()=>{}),700)

}
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(start).catch(e=>{dialog.showErrorBox('Movix',e.message);app.quit()})
