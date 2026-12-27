const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {WebSocketServer}=require('ws')
const join=require('./bridge.cjs')()
const origin='https://matheolelong.ddns.net:8081'
const files=new Map([['/',['phone.html','text/html']],['/phone.js',['phone.js','text/javascript']],['/app.webmanifest',['app.webmanifest','application/manifest+json']]])
const server=http.createServer((req,res)=>{
 const entry=files.get(req.url)
 if(!entry||!['GET','HEAD'].includes(req.method)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':entry[1]+'; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; connect-src 'self' wss://matheolelong.ddns.net:8081; img-src https://image.tmdb.org; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
 fs.createReadStream(path.join(__dirname,'..',entry[0])).on('error',()=>res.destroy()).pipe(res)
})
const pcs=new WebSocketServer({noServer:true,maxPayload:2000000})
const phones=new WebSocketServer({noServer:true,maxPayload:4096})
server.on('upgrade',(req,s,h)=>{
 const pc=req.url==='/pc'
 // Caddy replaces this header with the TCP peer, never trust a client-supplied value.
 if(pc?!/^192\.168\.5\.\d{1,3}$/.test(req.headers['x-salon-peer']||'')||req.headers.origin:
    req.url!=='/socket'||req.headers.origin!==origin)return s.destroy()
 const hub=pc?pcs:phones
 if(hub.clients.size>=(pc?12:40))return s.destroy()
 hub.handleUpgrade(req,s,h,ws=>{
  ws.alive=true;ws.on('pong',()=>ws.alive=true);join(ws,pc)
 })
})
setInterval(()=>{
 for(const hub of [pcs,phones])for(const ws of hub.clients){
  if(!ws.alive)ws.terminate()
  else{ws.alive=false;ws.ping()}
 }
},20000).unref()
server.listen(Number(process.env.SALON_PORT||8795),'127.0.0.1')
