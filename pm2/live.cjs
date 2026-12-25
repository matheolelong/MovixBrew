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
  const ids=process.argv.slice(2);
  if(ids.some(id=>!/^\d{1,10}$/.test(id)))throw Error('Expected numeric movie IDs');
  for(const id of ids.length?ids:['45745','10378']){
   const page=await browser.newPage({serviceWorkers:'block'});
   const began=Date.now();let firstImage=0,fast=false,lastStage='',baseline=null,ok=false,media=false,capture=false;
   try{
    await page.route('**/*',route=>{
     const req=route.request(),u=new URL(req.url());
     if(u.origin!==local)return route.abort();
     if(u.pathname==='/live.m3u8'||/^\/s[0-9]+\.ts$/.test(u.pathname))capture=true;
     return route.continue({headers:{...req.headers(),origin,'x-movix-peer':addr}});
    });
    page.on('response',async r=>{
     const u=new URL(r.url());
     if(u.pathname.startsWith('/media/')){
      if(r.ok()&&!/mpegurl/.test(r.headers()['content-type']||''))media=true;
      if(!r.ok())console.warn(id,'media HTTP',r.status());
     }
     if(u.pathname==='/open'&&r.ok()){
      const start=await r.json().catch(()=>null);
      if(start?.cached)fast=true
     }
     if(u.pathname==='/control'&&r.ok()){
      const d=await r.json().catch(()=>null);
      if(d?.direct?.cached)fast=true;
      const stage=JSON.stringify([d?.stage,d?.readerError,d?.pending,d?.list,d?.unavailable]);
      if(stage!==lastStage&&d){console.log(id,Date.now()-began,'ms',stage);lastStage=stage}
      if(d?.direct||d?.unavailable||u.searchParams.get('op')==='select')
       console.log(id,Math.round((Date.now()-began)/1000)+'s',u.searchParams.get('label'),d?.direct?(d.direct.hls?'HLS':'file'):d?.unavailable?'no direct URL':'select')
     }
    });
    if(process.env.TEST_PREPARE==='1'){
     const prep=await page.request.post(local+'/open?prepare=1&cinema=1&p=%2Fwatch%2Fmovie%2F'+id,{headers:{origin,'X-Movix-Key':'1','X-Movix-Peer':addr}});
     console.log(id,'prepare',prep.status());await sleep(1500)
    }
    await page.goto(local+'/player.html?cinema=1&p=%2Fwatch%2Fmovie%2F'+id);
    for(let i=0;i<120&&!ok;i++){
     await sleep(1000);
     const state=await page.evaluate(()=>{
      const v=document.querySelector('video');
      return {time:v.currentTime,playing:v.videoWidth>0&&v.duration>60&&!v.paused&&getComputedStyle(document.getElementById('panel')).display==='none'};
     });
     if(media&&state.playing&&!firstImage){firstImage=Date.now()-began;console.log(id,'first image ms',firstImage,'cached',fast)}
     if(!media||!state.playing)baseline=null;
     else if(baseline===null)baseline=state.time;
     else if(state.time-baseline>=5){
      await page.keyboard.press('Enter');await sleep(350);
      const paused=await page.evaluate(()=>document.querySelector('video').paused);
      await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');await sleep(3500);
      ok=paused&&!capture&&await page.evaluate(t=>{const v=document.querySelector('video');return !v.paused&&v.readyState>=2&&v.currentTime>t+9},state.time);
      break;
     }
    }
    if(!ok){failures++;console.error(id,'FAIL',{media,capture},await page.locator('#note').innerText(),await page.locator('#s').innerText())}
    else console.log(id,'PASS direct playback, pause and seek');
   }finally{await page.close()}
  }
  if(failures)throw Error(failures+' real playback tests failed');
 }finally{
  child.kill('SIGTERM');
  if(browser)await browser.close();
 }
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
