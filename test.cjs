const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
let selected, clicked, handler;
const buttons = [[0,0],[100,0],[100,100]].map(([left,top],i)=>({
  tagName:"BUTTON", getBoundingClientRect:()=>({left,top,width:80,height:40,right:left+80,bottom:top+40}),
  getAttribute(){},setAttribute(){selected=i},removeAttribute(){},click(){clicked=i}
}));
const video={paused:true,currentTime:5,duration:20,play(){this.paused=false},pause(){this.paused=true}};
const context={innerWidth:1920,innerHeight:1080,getComputedStyle:()=>({}),setTimeout(){},
 location:new URL("https://movix.show/"),addEventListener:(type,fn)=>{if(type==="keydown") handler=fn},
 document:{head:{appendChild(){}},createElement:()=>({}),contains:x=>buttons.includes(x),
 querySelector:s=>s==="video"?video:null,querySelectorAll:()=>buttons}};
context.window=context.top=context;
vm.runInNewContext(fs.readFileSync(require.resolve("./index.js"),"utf8"),context);
function press(keyCode){handler({keyCode,preventDefault(){},stopImmediatePropagation(){}})}
assert.equal(selected,0);
for(const [k,i] of [[39,1],[40,2],[38,1],[37,0]]){press(k);assert.equal(selected,i)}
press(13);assert.equal(clicked,0);
press(10252);assert.equal(video.paused,false);
press(19);assert.equal(video.paused,true);
press(417);assert.equal(video.currentTime,15);
press(412);assert.equal(video.currentTime,5);
console.log("10 assertions OK");
