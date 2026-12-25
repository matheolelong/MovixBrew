const fs=require('node:fs');
const src=fs.readFileSync('server.cjs','utf8'),html=fs.readFileSync('player.html','utf8');
const test=function test(src,html){
 const js=html.split('<script>')[1].split('</script>')[0];
 Function(src);Function(js);
 let rawRoute=Function('dir',src.slice(src.indexOf('function route'),src.indexOf('let browser'))+'return route')('/tmp/movix/');
 const route=(ip,m,p)=>rawRoute(ip,m,p,'192.0.2.');
 let count=0;function check(x){if(!x)throw Error('case '+count);count++}
 for(let n=0;n<256;n++)check(route('192.0.2.'+n,'GET','/')==='tv.html');
 for(let ip of ['198.51.100.50','198.51.100.1','192.0.2.256','192.0.2.10, 8.8.8.8','192.0.2.01','127.0.0.1','::1','203.0.113.1','10.1.1.1',null])check(route(ip,'GET','/')===403);
 let tv='192.0.2.50'
 for(let path of ['/','/ready','/live.m3u8','/hls.js','/s1234567.ts']){check(typeof route(tv,'GET',path,tv)==='string');check(typeof route('192.0.2.52','GET',path)==='string');check(route(tv,'POST',path,tv)===405)}
 for(let k of [13,37,38,39,40,8,10009,415,19,10252,412,417]){check(route(tv,'POST','/key/'+k,tv)==='key');check(route(tv,'GET','/key/'+k,tv)===404)}
 for(let path of ['/../etc/passwd','/s../file.ts','/key/999','/key/13/','/s9.ts.jpg'])check(route(tv,'GET',path,tv)===404)
 for(let native of [true,false]){
 let key,req,played=0,source;let v={canPlayType:()=>native,play(){played++}},s={style:{}},d={getElementById:x=>x==='v'?v:s,addEventListener:(x,h)=>key=h};
 class H{static isSupported(){return !native}static Events={ERROR:1,MANIFEST_PARSED:2};loadSource(x){source=x}attachMedia(){}on(k,cb){if(k===2)cb()}}
 Function('document','window','XMLHttpRequest','Hls','location','setTimeout',js)(d,{Hls:H},class{open(m,path){req=path}setRequestHeader(k,v){check(k==='X-Movix-Key'&&v==='1')}send(){this.status=200;this.responseText=req==='live.m3u8'?'#EXTM3U\ns1.ts\ns2.ts\ns3.ts\n':req.indexOf('open')===0?'ok':'yes';if(this.onload)this.onload()}},H,{search:"?p=%2Fmovies",replace(){}},()=>{});
 check(played===1);check((v.src||source)==='live.m3u8');v.onplaying();
 for(let keyCode of [13,37,38,39,40]){key({keyCode,preventDefault(){}});check(req==='key/'+keyCode)}
 }
 check(src.includes("listen(port,'127.0.0.1'"));check(!html.includes('src="/'));check(route(undefined,'GET','/',tv)===403);
 return count
};
console.log(test(src,html),'checks OK');
const uiTests=function uiTests(html,code){
 const mod={};Function('module',code)(mod);
 let checks=0;function ok(x,msg){if(!x)throw Error(msg||'failure '+checks);checks++}
 for(const path of ['/','/tv-shows','/tv/42','/movie/100','/watch/movie/10378','/live-tv','/provider/8','/calendar','/anime','/anime/catalogue'])ok(mod.exports.valid(path))
 for(const path of ['//host','/movies/..','/movie/1?','/tv/-1','/provider/abc','/watch/movie/1/','https://movix.show','/tv/','/../','/api'])ok(!mod.exports.valid(path))
 class El{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.classList={add:()=>{active=this},remove:()=>{}}}
 appendChild(el){this.children.push(el);return el}
 set innerHTML(t){this.children=[]}
 querySelector(t){return this.children.find(x=>x.tag===t)}
 click(){this.onclick()}focus(){}blur(){if(this.onblur)this.onblur()}
 }
 let active,down,storage={},loc={},calls=[];
 const els={nav:new El(),main:new El(),art:new El(),hint:new El()};
 const doc={getElementById:k=>els[k],createElement:t=>new El(t),addEventListener:(k,fn)=>down=fn};
 const list=Array.from({length:15},(_,i)=>({title:'Titre '+i,path:(i===1?'/tv/':'/movie/')+(100+i),group:i<10?'Jour':'Soir',img:'https://image.tmdb.org/t/p/w342/demo.jpg'}));
 class X{open(m,path){this.path=path;calls.push(path)}send(){this.status=200;this.responseText=JSON.stringify(/%2F(movie|tv)%2F/.test(this.path)?{desc:'Résumé',genres:'Action',episodes:['1. Premier','2. Deuxième']}:list);this.onload()}}
 const run=()=>Function('document','localStorage','location','XMLHttpRequest',html.split('<script>').pop().split('</script>')[0])(doc,{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},loc,X);
 const key=(...ks)=>ks.forEach(keyCode=>down({keyCode,preventDefault(){}}));
 run();ok(active.preview);ok(els.art.style.backgroundImage.includes('image/demo.jpg'));
 for(let i=0;i<9;i++)key(39);ok(active.preview);
 for(let i=0;i<9;i++)key(37);ok(active.preview);
 key(13);ok(active.textContent.includes('Regarder'));key(39,39,13);ok(active.textContent.includes('✓'));
 key(37,37,13);ok(loc.href.includes('watch%2Fmovie%2F100'));
 run();ok(active.textContent.includes('Regarder'));key(10009,39,13);ok(active.textContent.includes('Saisons'));
 key(40,13);ok(loc.href.includes('Premier'));run();key(10009,10009);ok(active.textContent==='Accueil');
 key(39,39,39,39,13);ok(active.tag==='input');key(13);active.value='Big Buck Bunny';key(13);ok(calls.at(-1).includes('Big%20Buck%20Bunny'));
 key(10009,39,13);ok(active.preview);key(13);ok(active.textContent.includes('Regarder'));
 key(10009,10009,39,13);ok(active.preview);key(10009,39,13);ok(active.textContent==='Plateformes');
 key(13,13);ok(loc.href.includes('provider%2F8'));
 return checks;
};
console.log(uiTests(fs.readFileSync('tv.html','utf8'),fs.readFileSync('catalog.cjs','utf8')),'UI checks OK');
function playbackTests(html){
 const js=html.split('<script>')[1].split('</script>')[0];
 let count=0;function check(x){if(!x)throw Error('playback case '+count);count++}
 for(const test of ['dual','error','native','blocked','403','invalid','early','reload']){
  let engine,attempts=0,plays=0,reloaded=false,queue=[];
  const v={canPlayType:()=> 'maybe',play(){plays++;if(test==='blocked'&&plays===1)return {catch:f=>f({name:'NotAllowedError'})}}};
  const s={style:{}},doc={getElementById:k=>k==='v'?v:s,addEventListener(){}};
  class Lib{
   static Events={ERROR:1,MANIFEST_PARSED:2};
   static isSupported(){return test!=='native'}
   constructor(){engine=this}
   on(k,f){this[k]=f} destroy(){} loadSource(){} attachMedia(){this[2]()}
  }
  class Request{
   open(m,path){this.path=path} setRequestHeader(){}
   send(){
    this.status=200;this.responseText='yes';
    if(this.path==='live.m3u8'){
     attempts++;
     if(test==='403')this.status=403;
     this.responseText=test==='invalid'?'<html>':'#EXTM3U\ns1.ts\n'+(test==='early'&&attempts===1?'':'s2.ts\ns3.ts\n')
    }
    this.onload();
   }
  }
  Function('document','window','XMLHttpRequest','Hls','location','setTimeout',js)(doc,{Hls:Lib},Request,Lib,{search:'',reload(){reloaded=true}},fn=>queue.push(fn));
  if(test==='403'||test==='invalid'){check(!plays);check(s.textContent.includes(test==='403'?'403':'invalide'));continue}
  if(test==='early'){check(!plays);queue.shift()();check(attempts===2)}
  check(plays===1);
  if(test==='native'){check(v.src==='live.m3u8');continue}
  check(engine&&!v.src);
  if(test==='blocked'){check(s.textContent.includes('Clique'));doc.onclick();check(plays===2);continue}
  if(test==='error'||test==='reload'){
   engine[1](null,{fatal:true,details:'manifestLoadError',response:{code:404}});
   check(v.src==='live.m3u8');check(plays===2);
   if(test==='reload'){v.error={code:4};v.onerror();check(s.textContent.includes('404')&&s.textContent.includes('code 4'));doc.onclick();check(reloaded)}
  }
 }
 return count;
}
console.log(playbackTests(html),'playback checks OK');

