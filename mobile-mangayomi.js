(function mangayomi(root){
 'use strict';
 const safe=x=>x&&typeof x==='object'&&!Array.isArray(x)&&!x.adult&&!x.nsfw&&!x.isNsfw&&!x.isAdult&&!x.explicit;
 const list=x=>Array.isArray(x)?x:[];
 const text=x=>typeof x==='string'?x.slice(0,300):'';
 function provider(key,base){return root.VaultProviderRegistry.create(key,base)}
 function normalizeVideos(videos,base,engine){
  const candidates=list(videos).slice(0,100).map(v=>{
   if(!safe(v))return {nsfw:true};
   if(v.headers!=null&&(typeof v.headers!=='object'||Array.isArray(v.headers)||Object.keys(v.headers).length))return {...v,behaviorHints:{...v.behaviorHints,notWebReady:true}};
   return {...v,name:text(v.quality)||'Video'};
  });
  return engine.classifyStreams(candidates,base);
 }
 async function collection(key,base,query=''){
  const p=provider(key,base),page=query?await p.search(query,1):await p.getPopular(1);
  const items=list(page?.list).filter(v=>safe(v)&&typeof v.link==='string'&&typeof v.name==='string').map(v=>({title:text(v.name),description:root.VaultProviderRegistry.describe(key).description,season:'Mangayomi provider',remoteId:v.link,provider:key,base,mode:'mangayomi',playable:true}));
  return {name:root.VaultProviderRegistry.describe(key).name,items};
 }
 async function episodes(x){
  const p=provider(x.provider,x.base),detail=await p.getDetail(x.remoteId);
  if(!safe(detail))throw Error('Restricted or invalid details.');
  const seen=new Set();
  return list(detail.episodes).filter(v=>safe(v)&&typeof v.url==='string'&&v.url&&!seen.has(v.url)&&seen.add(v.url)).slice(0,300).map(v=>({id:v.url,title:text(v.name)||'Episode'}));
 }
 async function resolve(x,ep){
  if(!ep||typeof ep.id!=='string'||!(await episodes(x)).some(v=>v.id===ep.id))throw Error('Unknown episode.');
  const p=provider(x.provider,x.base);
  return normalizeVideos(await p.getVideoList(ep.id),x.base,root.VaultStreaming);
 }
 root.VaultMangayomi=Object.freeze({collection,episodes,resolve,normalizeVideos});
})(globalThis);
