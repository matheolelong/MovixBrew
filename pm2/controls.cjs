'use strict';
// Only interact with the current page's rendered controls.
function choices(pick){
 const result=[];
 for(const node of document.querySelectorAll('button,[role="button"],[role="option"],[role="menuitem"],[role="tab"],[role="combobox"],summary')){
  const label=(node.innerText||node.getAttribute('aria-label')||node.title||'').trim().replace(/\s+/g,' ');
  if(!label||label.length>65||node.disabled||!node.getClientRects().length||getComputedStyle(node).visibility==='hidden')continue;
  if(!/^(?:(?:choisir |changer (?:de )?)?(?:lecteurs?|sources?|serveurs?|langues?)\b|(?:vidzy|movix|mov|fstream|swiftflow|miammiam|frembed|multi|lynx|viper|omega|kisskh|ibdov|vf|vff|vo|vostfr)\b|lecture$|voir une publicité$|lancer la lecture$)/i.test(label)||/vip|extension|abonnement|premium|télécharger/i.test(label))continue;
  if(result.includes(label))continue;
  if(pick===label){node.click();return true}
  result.push(label);
  if(result.length>=32)break;
 }
 return pick?false:result;
}
function videoState(action){
 const v=Array.from(document.querySelectorAll('video')).filter(el=>{
  const r=el.getBoundingClientRect();
  return r.width>=240&&r.height>=120&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(el).visibility!=='hidden'&&el.readyState>=1;
 }).sort((a,b)=>b.clientWidth-a.clientWidth)[0];
 if(!v)return null;
 if(action==='play'&&v.paused)v.play().catch(()=>{});
 if(action==='pause')v.pause();
 if(action==='toggle'){if(v.paused)v.play().catch(()=>{});else v.pause()}
 if((action==='next'||action==='prev')&&Number.isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+(action==='next'?10:-10)));
 if(action==='expand'&&v.paused)v.play().catch(()=>{});
 if(action==='expand'&&!document.fullscreenElement&&v.requestFullscreen)v.requestFullscreen().catch(()=>{});
 return {time:v.currentTime,duration:v.duration||0,paused:v.paused,full:document.fullscreenElement===v,ended:v.ended};
}
async function control(page,action,label){
 if(!page||page.isClosed())throw Error('closed');
 if(action==='select'){
  if(!label||!await page.evaluate(choices,label))throw Error('stale');
  return {};
 }
 if(action==='restore'||action==='menu'){
  await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen()});
  if(action==='menu')await Promise.all(page.frames().map(f=>f.evaluate(videoState,'pause').catch(()=>{})));
  return {};
 }
 const list=await page.evaluate(choices,null);
 for(const frame of page.frames()){
  try{
   if(frame.parentFrame()){
    const el=await frame.frameElement();
    const box=await el.boundingBox();await el.dispose();
    if(!box||box.width<240||box.height<120||box.y+box.height<0||box.y>720)continue;
   }
   const video=await frame.evaluate(videoState,action);
   if(video)return {list,video};
  }catch{}
 }
 return {list};
}
module.exports={choices,videoState,control};
