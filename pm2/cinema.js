(function(){
 if(!/[?&]cinema=1(?:&|$)/.test(location.search))return;
 function el(id){return document.getElementById(id)}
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
  if(media)bar.textContent=(media.paused?'Pause':'Lecture')+'     '+clock(media.time)+' / '+clock(media.duration)+'        OK   Lecture / Pause      ← →   10 s      ↑   Lecteurs';
  if(!menu)return;
  var a=(media?['Reprendre']:[]).concat(labels,['Afficher le site','Relancer']);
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
 function showMenu(){
  site=false;menu=true;locked=true;index=0;expanded=false;showAt=0;
  request('menu','',function(){});paint()
 }
 function chooseItem(name){
  if(name==='Relancer'){location.reload();return}
  if(name==='Afficher le site'){site=true;menu=false;request('restore','',function(){});paint();return}
  if(name==='Reprendre'){
   locked=false;expanded=false;poll();return
  }
  locked=true;note.textContent='Ouverture de '+name+'…';
  request('select',name,function(d){
   if(!d){note.textContent='Choix indisponible. Essaie un autre lecteur.';return}
   locked=false;index=0;expanded=false;showAt=0;media=null;labels=[];paint()
  })
 }
 function poll(){
  if(site||busy||failed)return;
  busy=true;
  request('state','',function(d){
   busy=false;if(site)return;if(!d){if(started)note.textContent='Commandes indisponibles. Essaie Afficher le site.';return}
   labels=d.list||[];media=d.video||null;
   if(!media||!media.full||media.ended){menu=true;if(!media||media.ended)expanded=false;showAt=0}
   if(media&&!locked&&!media.ended){
    if(media.full){
     if(!showAt){showAt=Date.now()+3200;until=showAt+4000}
     if(started&&Date.now()>=showAt)menu=false
    }else if(!expanded&&Date.now()>expanding){
     expanding=Date.now()+2500;expanded=true;
     request('expand','',function(res){if(!res)expanded=false})
    }
   }
   note.textContent=media&&media.ended?'Lecture terminée':media&&media.full&&!locked?'Mise en plein écran…':labels.length?'Choisis un lecteur ou une option proposée par Movix.':media?'Plein écran indisponible. Affiche le site pour continuer.':'Recherche de lecteurs… Si rien ne s’affiche, ouvre le site.';
   paint()
  })
 }
 window.cinemaKey=function(e){
  var k=e.keyCode;
  if(site){if(k===8||k===27||k===10009){e.preventDefault();showMenu();return true}return false}
  if(k===8||k===27||k===10009){if(menu){request('pause','',function(){});return false;}e.preventDefault();showMenu();return true}
  if(k===13&&(failed||waiting)){e.preventDefault();if(failed)location.reload();else playNow(attempt);return true}
  e.preventDefault();until=Date.now()+4500;
  if(menu){
   if(k===13&&!e.repeat&&buttons.length)buttons[index%8].click();
   else if(k>=37&&k<=40){index+=k===37||k===38?-1:1;paint()}
  }else if(k===38||k===40)showMenu();
  else if([13,415,19,10252,37,39,412,417].indexOf(k)>=0&&!e.repeat){
   request(k===415?'play':k===19?'pause':k===37||k===412?'prev':k===39||k===417?'next':'toggle','',poll);paint()
  }
  return true
 };
 document.onclick=function(){if(failed)location.reload();else if(waiting)playNow(attempt);else if(!site&&!menu)showMenu()};
 note.textContent='Recherche de lecteurs…';paint();setInterval(poll,1100);
})();