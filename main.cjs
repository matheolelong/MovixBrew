const {app,BrowserWindow,screen,globalShortcut,powerSaveBlocker,dialog}=require('electron')
const {home,allowed,point,qualifies,control}=require('./logic.cjs')
const http=require('node:http'),fs=require('node:fs'),os=require('node:os')
const {WebSocketServer}=require('ws'),qr=require('qrcode')
const token=require('node:crypto').randomBytes(24).toString('hex')
const mobile=new Set(),wss=new WebSocketServer({noServer:true,maxPayload:4096})
let win,web,host,invite,bounds,target,prior,busy=false,lastClick=0,mode='browse',error='',nav=0
const send=(s,x)=>{if(s?.readyState===1)s.send(JSON.stringify(x))}
function status(){return {mode,error}}
function update(x=status()){for(const s of mobile)send(s,x)}
function run(frame,action='read',value=0){
 return frame.executeJavaScript('('+control.toString()+')('+JSON.stringify(action)+','+JSON.stringify(value)+')',action!=='read')
}
async function scan(){
 if(busy||!web||web.isDestroyed()||!mobile.size&&mode==='browse')return
 busy=true
 const stamp=nav
 try{
  const frames=web.webContents.mainFrame.framesInSubtree.slice(0,30)
  const found=await Promise.all(frames.map(async frame=>{
   try{const v=await run(frame);if(v)return {frame,v}}catch{}
  }))
  if(stamp!==nav)return
  const best=found.filter(Boolean).sort((a,b)=>Number(qualifies(b.v))-Number(qualifies(a.v))||b.v.area-a.v.area)[0]
  if(!best){prior=null;target=null;return}
  const {frame,v}=best
  target=frame
  if(mode==='browse'&&qualifies(v)&&Date.now()-lastClick<90000&&prior?.frame===frame&&v.time>prior.v.time+.08)showTV(true)
  prior=best
  if(mode==='tv')update({...status(),time:v.time,duration:v.duration,paused:v.paused})
 }finally{busy=false}
}
function showTV(full){
 if(mode==='tv')return
 mode='tv';nav++;error=''
 web.setBounds(bounds);web.show();web.setFullScreen(true);web.focus();win.hide()
 update()
 if(full&&target)run(target,'full').catch(()=>{})
}
async function browse(){
 nav++;lastClick=0;prior=null;mode='browse';error=''
 win.show();web.hide()
 if(target)await run(target,'exit').catch(()=>{})
 web.setFullScreen(false);web.setContentSize(412,760)
 update()
}
let capturing=false
async function preview(){
 if(capturing||!web||web.isDestroyed())return
 const viewers=[...mobile].filter(s=>s.until>Date.now()&&s.bufferedAmount<500000)
 if(!viewers.length)return
 capturing=true
 const stamp=nav
 try{
  const [width,height]=web.getContentSize()
  let image=await web.webContents.capturePage({x:0,y:0,width,height},{stayHidden:true,stayAwake:true})
  if(image.isEmpty()||nav!==stamp)return
  const w=mode==='tv'?800:540
  if(image.getSize().width>w)image=image.resize({width:w})
  const data=image.toJPEG(68).toString('base64')
  for(const s of viewers)if(s.last!==data){s.last=data;send(s,{preview:data,mode})}
 }finally{capturing=false}
}
async function input(m){
 const c=web.webContents
 if(!c.debugger.isAttached())c.debugger.attach()
 const dispatch=(name,p)=>c.debugger.sendCommand('Input.'+name,p)
 if(m.cmd==='text'&&typeof m.value==='string'&&m.value.length<=150)return dispatch('insertText',{text:m.value})
 if(m.cmd==='key'&&['Enter','Backspace','Escape'].includes(m.value)){
  const key=m.value
  for(const type of ['keyDown','keyUp'])await dispatch('dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:{Enter:13,Backspace:8,Escape:27}[key],text:type==='keyDown'&&key==='Enter'?'\r':''})
  return
 }
 const p=point(m,...web.getContentSize())
 if(!p)return
 const mouse=(type,opts={})=>dispatch('dispatchMouseEvent',{type,...p,...opts})
 if(m.cmd==='scroll'&&Number.isFinite(m.value))return mouse('mouseWheel',{deltaX:0,deltaY:Math.max(-1200,Math.min(1200,m.value))})
 if(m.cmd==='tap'){
  lastClick=Date.now()
  await mouse('mouseMoved')
  await mouse('mousePressed',{button:'left',clickCount:1})
  await mouse('mouseReleased',{button:'left',clickCount:1})
 }
}
async function command(s,m){
 const c=web.webContents
 switch(m.cmd){
  case 'watch':s.until=m.value?Date.now()+12000:0;if(m.value&&!s.last)await preview();break
  case 'tap':case 'scroll':case 'text':case 'key':await input(m);break
  case 'tv':showTV(false);break
  case 'browse':await browse();break
  case 'home':await browse();await c.loadURL(home);break
  case 'back':if(mode==='tv')await browse();else if(c.navigationHistory.canGoBack())c.navigationHistory.goBack();break
  case 'reload':c.reload();break
  case 'full':case 'toggle':case 'seek':case 'volume':
   if(!target)return send(s,{...status(),error:'Utilise les commandes visibles du site.'})
   if(m.cmd==='volume'&&!(Number.isFinite(m.value)&&m.value>=0&&m.value<=1))return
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
 c.session.setPermissionRequestHandler((a,b,cb)=>cb(false))
 c.session.setPermissionCheckHandler(()=>false)
 c.session.on('will-download',e=>e.preventDefault())
 for(const event of ['will-navigate','will-redirect'])c.on(event,(e,url)=>{if(!allowed(url))e.preventDefault()})
 c.on('did-start-navigation',(_,url,same,main)=>{if(main&&!same){nav++;target=prior=null;error='';update()}})
 c.on('did-fail-load',(_,code,msg,url,main)=>{if(main&&code!==-3){error='Movix inaccessible • '+code;update()}})
 c.on('render-process-gone',()=>{error='Navigateur arrêté. Recharge la page.';update()})
 web.on('closed',()=>app.quit())
 relay(lan,online,key)
 setInterval(()=>preview().catch(()=>{}),300)
 setInterval(()=>scan().catch(()=>{}),700)
 c.loadURL(home).catch(()=>{error='Movix inaccessible';update()})
}
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(start).catch(e=>{dialog.showErrorBox('Movix',e.message);app.quit()})
