(function(){
'use strict';
function $(id){return document.getElementById(id)}
function add(parent,tag,cls,label){var e=document.createElement(tag);e.className=cls||'';e.textContent=label||'';parent.appendChild(e);return e}
function btn(p,c,t,click){var b=add(p,'button',c,t);b.onclick=click;return b}
function get(k,d){try{return JSON.parse(localStorage.getItem('mtv'+k))||d}catch(e){return d}}
function put(k,v){try{localStorage.setItem('mtv'+k,JSON.stringify(v))}catch(e){}}
var epoch=0,main=$('main'),nav=$('nav'),art=$('art'),menus=[],page=1,rail=false,ni=1,rows=[],y=0,x=0,detail=null,stack=[],action=0,season=0,query='',keyboard=false,ki=0,cache={},editing=false;
function request(path,cb){
 var stamp=epoch,r=new XMLHttpRequest();r.open('GET',path);r.timeout=13000;
 r.onerror=r.ontimeout=function(){if(stamp===epoch)cb(null)};
 r.onload=function(){if(stamp!==epoch)return;var d=null;try{d=JSON.parse(r.responseText)}catch(e){}cb(d)};
 r.send()
}
var icons=['M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0','M3 10l9-8 9 8v11h-7v-7h-4v7H3z','M3 3h18v18H3zM7 3v18M17 3v18M3 9h4M17 9h4M3 15h4M17 15h4','M2 5h20v14H2zM9 22h6','M10 3l2 7 7 2-7 2-2 7-2-7-6-2 6-2zM19 1v6M16 4h6','M12 3v18M3 12h18','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2'];
['Recherche','Accueil','Films','Séries','Animés','Ma liste','Récents'].forEach(function(n,i){
 var b=btn(nav,'','',function(){open(i)});b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>';
 add(b,'span','',n);menus.push(b)
});
function drawNav(){
 nav.className=rail?'open':'';
 menus.forEach(function(b,i){b.className=(page===i?'current ':'')+(rail&&ni===i?'on':'')})
}
function image(path,size){return path&&/^\/[\w.-]+$/.test(path)?'image/'+size+path:''}
function select(m){return m.id&&m.id.indexOf('tv/')===0}
function hero(m){
 var h=add(main,'div');h.id='hero';
 if(!m)return;
 var url=image(m.art||m.img,m.art?'w1280':'w780');art.style.backgroundImage=url?'url("'+url+'")':'none';
 add(h,'span','badge',select(m)?'SÉRIE':'FILM');
 add(h,'h1','',m.title);
 add(h,'div','meta',[m.score?'★ '+m.score:'',m.year,m.duration?m.duration+' min':'',m.genres].filter(Boolean).join('     ·     '));
 add(h,'p','',m.desc)
}
function updateList(k,m,remove){
 var a=get(k,[]).filter(function(o){return o.id!==m.id});
 if(!remove)a.unshift({title:m.title,id:m.id,img:m.img,art:m.art,score:m.score,year:m.year,desc:m.desc});
 put(k,a.slice(0,80))
}
function open(i){
 page=ni=i;rail=false;detail=null;stack=[];rows=[];x=y=0;keyboard=i===0;epoch++;drawNav();
 if(!i){query='';ki=0;render();return}
 if(i>=5){rows=[{name:i===5?'Ma liste':'Récents',items:get(i===5?'list':'recent',[])}];render();return}
 function display(data){
  rows=data.slice();
  var recent=get('recent',[]).filter(function(m){return get('last'+m.id,null)});
  if(i===1&&recent.length)rows.unshift({name:'Reprendre',items:recent,wide:true});
  render()
 }
 if(cache[i]){display(cache[i]);return}
 main.textContent='Chargement…';
 request('page?id='+(i-1),function(d){
  if(!d||!d.length){main.textContent=d&&d.error||'Catalogue indisponible. OK pour réessayer.';return}
  cache[i]=d;display(d)
 })
}
function show(m){
 stack.push({rows:rows,x:x,y:y,detail:detail,action:action,season:season});epoch++;
 detail=m;action=season=x=0;y=-1;rows=[];render();
 request('details?id='+m.id,function(d){if(!d||!d.id)return;detail=d;loadSeason()})
}
function loadSeason(){
 var d=detail;rows=[];
 if(d.similar&&d.similar.length)rows.push({name:'À voir aussi',items:d.similar});
 if(d.cast&&d.cast.length)rows.push({name:'Distribution',items:d.cast,cast:true});
 render();
 if(!d.seasons||!d.seasons.length)return;
 var n=d.seasons[season];
 request('season?id='+d.id+'/season/'+n,function(a){
  if(n!==d.seasons[season]||!a||!a.length)return;
  rows.unshift({name:'Saison '+n,items:a,wide:true,episodes:true,season:n});if(y>=0)y++;render()
 })
}
var actions=[];
function buttons(){
 var box=add(main,'div','actions'),d=detail,res=get('last'+d.id,null);
 actions=[];
 function option(t,fn){actions.push(btn(box,'pill'+(y===-1&&action===actions.length&&!rail?' on':''),t,fn))}
 option(res?'▶  Reprendre':'▶  Lecture',function(){play(d,res?res.ep:select(d)?'1-'+(d.seasons&&d.seasons[0]||1):'')});
 var saved=get('list',[]).some(function(m){return m.id===d.id});
 option(saved?'✓  Ma liste':'+  Ma liste',function(){updateList('list',d,saved);render()});
 if(d.seasons&&d.seasons.length){
  function shift(n){season=(season+n+d.seasons.length)%d.seasons.length;epoch++;loadSeason()}
  option('‹',function(){shift(-1)});option('Saison '+d.seasons[season]+'  ›',function(){shift(1)})
 }
 if(res)option('Depuis le début',function(){put('pos'+d.id+res.ep,0);play(d,res.ep)})
}
function drawRow(i){
 var row=rows[i];if(!row||!row.items.length)return;
 var line=add(main,'div','row'),start=i===y?Math.max(0,x-(row.wide?2:4)):0;
 add(line,'h2','',row.name);
 row.items.slice(start,start+(row.wide?5:9)).forEach(function(m,j){
  var b=btn(line,'card'+(row.wide?' wide':'')+(i===y&&j+start===x&&!rail&&!keyboard?' on':''),'',function(){
   y=i;x=start+j;
   if(row.episodes)play(detail,m.n+'-'+row.season);
   else if(m.id)show(m);else render()
  });
  var face=add(b,'span','face',m.title),url=image(row.wide?m.art||m.img:m.img,row.wide?'w780':'w342');
  if(url){var pic=add(face,'img');pic.onerror=function(){this.style.display='none'};pic.src=url}
  if(row.wide||row.cast)add(b,'span','caption',m.title);
  var progress=row.episodes?get('pos'+detail.id+m.n+'-'+row.season,null):get('last'+m.id,null);
  if(progress)add(face,'span','progress').style.width=progress.ratio+'%'
 })
}
var letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('').concat(['Espace','Effacer','Vider','OK']);
function search(){
 epoch++;x=y=0;rows=[];keyboard=false;render();
 if(!query.trim()){keyboard=true;render();return}
 request('search?id='+encodeURIComponent(query.trim()),function(d){
  rows=[{name:d&&d.length?'Résultats':'Aucun résultat',items:Array.isArray(d)?d:[]}];keyboard=!rows[0].items.length;render()
 })
}
function keypress(i){
 if(i===39){search();return}
 query=i===38?'':i===37?query.slice(0,-1):(query+(i===36?' ':letters[i])).slice(0,90);render()
}
function render(){
 drawNav();main.innerHTML='';main.className=detail?'detail':'';
 if(!detail&&!page){
  art.style.backgroundImage='none';var input=add(main,'input');input.placeholder='Rechercher un film ou une série';input.value=query;input.maxLength=90;
  input.onfocus=function(){editing=true};input.onblur=function(){editing=false;query=input.value};
  input.onkeydown=function(e){if(e.keyCode===13){e.stopPropagation();input.blur();search()}};
  var keys=add(main,'div');keys.style.height='32vh';
  letters.forEach(function(t,i){btn(keys,'key'+(i===ki&&keyboard&&!rail?' on':''),t,function(){keypress(i)});if(i%10===9)add(keys,'br')})
 }else if(detail){hero(detail);buttons()}
 else if(rows[y]&&rows[y].items.length)hero(rows[y].items[x]);
 else{art.style.backgroundImage='none';add(main,'h2','',page===5?'Ta liste est vide':page===6?'Aucune lecture récente':'OK pour réessayer');return}
 var first=Math.max(0,y);
 drawRow(first);if(page&&!detail)drawRow(first+1)
}
var player=$('player'),v=$('video'),nativeSession=null,started=false,playing=null,hls=null,attempt=0,options=[],choice=0,visible=false,timer,hide,saveAt=0;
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
  if(options[active]&&options[active].hls)try{api.setStreamingProperty('ADAPTIVE_INFO','STARTBITRATE=HIGHEST')}catch(ignore){}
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
 
function clock(t){t=Math.floor(t||0);return Math.floor(t/60)+':'+('0'+t%60).slice(-2)}
function progress(){
 if(!playing||!started)return;
 var t=v.currentTime||0,d=isFinite(v.duration)?v.duration:0;
 $('time').textContent=(v.videoWidth&&v.videoHeight?v.videoWidth+' × '+v.videoHeight+'   ·   ':'')+clock(t)+' / '+clock(d)+'      '+(v.paused?'Pause':'Lecture')+'     ·     ↑ Lecteurs     ·     ← → 10 s';
 $('fill').style.width=(d?100*t/d:0)+'%';
 if(t>5&&d>0&&Date.now()-saveAt>4000){
  saveAt=Date.now();
  var pos=d-t<20?null:{ep:playing.ep,time:t,ratio:t*100/d};
  put('pos'+playing.m.id+playing.ep,pos);put('last'+playing.m.id,pos)
 }
}
function hud(){
 $('hud').style.display='block';progress();clearTimeout(hide);
 hide=setTimeout(function(){if(!v.paused)$('hud').style.display='none'},3500)
}
var frame=null,shortNotice='',active=-1,forced=false,suspect=-1;
var trigger=btn(player,'sourceMenu','☰  Lecteurs',function(){panel(!visible)});
trigger.setAttribute('aria-label','Choisir un lecteur');
var exitButton=btn(player,'exitMovie','‹  Retour',function(){leave()});
exitButton.setAttribute('aria-label','Quitter le lecteur et revenir à la fiche');
var revealTimer,historyEntry=false;
function rememberPlayer(){
 if(playing||!window.history||!window.addEventListener)return;
 try{window.history.pushState({movixPlayer:true},'');historyEntry=true}catch(ignore){}
}
if(window.addEventListener)window.addEventListener('popstate',function(e){
 if(historyEntry&&playing&&!(e.state&&e.state.movixPlayer)){
  historyEntry=false;leave()
 }
});
function hideTools(){exitButton.className='exitMovie';trigger.className='sourceMenu'}
exitButton.onmouseenter=function(){if(frame)frame.blur();reveal()};
function reveal(){
 if(!playing||visible)return;
 exitButton.className='exitMovie reveal';trigger.className='sourceMenu reveal';
 clearTimeout(revealTimer);
 revealTimer=setTimeout(hideTools,2200)
}
player.onmousemove=reveal;
function showFrame(src,id){
 $('hud').style.display='none';
 $('notice').textContent='';
 frame=document.createElement('iframe');
 frame.className='external';frame.title=src.label;
 frame.setAttribute('sandbox','allow-scripts allow-same-origin');
 frame.setAttribute('allow','autoplay; fullscreen');frame.setAttribute('referrerpolicy','no-referrer');
 frame.setAttribute('allowfullscreen','');
 frame.onerror=function(){if(id===attempt&&!forced){removed[active]=true;failureInfo=src.label+' indisponible';start(active+1,0)}};
 frame.src=src.url;
 player.insertBefore(frame,$('notice'));reveal();
}
function stop(){
 clearTimeout(revealTimer);hideTools();
 if(frame){frame.onerror=null;frame.parentNode.removeChild(frame);frame=null}
 shortNotice='';
 attempt++;clearTimeout(timer);started=false;
 if(nativeSession)nativeSession();
 v.onplaying=v.onerror=v.onended=null;
 if(hls){hls.destroy();hls=null}
 v.pause();v.removeAttribute('src');v.load()
}
function leave(){
 if(!playing)return;
 saveAt=0;progress();stop();epoch++;playing=null;player.style.display='none';render();
 if(historyEntry){historyEntry=false;try{if(window.history.state&&window.history.state.movixPlayer)window.history.back()}catch(ignore){}}
}
var removed={},checked={};
function candidates(){
 var indexes=[];
 options.forEach(function(o,i){if(!removed[i])indexes.push(i)});
 return indexes
}
function panel(on){
 if(on&&!visible){choice=Math.max(0,active);if(frame)frame.blur()}
 visible=on;trigger.style.display=on?'none':'block';trigger.className='sourceMenu';var box=$('panel');box.style.display=on?'block':'none';box.innerHTML='';
 if(!on)return;
 var ids=candidates(),pos=ids.indexOf(choice);
 if(pos<0){pos=0;choice=ids.length?ids[0]:-1}
 add(box,'h2','','Lecteurs · '+ids.length);
 var direct=ids.filter(function(i){return !options[i].embed}).length;
 add(box,'div','sourceCount',direct+(direct===1?' direct':' directs')+' · '+(ids.length-direct)+' web'+(searching?' · recherche…':''));
 btn(box,'dismiss','Fermer',function(){panel(false)});
 var base=Math.max(0,pos-6);ids.slice(base,base+8).forEach(function(i,j){
  var o=options[i];btn(box,choice===i?'on':'',(i===active?'●  ':'')+(base+j+1)+'  '+o.label+'  ·  '+(i===suspect?'Durée suspecte':o.embed?(checked[i]||'Web ?'):o.hls?'HLS':'MP4'),function(){start(i,0,true)})
 })
}
var searching=false,awaiting=false,reason='',failureInfo='';
function play(m,ep){
 rememberPlayer();
 epoch++;removed={};checked={};active=suspect=-1;forced=false;playing={m:m,ep:ep};saveAt=0;player.style.display='block';options=[];choice=0;panel(false);
 $('hud').style.display='none';$('film').textContent=m.title;$('notice').textContent='Préparation de la lecture…';
 searching=true;awaiting=true;reason='';failureInfo='';var stamp=epoch;
 function receive(d){
  if(epoch!==stamp||!playing)return;
  if(Array.isArray(d))d={items:d,done:true};
  if(!d||!Array.isArray(d.items)){
   searching=false;reason=d&&d.error||'Serveur de lecture inaccessible';
  }else{
   var stats=d.stats||{};playing.sid=d.sid;options=d.items;searching=!d.done;
   reason=stats.embeds?'Lecteurs intégrés uniquement, aucun lien direct':stats.pending?'Vidéo encore en préparation':stats.failed&&!stats.ok?'Les services vidéo ne répondent pas':stats.failed?'Aucun lien direct, certains services indisponibles':'Aucune vidéo proposée pour ce titre';
   if(searching)setTimeout(function(){if(stamp===epoch)request('more?sid='+encodeURIComponent(d.sid),receive)},650);
   if(visible)panel(true)
  }
  if(!forced&&suspect===active&&active>=0&&options[active+1]&&!visible){start(active+1,0);return}
  if(awaiting)start(awaiting===true?0:awaiting.index,0)
 }
 request('sources?progressive=1&frames=1&id='+m.id+'&ep='+ep,receive)
}
function resume(){try{var p=v.play();if(p&&p.catch)p.catch(function(e){if(e.name==='NotAllowedError')$('notice').textContent='Appuie sur OK pour lancer la lecture'})}catch(e){}}
function start(i,mode,manual){
 if(!mode)forced=!!manual;
 while(!forced&&removed[i])i++;
 saveAt=0;progress();stop();panel(false);
 var src=options[i],id=attempt;
 if(!src){
  $('hud').style.display='none';timer=null;awaiting=searching?{index:i}:false;
  $('notice').textContent=searching?'Recherche d’un autre lecteur…':(i?'Échec de '+i+' source(s) · '+failureInfo:reason)+'. OK pour réessayer ou Retour.';
  return
 }
 awaiting=false;
 active=choice=i;
 if(src.embed){
  if(forced||!playing.sid||!src.check){showFrame(src,id);return}
  $('notice').textContent='Vérification du lecteur…';
  request('check?sid='+encodeURIComponent(playing.sid)+'&n='+i,function(d){
   if(id!==attempt)return;
   if(!d||d.dead||d.unknown){if(d&&d.dead)removed[i]=true;else checked[i]='Non vérifié';failureInfo=src.label+' indisponible';start(i+1,0);return}
   checked[i]='Web';
   showFrame(src,id)
  });return
 }
 $('notice').textContent='Chargement…';
 function next(err){
  if(id!==attempt)return;
  if(typeof err==='string'&&/^HTTP (404|410|502)$/.test(err)){removed[i]=true;start(i+1,0);return}
  failureInfo=src.label+' · '+(typeof err==='string'?err:v.error?'erreur vidéo '+v.error.code:'lecture impossible');
  if(mode===0&&nativeSession)start(i,1);
  else if(mode<2&&src.hls)start(i,2);
  else start(i+1,0)
 }
 v.onerror=next;
 v.onplaying=function(){
  if(id!==attempt)return;
  clearTimeout(timer);$('notice').textContent='';
  if(!started){
   var minutes=Number(playing.m.duration);
   if(!playing.ep&&minutes>=5&&isFinite(v.duration)&&v.duration>0&&(v.duration<minutes*48||v.duration>minutes*75)){
    suspect=i;
    if(!forced&&options[i+1]){start(i+1,0);return}
    shortNotice='Durée inhabituelle · '+Math.round(v.duration/60)+' min sur '+minutes+' prévues · ↑ Lecteurs';
    $('notice').textContent=shortNotice;
    setTimeout(function(){if(id===attempt&&$('notice').textContent===shortNotice)$('notice').textContent=''},7000)
   }
   started=true;updateList('recent',playing.m);
   var p=get('pos'+playing.m.id+playing.ep,null);
   if(p&&p.time<v.duration-20)try{v.currentTime=p.time}catch(e){}
  }
  hud()
 };
 v.onended=function(){
  if(id!==attempt)return;
  put('last'+playing.m.id,null);put('pos'+playing.m.id+playing.ep,null);
  var row=rows[0],parts=playing.ep.split('-'),nextEp=row&&row.episodes&&row.season===Number(parts[1])&&row.items.some(function(e){return e.n===Number(parts[0])+1});
  started=false;
  if(nextEp){stop();play(playing.m,(Number(parts[0])+1)+'-'+parts[1])}else leave()
 };
 timer=setTimeout(function(){next('délai dépassé')},8500);
 try{
  if(mode===0&&window.webapis&&window.webapis.avplay){openSamsung(src.url);return}
  if(src.hls&&(mode===2||!v.canPlayType('application/vnd.apple.mpegurl'))){
   mode=2;
   function attach(){
    if(id!==attempt)return;
    if(!window.Hls||!Hls.isSupported()){next();return}
    hls=new Hls({autoStartLoad:false,maxBufferLength:20,enableWorker:false});
    hls.on(Hls.Events.ERROR,function(_,e){if(e.fatal)next(e.response&&e.response.code?("HTTP "+e.response.code):e.details)});hls.on(Hls.Events.MANIFEST_PARSED,function(){
     if(id!==attempt)return;
     var best=0;
     function weight(level){return (level.width||0)*(level.height||0)}
     hls.levels.forEach(function(level,n){
      var prev=hls.levels[best];
      if(weight(level)>weight(prev)||weight(level)===weight(prev)&&level.bitrate>prev.bitrate)best=n
     });
     hls.startLevel=best;hls.startLoad(-1);resume()
    });
    hls.loadSource(src.url);hls.attachMedia(v)
   }
   if(window.Hls)attach();else{var script=add(document.body,'script');script.onload=attach;script.onerror=next;script.src='hls.js'}
  }else{v.src=src.url;resume()}
 }catch(e){next()}
}
function back(){
 if(playing){if(visible)panel(false);else leave();return}
 if(rail){rail=false;render();return}
 if(stack.length){epoch++;var s=stack.pop();detail=s.detail;rows=s.rows;x=s.x;y=s.y;action=s.action;season=s.season;render();return}
 rail=true;ni=page;drawNav()
}
document.addEventListener('keydown',function(e){
 var k=e.keyCode;if(editing)return;
 if(playing&&frame&&!visible&&[37,39,412,417].indexOf(k)>=0){frame.focus();return}
 if([8,27,10009,13,37,38,39,40,415,19,10252,412,417].indexOf(k)<0)return;
 e.preventDefault();if(k===8||k===27||k===10009){back();return}
 var dx=k===37?-1:k===39?1:0,dy=k===38?-1:k===40?1:0,ok=k===13&&!e.repeat;
 if(playing){
  if(visible){
   var ids=candidates();
   if(!ids.length){panel(false);return}
   if(ok)start(choice,0,true);
   else{choice=ids[Math.max(0,Math.min(ids.length-1,ids.indexOf(choice)+dy))];panel(true)}
   return
  }
  if(frame){
   if(k===38)panel(true);
   else if(ok||dx||k===412||k===417)frame.focus();
   return
  }
  if(k===38&&options.length){panel(true);return}
  if(!started&&ok){if(awaiting)return;if(timer&&v.paused&&v.currentSrc&&!v.error)resume();else{stop();play(playing.m,playing.ep)}return}
  if(!started)return;
  if(dx||k===412||k===417)try{v.currentTime=Math.max(0,Math.min(v.duration-1,v.currentTime+((dx<0||k===412)?-10:10)))}catch(ignore){}
  if(ok||k===10252||k===415||k===19){if(k===415||k!==19&&v.paused)resume();else v.pause()}
  hud();return
 }
 if(rail){
  if(ok){open(ni);return}
  if(dx>0){rail=false;render();return}
  ni=Math.max(0,Math.min(menus.length-1,ni+dy));drawNav();return
 }
 if(keyboard){
  if(ok){keypress(ki);return}
  if(dx<0&&ki%10===0){rail=true;ni=page}
  else if(dy>0&&ki>=30&&rows.length&&rows[0].items.length)keyboard=false;
  else ki=Math.max(0,Math.min(39,ki+dx+10*dy));
 }else if(y===-1){
  if(ok){actions[action].click();return}
  if(dx<0&&!action){back();return}
  action=Math.max(0,Math.min(actions.length-1,action+dx));if(dy>0&&rows.length)y=0
 }else if(!rows[y]||!rows[y].items.length){
  if(ok)open(page);else if(dx<0){rail=true;ni=page}
 }else{
  var row=rows[y];
  if(ok){
   var m=row.items[x];if(row.episodes)play(detail,m.n+'-'+row.season);else if(m.id)show(m);return
  }
  if(dx<0&&!x){if(detail)y=-1;else{rail=true;ni=page}}
  else if(dx)x=Math.max(0,Math.min(row.items.length-1,x+dx));
  else if(dy){if(!page&&!detail&&!y&&dy<0)keyboard=true;else y=Math.max(detail?-1:0,Math.min(rows.length-1,y+dy));x=0}
 }
 render()
});
setInterval(progress,1000);open(1)
}());