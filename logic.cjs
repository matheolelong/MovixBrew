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
 if(action==='position'&&isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,n))
 if(action==='seek'&&isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+n))
 if(action==='full'&&!document.fullscreenElement){v.controls=true;v.requestFullscreen().catch(()=>{})}
 if(action==='exit'){
  v.pause()
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 }
 return {area,time:v.currentTime,duration:v.duration||0,paused:v.paused,muted:v.muted||!v.volume,ready:v.readyState}
}
const base='https://matheolelong.ddns.net:8081/movix/'
function catalog(path,id){
 return typeof id==='string'&&({page:/^[0-3]$/,details:/^(movie|tv)\/\d{1,10}$/,season:/^tv\/\d{1,10}\/season\/\d{1,4}$/,search:/^.{1,90}$/}[path])?.test?.(id)
}
function route(id,ep=''){
 if(typeof id!=='string'||typeof ep!=='string')return
 if(/^movie\/\d{1,10}$/.test(id)&&!ep)return home+'watch/'+id
 if(/^tv\/\d{1,10}$/.test(id)&&/^\d{1,5}-\d{1,4}$/.test(ep))return home+id
}
function episode(n,season){
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f\u200b-\u200f]/g,'').replace(/\s+/g,' ').trim()
 const text=b=>normalize(b.innerText||b.textContent)
 const visible=b=>b.getClientRects().length&&!b.disabled&&b.getAttribute('aria-disabled')!=='true'
 const labels=Array.from(document.querySelectorAll('button,[role="button"],[role="tab"],a')).filter(visible)
 // Prefer an explicit season/episode pair over numbered cards and season tabs.
 const pair=/^(?:(?:commencer|reprendre|continuer|regarder|lire|lecture|lancer)\s*(?:[:\-–]\s*)?)?s(?:aison)?\s*(\d+)\s*[-–·:\/]?\s*e(?:pisode|p)?\.?\s*(\d+)(?!\d)(?:$|\s|[-–:])/i
 for(const b of labels){
  const values=[text(b),normalize(b.getAttribute('aria-label')),normalize(b.getAttribute('title'))]
  const match=values.map(value=>pair.exec(value)).find(Boolean)
  if(match&&Number(match[1])===season&&Number(match[2])===n){
   b.click();return 'ok'
  }
 }
 const pick=new RegExp('^Saison\\s+'+season+'$','i')
 const select=Array.from(document.querySelectorAll('select')).find(s=>Array.from(s.options).some(o=>pick.test(o.text.trim())))
 if(select){
  const o=Array.from(select.options).find(o=>pick.test(o.text.trim()))
  if(select.value!==o.value){select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));return 'wait'}
 }else{
  const tab=labels.find(b=>pick.test(text(b)))
  if(tab&&!tab.dataset.salonChosen){tab.dataset.salonChosen='1';tab.click();return 'wait'}
  if(!tab&&season!==1)return 'wait'
 }
 const matches=labels.filter(b=>{
  const match=/^(?:episode\s+(\d+)(?=$|\s|[.:\-–])|(\d+)\.\s+)/i.exec(text(b))
  return match&&Number(match[1]||match[2])===n
 })
 if(matches.length!==1)return 'wait'
 matches[0].click();return 'ok'
}
module.exports={home,allowed,point,qualifies,control,base,catalog,route,episode}
