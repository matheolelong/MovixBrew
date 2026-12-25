'use strict';
// Only interact with the current page's rendered controls.
function choices(pick){
 const result=[];
 for(const node of document.querySelectorAll('button,[role="button"],[role="option"],[role="menuitem"],[role="tab"],[role="combobox"],summary')){
  let label=(node.innerText||node.getAttribute('aria-label')||node.title||'').normalize('NFC').replace(/^[\p{S}\p{P}\p{Z}\p{Cf}\p{M}\s]+/u,'').replace(/\s+/g,' ').trim().replace(/^(?:(?:Default|VFQ?|VFF|VOSTFR|MULTI|FR|VO|HD|4K|\d{3,4}p)\s*[-–—:|]\s*)+/i,'');
  if(/^lancer maintenant(?:\s+\d+\s+prêts?(?:,\s*sans attendre les autres)?)?$/i.test(label)&&!node.closest?.('a,form'))label='Lancer maintenant';
  if(!label||label.length>65||node.disabled||!node.getClientRects().length||getComputedStyle(node).visibility==='hidden')continue;
  if(!/^(?:(?:choisir |changer (?:de )?)?(?:lecteurs?|sources?|serveurs?|langues?)\b|(?:vodix|swiftflux|voe|uqload|bysebuho|vidara|embedorigin|emmmmbed|lulustream|wishonly|coflix|smoothpre|doodstream|lplaygo|savefiles|vidmoly|hanerix|anonmp4|frstream|dropload|supervideo|mixdrop|vidzy|vidy|111movies|videasy|vidlink|vidsrc\.(?:io|wtf)|movix|mov|fstream|swiftflow|miammiam|frembed|multi|lynx|viper|omega|kisskh|ibdov|vf|vff|vo|vostfr)\b|lancer maintenant$|lecture$|voir une publicité$|lancer la lecture$)/i.test(label)||/vip|extension|abonnement|premium|télécharger/i.test(label))continue;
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
  return r.width>=240&&r.height>=120&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(el).visibility!=='hidden';
 }).sort((a,b)=>b.clientWidth-a.clientWidth)[0];
 if(!v)return null;
 if(v.readyState===0)return {pending:true};
 if(action==='play'&&v.paused)v.play().catch(()=>{});
 if(action==='pause')v.pause();
 if(action==='toggle'){if(v.paused)v.play().catch(()=>{});else v.pause()}
 if((action==='next'||action==='prev')&&Number.isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+(action==='next'?10:-10)));
 if(action==='expand'&&v.paused)v.play().catch(()=>{});
 if(action==='expand'){
  // Stay inside the measured X11 capture rectangle during CSS expansion.
  if(!v.hasAttribute('data-screen')){
   v.setAttribute('data-screen',v.style.cssText);
   v.style.cssText+=';position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;object-fit:contain!important;background:black!important;z-index:2147483647!important';
  }
 }
 if(action==='pauseMenu'){
  v.pause();
  if(v.hasAttribute('data-screen')){v.style.cssText=v.getAttribute('data-screen');v.removeAttribute('data-screen')}
 }
 const rect=v.getBoundingClientRect();
 return {clean:v.hasAttribute?.("data-screen")||false,time:v.currentTime,duration:v.duration||0,paused:v.paused,full:document.fullscreenElement===v||(rect.width>=innerWidth-3&&rect.height>=innerHeight-3&&Math.abs(rect.top)<3),ended:v.ended};
}
function isolateScreen(){
 if(document.getElementById('movix-cinema-layer'))return;
 const style=document.createElement('style');
 style.id='movix-cinema-layer';
 style.textContent='html:has([data-screen]),html:has([data-screen]) *{cursor:none!important} html:has([data-screen]) body *:not([data-screen]):not(:has([data-screen])){visibility:hidden!important} [data-screen]{visibility:visible!important;cursor:none!important}';
 document.head.appendChild(style);
}
function visibleError(){
 const t=(document.body?.innerText||'').trim().slice(0,600);
 const code=t.match(/(?:^|\n|HTTP(?:\/[\d.]+)?\s+|(?:erreur|error|status|code)\s*[:=-]?\s*)(403|502)(?:\b|$)/i);
 if(code)return code[1];
 if(/lecture impossible|bad gateway|403 forbidden/i.test(t))return 'playback';
 return '';
}
async function control(page,action,label,relay){
 if(!page||page.isClosed())throw Error('closed');
 if(action==='select'){
  if(relay&&!/^(sources?|lecteurs?)\b/i.test(label))relay.reset();
  // Restore web controls when switching after a stalled fullscreen stream.
  if(await page.evaluate(()=>!!document.querySelector('[data-screen]')))await control(page,'menu');
  if(!label||!await page.evaluate(choices,label))throw Error('stale');
  return {};
 }
 if(action==='restore'||action==='menu'){
  await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen()});
  await Promise.all(page.frames().map(f=>f.evaluate(()=>{for(const n of document.querySelectorAll('iframe[data-screen]')){n.style.cssText=n.getAttribute('data-screen');n.removeAttribute('data-screen')}}).catch(()=>{})));
  if(action==='menu')await Promise.all(page.frames().map(f=>f.evaluate(videoState,'pauseMenu').catch(()=>{})));
  return {};
 }
 const list=await page.evaluate(choices,null);
 if(action==='advance'){
  if(list.includes('Lancer maintenant'))return {clicked:await page.evaluate(choices,'Lancer maintenant'),stage:'launch'};
  const prompt=await page.evaluate(()=>{
   const t=document.body.innerText;
   if(/Une pub et c.est parti/i.test(t)&&/fenêtre pub/i.test(t))return 'Voir une publicité';
   if(/Merci pour ton aide/i.test(t))return 'Lecture';
   return '';
  });
  if(prompt&&list.includes(prompt))return {clicked:await page.evaluate(choices,prompt)};
  // A real pointer gesture may be required before the frame loads metadata.
  for(const frame of page.frames()){
   if(!frame.parentFrame())continue;
   try{
    if(!await frame.evaluate(()=>Array.from(document.querySelectorAll('video')).some(v=>v.readyState===0&&v.clientWidth>=240)))continue;
    const play=frame.getByRole('button',{name:/^(?:▶️?\s*)?(lecture|play( video)?|lancer la lecture|lire la vidéo)$/i}).first();
    if(await play.isVisible()&&!await play.evaluate(b=>!!b.closest('a,form'))){
     await play.click({timeout:950});
     return {clicked:true,stage:'iframe-pointer'};
    }
   }catch{}
  }
  for(const frame of page.frames()){
   const clicked=await frame.evaluate(()=>{
    for(const b of document.querySelectorAll('button,[role=button],.vjs-big-play-button,.jw-icon-display')){
     const t=(b.getAttribute('aria-label')||b.title||b.innerText||'').trim().replace(/^[^a-z]+/i,'');
     if(!b.getClientRects().length||b.closest('a,form')||b.disabled)continue;
     if(/^(play( video)?|lecture|lancer la lecture|regarder maintenant|lire la vidéo)$/i.test(t)||b.matches('.vjs-big-play-button,.jw-icon-display')){b.click();return true}
    }
    return false;
   }).catch(()=>false);
   if(clicked)return {clicked:true,stage:frame.parentFrame()?'iframe':'page'};
  }
  return {clicked:false};
 }
 let pending=false,unavailable=false,readerError='';
 for(const frame of page.frames()){
  try{
   if(frame.parentFrame()){
    const el=await frame.frameElement();
    const box=await el.boundingBox();await el.dispose();
    if(!box||box.width<240||box.height<120||box.y+box.height<0||box.y>720)continue;
   }
   if(action==='state'&&frame.parentFrame()){
    const error=relay?.error?.(frame)||await frame.evaluate(visibleError);
    if(error)readerError=error;
   }
   if(action==='state'&&relay?.early){
    const direct=await relay.early(frame).catch(()=>null);
    if(direct)return {list,direct};
   }
   const video=await frame.evaluate(videoState,action);
   if(video&&!video.pending&&action==='expand')await frame.evaluate(isolateScreen);
   if(video?.pending){pending=true;continue}
   if(video&&relay&&action==='state'){
    const direct=await relay.source(frame);
    if(direct)return {list,direct};
    unavailable=true;continue;
   }
   if(video&&frame.parentFrame()){
    for(let child=frame;child.parentFrame();child=child.parentFrame()){
     const host=await child.frameElement();
     if(action==='expand')await child.parentFrame().evaluate(isolateScreen);
     const fits=await host.evaluate((node,op)=>{
      if(op==='expand'&&!node.hasAttribute('data-screen')){
       node.setAttribute('data-screen',node.style.cssText);
       node.style.cssText+=';position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483647!important;background:black!important';
      }
      const r=node.getBoundingClientRect();
      return document.fullscreenElement===node||(r.width>=innerWidth-3&&r.height>=innerHeight-3&&Math.abs(r.top)<3)
     },action);
     await host.dispose();if(!fits)video.full=false;
    }
   }
   if(video)return {list,video};
  }catch{}
 }
 return {list,pending,unavailable,readerError};
}
module.exports={visibleError,choices,videoState,control};
