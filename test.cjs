const {route,media,direct,catalog}=require('./logic.cjs')
function check(ok,label){if(!ok)throw Error(label)}
check(route('movie/12').includes('movie/12'),'film')
check(route('tv/3','5-2').endsWith('ep=5-2'),'episode')
check(!route('movie/12&frames=1')&&!route('tv/1')&&!route('tv/1','../'),'invalid inputs')
check(catalog('season','tv/3/season/2')&&!catalog('season','movie/3'),'saisons')
check(catalog('page','3')&&!catalog('page','4')&&!catalog('search',''),'catalogue')
const url='media/'+'a'.repeat(36)+'/'+'b'.repeat(36)+'.m3u8'
check(media(url)&&media(url.replace('m3u8','bin'))&&!media(url+'?test'),'relais')
check(direct([{url},{url,embed:true},{url:'https://example.org/x'}]).length===1,'direct seulement')
for(const name of ['main.cjs','screen.js','phone.js'])Function(require('node:fs').readFileSync(__dirname+'/'+name,'utf8'))
console.log('Movix Salon OK')
