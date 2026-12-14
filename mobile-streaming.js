(function streaming(root){'use strict';
const str=x=>typeof x==='string'?x.slice(0,500):'';
const array=x=>Array.isArray(x)?x:[];
const allowed=x=>x&&typeof x==='object'&&!x.adult&&!x.nsfw&&!x.isAdult&&!x.is_adult&&!x.explicit;
function endpoint(url){const u=new URL(url,location.href);if(u.username||u.password||!(u.protocol==='https:'||(u.protocol==='http:'&&u.origin===location.origin)))throw Error('Use an HTTPS URL or an endpoint on this local AniVault server.');return u;}
function media(url,base){try{const u=new URL(url,base);if(torrentMarker({url:u.href})||u.username||u.password||!(u.protocol==='https:'||(u.protocol==='http:'&&u.origin===location.origin))||!/\.(mp4|m4v|m3u8)$/i.test(u.pathname))return null;return u.href}catch{return null}}
async function json(url){const u=endpoint(url);const r=await fetch(u.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Source returned HTTP '+r.status);const t=await r.text();if(t.length>2e6)throw Error('Response exceeds 2 MB.');return JSON.parse(t)}
function resources(m,name,type,id){return array(m.resources).some(r=>typeof r==='string'?r===name:r?.name===name&&(!r.types?.length||r.types.includes(type))&&(!r.idPrefixes?.length||r.idPrefixes.some(p=>id.startsWith(p))))}
function route(base,r,type,id){return new URL([r,type,id].map(encodeURIComponent).join('/')+'.json',base).href}
async function addon(url){const u=endpoint(url);if(!u.pathname.endsWith('/manifest.json')||u.search||u.hash)throw Error('Expected a manifest.json endpoint without query or fragment.');const m=await json(u.href);if(!allowed(m)||typeof m.id!=='string'||!Array.isArray(m.resources)||!Array.isArray(m.catalogs))throw Error('Not a supported catalogue add-on.');const base=new URL('./',u).href;let entries=[];for(const c of m.catalogs.slice(0,12)){if(!['series','movie'].includes(c.type)||typeof c.id!=='string'||array(c.extra).some(x=>x.isRequired))continue;const data=await json(route(base,'catalog',c.type,c.id));for(const x of array(data.metas).slice(0,200)){if(!allowed(x)||typeof x.id!=='string'||typeof(x.name??x.title)!=='string')continue;const type=x.type??c.type;if(!['series','movie'].includes(type)||!resources(m,'stream',type,x.id)&&!resources(m,'meta',type,x.id))continue;if(entries.some(z=>z.remoteId===x.id&&z.mediaType===type))continue;entries.push({title:str(x.name??x.title),description:str(x.description),season:'Add-on catalogue',remoteId:x.id,mediaType:type,base,manifest:m,playable:true,mode:'addon'});if(entries.length>=300)break}if(entries.length>=300)break}if(!entries.length)throw Error('No supported catalogue titles. Stream-only add-ons and required catalogue filters are not supported.');return {name:str(m.name)||'HTTP add-on',items:entries}}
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
 if(!report.total)return 'The source returned no streams for this episode.';
 return bits.length?bits.join(' · ')+(report.total>report.inspected?' · Only the first 100 entries were inspected.':''):'No supported direct MP4/HLS streams.';
}
function streams(xs,base){return classifyStreams(xs,base).choices}
async function episodes(x){if(!resources(x.manifest,'meta',x.mediaType,x.remoteId))return [{id:x.remoteId,title:x.title}];const d=await json(route(x.base,'meta',x.mediaType,x.remoteId));if(!allowed(d.meta))throw Error('No supported title details.');const vs=array(d.meta.videos).filter(allowed).filter(v=>typeof v.id==='string').slice(0,300);return vs.length?vs.map(v=>({id:v.id,title:str(v.title??v.name)||`Episode ${v.episode??''}`,streams:streams(v.streams,x.base),streamReport:classifyStreams(v.streams,x.base)})):[{id:x.remoteId,title:x.title,streams:streams(d.meta.streams,x.base),streamReport:classifyStreams(d.meta.streams,x.base)}]}
async function resolveDetailed(x,ep){const inline=ep.streamReport||{choices:[],counts:{torrent:0,unavailable:0,format:0,restricted:0,headers:0},total:0,inspected:0};if(inline.choices.length)return inline;if(!resources(x.manifest,'stream',x.mediaType,ep.id))return inline;const d=await json(route(x.base,'stream',x.mediaType,ep.id));const remote=classifyStreams(d.streams,x.base);if(!remote.total)return inline;return remote}
async function resolve(x,ep){return (await resolveDetailed(x,ep)).choices}
function feed(raw,base){const xs=Array.isArray(raw)?raw:raw?.items??raw?.results??raw?.data?.results;if(!Array.isArray(xs))throw Error('Expected an items or results array.');const out=[];for(const x of xs.slice(0,300)){if(!allowed(x)||torrentMarker(x)||typeof(x.title??x.name)!=='string')continue;const parts=array(x.episodes).length?x.episodes:[x];for(const p of parts.slice(0,100)){if(!allowed(p)||torrentMarker(p))continue;const url=typeof(p.url??p.videoUrl??p.streamUrl)==='string'?media(p.url??p.videoUrl??p.streamUrl,base):null;if(!url)continue;out.push({title:str(x.title??x.name),description:str(x.description),season:str(p.title===x.title?x.season:p.title??x.season)||'Video',url,playable:true,mode:'direct'});if(out.length>=500)return out}}return out}
root.VaultStreaming={endpoint,media,json,addon,episodes,resolve,resolveDetailed,diagnostic,feed,streams,classifyStreams};
})(globalThis);
