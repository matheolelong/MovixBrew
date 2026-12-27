'use strict';
const fs=require('node:fs');
const {sources,order}=require('./providers.cjs');
async function run(){
 function check(x,msg){if(!x)throw Error(msg)}
 const sorted=await sources('movie/5','',async url=>url.includes('/wiflix/')?{players:{vf:['https://uqload.vc/a','https://uqload.cx/b']}}:{});
 check(!sorted.length,'external only');
 const {bestFirst}=require('./media.cjs');
 const low='#EXT-X-STREAM-INF:BANDWIDTH=400000,RESOLUTION=640x360\nlow';
 const high='#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=1920x1080\nhigh';
 const playlist='#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,URI="sound"\n';
 check(bestFirst(playlist+low+'\n'+high)===playlist+high+'\n'+low,'master order');
 check(bestFirst('#EXTM3U\nsegment1\nsegment2')==='#EXTM3U\nsegment1\nsegment2','segment order');
 const fixture=async url=>{
  if(url.startsWith('https://uqload.vc/api/'))return {status:200,result:{versions:[{url:'https://example.org/a.mp4',size:200}]}};
  if(url.includes('links/'))return {data:{links:['https://uqload.cx/embed-abcdefghijkl.html','https://vidzy.org/old']}};
  if(url.includes('purstream'))return {sources:[{url:'https://example.org/low.mp4',format:'mp4',quality:'360p'},{url:'https://example.org/hd.mp4',format:'mp4',quality:'1080p'}]};
  return {}
 };
 const ranked=(await sources('movie/42','',fixture,()=>{},{},null,{key:'test',files:new Set(['abcdefghijkl'])})).sort(order);
 check(ranked[0].height===1080&&ranked[1].provider==='uqload'&&!ranked[1].embed,'quality and direct');
 check(ranked.length===3&&ranked.every(s=>!s.embed),'only direct');
 const noKey=await sources('movie/42','',fixture);
 check(!noKey.some(x=>x.provider==='uqload'&&!x.embed),'no premium by default');
 const api=[];
 const m=await sources('movie/1','',async url=>{
  api.push(url);
  if(url.includes('fstream/'))return {players:{VFF:[{m3u8Url:'https://example.org/a.m3u8'}]}};
  throw Error('502')
 });
 check(api.length===10&&m.length===1&&m[0].hls,'movie');
 const tv=await sources('tv/4','3-2',async url=>url.includes('season/2?episode=3')?{episodes:{3:{languages:{VF:[{url:'https://example.org/b.mp4'}]}}}}:{});
 check(tv.length===1&&!tv[0].hls,'episode');
 const late=[];
 let release;
 const wait=new Promise(resolve=>{release=resolve});
 const work=sources('movie/99','',async url=>{
  if(url.includes('cpasmal'))return {links:{vf:[{link:'https://example.org/a.mp4'}]}};
  if(url.includes('kisskh')){await wait;return {sources:[{url:'https://example.org/master',type:'hls'}]}}
  return {}
 },s=>late.push(s));
 await Promise.resolve();await Promise.resolve();
 check(late.length===1,'early source');
 release();await work;
 check(late.length===2&&late[1].hls,'late source');
 const embeds=await sources('movie/42','',async url=>url.includes('links/')?{data:{links:['https://vidzy.org/embed-demo','https://uqload.cx/embed-test.html','https://uqload.cx.example.org/embed','http://vidzy.org/test']}}:{});
 check(!embeds.length,'no frames');
 const many=Array.from({length:40},(_,i)=>({link:'https://uqload.cx/embed-'+i+'.html'}));
 const stats={};
 const expanded=await sources('movie/42','',async url=>{
  if(url.includes('/ibdov/'))return {success:true,players:{vf:[{url:'https://example.org/manifest'}]}};
  if(url.includes('/links/'))return {data:{links:many.concat(many[0],{url:'https://vidara.to/embed-demo'})}};
  return {}
 },()=>{},stats);
 check(expanded.length===1&&expanded[0].hls&&stats.direct===1&&stats.integrated===0,'direct HLS, 40 variants, new host and duplicate');
 const diagnostics={};
 const aliases=await sources('movie/5','',async url=>url.includes('/wiflix/')?{players:{vf:[
  {url:'https://oneupload.to/embed-test'},{url:'https://vidzy.cc/embed-test'},
  {url:'https://oneupload.to.example.org/embed-test?token=private'}
 ]}}:{},()=>{},diagnostics);
 check(aliases.length===0&&diagnostics.rejectedHosts['wiflix / oneupload.to.example.org']===1&&!JSON.stringify(diagnostics).includes('private'),'aliases and anonymous rejection counts');
 let frameNode,duration=600,plays=0,delayPlay=false;
 let moreCallback,down,els={},calls=[],store={};
 class El{
  constructor(){this.style={};this.children=[]}
  appendChild(x){x.parentNode=this;this.children.push(x);return x}
  setAttribute(k,v){this[k]=v}
  insertBefore(x){frameNode=x;this.appendChild(x)}
  removeChild(x){this.children=this.children.filter(a=>a!==x);if(x===frameNode)frameNode=null}
  blur(){} focus(){}
  set innerHTML(v){this.children=[]}
  set id(v){els[v]=this}
  removeAttribute(){} load(){} pause(){this.paused=true}
  play(){plays++;if(delayPlay)return;this.paused=false;this.duration=duration;this.currentTime=1;this.onplaying()}
  click(){this.onclick()}
 }
 const doc={getElementById:id=>els[id]||(els[id]=new El()),createElement:()=>new El(),addEventListener:(_,fn)=>down=fn};
 class X{
  open(_,url){this.url=url;calls.push(url)}
  send(){
   if(this.url.startsWith('check?')){this.responseText='{"dead":true}';this.onload();return}
   if(this.url.startsWith('more?')){
    moreCallback=()=>{this.responseText=JSON.stringify({done:true,sid:"s",items:[{url:'media/example.mp4',label:'test'},{url:'media/second.mp4',label:'late'},{url:'https://vidzy.org/dead',embed:true,check:true},{url:'https://uqload.cx/embed-test.html',label:'test',embed:true}]});this.onload()};return
   }
   const item={id:'movie/1',title:'Film',duration:10};
   this.responseText=JSON.stringify(this.url.startsWith('page')?[{name:'Tendances',items:[item]}]:
    this.url.startsWith('details')?item:{items:[{url:'media/example.mp4',label:'test'}],done:false,sid:'session'});
   this.onload()
  }
 }
 let onPop,backs=0;
 const win={addEventListener:(name,fn)=>{if(name==='popstate')onPop=fn},history:{pushState(s){this.state=s},back(){backs++;this.state=null;onPop({state:null})}}};
 Function('window','document','localStorage','XMLHttpRequest','setTimeout','setInterval','clearTimeout',fs.readFileSync(__dirname+'/ui.js','utf8'))(win,doc,{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},X,(fn,ms)=>{if(ms===650)fn();return 1},()=>1,()=>{});
 const press=(...keys)=>keys.forEach(keyCode=>down({keyCode,preventDefault(){}}));
 press(13,13);check(els.video.src==='media/example.mp4','play');press(39,13);check(els.video.currentTime===11&&els.video.paused,'remote');
 els.video.onerror();moreCallback();
 check(els.notice.textContent.includes('interrompue')&&plays===1,'no restart after playback error');
 press(10009);duration=180;press(13);const n=plays;moreCallback();
 check(!frameNode&&els.video.src==='media/example.mp4'&&plays===n&&els.notice.textContent.includes('Durée inhabituelle'),'late results do not replace playing film');
 press(38);check(els.panel.children[0].textContent==='Lecteurs · 2','no external menu entries');
 press(40,13);check(els.video.src==='media/second.mp4','manual picker');
 press(10009);delayPlay=true;press(13);const pending=plays;press(13);
 check(pending===plays,'OK during loading does not restart');
 els.video.onerror();moreCallback();check(els.video.src==='media/second.mp4','fallback before first frame');
 els.video.onerror();check(!frameNode&&!calls.some(s=>s.includes('frames=')||s.startsWith('check?')),'never load embedded players');
 delayPlay=false;
 els.player.children.find(el=>el.className.indexOf('exitMovie')===0).click();
 check(!frameNode&&els.player.style.display==='none'&&backs>0,'mouse back');
 press(13);moreCallback();onPop({state:null});
 check(!frameNode&&els.player.style.display==='none','browser back');
 let listener,opens=0;
 doc.body=new El();els.video=doc.getElementById('video');
 win.webapis={avplay:{
  open(){opens++},setDisplayRect(){},setListener(l){listener=l},prepareAsync(ok){ok()},
  getDuration(){return 180000},play(){},pause(){},stop(){},close(){}
 }};
 press(13);press(13);check(opens===1&&listener,'single Samsung open');
 listener.oncurrentplaytime(1000);moreCallback();listener.oncurrentplaytime(2000);
 check(opens===1&&els.notice.textContent.indexOf('Chargement')===-1,'Samsung stays on current source');
 press(10009);listener.onerror();check(opens===1&&els.player.style.display==='none','ignore old Samsung errors');
 console.log('TV simulation OK')
}
run().catch(e=>{console.error(e);process.exitCode=1});
