(function(){
 if(!/[?&]cinema=1(?:&|$)/.test(location.search))return;
 function el(id){return document.getElementById(id)}
 var launching=false,lastLaunch=-10000,launchCount=0,manual=false;
 var known=[],recovering=false,reopens=0,waitingForMenu=0,lastMenu='';
 function rememberReaders(readers){
  readers.forEach(function(n){
   var key=readerKey(n);
   if(known.indexOf(key)<0)known.push(key)
  })
 }
 function remaining(){return known.filter(function(k){return attempted.indexOf(k)<0})}
 function rank(n){return /^mov\b/i.test(n)?0:/^uqload\b/i.test(n)?1:2}
 function recover(root,folders,readers){
  var pending=remaining();
  if(!pending.length){recovering=false;return false}
  var candidates=readers.filter(function(n){return pending.indexOf(readerKey(n))>=0});
  if(candidates.length){
   candidates.sort(function(a,b){return rank(a)-rank(b)});
   chooseItem(candidates[0]);return true
  }
  // The reader popover closes on selection. Reopen its parent, keeping the queue.
  if(reopens>=4){known=[];recovering=false;return false}
  var folder=folders.filter(function(n){return n===group})[0];
  var target=folder||(!folders.length&&root);
  if(waitingForMenu>0&&(!target||target===lastMenu)){waitingForMenu--;return true}
  if(!target){if(++reopens<4)return true;known=[];recovering=false;return false}
  reopens++;lastMenu=target;waitingForMenu=3;chooseItem(target,true);return true
 }
 var ticks=0,attempted=[],opens=0,group='',nextTry=0,progress=-1,stalled=0;
 var panel=el('panel'),note=el('note'),opts=el('options'),bar=el('bar');
 var menu=true,site=false,locked=false,media=null,index=0,labels=[],buttons=[],lastKey='',busy=false,expanding=0,until=0,showAt=0,expanded=false;
 try{el('heading').textContent=decodeURIComponent((location.search.split('&title=')[1]||'Lecture').split('&')[0])}catch(e){}
 function request(op,label,cb){
  var x=new XMLHttpRequest();x.open('POST','control?op='+op+'&label='+encodeURIComponent(label||''));x.timeout=4500;x.setRequestHeader('X-Movix-Key','1');
  x.onerror=x.ontimeout=function(){cb(null)};
  x.onload=function(){var d=null;try{if(x.status===200)d=JSON.parse(x.responseText)}catch(e){}cb(d)};x.send()
 }
 function clock(t){t=Math.floor(t||0);return Math.floor(t/60)+':'+('0'+t%60).slice(-2)}
 function paint(){
  panel.style.display=menu?'block':'none';
  bar.style.display=!site&&!menu&&media&&(Date.now()<until||media.paused)?'block':'none';
  if(media&&bar.style.setProperty)bar.style.setProperty('--played',Math.min(100,100*media.time/(media.duration||1))+'%');
  if(media)bar.textContent=el('heading').textContent+'     '+(media.paused?'Pause':'Lecture')+'     '+clock(media.time)+' / '+clock(media.duration)+'        OK   Lecture / Pause      ← →   10 s      ↑   Lecteurs';
  if(!menu)return;
  opts.style.display=locked||manual?'block':'none';
  note.className=locked||manual?'':'loading';
  var a=(media?['Reprendre']:[]).concat(labels,['Relancer']);
  index=Math.max(0,Math.min(index,a.length-1));
  var key=JSON.stringify([index,a,!!media]);
  if(key===lastKey)return;
  lastKey=key;opts.innerHTML='';buttons=[];
  var start=Math.floor(index/8)*8;
  a.slice(start,start+8).forEach(function(name,i){
   var b=document.createElement('button');b.textContent=name;b.className=start+i===index?'active':'';
   b.onclick=function(e){e.stopPropagation();chooseItem(name)};opts.appendChild(b);buttons.push(b)
  })
 }
 var stream=null,blocked='',serial=0,heartbeat=0;
 // AVPlay is optional: hosted TizenBrew pages may not expose Samsung APIs.
 var nativeSession=null;
 function openSamsung(path){
  var api=window.webapis.avplay,html=v,obj=document.createElement('object'),link=document.createElement('a');
  link.href=path;obj.type='application/avplayer';
  obj.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%';
  var proxy={paused:true,ended:false,duration:0,onplaying:html.onplaying,onended:html.onended,onerror:html.onerror};
  var ms=0,alive=true,old=document.body.style.background;
  function failedAV(){if(alive&&proxy.onerror)proxy.onerror()}
  proxy.pause=function(){try{api.pause();proxy.paused=true}catch(e){}};
  proxy.play=function(){if(!alive)return;try{api.play();proxy.paused=false}catch(e){failedAV()}};
  Object.defineProperty(proxy,'currentTime',{get:function(){return ms/1000},set:function(t){
   try{api.seekTo(Math.round(t*1000))}catch(e){}
  }});
  nativeSession=function(){
   alive=false;nativeSession=null;
   try{api.stop()}catch(e){}try{api.close()}catch(e){}
   if(obj.parentNode)obj.parentNode.removeChild(obj);
   document.body.style.background=old;html.style.display='';v=html
  };
  document.body.insertBefore(obj,html);html.style.display='none';document.body.style.background='transparent';
  v=proxy;
  api.open(link.href);
  api.setDisplayRect(0,0,1920,1080);
  api.setListener({
   onerror:failedAV,
   oncurrentplaytime:function(t){if(!alive)return;ms=t;if(t>0&&!started&&proxy.onplaying)proxy.onplaying()},
   onstreamcompleted:function(){if(alive){proxy.ended=true;proxy.paused=true;if(proxy.onended)proxy.onended()}}
  });
  api.prepareAsync(function(){
   if(!alive)return;
   try{proxy.duration=api.getDuration()/1000;proxy.play()}catch(e){failedAV()}
  },failedAV)
 }
 function stopLocal(){
  if(nativeSession)nativeSession();
  serial++;stream=null;started=false;waiting=false;
  v.onerror=v.onplaying=v.onended=null;
  if(h){h.destroy();h=null}
  v.pause();v.removeAttribute('src');v.load()
 }
 var lastSaved=0,resumeKey='';
 try{resumeKey=decodeURIComponent((/[?&]p=([^&]+)/.exec(location.search)||[])[1]||'')+'|'+decodeURIComponent((/[?&]a=([^&]*)/.exec(location.search)||[])[1]||'')}catch(ignore){}
 function saveProgress(force){
  if(!stream||!started||!resumeKey||!isFinite(v.duration)||v.duration<60||(!force&&Date.now()-lastSaved<5000))return;
  lastSaved=Date.now();
  var time=v.ended||v.currentTime>v.duration-25?0:Math.floor(v.currentTime);
  try{localStorage.setItem('mtv4resume'+resumeKey,String(time));localStorage.setItem('mtv4progress'+resumeKey,String(Math.floor(100*time/v.duration)))}catch(ignore){}
 }
 if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('pagehide',function(){saveProgress(true);if(nativeSession)nativeSession()});
 function localState(){
  saveProgress(false);
  media={time:v.currentTime||0,duration:isFinite(v.duration)?v.duration:0,paused:v.paused,ended:v.ended};
  paint()
 }
 function directStart(src){
  stopLocal();stream=src;var id=serial;
  mode='direct';opts.style.display='none';s.style.display='none';note.textContent='Mise en mémoire tampon…';
  function reject(msg){
   if(id!==serial)return;
   if(nativeSession){directStart(src);return}
   if(src.hls&&!src.forceNative&&src.nativeTried&&!h&&!src.jsTried&&window.Hls&&Hls.isSupported()){src.jsTried=true;directStart(src);return}
   if(src.hls&&h&&!src.nativeTried&&v.canPlayType&&v.canPlayType('application/vnd.apple.mpegurl')){
    src.nativeTried=true;src.forceNative=true;directStart(src);return
   }
   if(src.cached){
    stopLocal();menu=true;locked=false;launching=true;ticks=0;
    request('expired',src.path,function(d){launching=false;if(d&&d.endedSources){locked=true;fail('Aucune autre source pour cet épisode')}});return
   }
   blocked=src.path;stopLocal();menu=true;locked=false;ticks=11;
   note.textContent=msg+' · Essai d’une autre source';paint()
  }
  function play(){
   if(id!==serial)return;
   try{var p=v.play();if(p&&p.catch)p.catch(function(e){
    if(id!==serial)return;
    if(e.name==='NotAllowedError'){waiting=true;statusText('OK pour lancer la lecture')}
    else if(e.name!=='AbortError')reject('Lecture impossible')
   })}catch(e){reject('Format incompatible')}
  }
  stream.play=play;
  v.onplaying=function(){if(id!==serial)return;if(!src.confirmed){
    try{var pos=Number(localStorage.getItem('mtv4resume'+resumeKey));if(pos>=10&&pos<v.duration-25)v.currentTime=pos}catch(ignore){}
    src.confirmed=true;request('confirmed',src.path,function(){})}started=true;waiting=false;menu=false;until=Date.now()+3500;s.style.display='none';localState()};
  v.onerror=function(){reject('Erreur vidéo '+(v.error?v.error.code:''))};
  v.onended=function(){saveProgress(true);menu=true;locked=true;note.textContent='Lecture terminée';localState()};
  setTimeout(function(){if(id===serial&&!started&&!waiting)reject('Délai dépassé')},src.cached?4500:12000);
  try{
   if(window.webapis&&window.webapis.avplay&&!src.avTried){
    src.avTried=true;openSamsung(src.path);return
   }
   if(src.hls&&(typeof tizen!=='undefined'||typeof navigator!=='undefined'&&/Tizen/i.test(navigator.userAgent))&&!src.nativeTried&&v.canPlayType('application/vnd.apple.mpegurl')){
    src.nativeTried=true;v.src=src.path;play()
   }else if(src.hls&&!src.forceNative&&window.Hls&&Hls.isSupported()){
    h=new Hls({maxBufferLength:25,maxMaxBufferLength:45,enableWorker:false});
    h.on(Hls.Events.ERROR,function(_,d){if(d.fatal)reject(d.details)});
    h.on(Hls.Events.MANIFEST_PARSED,play);
    h.loadSource(src.path);h.attachMedia(v)
   }else{v.src=src.path;play()}
  }catch(e){reject('Format incompatible')}
 }
 function showMenu(){
  if(stream){v.pause();menu=true;locked=true;index=0;note.textContent='Lecture en pause';localState();return}
  site=false;menu=true;locked=true;index=0;expanded=false;showAt=0;
  request('menu','',function(){});paint()
 }
 function groupsForMov(names){return names.filter(function(n){return /\bfstream\b/i.test(n)&&attempted.indexOf('|'+n)<0})[0]}
 function readerKey(name){return group+'|'+name.replace(/\s+En cours$/i,'')}
 function chooseItem(name,reopen){
  manual=false;
  if(name==='Relancer'){location.reload();return}
  ticks=0;nextTry=0;stalled=0;progress=-1;
  if(stream&&name==='Reprendre'){menu=false;stream.play();return}
  if(stream){stopLocal();media=null;blocked=''}
  if(name==='Reprendre'){
   showAt=0;locked=false;expanded=false;poll();return
  }
  if(!reopen){
   recovering=false;reopens=waitingForMenu=0;
   if(/^lecteurs?\s+[^0-9]/i.test(name)||/^sources?\b/i.test(name))known=[]
  }
  if(!reopen&&/^sources?\b/i.test(name)){opens++;group=''}
  else if(!reopen){attempted.push(/^lecteurs?\s+[^0-9]/i.test(name)?'|'+name:readerKey(name));if(/^lecteurs?\s+[^0-9]/i.test(name)){group=name;opens=0}}
  launching=true;locked=true;note.textContent='Préparation de la vidéo…';
  request('select',name,function(d){
   launching=false;
   if(!d){locked=false;note.textContent='Choix indisponible. Essaie un autre lecteur.';return}
   locked=false;index=0;expanded=false;showAt=0;media=null;labels=[];paint()
  })
 }
 function poll(){
  if(site||busy||failed||launching||(typeof openingTitle!=='undefined'&&openingTitle))return;
  if(stream){if(++heartbeat%40===0)request('state','',function(){});if(started)localState();return}
  busy=true;
  request('state','',function(d){
   busy=false;if(site)return;if(!d){if(started)note.textContent='Connexion au lecteur interrompue.';return}
   labels=(d.list||[]).filter(function(n){return !/publicité|^lancer maintenant$|^lecture$|lancer la lecture/i.test(n)});media=d.video||null;
   if(!locked){
    if(d.direct&&d.direct.path!==blocked){directStart(d.direct);return}
    if(!media&&d.list&&d.list.indexOf('Lancer maintenant')>=0&&launchCount<3){
     if(Date.now()-lastLaunch>=1800){
      lastLaunch=Date.now();launchCount++;launching=true;ticks=0;
      request('advance','',function(){launching=false});
     }
     return
    }
    ticks++;
    if(media&&media.paused&&showAt&&menu&&ticks>14){locked=true}
    if(media&&!media.paused&&!media.ended&&media.full){
     if(media.time!==progress){ticks=0;progress=media.time;stalled=0}else stalled++;
    }
    var root=labels.filter(function(n){return /^sources?\b/i.test(n)})[0];
    var folders=labels.filter(function(n){return /^lecteurs?\s+[^0-9]/i.test(n)});
    var readers=labels.filter(function(n){return /^(vodix|swiftflux|voe|uqload|bysebuho|vidara|embedorigin|emmmmbed|lulustream|wishonly|coflix|smoothpre|doodstream|lplaygo|savefiles|vidmoly|hanerix|anonmp4|frstream|dropload|supervideo|mixdrop|vidzy|vidy|111movies|videasy|vidlink|vidsrc\.(?:io|wtf)|movix|mov|fstream|swiftflow|miammiam|frembed|multi|lynx|viper|omega|kisskh|ibdov|lecteur [0-9])/i.test(n)});
    if(!media){
     rememberReaders(readers);
     var hardError=(d.readerError||d.unavailable&&ticks>=4)&&ticks>=2;
     if(hardError)ticks=Math.max(ticks,12);
     if((recovering||ticks>=12)&&remaining().length){
      recovering=true;
      if(recover(root,folders,readers))return
     }
    }
    var current=readers.filter(function(n){return /\bEn cours$/i.test(n)})[0];
    var vodix=readers.filter(function(n){return /^vodix\b/i.test(n)&&attempted.indexOf(readerKey(n))<0})[0];
    // Give an already mounted player the first chance, before opening Sources.
    if(!media&&!d.unavailable&&!blocked&&ticks<=4&&(d.pending||current)&&!/^vidzy\b/i.test(current||'')){
     if(ticks===1||ticks===4)request('advance','',function(){});
     return
    }
    var mov=readers.filter(function(n){return /^mov\b/i.test(n)})[0];
    var preferred=mov&&mov!==current&&attempted.indexOf(readerKey(mov))<0;
    var activeChoice=readers.some(function(n){return attempted.indexOf(readerKey(n))>=0});
    if(!media&&vodix&&!current&&!activeChoice&&!blocked&&attempted.length<128){chooseItem(vodix);return}
    // Reach Mov without waiting for the default Vidzy iframe to time out.
    if(!media&&attempted.length<128&&!activeChoice&&!(d.list||[]).some(function(n){return /publicité|^lecture$/i.test(n)})){
     if(preferred&&(!current||/^vidzy\b/i.test(current))){chooseItem(mov);return}
     var nativeGroup=folders.filter(function(n){return /\bmovix\b/i.test(n)&&attempted.indexOf('|'+n)<0})[0];
     if(!readers.length&&!group&&nativeGroup){chooseItem(nativeGroup);return}
     if(!readers.length&&!group&&groupsForMov(folders)){chooseItem(groupsForMov(folders));return}
     if(!readers.length&&!folders.length&&root&&!group&&!opens&&ticks>=2){chooseItem(root);return}
    }
    if(current&&!activeChoice&&attempted.indexOf(readerKey(current))<0)attempted.push(readerKey(current));
    var fresh=readers.filter(function(n){return attempted.indexOf(readerKey(n))<0});
    var groups=folders.filter(function(n){return attempted.indexOf('|'+n)<0&&attempted.indexOf(group+'|'+n)<0});
    if(!d.unavailable&&!d.direct&&!media&&ticks<=10&&ticks%3===1){
     request('advance','',function(){});
    }
    var loading=(d.pending||current)&&ticks<12;
    if(!media&&!loading&&attempted.length<128){
     if(!remaining().length&&ticks>=2&&groups.length&&!readers.length&&(!group||ticks>=7)){chooseItem(groups[0]);return}
     if(ticks>=2&&group&&fresh.length&&!readers.some(function(n){return attempted.indexOf(readerKey(n))>=0})){chooseItem(fresh[0]);return}
     if(!remaining().length&&root&&!folders.length&&!readers.length&&opens<3&&ticks>=(group||attempted.length?10:2)){chooseItem(root);return}
    }
    
    if(!media&&!labels.length&&!attempted.length&&!blocked&&ticks<45){
     if(ticks>10&&ticks%4===0)request('advance','',function(){});
     return
    }
    if((!media&&ticks>=12||media&&!media.full&&ticks>=13||stalled>=14)&&ticks>=nextTry){
     var other=fresh.concat(groups);
     if(other.length&&attempted.length<128){menu=true;chooseItem(other[0]);return}
     menu=true;locked=true;request('menu','',function(){})
    }
   }
   if(!media||!media.full||media.ended){menu=true;if(!media||media.ended||ticks%4===0)expanded=false;showAt=0}
   if(media&&!locked&&!media.ended){
    if(media.full){
     if(media.clean===false&&!expanded){expanded=true;request('expand','',function(res){if(!res)expanded=false})}
     if(!showAt&&media.paused)request('play','',function(){});
     if(!showAt){showAt=Date.now()+3200;until=showAt+4000}
     if(started&&Date.now()>=showAt&&(!media.paused||!menu))menu=false
    }else if(!expanded&&Date.now()>expanding){
     expanding=Date.now()+2500;expanded=true;
     request('expand','',function(res){if(!res)expanded=false})
    }
   }
   note.textContent=locked&&(blocked||d.unavailable)?'Flux direct indisponible. Choisis un autre lecteur.':media&&media.ended?'Lecture terminée':locked?(labels.length?'Choisis un autre lecteur':'Aucun flux compatible détecté. Réessaie ou choisis un lecteur.'):media?'Préparation de la vidéo…':'Recherche d’une source disponible…';
   paint()
  })
 }
 window.cinemaKey=function(e){
  var k=e.keyCode;
  if(stream){
   if(k===8||k===27||k===10009){stopLocal();location.replace('./');e.preventDefault();return true}
   if(waiting&&k===13){stream.play();e.preventDefault();return true}
   if(!menu){
    e.preventDefault();until=Date.now()+4000;
    if(k===38||k===40)showMenu();
    else if(k===37||k===412||k===39||k===417)v.currentTime=Math.max(0,Math.min(v.duration||Infinity,v.currentTime+((k===37||k===412)?-10:10)));
    else if(!e.repeat&&(k===13||k===10252||k===415||k===19)){if(k===415||(k!==19&&v.paused))stream.play();else v.pause()}
    localState();return true
   }
  }
  if(site){if(k===8||k===27||k===10009){e.preventDefault();showMenu();return true}return false}
  if(k===8||k===27||k===10009){if(menu){request('pause','',function(){});return false;}e.preventDefault();showMenu();return true}
  if(k===13&&(failed||waiting)){e.preventDefault();if(failed)location.reload();else playNow(attempt);return true}
  e.preventDefault();until=Date.now()+4500;
  if(menu){
   if(!locked&&!manual&&k===13)return true;
   if(!locked&&!manual&&k>=37&&k<=40){manual=true;locked=true;paint();return true}
   if(k===13&&!e.repeat&&buttons.length)buttons[index%8].click();
   else if(k>=37&&k<=40){index+=k===37||k===38?-1:1;paint()}
  }else if(k===38||k===40)showMenu();
  else if([13,415,19,10252,37,39,412,417].indexOf(k)>=0&&!e.repeat){
   request(k===415?'play':k===19?'pause':k===37||k===412?'prev':k===39||k===417?'next':'toggle','',poll);paint()
  }
  return true
 };
 document.onclick=function(){if(stream&&waiting){stream.play();return}if(failed)location.reload();else if(waiting)playNow(attempt);else if(!site&&!menu)showMenu()};
 window.startMovie=function(){
  if(typeof initialStream!=='undefined'&&initialStream){
   var src=initialStream;initialStream=null;directStart(src)
  }
 };
 note.textContent='Préparation de la vidéo…';paint();window.startMovie();setInterval(poll,550);
})();