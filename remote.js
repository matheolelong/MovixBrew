// Movix TV remote control for TizenBrew. ES5 for Samsung 2017.
(function(){
 'use strict';
 var origin='https://matheolelong.ddns.net:8081',prefix='movix-remote-v1:',timer;
 if(window.__movixTVRemote||location.protocol!=='https:')return;
 function toast(text){
  if(!document.body)return;
  var box=document.getElementById('movixTVkeys');
  if(!box){
   box=document.createElement('div');box.id='movixTVkeys';
   box.style.cssText='position:fixed;z-index:2147483647;top:7%;left:50%;transform:translateX(-50%);background:rgba(12,12,12,.94);color:white;padding:1.1vh 1.6vw;border-radius:1vw;font:bold 1.45vw Arial;pointer-events:none;white-space:nowrap';
   document.body.appendChild(box)
  }
  box.textContent=text;box.style.display='block';clearTimeout(timer);
  timer=setTimeout(function(){box.style.display='none'},2700)
 }
 function consume(e){e.preventDefault();e.stopImmediatePropagation()}
 function control(k){return [13,37,38,39,40,415,19,10252,412,417,8,27,10009].indexOf(k)>=0}
 if(window===window.top){
  if(location.origin!==origin||location.pathname.indexOf('/movix/')!==0)return;
  window.__movixTVRemote=true;
  var current=null,ready=false,previous='',pending=0,since=0;
  function menu(){var p=document.getElementById('panel');return p&&p.style.display==='block'}
  function button(cls){var b=document.querySelector('#player .'+cls);if(b)b.click();else if(cls==='exitMovie'){
   var ev=document.createEvent('Event');ev.initEvent('keydown',true,true);ev.keyCode=27;document.dispatchEvent(ev)
  }}
  function send(cmd){if(current&&current.contentWindow)current.contentWindow.postMessage(prefix+cmd,'*')}
  function inspect(){
   var f=document.querySelector('#player iframe.external');
   if(f!==current){current=f;ready=false;previous='';pending=0;since=Date.now();
    if(f)f.addEventListener('load',function(){if(current===f){ready=false;previous='';since=Date.now();inspect()}})
   }
   if(!current)return;
   if(!ready){send('arm');return}
   var state=menu()?'suspend':'active';
   if(previous!==state){
    previous=state;send(state);
    if(state==='active')current.focus()
   }
  }
  window.addEventListener('message',function(e){
   if(!current||e.source!==current.contentWindow||typeof e.data!=='string'||e.data.indexOf(prefix)!==0)return;
   var msg=e.data.slice(prefix.length);
   if(msg==='ready'){
    ready=true;previous='';inspect();
    if(pending&&!menu())send('key'+pending);pending=0;return
   }
   if(!ready||menu())return;
   if(msg==='back')button('exitMovie');
   if(msg==='menu'){current.blur();button('sourceMenu');inspect()}
  });
  window.addEventListener('keydown',function(e){
   inspect();var k=e.keyCode;
   if(!current||menu()||!control(k)||k===8||k===27||k===10009||k===38)return;
   consume(e);
   if(k===13&&e.repeat)return;
   if(!ready){
    if(Date.now()-since>5000){toast('Module non détecté    ↑ Autres lecteurs');return}
    pending=k;send('arm');
    toast('Connexion au lecteur…   ↑ Autres lecteurs');return
   }
   current.focus();send('key'+k)
  },true);
  setInterval(inspect,300);inspect();return
 }
 // No interaction with nested advert frames or unrelated tabs.
 if(window.parent!==window.top)return;
 window.__movixTVRemote=true;
 var armed=false,active=false,played=false,selected=null,oldOutline='',watch=0;
 function tell(cmd){window.parent.postMessage(prefix+cmd,origin)}
 function area(el){
  var r=el.getBoundingClientRect(),s=window.getComputedStyle(el);
  if(s.visibility==='hidden'||s.display==='none'||s.opacity==='0')return 0;
  return Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))*Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))
 }
 function video(){
  var nodes=document.querySelectorAll('video'),v=null,best=0;
  for(var i=0;i<nodes.length;i++){var a=area(nodes[i]);if(a>best){v=nodes[i];best=a}}
  return v
 }
 function playButton(){
  var nodes=document.querySelectorAll('.jw-display-icon-container .jw-icon-display,.jw-display-icon-container,.vjs-big-play-button,.plyr__control--overlaid,.fp-play,.mejs__overlay-play,[data-plyr="play"],button,[role="button"],.jw-icon-playback,[aria-label],[title]');
  var best=0,target=null;
  for(var i=0;i<nodes.length;i++){
   var b=nodes[i],label=(b.getAttribute('aria-label')||b.getAttribute('title')||b.textContent||'').trim();
   if(b.disabled||b.closest('a,form')||b.getAttribute('aria-hidden')==='true')continue;
   if(!b.matches('.jw-icon-display,.jw-display-icon-container,.vjs-big-play-button,.plyr__control--overlaid,.fp-play,.mejs__overlay-play,.jw-icon-playback,[data-plyr="play"]')&&!/^(?:play|play video|lecture|lire|lancer la lecture|lire la vidéo|reproduire)(?:\s*\([^)]*\))?$/i.test(label))continue;
   var score=area(b);
   if(score>best){target=b;best=score}
  }
  return target
 }
 function clear(){if(selected){selected.style.outline=oldOutline;selected=null}}
 function select(show){
  clear();selected=playButton()||video();
  if(selected){
   oldOutline=selected.style.outline;
   if(selected.tagName!=='VIDEO')selected.style.outline='4px solid #fff';
   if(selected.tabIndex<0)selected.setAttribute('tabindex','-1');
   selected.focus()
  }
  if(show)toast(selected?'▶ Lecture    OK pour démarrer    ↑ Lecteurs':'Lecteur en préparation…    ↑ Lecteurs');
  return selected
 }
 function report(){
  var v=video();
  if(v&&!v.paused&&!v.ended){played=true;clear();var hint=document.getElementById('movixTVkeys');if(hint)hint.style.display='none';return true}
  return false
 }
 function key(k){
  if(k===8||k===27||k===10009){tell('back');return}
  if(k===38){tell('menu');return}
  var v=video();report();
  if(k===37||k===39||k===40||k===412||k===417){
   if(played&&k===40){toast('OK Pause / Lecture    ← → 10 s    ↑ Lecteurs');return}
   if(!played||!v){select(true);return}
   try{v.currentTime=Math.max(0,Math.min(v.duration||Infinity,v.currentTime+((k===37||k===412)?-10:10)));toast(k===37||k===412?'−10 s':'+10 s')}catch(ignore){}
   return
  }
  if(k===19){if(v)v.pause();return}
  if(v&&!v.paused&&!v.ended){if(k!==415){v.pause();toast('Pause')}return}
  var b=playButton();
  if(!played&&b)b.click();
  else if(v){
   try{var p=v.play();if(p&&p.catch)p.catch(function(){if(active&&!report())select(true)})}catch(ignore){select(true)}
  }else if(b)b.click();else select(true);
  clearTimeout(watch);watch=setTimeout(function(){if(active&&!report())toast('Pas de démarrage détecté    ↑ Changer de lecteur')},5000)
 }
 window.addEventListener('message',function(e){
  if(e.origin!==origin||e.source!==window.parent||typeof e.data!=='string'||e.data.indexOf(prefix)!==0)return;
  var msg=e.data.slice(prefix.length);
  if(msg==='arm'){armed=true;tell('ready');return}
  if(!armed)return;
  if(msg==='suspend'){active=false;clear();return}
  if(msg==='active'){active=true;if(!report()&&!played)select(true);return}
  if(active&&/^key\d+$/.test(msg)&&control(Number(msg.slice(3))))key(Number(msg.slice(3)))
 });
 window.addEventListener('keydown',function(e){
  if(!active||!control(e.keyCode))return;
  if(e.keyCode===13&&!played&&selected&&selected.tagName==='BUTTON'&&document.activeElement===selected&&selected===playButton()&&!e.repeat)return;
  consume(e);if(!e.repeat||[37,39,412,417].indexOf(e.keyCode)>=0)key(e.keyCode)
 },true);
 window.addEventListener('keyup',function(e){if(active&&control(e.keyCode))consume(e)},true);
 document.addEventListener('playing',function(){if(active)report()},true)
}());