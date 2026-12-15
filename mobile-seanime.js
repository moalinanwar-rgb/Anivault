(function seanime(root){
 'use strict';
 // Reviewed providers are compiled into this module, never loaded from a remote manifest.
 const providers=new Map();
 const testUrl='https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8';
 class Provider {
   getSettings(){return {episodeServers:['official-hls'],supportsDub:false}}
   async search(opts){
     const query=String(opts?.query??'').trim().toLowerCase();
     if(opts?.media?.isAdult||opts?.dub)return [];
     const title='Apple HLS — Seanime provider test';
     return !query||title.toLowerCase().includes(query)?[{id:'bip-bop',title,url:'',subOrDub:'sub'}]:[];
   }
   async findEpisodes(id){return id==='bip-bop'?[{id:'bip-bop-1',number:1,title:'Bip Bop test video',url:''}]:[]}
   async findEpisodeServer(episode,server){
     if(episode?.id!=='bip-bop-1'||server!=='official-hls')throw Error('Unknown episode or server.');
     return {server,headers:{},videoSources:[{url:testUrl,type:'m3u8',quality:'Adaptive HLS',label:'Apple Developer sample',subtitles:[]}]};
   }
 }
 providers.set('av-reviewed-hls',Object.freeze(new Provider()));
 class OpenAnimationProvider {
 getSettings(){return {episodeServers:['open-film-mp4'],supportsDub:false}}
 async search(opts){
  if(opts?.media?.isAdult||opts?.dub)return [];
  const title='Big Buck Bunny',q=String(opts?.query??'').trim().toLowerCase();
  return !q||title.toLowerCase().includes(q)?[{id:'big-buck-bunny',title,subOrDub:'sub'}]:[];
 }
 async findEpisodes(id){return id==='big-buck-bunny'?[{id:'bbb-film',number:1,title:'Full short film'}]:[]}
 async findEpisodeServer(ep,server){
  if(ep?.id!=='bbb-film'||server!=='open-film-mp4')throw Error('Unknown episode or server.');
  return {server,headers:{},videoSources:[{url:'https://adafruit-download.s3.amazonaws.com/bigbuckbunny320p.mp4',type:'mp4',quality:'320p',label:'Open-licensed MP4',subtitles:[]}]};
 }
}
 providers.set('av-reviewed-open-animation',Object.freeze(new OpenAnimationProvider()));
 const arr=x=>Array.isArray(x)?x:[];
 const label=(x,f='')=>typeof x==='string'&&x.trim()?x.slice(0,300):f;
 function get(id){const p=providers.get(id);if(!p)throw Error('This provider is not in AniVault’s reviewed registry. Remote scripts are not executed.');return p}
 function checkHeaders(h){return h==null||(typeof h==='object'&&!Array.isArray(h)&&Object.keys(h).length===0)}
 function normalizeServer(result,base,engine){
   if(!result||typeof result!=='object'||Array.isArray(result))throw Error('Invalid provider response.');
   if(!checkHeaders(result.headers))throw Error('This provider requires custom HTTP headers, which are not supported.');
   if(result.infoHash||result.magnet||result.torrent||result.nsfw||result.adult||result.isAdult)throw Error('Blocked unsupported provider response.');
   return engine.classifyStreams(arr(result.videoSources).map(v=>{
     if(!v||typeof v!=='object'||Array.isArray(v))return {};
     const name=[label(v.quality),label(v.label)].filter(Boolean).join(' · ');
     // Preserve original fields so the shared torrent/content filters see all markers.
     return {...v,name,behaviorHints:(!checkHeaders(v.headers)||v.behaviorHints?.proxyHeaders)?{...v.behaviorHints,notWebReady:true}:v.behaviorHints};
   }),base);
 }
 async function collection(id,base){
   const p=get(id),settings=p.getSettings();
   const matches=await p.search({query:'',dub:false,media:{id:0,synonyms:[],isAdult:false}});
   const items=arr(matches).filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&!x.isAdult&&!x.adult&&!x.nsfw).slice(0,100).map(x=>({
     title:label(x.title),description:id==='av-reviewed-open-animation'?'© 2008 Blender Foundation / www.bigbuckbunny.org. Creative Commons Attribution 3.0. MP4 conversion hosted by Adafruit.':'Reviewed provider example using a public developer test video.',season:'Seanime provider',remoteId:x.id,provider:id,base,mode:'seanime',playable:true
   }));
   if(!arr(settings.episodeServers).length||!items.length)throw Error('No supported provider content.');
   return {name:id==='av-reviewed-open-animation'?'Open animation — reviewed provider':'Seanime — reviewed HLS test',items};
 }
 async function episodes(x){
   const p=get(x.provider);
   const result=await p.findEpisodes(x.remoteId);
   return arr(result).filter(e=>e&&typeof e.id==='string'&&Number.isFinite(e.number)&&!e.isAdult&&!e.adult&&!e.nsfw).slice(0,300).map(e=>({id:e.id,number:e.number,title:label(e.title,'Episode '+e.number)}));
 }
 async function resolve(x,episode){
   const p=get(x.provider),settings=p.getSettings(),known=await episodes(x);
   const ep=known.find(v=>v.id===episode.id);
   if(!ep)throw Error('Unknown provider episode.');
   const servers=arr(settings.episodeServers).filter(v=>typeof v==='string').slice(0,8);
   if(!servers.length)throw Error('No available provider servers.');
   const report={choices:[],counts:{torrent:0,unavailable:0,format:0,restricted:0,headers:0},total:0,inspected:0};
   const seen=new Set();
   for(const server of servers){
     const r=normalizeServer(await p.findEpisodeServer(ep,server),x.base,root.VaultStreaming);
     for(const v of r.choices)if(!seen.has(v.url)){seen.add(v.url);report.choices.push(v)}
     for(const k of Object.keys(report.counts))report.counts[k]+=r.counts[k]||0;
     report.total+=r.total;report.inspected+=r.inspected;
   }
   return report;
 }
 root.VaultSeanime=Object.freeze({collection,episodes,resolve,normalizeServer});
})(globalThis);
