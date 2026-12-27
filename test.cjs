const {home,allowed,point,qualifies,control}=require('./logic.cjs')
const check=(x,s)=>{if(!x)throw Error(s)}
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
 check(!/\/movix\/|TMDB|sources\?|hls\.js|Aucun flux direct/i.test(code),'legacy route')
}
console.log('Salon site OK')
