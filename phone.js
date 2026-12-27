const $=s=>document.querySelector(s),view=$('#view')
const key=location.hash.slice(1)||sessionStorage.salonKey
if(location.hash){sessionStorage.salonKey=key;history.replaceState(null,'',location.pathname)}
let ws,mode='',mirror=false,start,online=false
function send(cmd,fields={}){if(online&&ws?.readyState===1)ws.send(JSON.stringify({cmd,...fields}))}
function watch(){send('watch',{value:!document.hidden&&(mode==='browse'||mirror)})}
function draw(){
 const tv=mode==='tv'
 $('#panel').hidden=!tv;$('#site').hidden=tv&&!mirror;$('#show').hidden=tv
 $('#mirror').textContent=mirror?'Fermer l’aperçu':'Voir le site'
 $('#hint').textContent='Touche le site pour cliquer. Glisse pour défiler. Pour écrire, touche d’abord le champ sur le site.'
 watch()
}
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
function connect(){
 if(!key){$('#status').textContent='En attente du QR code';return}
 const c=ws=new WebSocket(location.protocol==='https:'?'wss://'+location.host+'/salon/socket':'ws://'+location.host)
 c.onopen=()=>c.send(JSON.stringify({token:key}))
 c.onclose=e=>{
  if(c!==ws)return
  online=false
  $('#status').textContent=e.code===4001?'Scanne le QR du PC':'Reconnexion…'
  if(e.code!==4001)setTimeout(()=>{if(c===ws)connect()},2000)
 }
 c.onmessage=e=>{
  if(c!==ws)return
  const m=JSON.parse(e.data)
  if(!['tv','browse'].includes(m.mode)){$('#error').textContent='Mets aussi à jour le programme Windows.';return}
  if(m.preview&&mode&&m.mode!==mode)return
  if(!online||mode!==m.mode){
   online=true;mode=m.mode;mirror=false;$('#status').textContent='● PC connecté';draw()
  }
  if(m.preview){view.src='data:image/jpeg;base64,'+m.preview;return}
  $('#error').textContent=m.error||''
  if(m.time!=null){
   $('#time').textContent=clock(m.time)+(m.duration?' / '+clock(m.duration):'')
   $('#toggle').textContent=m.paused?'Lecture':'Pause'
  }
 }
}
for(const b of document.querySelectorAll('[data-cmd]'))b.onclick=()=>send(b.dataset.cmd)
$('#mirror').onclick=()=>{mirror=!mirror;draw()}
$('#toggle').onclick=()=>send('toggle')
$('#minus').onclick=()=>send('seek',{value:-10})
$('#plus').onclick=()=>send('seek',{value:10})
$('#volume').oninput=e=>send('volume',{value:Number(e.target.value)})
$('#erase').onclick=()=>send('key',{value:'Backspace'})
$('#enter').onclick=()=>send('key',{value:'Enter'})
$('form').onsubmit=e=>{
 e.preventDefault();const field=$('form input')
 if(field.value)send('text',{value:field.value})
 field.value='';field.blur()
}
function pos(e){
 const r=view.getBoundingClientRect(),clip=x=>Math.max(0,Math.min(1,x))
 return {x:clip((e.clientX-r.left)/r.width),y:clip((e.clientY-r.top)/r.height)}
}
view.onpointerdown=e=>{
 if(!e.isPrimary)return
 view.setPointerCapture(e.pointerId)
 start={...pos(e),id:e.pointerId,last:e.clientY,moved:false}
}
view.onpointercancel=()=>start=null
view.onpointermove=e=>{
 if(!start||start.id!==e.pointerId)return
 const d=start.last-e.clientY
 if(Math.abs(d)<6)return
 start.moved=true;start.last=e.clientY
 send('scroll',{...pos(e),value:d*(mode==='tv'?1080:760)/view.clientHeight})
}
view.onpointerup=e=>{
 if(!start||start.id!==e.pointerId)return
 if(!start.moved)send('tap',pos(e))
 start=null
}
view.onwheel=e=>{e.preventDefault();send('scroll',{...pos(e),value:e.deltaY})}
setInterval(watch,5000)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)watch()
 else{online=false;ws?.close();connect()}
})
connect()