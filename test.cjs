const {advance,home,allowed,point,qualifies,control,route,catalog,episode}=require('./logic.cjs')
const check=(x,s)=>{if(!x)throw Error(s)}
check(catalog('search','Sintel')&&catalog('page','2')&&catalog('season','tv/3/season/1'),'catalog')
check(!catalog('sources','1')&&!route('movie/1?next=x')&&!route('tv/4','xx'),'no media lookup')
check(route('movie/1')===home+'watch/movie/1'&&route('tv/3','5-2')===home+'tv/3','PC URL')
check(home==='https://movix.show/'&&allowed(home+'watch/movie/123'),'site')
check(!allowed('https://movix.show.example.org/')&&!allowed('https://movix.show@other.org/')&&!allowed('file:///x'),'navigation')
check(point({x:0.5,y:1},412,760).y===759,'tap')
check(!point({x:2,y:0},412,760),'outside')
const video={currentTime:4,duration:100,volume:1,muted:false,paused:false,readyState:4,
 getBoundingClientRect:()=>({left:0,top:0,right:400,bottom:225}),
 pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}}
const call=Function('document','innerWidth','innerHeight','getComputedStyle','return ('+control.toString()+')')({querySelectorAll:()=>[video]},412,760,()=>({visibility:'visible'}))
check(qualifies(call('read')),'video')
check(!qualifies(call('toggle')),'pause')
check(qualifies(call('toggle')),'play')
check(call('seek',10).time===14&&call('seek',-10).time===4,'seek')
check(!qualifies(call('volume',0)),'muted preview')
for(const name of ['main.cjs','phone.js']){
 const code=require('node:fs').readFileSync(__dirname+'/'+name,'utf8')
 Function(code)
 check(!/capturePage|sources\?|hls\.js|Aucun flux direct|image\/jpeg;base64/i.test(code),'legacy route')
}
// Exercise the exact function serialized into the PC page.
function choose(rows,n=1,season=1){
 const clicks=[]
 const nodes=rows.map((row,i)=>({
  innerText:typeof row==='string'?row:row.label,
  getAttribute:k=>k==='aria-label'?row.aria:null,
  getClientRects:()=>row.hidden?[]:[{}],
  disabled:row.disabled,dataset:{},click(){clicks.push(i)}
 }))
 const doc={querySelectorAll:q=>q==='select'?[]:nodes}
 const pick=Function('document','return ('+episode.toString()+')')(doc)
 pick(n,season)
 check(clicks.length<=1,'single click')
 return clicks[0]??-1
}
check(choose(['1. Fiche','Commencer S1 É1','Bande-annonce'])===1,'Movix S1 É1')
check(choose(['Commencer S1 É10','Reprendre S2 É1','1'])===-1,'avoid other episodes')
check(choose(['Commencer S1 É1','2. Le départ'],2)===1,'episode card')
check(choose(['Commencer S1 É1','Reprendre S02E03'],3,2)===1,'season 2')
check(choose(['Commencer S1 É1','Épisode 10','Épisode 1'],10)===1,'episode ten')
check(choose([{label:'',aria:'Lire Saison 1 – Épisode 1'}])===0,'accessible label')
check(choose([{label:'Commencer S1 É1',hidden:true},{label:'Commencer S1 É1',disabled:true}])===-1,'hidden or disabled')
check(choose(['Commencer'+String.fromCharCode(10)+'S1'+String.fromCharCode(160)+'É1'])===0,'line breaks')
check(choose(['Télécharger S1 É1','Bande-annonce S1 É1'])===-1,'no unrelated clicks')
function simulate(stage,label,options={}){
 let count=0
 const rect={left:0,top:0,right:500,bottom:400,width:500,height:400}
 const button={innerText:label,disabled:options.disabled,getAttribute:()=>null,closest:()=>false,
  getBoundingClientRect:()=>rect,contains:x=>x===button,matches:()=>false,click(){count++}}
 const doc={body:{innerText:options.message||''},elementFromPoint:()=>options.covered?{}:button,
  querySelectorAll:q=>q==='video'?options.video?[{getBoundingClientRect:()=>rect,paused:false,currentTime:1,readyState:4}]:[]:[button]}
 const step=Function('document','location','getComputedStyle','innerWidth','innerHeight','return ('+advance.toString()+')')(doc,{pathname:'/watch/movie/5'},()=>({opacity:'1'}),800,600)
 const result=step(stage,!options.child)
 check(count===(typeof result==='number'?1:0),'one click at most')
 return result
}
const first=simulate(0,'Voir une publicité')
check(first===1&&simulate(first,'Voir une publicité')==='wait','gate once')
const thanks={message:'Merci pour ton aide !'}
const second=simulate(first,'▶ Lecture',thanks)
check(second===2&&simulate(second,'Lecture',thanks)==='wait','confirmation once')
check(simulate(second,'Play',{child:true})===3,'optional player')
check(simulate(second,'Lecture',{child:true,video:true})==='playing','never pause')
check(!simulate(0,'Voir une publicité',{child:true}),'ignore embedded ad')
check(!simulate(0,'Lecture',{covered:true})&&!simulate(0,'Lecture',{disabled:true}),'blocked buttons')
check(!simulate(0,'Passe VIP')&&!simulate(0,'Télécharger'),'unrelated buttons')
console.log('Salon site OK')
