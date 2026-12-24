// Run from pm2/ on an idle server. Synthetic silent video.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {control}=require('./controls.cjs');
const catalog=require('./catalog.cjs');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',chromiumSandbox:true,headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  await page.setContent('<button onclick="this.remove()">Lecture</button><iframe style="width:640px;height:360px" srcdoc="<video muted autoplay style=width:640px;height:360px></video>"></iframe>');
  const frame=page.frames()[1];
  await frame.evaluate(()=>{
   const b=document.createElement('button');b.textContent='Lecture';
   b.onclick=()=>b.remove();document.body.prepend(b)
  });
  const pending=await control(page,'state');
  assert(pending.pending&&!pending.video,'expected video without metadata');
  const advance=await control(page,'advance');
  assert(advance.clicked&&advance.stage==='iframe-pointer','missing iframe play gesture');
  assert.equal(await frame.locator('button').count(),0);
  await frame.evaluate(()=>{
   const c=document.createElement('canvas'),ctx=c.getContext('2d');
   setInterval(()=>{ctx.fillStyle='rgb('+Math.floor(performance.now()/20)%255+',50,0)';ctx.fillRect(0,0,300,150)},50);
   document.querySelector('video').srcObject=c.captureStream(20);
  });
  await frame.waitForFunction(()=>document.querySelector('video').currentTime>0);
  assert((await control(page,'advance')).clicked);
  await page.evaluate(()=>{for(const t of ['Retour','Sources']){
   const b=document.createElement('button');b.innerText=t;b.className='overlay';document.body.appendChild(b)
  }});
  await control(page,'expand');
  await page.waitForTimeout(600);
  const a=await control(page,'state');
  assert(a.video?.full&&a.video.clean,'video not fullscreen');
  assert.equal(await page.locator('.overlay:visible').count(),0,'site overlay visible');
  await page.waitForTimeout(600);
  assert((await control(page,'state')).video.time>a.video.time,'no progression');
  assert((await control(page,'pause')).video.paused);
  await control(page,'menu');
  assert.equal(await page.locator('.overlay:visible').count(),2,'menu did not return');
  console.log('OK video iframe, playback and pause');
  const data=await catalog.create(chromium)('/');
  assert(data.length>=7,'empty catalogue');
  console.log('Home posters',data.filter(m=>m.img).length,'/',data.length);
  const cards=data.slice(0,7);
  console.log('Images on first rail',cards.filter(m=>m.img).length,'/7');
  assert(cards.every(m=>m.img),'missing poster URL');
  await page.route('https://salon.test/**',async route=>{
   const u=new URL(route.request().url());
   if(u.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync('tv.html')});
   if(u.pathname==='/catalog')return route.fulfill({json:u.searchParams.get('p')==='/'?data:{}});
   if(u.pathname.startsWith('/image/'))return route.fulfill({response:await page.request.get('https://image.tmdb.org/t/p/w342/'+u.pathname.split('/').pop())});
   return route.abort();
  });
  for(const [width,height] of [[1280,720],[1920,924],[1920,1080]]){
   await page.setViewportSize({width,height});await page.goto('https://salon.test/');
   await page.waitForFunction(()=>document.images.length&&Array.from(document.images).every(i=>i.naturalWidth>0),null,{timeout:15000});
   assert(await page.evaluate(()=>document.querySelector('.rail').getBoundingClientRect().bottom<=innerHeight));
   await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');
   assert(await page.locator('.primary.sel').count());
   console.log('OK',width,height);
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
