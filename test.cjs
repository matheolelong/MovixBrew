const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
let selected, clicked, handler;
const buttons = [[0,0],[100,0],[100,100]].map(([left,top],i)=>({
  tagName:"BUTTON", getBoundingClientRect:()=>({left,top,width:80,height:40,right:left+80,bottom:top+40}),
  getAttribute(){},setAttribute(){selected=i},removeAttribute(){},click(){clicked=i}
}));
const video={paused:true,currentTime:5,duration:20,play(){this.paused=false},pause(){this.paused=true}};
let click,observe; function Xhr(){} Xhr.prototype.open=function(m,url){this.url=url}; const context={URL,open:url=>url,XMLHttpRequest:Xhr,fetch:url=>Promise.resolve(url),MutationObserver:class{constructor(fn){observe=fn}observe(){}},innerWidth:1920,innerHeight:1080,getComputedStyle:()=>({}),setTimeout(fn){fn()},
 location:new URL("https://movix.show/"),addEventListener:(type,fn)=>{if(type==="keydown") handler=fn;if(type==="click")click=fn},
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


assert.equal(context.open("https://ads.example/"),null);
assert.equal(context.open("/search"),"/search");
assert.equal(context.open("https://movix.show.example"),null);
function cancelled(href,target){
 let stopped=false;
 click({target:{tagName:"A",target,href},preventDefault(){stopped=true},stopImmediatePropagation(){}});
 return stopped;
}
assert.ok(cancelled("https://ad.doubleclick.net/banner",""));
assert.ok(cancelled("https://outside.example","_blank"));
assert.ok(!cancelled("/film","_blank"));
assert.ok(!cancelled("https://example.com","_self"));
const req=new Xhr();
req.open("GET","//ad.doubleclick.net/a");assert.equal(req.url,"data:text/plain,");
req.open("GET","/api/search");assert.equal(req.url,"/api/search");
let removed=0;
const frame={tagName:"IFRAME",nodeType:1,parentNode:{removeChild(){removed++}},querySelectorAll:()=>[],getAttribute:()=>"https://player.example/film"};
observe([{type:"childList",addedNodes:[frame]}]);assert.equal(removed,0);
frame.getAttribute=()=>"https://popads.net/banner";
observe([{type:"attributes",target:frame}]);assert.equal(removed,1);
let count=0;
const box={textContent:"Une pub et c'est parti ! Une fen\u00eatre pub",querySelector:()=>null};
const prompt={...buttons[0],textContent:"Voir une publicit\u00e9",parentNode:box,closest:()=>null,click(){count++}};
buttons.push(prompt);
function change(){observe([{type:"characterData"}])}
change();assert.equal(count,0);
box.textContent="Merci pour ton aide ! Movix reste gratuit.";
prompt.textContent="Lecture";
change();change();assert.equal(count,1);
box.textContent="Lecture";change();assert.equal(count,1);
box.textContent="Une pub et c'est parti ! Une fen\u00eatre pub";
prompt.textContent="Voir une publicit\u00e9";
let closed=0;
box.querySelector=()=>({...prompt,click(){closed++}});
change();assert.equal(closed,1);assert.equal(count,1);
(async()=>{
 await assert.rejects(context.fetch({url:"https://ADS.doubleclick.net/a"}),/blocked/);
 assert.equal(await context.fetch("/api/catalogue"),"/api/catalogue");
 assert.equal(await context.fetch("https://notdoubleclick.net/video"),"https://notdoubleclick.net/video");
 console.log("32 assertions OK");
})().catch(err=>{console.error(err);process.exitCode=1});
const manifest=require("./package.json");
assert.ok(!manifest.evaluateScriptOnDocumentStart,"Direct navigation required on Tizen 3");
assert.equal(manifest.websiteURL,"https://movix.show/");
assert.equal(manifest.main,"index.js");