function cinemaTests(){
 const mod={};Function('module',fs.readFileSync('controls.cjs','utf8'))(mod);
 let count=0;function check(x){if(!x)throw Error('cinema '+count);count++}
 const {choices,videoState}=mod.exports;
 let clicked='';
 const nodes=['Vidzy','Vidzy','VOSTFR','Lecteur 2','VIP','Télécharger','Frembed','Lecture','Source premium'].map(innerText=>({innerText,getClientRects:()=>innerText==='Frembed'?[]:[1],click:()=>clicked=innerText}));
 const choose=Function('document','getComputedStyle','return '+choices.toString())({querySelectorAll:()=>nodes},()=>({}));
 check(choose().join('|')==='Vidzy|VOSTFR|Lecteur 2|Lecture');
 check(!choose('VIP'));check(!choose('Frembed'));check(choose('Lecture')&&clicked==='Lecture');
 nodes.push(...['🎬 Lecteurs FStream (2)','🌎 Lecteurs VO/VOSTFR','▶️  Vidzy','🎬 Lecteurs VIP',' 🔊 Sources'].map(innerText=>({innerText,getClientRects:()=>[1],click:()=>clicked=innerText})));
 check(choose().includes('Lecteurs FStream (2)'));check(choose().includes('Lecteurs VO/VOSTFR'));
 check(choose('Lecteurs FStream (2)')&&clicked==='🎬 Lecteurs FStream (2)');
 check(choose().includes('Sources'));check(!choose('Lecteurs VIP'));check(choose().filter(n=>n==='Vidzy').length===1);
 nodes.push({innerText:'VF - Uqload HD',getClientRects:()=>[1],click:()=>clicked='vf'});check(choose('Uqload HD')&&clicked==='vf');
 const startLabel='Lancer maintenant\n40 prêts, sans attendre les autres';
 for(const innerText of [startLabel,'Vodix 2160p MULTi','SwiftFlux VF','Voe VFQ externe','Uqload externe','LuluStream externe'])nodes.push({innerText,getClientRects:()=>[1],click:()=>clicked=innerText});
 check(choose().includes('Lancer maintenant'));check(choose('Lancer maintenant')&&clicked===startLabel);
 for(const label of ['Vodix 2160p MULTi','SwiftFlux VF','Voe VFQ externe','Uqload externe','LuluStream externe'])check(choose().includes(label));
 const sources=['Default - Vidzy HD Default En cours','Default - Mov HD Default',...['Vidy','111Movies','Videasy','Vidlink','Vidsrc.io','Vidsrc.wtf 1'].map(n=>n+' VO/VOSTFR')];
 for(const innerText of sources){
  nodes.push({innerText,getClientRects:()=>[1],click:()=>clicked=innerText});
  const label=innerText.replace('Default - ','');
  check(choose().includes(label));check(choose(label)&&clicked===innerText);
 }
 const v={getBoundingClientRect:()=>({width:800,height:450,top:0,bottom:450}),currentTime:5,duration:17,readyState:2,paused:false,pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}};
 const state=Function('document','getComputedStyle','innerHeight','innerWidth','return '+videoState.toString())({querySelectorAll:()=>[v]},()=>({}),720,1280);
 v.readyState=0;check(state('state').pending);v.readyState=2;
 check(state('prev').time===0);check(state('next').time===10);check(state('next').time===17);
 check(state('pause').paused);check(!state('play').paused);check(state('toggle').paused);
 let timer,send=[],data={list:['Vidzy','Mov']},now=100;
 const els={};
 const doc={getElementById:k=>els[k]||(els[k]={style:{},appendChild(){}}),createElement:()=>({click(){this.onclick({stopPropagation(){}})}})};
 class X{open(m,path){this.path=path}setRequestHeader(){}send(){send.push(this.path);this.status=200;this.responseText=JSON.stringify(data);this.onload()}}
 const win={};
 Function('document','window','location','XMLHttpRequest','setInterval','Date','started','failed','waiting',fs.readFileSync('cinema.js','utf8'))(doc,win,{search:'?cinema=1&title=Sintel'},X,f=>timer=f,{now:()=>now},true,false,false);
 function key(keyCode){return win.cinemaKey({keyCode,preventDefault(){}})}
 timer();check(send.at(-1).endsWith('label=Mov'));timer();
 check(els.panel.style.display==='block');check(els.heading.textContent==='Sintel');
 key(39);key(39);key(13);check(send.filter(s=>s.includes('op=select')).at(-1).endsWith('label=Mov'));
 data.video={full:false};timer();check(send.at(-1).includes('op=expand'));
 data.video.full=true;timer();now+=4000;timer();check(els.panel.style.display==='none');
 key(39);check(send.some(s=>s.includes('op=next')));key(38);check(els.panel.style.display==='block');
 check(!key(10009));
 data={list:['Voir une publicité','Vidzy','Mov']};
 send=[];Function('document','window','location','XMLHttpRequest','setInterval','Date','started','failed','waiting',fs.readFileSync('cinema.js','utf8'))(doc,win,{search:'?cinema=1&title=Sintel'},X,f=>timer=f,{now:()=>now},true,false,false);
 for(let i=0;i<35;i++)timer();
 check(send.filter(s=>s.includes('op=select')).length===2);
 check(send.some(s=>s.endsWith('label=Vidzy')));
 check(send.some(s=>s.endsWith('label=Mov')));
 check(!send.some(s=>s.includes('label=Voir')));
 check(els.panel.style.display==='block');
 check(!fs.readFileSync('cinema.js','utf8').includes('Afficher le site'));
 send=[];Function('document','window','location','XMLHttpRequest','setInterval','Date','started','failed','waiting',fs.readFileSync('cinema.js','utf8'))(doc,win,{search:'?cinema=1&title=Sintel'},X,f=>timer=f,{now:()=>now},true,false,false);
 function step(list,n){data={list};while(n--)timer()}
 step([],3);step(['Voir une publicité'],2);step(['Sources'],2);
 check(send.some(s=>s.endsWith('label=Sources')));
 step(['Sources','Lecteurs FStream (2)','Lecteurs VO/VOSTFR'],2);
 check(send.filter(s=>s.includes('op=select')).at(-1).endsWith('label=Lecteurs%20FStream%20(2)'));
 step(['Sources','Vidzy','Mov'],2);check(send.filter(s=>s.includes('op=select')).at(-1).endsWith('label=Mov'));
 step(['Sources','Vidzy','Mov'],12);check(send.filter(s=>s.includes('op=select')).at(-1).endsWith('label=Vidzy'));
 data={list:[],video:{full:true,paused:false,time:2}};timer();now+=4000;data.video.time=6;timer();
 check(els.panel.style.display==='none');
 send=[];Function('document','window','location','XMLHttpRequest','setInterval','Date','started','failed','waiting',fs.readFileSync('cinema.js','utf8'))(doc,win,{search:'?cinema=1&title=Sintel'},X,f=>timer=f,{now:()=>now},true,false,false);
 const folders=['Sources','Lecteurs FStream (2)','Lecteurs VO/VOSTFR'];
 step(['Sources'],2);step(folders,2);
 send=[];data={list:folders.concat(sources.slice(0,2).map(s=>s.slice(10))),pending:true};
 timer();check(send.at(-1).endsWith('label=Mov%20HD%20Default'));
 check(!send.some(s=>s.includes('op=advance')));
 data.list=folders.concat('Vidzy HD Default','Mov HD Default En cours');
 for(let i=0;i<11;i++)timer();
 check(send.filter(s=>s.includes('op=advance')).length===4);
 check(send.filter(s=>s.includes('op=select')).length===1);
 timer();check(send.at(-1).endsWith('label=Vidzy%20HD%20Default'));
 step(folders,7);check(send.at(-1).endsWith('label=Lecteurs%20VO%2FVOSTFR'));
 step(folders.concat(sources.slice(2)),2);check(send.at(-1).endsWith('label=Vidy%20VO%2FVOSTFR'));
 send=[];Function('document','window','location','XMLHttpRequest','setInterval','Date','started','failed','waiting',fs.readFileSync('cinema.js','utf8'))(doc,win,{search:'?cinema=1'},X,f=>timer=f,{now:()=>now},true,false,false);
 step([],15);send=[];step(['Lancer maintenant'],2);
 check(send.filter(s=>s.includes('op=advance')).length===1);check(els.options.style.display==='none');
 data={list:['Sources'],pending:true};timer();timer();check(!send.some(s=>s.includes('op=select')));
 data={list:['Sources','Vodix 2160p MULTi','Mov']};timer();
 check(send.at(-1).endsWith('label=Vodix%202160p%20MULTi'));
 const visibleError=body=>Function('document','return ('+mod.exports.visibleError.toString()+')()')({body:{innerText:body}});
 for(const msg of ['403 Forbidden','HTTP 502','Erreur : 403','502 Bad Gateway','Lecture impossible'])check(!!visibleError(msg));
 for(const msg of ['Film 403 minutes','HTTP 404','Chargement','Vidéo 502p'])check(!visibleError(msg));
 const fsGroup=['Sources','Lecteurs FStream (4)','Lecteurs VO/VOSTFR'];
 function bootGroup(){
  send=[];Function('document','window','location','XMLHttpRequest','setInterval','Date','started','failed','waiting',fs.readFileSync('cinema.js','utf8'))(doc,win,{search:'?cinema=1'},X,f=>timer=f,{now:()=>now},true,false,false);
  step(['Sources'],2);step(fsGroup,1);
  step(fsGroup.concat('Vidzy HD En cours','Voe','Mov','Uqload HD'),1);
 }
 const selections=()=>send.filter(s=>s.includes('op=select')).map(s=>decodeURIComponent(s.split('label=')[1]));
 function broken(code){
  data={list:['Sources'],readerError:code};timer();timer();
  check(selections().at(-1)==='Sources');
  step(fsGroup,1);check(selections().at(-1)==='Lecteurs FStream (4)');
 }
 bootGroup();check(selections().at(-1)==='Mov');
 broken('502');step(fsGroup.concat('Mov En cours','Voe','Vidzy HD','Uqload HD'),1);
 check(selections().at(-1)==='Uqload HD');
 broken('playback');step(fsGroup.concat('Mov','Voe','Vidzy HD','Uqload HD En cours'),1);
 check(selections().at(-1)==='Voe');
 broken('403');step(fsGroup.concat('Mov','Voe En cours','Vidzy HD','Uqload HD'),1);
 check(selections().at(-1)==='Vidzy HD');
 check(!selections().includes('Lecteurs VO/VOSTFR'));
 step(fsGroup,7);check(selections().at(-1)==='Lecteurs VO/VOSTFR');
 bootGroup();step(['Sources'],12);check(selections().at(-1)==='Sources');
 step(fsGroup,1);step(fsGroup.concat('Mov','Voe','Vidzy HD','Uqload HD'),1);
 check(selections().at(-1)==='Uqload HD');
 bootGroup();step(fsGroup,12);check(selections().at(-1)==='Lecteurs FStream (4)');
 step(fsGroup.concat('Mov','Uqload HD'),1);check(selections().at(-1)==='Uqload HD');
 return count;
}
console.log(cinemaTests(),'cinema checks OK');

