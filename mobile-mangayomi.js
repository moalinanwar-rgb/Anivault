(function mangayomi(root){
 'use strict';
 const id='av-reviewed-orbital',title='Orbital — Mangayomi edition';
 const safe=x=>x&&typeof x==='object'&&!Array.isArray(x)&&!x.adult&&!x.nsfw&&!x.isNsfw&&!x.isAdult&&!x.explicit;
 const list=x=>Array.isArray(x)?x:[];
 const text=x=>typeof x==='string'?x.slice(0,300):'';
 class OriginalProvider {
  constructor(base){this.base=base}
  async getPopular(page){return {list:page===1?[{name:title,link:'orbital'}]:[],hasNextPage:false}}
  async search(query,page){return title.toLowerCase().includes(String(query).toLowerCase())?this.getPopular(page):{list:[],hasNextPage:false}}
  async getDetail(link){if(link!=='orbital')throw Error('Unknown original title.');return {title,description:'AniVault original animation, served from the same website.',episodes:[{name:'Episode 1',url:'orbital-1'}]}}
  async getVideoList(link){if(link!=='orbital-1')throw Error('Unknown original episode.');return [{url:this.base+'orbital.mp4',quality:'Original MP4'}]}
 }
 function provider(key,base){if(key!==id)throw Error('Provider is not in the reviewed Mangayomi registry.');return new OriginalProvider(base)}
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
  const items=list(page?.list).filter(v=>safe(v)&&typeof v.link==='string'&&typeof v.name==='string').map(v=>({title:text(v.name),description:'Original animation through the reviewed Mangayomi method adapter.',season:'Mangayomi provider',remoteId:v.link,provider:key,base,mode:'mangayomi',playable:true}));
  return {name:'Mangayomi — reviewed original provider',items};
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
