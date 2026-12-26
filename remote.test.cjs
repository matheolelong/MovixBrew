function check(code){
 const origin='https://matheolelong.ddns.net:8081',prefix='movix-remote-v1:',events={},out=[];
 const parent={postMessage:s=>out.push(s)},w={parent,top:parent,addEventListener:(k,f)=>events[k]=f,getComputedStyle:()=>({})};
 const v={paused:true,currentTime:20,duration:80,pause(){this.paused=true},play(){this.paused=false},getBoundingClientRect:()=>({top:0,left:0,right:800,bottom:400})};
 const b={...v,style:{},matches:()=>true,closest:()=>false,getAttribute:()=>null,focus(){this.focused=true},click(){v.play()}};
 const d={body:{appendChild(){}},addEventListener(){},getElementById:()=>null,createElement:()=>({style:{}}),querySelectorAll:s=>s==='video'?[v]:[b]};
 const noop=()=>{};
 Function('window','document','location','innerWidth','innerHeight','setTimeout','clearTimeout',code)(w,d,{protocol:'https:'},800,400,noop,noop);
 const msg=(cmd,o=origin)=>events.message({source:parent,origin:o,data:prefix+cmd});
 const key=k=>events.keydown({keyCode:k,preventDefault:noop,stopImmediatePropagation:noop});
 function assert(x){if(!x)throw Error('remote test failed')}
 msg('arm','https://other.invalid');assert(!out.length);msg('arm');msg('active');
 for(const k of [37,39,40]){b.focused=false;key(k);assert(b.focused&&v.paused&&v.currentTime===20)}
 key(13);assert(!v.paused);key(39);assert(v.currentTime===30);key(37);assert(v.currentTime===20);
 key(13);assert(v.paused);key(13);assert(!v.paused);key(38);assert(out.pop()===prefix+'menu');
 msg('suspend');key(13);assert(!v.paused);msg('active');key(10009);assert(out.pop()===prefix+'back')
}
check(require('fs').readFileSync(__dirname+'/remote.js','utf8'))
