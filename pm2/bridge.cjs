'use strict';
// Test only. The runner hosts sandboxed Chrome and the container hosts Node.
const {chromium}=require('playwright-core');
const fs=require('node:fs');
if(process.env.SALON_TEST_WS){
 chromium.launch=()=>chromium.connect(process.env.SALON_TEST_WS);
}else if(require.main===module){
 chromium.launchServer({executablePath:'/usr/bin/google-chrome',host:'127.0.0.1',chromiumSandbox:true,headless:true,args:['--autoplay-policy=no-user-gesture-required','--mute-audio']}).then(server=>{
  fs.writeFileSync('/tmp/salon-ws',server.wsEndpoint(),{mode:0o600});
  process.on('SIGTERM',()=>server.close());
 });
}