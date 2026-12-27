const WS=require('ws'),{once}=require('node:events'),{randomBytes}=require('node:crypto')
const assert=require('node:assert/strict')
const port=Number(process.env.SALON_PORT||8795)
const local='ws://127.0.0.1:'+port+'/pc'
const url='wss://matheolelong.ddns.net:8081/salon/socket'
const origin='https://matheolelong.ddns.net:8081'
const random=()=>randomBytes(24).toString('hex')
const all=[]
function socket(url,opts){
 const s=new WS(url,opts);all.push(s);s.on('error',()=>{});return s
}
const read=async s=>JSON.parse((await once(s,'message'))[0])
const send=(s,x)=>s.send(JSON.stringify(x))
async function test(){
 const bad=socket(local,{headers:{'X-Salon-Peer':'203.0.113.8'}})
 await new Promise((ok,no)=>{bad.once('open',()=>no(Error('PC externe accepté')));bad.once('close',ok)})
 const token=random(),pc=socket(local,{headers:{'X-Salon-Peer':'192.168.5.123'}})
 await once(pc,'open')
 send(pc,{token});assert.equal((await read(pc)).registered,true)
 const phone=socket(url,{origin})
 await once(phone,'open')
 send(phone,{token});const {join:id}=await read(pc);assert.ok(id)
 send(phone,{cmd:'toggle'});assert.deepEqual(await read(pc),{id,data:{cmd:'toggle'}})
 send(pc,{id,data:{mode:'video'}});assert.deepEqual(await read(phone),{mode:'video'})
 const wrong=socket(url,{origin});await once(wrong,'open');send(wrong,{token:random()})
 assert.equal((await once(wrong,'close'))[0],4001)
 console.log('Relais local et téléphone WSS OK')
}
const timeout=setTimeout(()=>{console.error('Délai dépassé');process.exit(1)},20000)
test().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>{clearTimeout(timeout);for(const s of all)s.terminate()})
