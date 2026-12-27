const home='https://movix.show/'
function allowed(url){
 return typeof url==='string'&&url.startsWith(home)
}
function point(m,w,h){
 if(![m.x,m.y].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return null
 return {x:Math.round(m.x*(w-1)),y:Math.round(m.y*(h-1))}
}
function qualifies(v){
 return !!v&&!v.paused&&!v.muted&&v.area>=22000&&v.time>0&&v.ready>=2&&(!v.duration||v.duration>=45)
}
// This function runs inside each web frame. Only return playback state.
function control(action,n){
 let video,area=0
 for(const v of document.querySelectorAll('video')){
  const r=v.getBoundingClientRect()
  const a=Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))*Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))
  if(a>area&&getComputedStyle(v).visibility!=='hidden'){video=v;area=a}
 }
 if(!video)return null
 const v=video
 if(action==='toggle'){if(v.paused)v.play().catch(()=>{});else v.pause()}
 if(action==='volume'){v.muted=false;v.volume=n}
 if(action==='seek'&&isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+n))
 if(action==='full'&&!document.fullscreenElement){v.controls=true;v.requestFullscreen().catch(()=>{})}
 if(action==='exit'){
  v.pause()
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 }
 return {area,time:v.currentTime,duration:v.duration||0,paused:v.paused,muted:v.muted||!v.volume,ready:v.readyState}
}
module.exports={home,allowed,point,qualifies,control}
