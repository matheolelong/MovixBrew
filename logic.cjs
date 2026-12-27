const base='https://matheolelong.ddns.net:8081/movix/'
function route(id,ep=''){
 if(typeof id!=='string'||typeof ep!=='string')return
 if(/^movie\/\d{1,10}$/.test(id)&&!ep)return 'sources?progressive=1&id='+id
 if(/^tv\/\d{1,10}$/.test(id)&&/^\d{1,5}-\d{1,4}$/.test(ep))return 'sources?progressive=1&id='+id+'&ep='+ep
}
function media(path){
 return typeof path==='string'&&/^media\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(bin|m3u8)$/.test(path)
}
function direct(items){return items.filter(x=>x&&!x.embed&&media(x.url))}
function catalog(path,id){
 return typeof id==='string'&&({page:/^[0-3]$/,details:/^(movie|tv)\/\d{1,10}$/,season:/^tv\/\d{1,10}\/season\/\d{1,4}$/,search:/^.{1,90}$/}[path])?.test?.(id)
}
module.exports={base,route,media,direct,catalog}
