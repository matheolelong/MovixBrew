const v=document.querySelector('video'),home=document.querySelector('main')
const ws=new WebSocket('ws://'+location.host)
ws.onopen=()=>ws.send(JSON.stringify({token:location.hash.slice(1)}))
let h,current,levels=[],failed=false
function report(extra={}){
 if(!current||ws.readyState!==1||failed&&!extra.failed)return
 const {serial,index}=current
 ws.send(JSON.stringify({serial,index,time:v.currentTime||0,duration:v.duration||0,paused:v.paused,volume:v.volume,levels,height:v.videoHeight,loading:v.readyState<3&&!failed,...extra}))
}
function save(){
 if(current&&v.currentTime>4&&isFinite(v.duration))localStorage.setItem(current.key,v.duration-v.currentTime<15?'0':String(v.currentTime))
}
function reset(){
 save();current=null;failed=false;levels=[]
 v.onended=v.onloadedmetadata=v.onerror=null
 if(h)h.destroy()
 h=null;v.pause();v.removeAttribute('src');v.load()
}
function start(m){
 reset();current=m;home.style.display='none'
 function fail(){
  if(current!==m||failed)return
  failed=true;report({failed:true,error:'Lecture impossible. Essaie une autre source.'})
 }
 v.onerror=fail
 v.onended=()=>{localStorage.removeItem(m.key);report({ended:true})}
 v.onloadedmetadata=()=>{
  const t=Number(localStorage.getItem(m.key))
  if(t>0&&t<v.duration-15)v.currentTime=t
  v.play().catch(fail)
 }
 if(m.src.hls&&Hls.isSupported()){
  h=new Hls({maxBufferLength:22})
  h.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)fail()})
  h.on(Hls.Events.MANIFEST_PARSED,()=>{levels=h.levels.map(l=>l.height?l.height+'p':Math.round(l.bitrate/1000)+' kb/s')})
  h.loadSource(m.src.url);h.attachMedia(v)
 }else v.src=m.src.url
 setTimeout(()=>{if(current===m&&!v.currentTime&&v.readyState<2)fail()},18000)
}
ws.onmessage=e=>{
 const m=JSON.parse(e.data),n=m.value
 if(m.cmd==='pair'){document.querySelector('img').src=m.qr;document.querySelector('small').textContent=m.host+'   •   Ctrl + Maj + Q pour quitter'}
 if(m.cmd==='play')start(m)
 if(m.cmd==='stop'){reset();home.style.display='flex'}
 if(m.cmd==='toggle')v.paused?v.play().catch(()=>{}):v.pause()
 if(m.cmd==='seek'&&isFinite(v.duration)&&Number.isFinite(n))v.currentTime=Math.max(0,Math.min(v.duration,n))
 if(m.cmd==='volume'&&n>=0&&n<=1)v.volume=n
 if(m.cmd==='quality'&&h&&Number.isInteger(n)&&n>=-1&&n<levels.length)h.currentLevel=n
}
setInterval(()=>report(),750);setInterval(save,5000)
