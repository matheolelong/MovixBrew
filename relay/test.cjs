const join=require('./bridge.cjs')()
function check(x,label){if(!x)throw Error(label)}
function peer(pc,token){
 const handlers={}
 const socket={readyState:1,bufferedAmount:0,out:[],
 on(k,f){handlers[k]=f},
 send(raw){this.out.push(JSON.parse(raw))},
 emit(data){handlers.message(JSON.stringify(data))},
 close(code){this.code=code;this.readyState=3;handlers.close()}}
 join(socket,pc);socket.emit({token});return socket
}
const a='a'.repeat(48),b='b'.repeat(48)
const pc=peer(true,a),other=peer(true,b)
check(pc.out[0].registered,'registration')
check(peer(false,'x'.repeat(48)).code===4001,'unknown QR')
check(peer(true,a).code===4003,'duplicate PC')
const one=peer(false,a),two=peer(false,a)
check(pc.out[1].join===1&&pc.out[2].join===2,'pair')
one.emit({cmd:'seek',value:22,id:2})
check(pc.out.at(-1).id===1&&pc.out.at(-1).data.value===22,'command routing')
check(other.out.length===1,'isolated rooms')
pc.emit({id:1,data:{mode:'video'}})
check(one.out[0].mode==='video'&&!two.out.length,'targeted state')
two.close();check(pc.out.at(-1).leave===2,'disconnect')
pc.close();check(one.code===4002&&peer(false,a).code===4001,'revocation')
other.close()
console.log('Relais OK')
