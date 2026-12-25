'use strict';
const base='http://127.0.0.1:8791/';
const headers={'X-Movix-Peer':'192.168.241.2'};
const assert=require('node:assert/strict');
(async()=>{
 assert.equal((await fetch(base)).status,403);
 assert.equal((await fetch(base,{headers})).status,200);
 for(let pass=0;pass<2;pass++){
  for(const p of ['/','/movies','/tv-shows','/anime']){
   const started=Date.now();
   const r=await fetch(base+'catalog?p='+encodeURIComponent(p),{headers,signal:AbortSignal.timeout(60000)});
   const rows=await r.json();
   const ms=Date.now()-started;
   console.log('menu',pass,p,r.status,ms,'ms',rows.length,'rows');
   if(!r.ok||!rows.length||pass&&ms>=1000)process.exitCode=1;
  }
 }
})().catch(err=>{console.error(err.message);process.exitCode=1});