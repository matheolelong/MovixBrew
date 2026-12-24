'use strict';
// Run from a separate checkout with lan.conf. No PM2 or Caddy changes.
const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),net=require('node:net');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const addr=fs.readFileSync('lan.conf','utf8').trim().replace(/0\/24$/,'1');
 const origin=fs.readFileSync('server.cjs','utf8').match(/const origin='([^']+)'/)[1];
 const socket=net.createServer();
 await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));
 const port=socket.address().port;
 await new Promise(resolve=>socket.close(resolve));
 const local='http://127.0.0.1:'+port;
 const child=spawn('bash',['start.sh'],{env:{...process.env,PORT:String(port)},stdio:'inherit'});
 let browser;
 try{
  for(let i=0;i<60;i++){
   if(child.exitCode!==null)throw Error('start.sh failed');
   if(await fetch(local+'/',{headers:{'X-Movix-Peer':addr}}).then(r=>r.ok).catch(()=>false))break;
   if(i===59)throw Error('server timeout');
   await sleep(500);
  }
  browser=await chromium.launch({executablePath:'/usr/bin/chromium',chromiumSandbox:true,headless:true,args:['--autoplay-policy=no-user-gesture-required','--mute-audio']});
  let failures=0;
  for(const id of ['45745','10378']){
   const page=await browser.newPage({serviceWorkers:'block'});
   const began=Date.now();let previous='',baseline=null,ok=false,segments=0;
   try{
    await page.route('**/*',async route=>{
     const req=route.request(),u=new URL(req.url());
     if(u.origin!==origin)return route.abort();
     const path=u.pathname+u.search;
     const response=await page.request.fetch(local+path,{method:req.method(),headers:{'X-Movix-Peer':addr,'Origin':origin,'X-Movix-Key':req.headers()['x-movix-key']||''},maxRedirects:0});
     if(u.pathname==='/control'&&response.ok()){
      const op=u.searchParams.get('op'),d=await response.json();
      const log=JSON.stringify([op,u.searchParams.get('label'),d.list,d.clicked,d.stage,d.pending,!!d.video,d.video?.full]);
      if(log!==previous)console.log(id,Math.round((Date.now()-began)/1000)+'s',log);
      previous=log;
      if(op==='state'){
       const v=d.video;
       if(!v||!v.full||!v.clean||v.paused||v.ended||!(v.duration>60))baseline=null;
       else{
        const client=await page.evaluate(()=>({time:document.querySelector('video').currentTime,visible:getComputedStyle(document.getElementById('panel')).display==='none'}));
        if(client.visible){
         baseline=baseline||[v.time,client.time,segments];
         if(v.time-baseline[0]>=5&&client.time-baseline[1]>=5&&segments-baseline[2]>=3)ok=true;
        }else baseline=null;
       }
      }
     }
     if(u.pathname.endsWith('.ts')&&response.ok())segments++;
     await route.fulfill({response});await response.dispose();
    });
    await page.goto(origin+'/player.html?cinema=1&p=%2Fwatch%2Fmovie%2F'+id);
    for(let i=0;i<120&&!ok;i++)await sleep(1000);
    if(!ok){failures++;console.error(id,'FAIL',await page.locator('#note').innerText(),await page.locator('#s').innerText())}
    else console.log(id,Math.round((Date.now()-began)/1000)+'s','PASS: source and HLS advancing in fullscreen');
   }finally{await page.close()}
  }
  if(failures)throw Error(failures+' real playback tests failed');
 }finally{
  child.kill('SIGTERM');
  if(browser)await browser.close();
 }
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
