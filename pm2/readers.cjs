'use strict';
// Private, per-movie hints. No URLs, credentials or provider names go to the TV.
function create(template='',now=Date.now){
 const entries=new Map();
 function configured(key){
  const match=/^\/watch\/movie\/(\d{1,10})$/.exec(key);
  if(!match||!template.includes('{id}'))return null;
  try{
   const u=new URL(template.replaceAll('{id}',match[1]));
   if(u.protocol!=='https:'||u.port||u.username||u.password||!u.hostname.includes('.')||!(/\.(m3u8|mp4)$/i.test(u.pathname)))return null;
   return {url:u.href,hls:/\.m3u8$/i.test(u.pathname)}
  }catch{return null}
 }
 function get(key){
  const item=entries.get(key);
  if(item&&item.until>now())return item;
  return configured(key);
 }
 function remember(key,source){
  if(!source||!/^\/watch\/movie\/\d+$/.test(key))return;
  const old=entries.get(key);
  if(!old&&entries.size>=64)entries.delete(entries.keys().next().value);
  entries.set(key,{url:source.url,hls:source.hls,until:now()+7200000,
   player:source.player||old?.player,playerUntil:source.player?now()+86400000:old?.playerUntil})
 }
 function player(key){
  const item=entries.get(key);
  return item?.playerUntil>now()?item.player:null
 }
 function forget(key){const item=entries.get(key);if(item)item.until=0}
 return {get,player,remember,forget,remove:key=>entries.delete(key)};
}
module.exports={create};