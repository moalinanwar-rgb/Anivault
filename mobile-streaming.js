(function streaming(root){'use strict';
const str=x=>typeof x==='string'?x.slice(0,500):'';
const array=x=>Array.isArray(x)?x:[];
const allowed=x=>x&&typeof x==='object'&&!x.adult&&!x.nsfw&&!x.isAdult&&!x.is_adult&&!x.explicit;
function endpoint(url){const u=new URL(url,location.href);if(u.username||u.password||!(u.protocol==='https:'||(u.protocol==='http:'&&u.origin===location.origin)))throw Error('Use an HTTPS URL or an endpoint on this local AniVault server.');return u;}
function media(url,base){try{const u=new URL(url,base);if(torrentMarker({url:u.href})||u.username||u.password||!(u.protocol==='https:'||(u.protocol==='http:'&&u.origin===location.origin))||!/\.(mp4|m4v|m3u8)$/i.test(u.pathname))return null;return u.href}catch{return null}}
async function json(url){const u=endpoint(url);const r=await fetch(u.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Source returned HTTP '+r.status);const t=await r.text();if(t.length>2e6)throw Error('Response exceeds 2 MB.');return JSON.parse(t)}
function resources(m,name,type,id){return array(m.resources).some(r=>typeof r==='string'?r===name:r?.name===name&&(!r.types?.length||r.types.includes(type))&&(!r.idPrefixes?.length||r.idPrefixes.some(p=>id.startsWith(p))))}
function route(base,r,type,id){return new URL([r,type,id].map(encodeURIComponent).join('/')+'.json',base).href}
const filters=(function catalogueTools(){
 const restricted=x=>typeof x==='string'&&/\b(?:hentai|porn\w*|nsfw|adult only|explicit sexual|erotica|18\+)\b/i.test(x);
 function specs(c){
  const out=[],seen=new Set();
  for(const p of Array.isArray(c?.extra)?c.extra:[]){
   if(!p||typeof p.name!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(p.name)||seen.has(p.name))continue;
   seen.add(p.name);
   const options=(Array.isArray(p.options)?p.options:[]).filter(x=>typeof x==='string'&&x.length<=160&&!restricted(x)).slice(0,100);
   out.push({name:p.name,required:p.isRequired===true,options,supported:['search','genre','skip'].includes(p.name)||options.length>0});
   if(out.length>=15)break;
  }
  return out;
 }
 function values(c,input){
  const result=Object.create(null);
  for(const p of specs(c)){
   let v=String(Object.prototype.hasOwnProperty.call(input,p.name)?input[p.name]:'').trim();
   if(p.name==='skip'&&!v&&p.required)v='0';
   if(!p.supported){if(p.required)throw Error('Unsupported required filter: '+p.name);continue}
   if(!v){if(p.required)throw Error('Enter '+p.name+' first.');continue}
   if(v.length>160||restricted(v))throw Error('Unsupported filter value.');
   if(p.name==='skip'&&(!/^\d+$/.test(v)||Number(v)>10000))throw Error('Invalid page offset.');
   if(p.options.length&&!p.options.includes(v))throw Error('Select a declared option for '+p.name+'.');
   result[p.name]=v;
  }
  return result;
 }
 function suffix(c,input){return Object.entries(values(c,input)).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&')}
 return {specs,values,suffix};
})();
function catalogues(m){return array(m.catalogs).filter(c=>allowed(c)&&['series','movie'].includes(c.type)&&typeof c.id==='string'&&c.id.length<=160&&!['.','..'].includes(c.id)).slice(0,12)}
async function catalogPage(source,c,input={}){
 const selected=catalogues(source.manifest).find(v=>v.id===c.id&&v.type===c.type);
 if(!selected)throw Error('Unknown catalogue.');
 const suffix=filters.suffix(selected,input),base=source.base,m=source.manifest;
 const path=[ 'catalog',selected.type,selected.id].map(encodeURIComponent).join('/')+(suffix?'/'+suffix:'')+'.json';
 const data=await json(new URL(path,base).href);
 if(!Array.isArray(data.metas))throw Error('Catalogue returned no metas array.');
 const entries=[],seen=new Set();
 for(const x of data.metas.slice(0,200)){
  if(!allowed(x)||torrentMarker(x)||typeof x.id!=='string'||typeof(x.name??x.title)!=='string')continue;
  const type=x.type??selected.type;
  if(!['series','movie'].includes(type)||!resources(m,'stream',type,x.id)&&!resources(m,'meta',type,x.id))continue;
  const key=type+':'+x.id;if(seen.has(key))continue;seen.add(key);
  entries.push({title:str(x.name??x.title),description:str(x.description),season:'Add-on catalogue',remoteId:x.id,mediaType:type,base,manifest:m,playable:true,mode:'addon'});
 }
 return {items:entries,rawCount:data.metas.length};
}
async function addon(url){
 const u=endpoint(url);if(!u.pathname.endsWith('/manifest.json')||u.search||u.hash)throw Error('Expected a manifest.json endpoint without query or fragment.');
 const m=await json(u.href);
 if(!allowed(m)||typeof m.id!=='string'||!Array.isArray(m.resources)||!Array.isArray(m.catalogs))throw Error('Not a supported catalogue add-on.');
 const source={base:new URL('./',u).href,manifest:m},cats=catalogues(m),entries=[],errors=[];
 if(!cats.length)throw Error('No supported movie or series catalogues. Stream-only add-ons are not supported.');
 for(const c of cats){
  if(filters.specs(c).some(p=>p.required&&p.name!=='skip'))continue;
  try{const page=await catalogPage(source,c);for(const x of page.items){if(!entries.some(v=>v.remoteId===x.remoteId&&v.mediaType===x.mediaType)&&entries.length<300)entries.push(x)}}catch(err){errors.push(err.message)}
 }
 return {name:str(m.name)||'HTTP add-on',items:entries,catalogSource:source,notice:errors.length?'Some initial catalogue requests failed. Try a catalogue search.':''};
}

function torrentMarker(x) {
 if(!x||typeof x!=='object')return false;
 const keys=['infoHash','info_hash','magnet','magnetUri','magnetURI','torrent','torrentUrl','torrentHash','fileIdx','fileIndex','trackers'];
 if(keys.some(k=>Object.prototype.hasOwnProperty.call(x,k)&&x[k]!=null))return true;
 const strings=[x.url,x.videoUrl,x.streamUrl,x.externalUrl,x.type,x.protocol,x.mimeType,...(Array.isArray(x.sources)?x.sources.filter(v=>typeof v==='string'):[])];
 return strings.some(v=>{if(typeof v!=='string')return false;let s=v.trim();try{s=decodeURIComponent(s)}catch{}return /^(?:magnet:|torrent:|bt:|bittorrent:|webtorrent:|p2p:|tracker:|dht:)/i.test(s)||/\.torrent(?:$|[?#])/i.test(s)||/^(?:torrent|bittorrent|webtorrent|p2p|application\/x-bittorrent)$/i.test(s)||/[?&](?:info_hash|infohash|magnet|xt=urn:btih)(?:=|&|$)/i.test(s)});
}
function classifyStreams(xs,base){
 const choices=[],counts={torrent:0,unavailable:0,format:0,restricted:0,headers:0};
 const raw=array(xs),seen=new Set();
 for(const s of raw.slice(0,100)){
  if(torrentMarker(s)){counts.torrent++;continue}
  if(!allowed(s)){counts.restricted++;continue}
  if(s.behaviorHints?.notWebReady||s.behaviorHints?.proxyHeaders){counts.headers++;continue}
  if(s.ytId||s.externalUrl){counts.format++;continue}
  if(typeof s.url!=='string'){counts.unavailable++;continue}
  const url=media(s.url,base);
  if(!url){counts.format++;continue}
  if(seen.has(url))continue;seen.add(url);choices.push({name:str(s.name??s.title)||'Video',url});
 }
 return {choices,counts,total:raw.length,inspected:Math.min(raw.length,100)};
}
function diagnostic(report){
 const c=report.counts;
 const bits=[];
 if(c.torrent)bits.push(`${c.torrent} torrent/P2P stream(s) blocked`);
 if(c.headers)bits.push(`${c.headers} stream(s) require unsupported headers or a native player`);
 if(c.format)bits.push(`${c.format} stream(s) have unsupported URLs or media formats`);
 if(c.unavailable)bits.push(`${c.unavailable} stream(s) have no direct URL`);
 if(c.restricted)bits.push(`${c.restricted} stream(s) excluded by content or data checks`);
 if(!report.total){
 if(report.reason==='no-stream-resource')return 'No compatible stream resource is advertised for this episode.';
 if(report.reason==='invalid-stream-response')return 'The stream endpoint did not return a valid streams array.';
 if(report.reason==='empty-stream-response')return 'The stream endpoint returned an empty streams array for this episode.';
 return 'No video sources were supplied for this episode.';
 }
 return bits.length?bits.join(' · ')+(report.total>report.inspected?' · Only the first 100 entries were inspected.':''):'No supported direct MP4/HLS streams.';
}
function streams(xs,base){return classifyStreams(xs,base).choices}
const {episodes,resolveDetailed}=(function episodeLogic({allowed,array,str,resources,json,route,classifyStreams}){
 function blank(){return {choices:[],counts:{torrent:0,unavailable:0,format:0,restricted:0,headers:0},total:0,inspected:0}}
 async function episodes(x){
  const hasMeta=resources(x.manifest,'meta',x.mediaType,x.remoteId);
  if(!hasMeta){
   if(x.mediaType==='series')throw Error('Episode information unavailable: this add-on does not advertise a compatible metadata resource for this series.');
   return [{id:x.remoteId,title:x.title,streamReport:blank()}];
  }
  const d=await json(route(x.base,'meta',x.mediaType,x.remoteId));
  if(!allowed(d?.meta))throw Error('Metadata unavailable or excluded by content checks.');
  const vs=array(d.meta.videos).filter(allowed).filter(v=>typeof v.id==='string'&&v.id.trim()).slice(0,300);
  const seen=new Set();
  const eps=vs.filter(v=>{if(seen.has(v.id))return false;seen.add(v.id);return true}).map(v=>{
   const numbered=Number.isInteger(v.season)&&Number.isInteger(v.episode)?'S'+String(v.season).padStart(2,'0')+' E'+String(v.episode).padStart(2,'0'):Number.isInteger(v.episode)?'Episode '+v.episode:'';
   const name=str(v.title??v.name);
   const report=classifyStreams(v.streams,x.base);
   return {id:v.id,title:[numbered,name].filter(Boolean).join(' — ')||'Episode',streamReport:report,streams:report.choices};
  });
  if(eps.length)return eps;
  if(x.mediaType==='series')throw Error('Episode information unavailable: the metadata response contains no supported episode IDs. A series ID is not an episode ID.');
  const report=classifyStreams(d.meta.streams,x.base);
  return [{id:x.remoteId,title:x.title,streamReport:report,streams:report.choices}];
 }
 async function resolveDetailed(x,ep){
  if(!ep||typeof ep.id!=='string'||!ep.id.trim())throw Error('Select a valid episode first.');
  const inline=ep.streamReport||blank();
  if(inline.choices.length)return inline;
  if(!resources(x.manifest,'stream',x.mediaType,ep.id))return {...inline,reason:'no-stream-resource'};
  const d=await json(route(x.base,'stream',x.mediaType,ep.id));
  if(!Array.isArray(d?.streams))return {...inline,reason:'invalid-stream-response'};
  const remote=classifyStreams(d.streams,x.base);
  return remote.total?remote:inline.total?inline:{...remote,reason:'empty-stream-response'};
 }
 return {episodes,resolveDetailed};
})({allowed,array,str,resources,json,route,classifyStreams});
async function resolve(x,ep){return (await resolveDetailed(x,ep)).choices}
function feed(raw,base){const xs=Array.isArray(raw)?raw:raw?.items??raw?.results??raw?.data?.results;if(!Array.isArray(xs))throw Error('Expected an items or results array.');const out=[];for(const x of xs.slice(0,300)){if(!allowed(x)||torrentMarker(x)||typeof(x.title??x.name)!=='string')continue;const parts=array(x.episodes).length?x.episodes:[x];for(const p of parts.slice(0,100)){if(!allowed(p)||torrentMarker(p))continue;const url=typeof(p.url??p.videoUrl??p.streamUrl)==='string'?media(p.url??p.videoUrl??p.streamUrl,base):null;if(!url)continue;out.push({title:str(x.title??x.name),description:str(x.description),season:str(p.title===x.title?x.season:p.title??x.season)||'Video',url,playable:true,mode:'direct'});if(out.length>=500)return out}}return out}
root.VaultStreaming={endpoint,media,json,addon,episodes,resolve,resolveDetailed,diagnostic,feed,streams,classifyStreams,catalogues,catalogPage,filterSpecs:filters.specs};
})(globalThis);
