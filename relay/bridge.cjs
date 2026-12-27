// Un PC par salon. Aucune commande ne peut inscrire un téléphone comme PC.
function bridge(){
 const rooms=new Map()
 function join(s,pc){
  let room,id,rate=0,last=Date.now()
  const t=setTimeout(()=>s.close(4001),6000)
  function send(peer,data){
   if(peer?.readyState!==1)return
   if(peer.bufferedAmount>3000000)return peer.terminate()
   peer.send(JSON.stringify(data))
  }
  s.on('error',()=>{})
  s.on('close',()=>{
   clearTimeout(t)
   if(!room)return
   if(pc){
    rooms.delete(room.token)
    for(const phone of room.phones.values())phone.close(4002)
   }else if(room.phones.delete(id))send(room.pc,{leave:id})
  })
  s.on('message',raw=>{
   try{
    if(!pc&&raw.length>4096)return s.close(1009)
    if(Date.now()-last>1000){rate=0;last=Date.now()}
    if(++rate>200)return s.close(1008)
    const m=JSON.parse(raw)
    if(!room){
     clearTimeout(t)
     if(typeof m.token!=='string'||!/^[a-f0-9]{48}$/.test(m.token))return s.close(4001)
     if(pc){
      if(rooms.has(m.token)||rooms.size>=10)return s.close(4003)
      room={pc:s,token:m.token,phones:new Map(),seq:0}
      rooms.set(m.token,room);send(s,{registered:true})
     }else{
      const r=rooms.get(m.token)
      if(!r||r.phones.size>=5)return s.close(4001)
      room=r;id=++room.seq;room.phones.set(id,s);send(room.pc,{join:id})
     }
    }else if(pc){
     if(m.data)send(room.phones.get(m.id),m.data)
    }else if(typeof m.cmd==='string')send(room.pc,{id,data:m})
   }catch{s.close(1008)}
  })
 }
 return join
}
module.exports=bridge
