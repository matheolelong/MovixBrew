'use strict';
// Only public catalogue rows are persisted. Search and personal history stay out.
const sections=['/','/movies','/tv-shows','/anime'];
function create(read,fs,clock=Date.now){
 const data=new Map(),jobs=new Map();
 const file=p=>'.movix-cache/shelf-'+sections.indexOf(p)+'.json';
 for(const p of sections){
  try{
   const snapshot=JSON.parse(fs.readFileSync(file(p),'utf8'));
   if(Array.isArray(snapshot.rows)&&snapshot.rows.length&&snapshot.time>0)data.set(p,snapshot);
  }catch{}
 }
 function refresh(p){
  if(jobs.has(p))return jobs.get(p);
  const job=Promise.resolve().then(()=>read(p,'')).then(rows=>{
   if(!Array.isArray(rows)||!rows.length)throw Error('empty');
   const snapshot={time:clock(),rows};
   data.set(p,snapshot);
   try{
    fs.mkdirSync('.movix-cache',{recursive:true,mode:0o700});
    fs.writeFileSync(file(p)+'.tmp',JSON.stringify(snapshot),{mode:0o600});
    fs.renameSync(file(p)+'.tmp',file(p));
   }catch{console.warn('Catalogue en mémoire uniquement')}
   return rows;
  }).finally(()=>jobs.delete(p));
  jobs.set(p,job);return job
 }
 function get(p,q){
  if(!sections.includes(p)||q)return read(p,q);
  const hit=data.get(p);
  if(!hit)return refresh(p);
  if(clock()-hit.time>=600000)refresh(p).catch(()=>{});
  return Promise.resolve(hit.rows)
 }
 async function warm(){for(const p of sections)await get(p,'').catch(()=>{})}
 return {get,warm,peek:p=>data.get(p)?.rows}
}
module.exports={create};