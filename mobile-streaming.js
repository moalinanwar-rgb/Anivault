(function streaming(root){'use strict';
const str=x=>typeof x==='string'?x.slice(0,500):'';
const array=x=>Array.isArray(x)?x:[];
function decoded(value){
 let s=String(value);
 for(let i=0;i<3&&s.includes('%');i++){try{s=decodeURIComponent(s)}catch{break}}
 return s;
}
const restricted=s=>typeof s==='string'&&/(?:^|[^a-z0-9])(?:hentai|hanime|porn\w*|nsfw|adult(?:s[ -]?only)?|explicit sexual|erotica|18\+|xxx)(?![a-z0-9])/i.test(decoded(s));
function allowed(x){
 if(!x||typeof x!=='object')return false;
 if(['adult','isAdult','is_adult','nsfw','isNsfw','isNSFW','is_nsfw','explicit','isExplicit','isAdultContent','isR18','r18'].some(k=>x[k]&&!['false','0'].includes(x[k])))return false;
 return ![x.name,x.title,x.type,x.rating,x.ageRating,x.contentRating,x.certification,x.genre,...array(x.genres),...array(x.tags)].some(restricted)
  && !/^(?:R18|18|TV-MA|NC-17|X|RX)$/i.test(String(x.ageRating??x.certification??x.rating??'')) && !(Number(x.minimumAge)>=18);
}
function endpoint(url){
 const u=new URL(url,location.href);
 if(u.username||u.password||!(u.protocol==='https:'||(u.protocol==='http:'&&u.origin===location.origin)))throw Error('Use an HTTPS link without login credentials.');
 if(u.href.length>8192)throw Error('This link is too long.');
 const host=u.hostname.replace(/\.$/,'');
 if(u.origin!==location.origin&&(/^(?:0\.|10\.|127\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.|100\.(?:6[4-9]|[78]\d|9\d|1[01]\d|12[0-7])\.|\[)|(?:^|\.)(?:local|internal|localhost)$/i.test(host)||!host.includes('.')))throw Error('Use a public source or a file on this AniVault server.');
 if(torrentMarker({url:u.href}))throw Error('Torrent and P2P links are blocked.');
 if(restricted(u.href))throw Error('This link was excluded by content checks.');
 return u;
}
function media(url,base,contentType=''){
 try{
  if(typeof url!=='string'||!url.trim())return null;
  const u=endpoint(new URL(url,base).href);
  const video=/\.(mp4|m4v|mov|webm|m3u8)$/i.test(u.pathname);
  const mime=/^(?:video\/(?:mp4|x-m4v|quicktime|webm)|application\/(?:vnd\.apple\.mpegurl|x-mpegurl)|audio\/mpegurl)$/i.test(contentType);
  return video||mime&&!/\.(?:js|ts|apk|exe|html?|json|zip)$/i.test(u.pathname)?u.href:null;
 }catch{return null}
}
async function readSource(url,{limit=2e6,signal,timeout=15000,html=false,strict=false,accept}={}){
 const u=endpoint(url),controller=new AbortController();
 const cancel=()=>controller.abort(),timer=setTimeout(cancel,timeout);
 if(signal?.aborted)cancel();
 signal?.addEventListener('abort',cancel,{once:true});
 let reader;
 try{
  const r=await fetch(u.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,cache:'no-store',redirect:strict?'error':'follow',headers:accept?{Accept:accept}:{}});
  if(!r.ok)throw Error('Source returned HTTP '+r.status+(r.status===401||r.status===403?'. Check access or request limits.':'.'));
  const base=endpoint(r.url||u.href).href;
  const type=(r.headers?.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(torrentMarker({mimeType:type}))throw Error('Torrent and P2P links are blocked.');
  if((!html&&type==='text/html')||/javascript|typescript|application\/zip|android\.package/.test(type))throw Error('This link serves a webpage or software. Paste a JSON endpoint, playlist or video URL.');
  if(type.startsWith('video/')&&media(base,location.href,type)){
   await r.body?.cancel?.();
   return {base,type,video:true};
  }
  if(Number(r.headers?.get('content-length'))>limit)throw Error('Source exceeds '+limit/1e6+' MB.');
  let body='';
  if(r.body?.getReader){
   reader=r.body.getReader();
   const decoder=new TextDecoder();
   let bytes=0;
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>limit)throw Error('Source exceeds '+limit/1e6+' MB.');
    body+=decoder.decode(value,{stream:true});
   }
   body+=decoder.decode();
  }else{
   body=await r.text();
   if(body.length>limit)throw Error('Source exceeds '+limit/1e6+' MB.');
  }
  return {base,type,body:body.trim()};
 }catch(err){
  if(controller.signal.aborted)throw Error(signal?.aborted?'Request cancelled.':'Source timed out after '+timeout/1000+' seconds.');
  if(err instanceof TypeError)throw Error('Cannot reach this source. Check the URL, connection and browser access (CORS).');
  throw err;
 }finally{
  clearTimeout(timer);signal?.removeEventListener('abort',cancel);
  if(reader){try{await reader.cancel()}catch{}reader.releaseLock()}
  controller.abort();
 }
}
async function json(url,options){
 const {body}=await readSource(url,options);
 try{return JSON.parse(body)}catch{throw Error('This endpoint did not return valid JSON.')}
}
function resources(m,name,type,id){
 return array(m.resources).some(r=>{
  if((typeof r==='string'?r:r?.name)!==name)return false;
  const types=array(r?.types??m.types),prefixes=array(r?.idPrefixes??m.idPrefixes);
  return (!types.length||types.includes(type))&&(!prefixes.length||prefixes.some(p=>typeof p==='string'&&id.startsWith(p)));
 });
}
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
function catalogues(m){return array(m.catalogs).filter(c=>allowed(c)&&!torrentMarker(c)&&!restricted(c.id)&&['series','movie'].includes(c.type)&&typeof c.id==='string'&&c.id.length<=160&&!['.','..'].includes(c.id)).slice(0,12)}
async function catalogPage(source,c,input={},signal){
 const selected=catalogues(source.manifest).find(v=>v.id===c.id&&v.type===c.type);
 if(!selected)throw Error('Unknown catalogue.');
 const suffix=filters.suffix(selected,input),base=source.base,m=source.manifest;
 const path=[ 'catalog',selected.type,selected.id].map(encodeURIComponent).join('/')+(suffix?'/'+suffix:'')+'.json';
 const data=await json(new URL(path,base).href,{signal});
 if(!allowed(data)||torrentMarker(data)||!Array.isArray(data.metas))throw Error('Catalogue returned no metas array.');
 const entries=[],seen=new Set();
 for(const x of data.metas.slice(0,200)){
  if(!allowed(x)||torrentMarker(x)||typeof x.id!=='string'||!x.id.trim()||x.id.length>512||['.','..'].includes(x.id)||restricted(x.id)||typeof(x.name??x.title)!=='string')continue;
  const type=x.type??selected.type;
  if(!['series','movie'].includes(type)||!resources(m,'stream',type,x.id)&&!resources(m,'meta',type,x.id))continue;
  const key=type+':'+x.id;if(seen.has(key))continue;seen.add(key);
  entries.push({title:str(x.name??x.title),description:str(x.description),season:'Add-on catalogue',remoteId:x.id,mediaType:type,base,manifest:m,playable:true,mode:'addon'});
 }
 return {items:entries,rawCount:data.metas.length};
}
async function addon(url,manifest,signal){
 const u=endpoint(url);
 const m=manifest??await json(u.href,{signal});
 if(!allowed(m)||torrentMarker(m)||typeof m.id!=='string'||!Array.isArray(m.resources)||!Array.isArray(m.catalogs))throw Error('Not a supported catalogue add-on.');
 const source={base:new URL('./',u).href,manifest:m},cats=catalogues(m),entries=[],errors=[];
 if(!cats.length)throw Error('No supported movie or series catalogues.');
 for(const c of cats){
  if(filters.specs(c).some(p=>p.required&&p.name!=='skip'))continue;
  try{const page=await catalogPage(source,c,{},signal);for(const x of page.items){if(!entries.some(v=>v.remoteId===x.remoteId&&v.mediaType===x.mediaType)&&entries.length<300)entries.push(x)}}catch(err){if(signal?.aborted)throw err;errors.push(err.message)}
 }
 if(!entries.length&&errors.length===cats.length)throw Error('Could not load any catalogues. '+errors[0]);
 return {name:str(m.name)||'HTTP add-on',items:entries,catalogSource:source,notice:errors.length?'Some initial catalogue requests failed. Try a catalogue search.':''};
}

function torrentMarker(x) {
 if(!x||typeof x!=='object')return false;
 if(Array.isArray(x))return false;
 const marker=/^(?:info_?hash(?:v2)?|magnet(?:uri|url|link)?|torrent(?:url|hash|file|link)?|fileIdx|fileIndex|trackers?|announce|webtorrent|p2p|btih|btmh)$/i;
 if(Object.keys(x).some(k=>marker.test(k)&&x[k]!=null&&x[k]!==false))return true;
 const strings=[x.url,x.videoUrl,x.streamUrl,x.externalUrl,x.type,x.protocol,x.mimeType,x.name,x.title,...array(x.sources)];
 return strings.some(v=>typeof v==='string'&&/(?:\b(?:magnet|torrent|bt|bittorrent|webtorrent|p2p|tracker|dht):|\.torrent(?:$|[/?#&])|(?:^|[^a-z0-9])(?:torrent[s]?|bittorrent|webtorrent|p2p|btih|btmh|info_?hash|magnet|acestream)(?![a-z0-9]))/i.test(decoded(v)));
}
function classifyStreams(xs,base){
 const choices=[],counts={torrent:0,unavailable:0,format:0,restricted:0,headers:0};
 const raw=array(xs),seen=new Set();
 for(const s of raw.slice(0,100)){
  if(torrentMarker(s)){counts.torrent++;continue}
  if(!allowed(s)){counts.restricted++;continue}
  if(s.behaviorHints?.notWebReady||s.behaviorHints?.proxyHeaders||s.drm||s.proxyHeaders||(s.headers&&Object.keys(s.headers).length)){counts.headers++;continue}
  if(s.ytId||s.externalUrl){counts.format++;continue}
  if(typeof s.url!=='string'){counts.unavailable++;continue}
  const url=media(s.url,base,s.mimeType);
  if(!url){counts.format++;continue}
  if(seen.has(url))continue;seen.add(url);choices.push({name:str(s.name??s.title)||'Video',url,...(s.mimeType?{mimeType:s.mimeType}:{})});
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
  if(!allowed(d)||!allowed(d?.meta)||torrentMarker(d.meta))throw Error('Metadata unavailable or excluded by content checks.');
  const vs=array(d.meta.videos).filter(allowed).filter(v=>!torrentMarker(v)&&typeof v.id==='string'&&v.id.trim()&&v.id.length<=512&&!['.','..'].includes(v.id)&&!restricted(v.id)).slice(0,300);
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
  if(!allowed(d)||torrentMarker(d)||!Array.isArray(d?.streams))return {...inline,reason:'invalid-stream-response'};
  const remote=classifyStreams(d.streams,x.base);
  return remote.total?remote:inline.total?inline:{...remote,reason:'empty-stream-response'};
 }
 return {episodes,resolveDetailed};
})({allowed,array,str,resources,json,route,classifyStreams});
async function resolve(x,ep){return (await resolveDetailed(x,ep)).choices}
function feed(raw,base){const xs=Array.isArray(raw)?raw:raw?.items??raw?.results??raw?.data?.results;if(!Array.isArray(xs))throw Error('Expected an items or results array.');const out=[];for(const x of xs.slice(0,300)){if(!allowed(x)||torrentMarker(x)||typeof(x.title??x.name)!=='string')continue;const parts=array(x.episodes).length?x.episodes:[x];for(const p of parts.slice(0,100)){if(!allowed(p)||torrentMarker(p))continue;const url=typeof(p.url??p.videoUrl??p.streamUrl)==='string'?media(p.url??p.videoUrl??p.streamUrl,base):null;if(!url)continue;out.push({title:str(x.title??x.name),description:str(x.description),season:str(p.title===x.title?x.season:p.title??x.season)||'Video',url,playable:true,mode:'direct'});if(out.length>=500)return out}}return out}
root.VaultStreaming={allowed,restricted,torrentMarker,readSource,resources,endpoint,media,json,addon,episodes,resolve,resolveDetailed,diagnostic,feed,streams,classifyStreams,catalogues,catalogPage,filterSpecs:filters.specs};
})(globalThis);
