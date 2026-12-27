const $=s=>document.querySelector(s),box=$('dialog'),main=$('main'),dock=$('#dock')
const online=location.protocol==='https:'
const token=location.hash.slice(1)||sessionStorage.salonKey
if(location.hash){sessionStorage.salonKey=token;history.replaceState(null,'',location.pathname)}
let ws,state={},page=0,seq=0,pending={},view='',ready=false,signature='',gen=0
const send=(cmd,args={})=>{if(ws?.readyState===1)ws.send(JSON.stringify({cmd,...args}))}
function el(p,tag,text='',click){
 const e=document.createElement(tag);e.textContent=text;if(click)e.onclick=click;p.append(e);return e
}
const btn=(p,label,click)=>el(p,'button',label,click)
function api(path,id){
 return new Promise((ok,no)=>{
  const n=++seq;pending[n]={ok,no};send('catalog',{seq:n,path,id:String(id)})
  setTimeout(()=>{if(pending[n]){delete pending[n];no(Error('Serveur inaccessible'))}},14000)
 })
}
function connect(){
 if(!token){$('#status').textContent='Scanne le QR code du PC';return}
 const conn=ws=new WebSocket(online?'wss://'+location.host+'/salon/socket':'ws://'+location.host)
 ws.onopen=()=>conn.send(JSON.stringify({token}))
 ws.onclose=e=>{
  if(conn!==ws)return
  ready=false;$('#status').textContent=e.code===4001?'Scanne le QR code du PC':'Reconnexion…'
  if(e.code!==4001)setTimeout(()=>{if(conn===ws)connect()},1800)
 }
 ws.onmessage=e=>{
  if(conn!==ws)return
  const m=JSON.parse(e.data)
  if(m.reply){const p=pending[m.reply];delete pending[m.reply];if(p)m.error?p.no(Error(m.error)):p.ok(m.data);return}
  if(!ready){ready=true;$('#status').textContent='●  PC connecté';if(!main.children.length)browse(page)}
  if(!m.mode)return
  state=m;dock.hidden=m.mode==='idle';dock.textContent='Télécommande   •   '+(m.title||'Salon')
  if(box.open&&view==='remote')remote()
 }
}
function image(p,path,size){
 if(!path)return
 const i=el(p,'img');i.loading='lazy';i.alt='';i.src='https://image.tmdb.org/t/p/'+size+path;i.onerror=()=>i.remove()
 return i
}
const fav=()=>JSON.parse(localStorage.movixSalonFavorites||'[]')
async function browse(n,q){
 const turn=++gen;page=n;main.textContent='';el(main,'section','Chargement…')
 Array.from($('nav').children).forEach((b,i)=>b.className=i===n?'on':'')
 try{
  const rows=n===4?[{name:'Ma liste',items:fav()}]:q?[{name:'Résultats',items:await api('search',q)}]:await api('page',n)
  if(turn!==gen)return
  main.textContent=''
  if(!rows.some(r=>r.items.length))el(main,'section',n===4?'Ajoute un film depuis sa fiche.':'Aucun résultat')
  for(const r of rows){
   if(!r.items.length)continue
   el(main,'h2',r.name);const rail=el(main,'div');rail.className='rail'
   for(const item of r.items){
    const b=btn(rail,'',()=>detail(item));b.className='poster';image(b,item.img,'w342');b.append(item.title)
   }
  }
 }catch(e){if(turn===gen){main.textContent='';btn(main,e.message+' · Réessayer',()=>browse(n,q))}}
}
function sheet(name){
 box.textContent='';view=name;signature=''
 btn(box,'Fermer',()=>box.close());if(!box.open)box.showModal();box.scrollTop=0
}
function launch(item,ep=''){
 if(!ready){$('#status').textContent='PC déconnecté';return}
 send('play',{id:item.id,title:item.title,ep})
 state={mode:'loading',title:item.title};sheet('remote');remote()
}
async function detail(item){
 sheet(item.id)
 const art=image(box,item.art,'w780');if(art)art.className='art'
 el(box,'h1',item.title);el(box,'small',[item.year,item.score&&item.score+' / 10'].filter(Boolean).join('   •   '))
 if(item.id.startsWith('movie/')){
  btn(box,'▶   Regarder sur la TV',()=>launch(item)).className='primary'
 }
 const saved=()=>fav().some(x=>x.id===item.id)
 const label=()=>saved()?'✓ Dans ma liste':'+ Ma liste'
 const add=btn(box,label(),()=>{localStorage.favorites=JSON.stringify(saved()?fav().filter(x=>x.id!==item.id):[item,...fav()]);add.textContent=label();if(page===4)browse(4)})
 el(box,'p',item.desc)
 if(item.id.startsWith('movie/'))return
 try{
  const d=await api('details',item.id);if(view!==item.id)return
  const seasons=el(box,'select'),episodes=el(box,'section')
  for(const s of d.seasons)seasons.add(new Option('Saison '+s,s))
  seasons.onchange=async()=>{
   const s=seasons.value;episodes.textContent='Chargement…'
   try{
    const rows=await api('season',item.id+'/season/'+s);if(s!==seasons.value)return
    episodes.textContent=''
    for(const ep of rows)btn(episodes,ep.title,()=>launch(item,ep.n+'-'+s)).style.cssText='width:100%;margin-top:8px;text-align:left'
   }catch(e){episodes.textContent=e.message}
  }
  if(seasons.value)seasons.onchange();else episodes.textContent='Aucun épisode disponible'
 }catch(e){if(view===item.id)el(box,'p',e.message)}
}
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
function remote(){
 const s=state
 if(s.mode==='idle'){box.close();return}
 const sig=JSON.stringify([s.mode,s.title,s.error])
 if(signature!==sig){
  sheet('remote');signature=sig;el(box,'h1',s.title||'Movix')
  if(s.error)el(box,'p',s.error)
  if(s.mode==='loading'){
   el(box,'p','Ouverture de Movix sur le PC…')
   btn(box,'Afficher sur la TV',()=>send('tv'))
  }
  if(s.mode==='tv'){
   el(box,'p','Lecture sur le PC').id='time'
   const seek=el(box,'input');seek.type='range';seek.id='seek';seek.hidden=true
   seek.onpointerdown=()=>seek.drag=true
   seek.onpointercancel=seek.onpointerup=()=>seek.drag=false
   seek.onchange=()=>{seek.drag=false;send('position',{value:Number(seek.value)})}
   const controls=el(box,'div');controls.className='row'
   btn(controls,'−10 s',()=>send('seek',{value:-10}))
   btn(controls,'Lecture',()=>send('toggle')).id='pause'
   btn(controls,'+10 s',()=>send('seek',{value:10}))
   el(box,'p','Volume')
   const r=el(box,'input');r.type='range';r.min=0;r.max=1;r.step=.05;r.value=1
   r.oninput=()=>send('volume',{value:Number(r.value)})
   btn(box,'Plein écran',()=>send('full'))
   el(box,'p','Touche la zone à la position du bouton sur la TV. Glisse pour viser, puis utilise Clic.')
   const pad=el(box,'div');pad.id='pad';const dot=el(pad,'i')
   let x=.5,y=.5,moved=false
   function point(click=false,scroll=0){dot.style.left=x*100+'%';dot.style.top=y*100+'%';send('pointer',{x,y,click,scroll})}
   pad.onpointerdown=e=>{moved=false;pad.setPointerCapture(e.pointerId)}
   pad.onpointermove=pad.onpointerup=e=>{
    if(!pad.hasPointerCapture(e.pointerId))return
    const r=pad.getBoundingClientRect(),clip=n=>Math.min(1,Math.max(0,n))
    x=clip((e.clientX-r.left)/r.width);y=clip((e.clientY-r.top)/r.height)
    if(e.type==='pointermove')moved=true
    point(!moved)
   }
   dot.style.left=dot.style.top='50%';const row=el(box,'div');row.className='row'
   btn(row,'↑',()=>point(false,1));btn(row,'Clic',()=>point(true)).className='primary';btn(row,'↓',()=>point(false,-1))
   btn(box,'Recharger sur le PC',()=>send('reload'))
  }
  btn(box,'Arrêter et revenir au salon',()=>send('stop')).className='primary'
 }
 if(s.mode==='tv'&&s.time!=null){
  const seek=$('#seek');seek.hidden=!(s.duration>0)
  if(!seek.drag){seek.max=s.duration||1;seek.value=s.time}
  $('#pause').textContent=s.paused?'Lecture':'Pause'
  $('#time').textContent=stamp(s.time)+(s.duration?' / '+stamp(s.duration):'')
 }
}
dock.onclick=()=>{sheet('remote');remote()}
;['Accueil','Films','Séries','Anime','Ma liste'].forEach((n,i)=>btn($('nav'),n,()=>browse(i)))
$('form').onsubmit=e=>{e.preventDefault();const q=$('input').value.trim();browse(q?-1:0,q)}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){ready=false;ws?.close();connect()}
})
connect()