function directTests(){
 const mod={};Function('module','require',fs.readFileSync('relay.cjs','utf8'))(mod,()=>({}));
 const {rewrite,publicIP,create}=mod.exports;
 let n=0;function check(x){if(!x)throw Error('direct '+n);n++}
 let response;const frame={};const relay=create({on:(_,cb)=>response=cb,frames:()=>[frame]});
 function http(kind,code){response({request:()=>({resourceType:()=>kind,method:()=>'GET'}),frame:()=>frame,status:()=>code,ok:()=>code===200,headers:()=>({}),url:()=>''})}
 http('script',403);http('xhr',502);check(!relay.error(frame));
 http('document',502);check(relay.error(frame)==='502');
 http('document',200);check(!relay.error(frame));
 http('media',403);check(relay.error(frame)==='403');
 relay.reset();check(!relay.error(frame));
 for(const ip of ['0.0.0.0','127.0.0.1','10.1.1.1','192.168.1.1','172.16.0.1','100.64.0.1','169.254.169.254','224.0.0.1'])check(!publicIP(ip));
 check(publicIP('8.8.8.8'));
 const files=[];
 const list=rewrite('#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\nseg.ts\n',x=>'file'+files.push(x));
 check(files.join(',')==='init.mp4,seg.ts');check(list.includes('URI="file1"'));check(list.includes('file2'));
 for(const input of ['error','#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key"']){
  let failed=false;try{rewrite(input,()=>{})}catch{failed=true}check(failed)
 }
 let timer;const win={},els={},doc={getElementById:k=>els[k]||(els[k]={style:{},appendChild(){}}),createElement:()=>({})};
 const v={currentTime:3,duration:3600,paused:true,load(){},removeAttribute(){},pause(){this.paused=true},play(){this.paused=false;this.onplaying()}};
 const requests=[];class X{open(m,path){requests.push(path)}setRequestHeader(){}send(){this.status=200;this.responseText=JSON.stringify({direct:{path:'media/example.bin',hls:false,cached:true}});this.onload()}}
 Function('document','window','location','XMLHttpRequest','setInterval','setTimeout','started','failed','waiting','v','h','mode','s',fs.readFileSync('cinema.js','utf8'))(doc,win,{search:'?cinema=1'},X,f=>timer=f,()=>{},false,false,false,v,null,'',{style:{}});
 timer();check(v.src==='media/example.bin');check(els.panel.style.display==='none');
 const key=keyCode=>win.cinemaKey({keyCode,preventDefault(){}});
 key(13);check(v.paused);key(39);check(v.currentTime===13);key(37);check(v.currentTime===3);key(13);check(!v.paused);
 check(requests.filter(p=>p.includes('op=confirmed')).length===1);v.onerror();check(requests.at(-1).includes('op=expired'));
 return n;
}
console.log(directTests(),'direct checks OK');

function readerTests(){
 const mod={};Function('module',fs.readFileSync('readers.cjs','utf8'))(mod);
 let t=1000,n=0;const key='/watch/movie/10331',other='/watch/movie/653';
 function test(v){if(!v)throw Error('reader '+n);n++}
 const r=mod.exports.create('',()=>t);
 test(!r.get(key));test(!r.player(key));
 r.remember(key,{url:'file',player:'embed',hls:true});
 test(r.get(key).url==='file');test(!r.get(other));test(!r.player(other));
 t+=7200001;test(!r.get(key));test(r.player(key)==='embed');
 r.remember(key,{url:'second'});r.forget(key);
 test(!r.get(key));test(r.player(key)==='embed');
 t+=86400001;test(!r.player(key));
 r.remove(key);test(!r.get(key));
 return n;
}
console.log(readerTests(),'reader checks OK');
