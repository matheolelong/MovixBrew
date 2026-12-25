'use strict';
async function testCaches(create){
 let now=1,calls=0,n=0,offline=false;
 function check(condition){if(!condition)throw Error('cache test '+n);n++}
 const files=new Map();
 const fs={readFileSync:p=>files.get(p),mkdirSync(){},writeFileSync:(p,v)=>files.set(p,v),renameSync:(a,b)=>{files.set(b,files.get(a));files.delete(a)}};
 const reader=async p=>{calls++;if(offline)throw Error('offline');return [{path:p,title:'movie'}]};
 const open=()=>create(reader,fs,()=>now);
 const one=open();
 await Promise.all(Array.from({length:50},()=>one.get('/','')));
 check(calls===1);
 await one.warm();check(files.size===4);check(calls===4);
 const two=open();offline=true;
 for(const p of ['/','/movies','/tv-shows','/anime']){
  const rows=await two.get(p,'');check(rows[0].path===p)
 }
 check(calls===4);
 now+=620000;
 check((await two.get('/',''))[0].title==='movie');
 check(calls===5);
 check((await open().get('/movies',''))[0].path==='/movies');
 check(files.size===4);
 return n;
}
module.exports=testCaches;
if(require.main===module)testCaches(require('./shelves.cjs').create).then(n=>console.log(n,'cache checks OK')).catch(e=>{console.error(e);process.exitCode=1});
