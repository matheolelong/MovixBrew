'use strict';
const fs=require('node:fs');
const {sources,order}=require('./providers.cjs');
async function run(){
 function check(x,msg){if(!x)throw Error(msg)}
 const {deadFrame}=require('./media.cjs');
 const response=html=>async()=>({statusCode:200,headers:{'content-type':'text/html'},setEncoding(){},destroy(){},async *[Symbol.asyncIterator](){yield html}});
 check(await deadFrame('test',response('<h1>File <span>Not</span>&nbsp;Found</h1>')),'Uqload returns HTTP 200 on missing files');
 check(!await deadFrame('test',response('<script>var error="File Not Found"</script><video></video>')),'ignore script text');
 check(await deadFrame('test',response('Not Found : video you are looking for is not found')),'dood missing');
 check(await deadFrame('test',async()=>({statusCode:522,destroy(){}})),'origin down');
 check(await deadFrame('test',async()=>({statusCode:200,headers:{'x-frame-options':'SAMEORIGIN'},destroy(){}})),'frame policy');
 check(await deadFrame('test',async()=>{throw Error('timeout')})===null,'unknown is not success');
 const sorted=await sources('movie/5','',async url=>url.includes('/wiflix/')?{players:{vf:['https://uqload.vc/a','https://uqload.cx/b']}}:{});
 check(sorted[0].host==='uqload.cx','stable priority');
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
 check(ranked[3].host==='uqload.cx'&&ranked[4].host==='vidzy.org','frame priority');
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
 check(embeds.length===2&&embeds[0].host==='uqload.cx'&&embeds[1].embed,'allowed frames and ordering');
 const many=Array.from({length:40},(_,i)=>({link:'https://uqload.cx/embed-'+i+'.html'}));
 const stats={};
 const expanded=await sources('movie/42','',async url=>{
  if(url.includes('/ibdov/'))return {success:true,players:{vf:[{url:'https://example.org/manifest'}]}};
  if(url.includes('/links/'))return {data:{links:many.concat(many[0],{url:'https://vidara.to/embed-demo'})}};
  return {}
 },()=>{},stats);
 check(expanded.length===42&&expanded[0].hls&&stats.direct===1&&stats.integrated===41,'direct HLS, 40 variants, new host and duplicate');
 const diagnostics={};
 const aliases=await sources('movie/5','',async url=>url.includes('/wiflix/')?{players:{vf:[
  {url:'https://oneupload.to/embed-test'},{url:'https://vidzy.cc/embed-test'},
  {url:'https://oneupload.to.example.org/embed-test?token=private'}
 ]}}:{},()=>{},diagnostics);
 check(aliases.length===2&&diagnostics.rejectedHosts['wiflix / oneupload.to.example.org']===1&&!JSON.stringify(diagnostics).includes('private'),'aliases and anonymous rejection counts');
 let frameNode,duration=600;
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
  play(){this.paused=false;this.duration=duration;this.currentTime=1;this.onplaying()}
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
 els.video.onerror();check(els.notice.textContent.includes('autre lecteur'),'waiting');moreCallback();check(els.video.src==='media/second.mp4','late fallback');
 els.video.onerror();
 check(frameNode&&frameNode.src.includes('uqload.cx')&&!frameNode.sandbox.includes('popups'),'frame after failed direct');
 const oldFrame=frameNode;
 press(37,39);check(frameNode===oldFrame,'arrows must not switch player');
 press(38);check(els.panel.style.display==='block'&&els.panel.children[0].textContent==='Lecteurs · 3','picker excludes known dead frame');press(10009);
 press(10009,10009,37,40,13);check(!frameNode,'frame cleanup');check(calls.at(-1)==='page?id=1','rail');
 press(13,13);els.video.onerror();moreCallback();els.video.onerror();
 press(38,38,13);check(!frameNode&&els.video.src==='media/second.mp4','manual picker');
 press(10009);duration=180;press(13);moreCallback();
 check(frameNode&&frameNode.src.includes('uqload.cx'),'skip incomplete video');
 press(38,38,13);check(!frameNode&&els.notice.textContent.includes('Durée inhabituelle'),'manual override');
 press(10009,13);moreCallback();
 check(frameNode,'frame before mouse back');
 els.player.children.find(el=>el.className.indexOf('exitMovie')===0).click();
 check(!frameNode&&els.player.style.display==='none'&&backs>0,'mouse back');
 press(13);moreCallback();onPop({state:null});
 check(!frameNode&&els.player.style.display==='none','browser back');
 console.log('TV simulation OK')
}
run().catch(e=>{console.error(e);process.exitCode=1});
