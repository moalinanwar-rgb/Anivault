// Import data only. Source documents never become scripts, HTML or request headers.
(function sources(root) {
 'use strict';
 const S=root.VaultStreaming;
 const text=v=>typeof v==='string'?v.trim().slice(0,300):typeof v==='number'?String(v):'';
 const list=v=>Array.isArray(v)?v:[];
 const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const safe=v=>record(v)&&S.allowed(v)&&!S.torrentMarker(v);
 const codeFile=/\.(?:[cm]?js|tsx?|jsx|apk|aab|jar|dex|dart|py|zip|wasm|exe|so|dll)(?:[?#]|$)/i;
 const mediaFields=['url','src','file','link','videoUrl','video_url','streamUrl','stream_url','playlistUrl','playbackUrl','downloadUrl','hls','mp4','video','stream','source'];
 const variants=['sources','streams','videoSources','videos','files','links','qualities','servers','formats','playback','renditions'];
 const lists=['items','results','entries','shows','animes','anime','series','movies','titles','videos','metas','catalogue','catalog','content','list','records','edges','nodes','data','result','response','payload','providers','extensions','feeds','addons'];
 const extensionField=['manifestUrl','manifestURL','manifest_url','manifest','feedUrl','catalogUrl','catalogueUrl','indexUrl','apiUrl','jsonUrl','repoUrl','sourceUrl'];
 const unsupported='This provider needs its own runtime. Paste its hosted HTTP manifest, video API or playlist instead.';
 const errorIfBlocked=v=>{
  if(S.torrentMarker(v))throw Error('Torrent and P2P sources are blocked.');
  if(record(v)&&!S.allowed(v))throw Error('This source was excluded by content checks.');
 };
 function field(obj,path){
  if(!path)return obj;
  for(const key of path.split('.')){
   if(!obj||typeof obj!=='object'||!Object.hasOwn(obj,key)||['__proto__','prototype','constructor'].includes(key))return;
   obj=obj[key];
  }
  return obj;
 }
 function first(obj,keys){
  for(const key of keys)if(text(obj?.[key]))return text(obj[key]);
  return '';
 }
 function title(v,fallback){
  return first(v,['title','name','label','displayName','animeTitle','english','slug'])||first(v?.title,['english','romaji','native'])||fallback;
 }
 function filename(url){
  const u=new URL(url);
  let file=u.pathname.split('/').pop()||u.hostname;
  try{file=decodeURIComponent(file)}catch{}
  return file.replace(/\.(mp4|m4v|webm|mov|m3u8?|json)$/i,'').replace(/[_]+/g,' ').slice(0,120)||u.hostname;
 }
 function normalize(input,base){
  if(typeof input!=='string'||!input.trim())throw Error('Paste a source link first.');
  let value=input.trim().replace(/^stremio:\/\//i,'https://');
  if(!base&&!/^[a-z][\w+.-]*:/i.test(value)&&/^[\w-]+(?:\.[\w-]+)+(?:\/|$)/.test(value))value='https://'+value;
  if(!base&&!/^https?:\/\//i.test(value))throw Error('Paste a full HTTPS link.');
  let u;
  try{u=new URL(value,base)}catch{throw Error('This link is incomplete. Paste the full URL.')}
  u.hash='';
  S.endpoint(u.href);
  if(codeFile.test(u.pathname))throw Error(unsupported);
  if(u.hostname==='github.com'&&/^\/[^/]+\/[^/]+\/(?:blob|raw)\//.test(u.pathname)){
   u.hostname='raw.githubusercontent.com';u.pathname=u.pathname.replace(/^((?:\/[^/]+){2})\/(?:blob|raw)\//,'$1/');u.search='';
  }
  if(u.hostname==='gitlab.com')u.pathname=u.pathname.replace('/-/blob/','/-/raw/');
  if(u.hostname==='codeberg.org')u.pathname=u.pathname.replace('/src/branch/','/raw/branch/');
  return S.endpoint(u.href).href;
 }
 // Only explicit, same-origin API request templates may expand identifiers.
 function options(raw={}){
  const config={};
  for(const key of ['list','title','id','video','episodes','streams','episodeList','episodeId','streamList']){
   const value=typeof raw?.[key]==='string'?raw[key].trim():'';
   if(!value)continue;
   if(['episodes','streams'].includes(key)){
    if(value.length>2000||!/\{(?:id|episodeId)\}/.test(value))throw Error('Include {id} or {episodeId} in the '+key+' URL.');
   }else if(!/^[\w-]+(?:\.[\w-]+){0,11}$/.test(value)||value.length>180)throw Error('Use a dot-separated JSON field for '+key+'.');
   config[key]=value;
  }
  return config;
 }
 function expand(base,template,id,episodeId=id){
  if(!id||[id,episodeId].some(v=>['.','..'].includes(v)))throw Error('Missing or invalid API identifier.');
  const value=template.replace(/\{id\}/g,encodeURIComponent(id)).replace(/\{episodeId\}/g,encodeURIComponent(episodeId));
  const url=normalize(value,base);
  if(new URL(url).origin!==new URL(base).origin)throw Error('Episode and stream API URLs must use the catalogue host.');
  return url;
 }
 function skipChildren(v){
  return v.drm||v.proxyHeaders||v.behaviorHints?.notWebReady||v.behaviorHints?.proxyHeaders||(v.headers&&Object.keys(v.headers).length);
 }
 function candidates(value,base,config={}){
  const out=[],visited=new Set();
  let budget=1200;
  function walk(v,level=0,label='',parent={}){
   if(--budget<0||level>7||out.length>=100||v==null)return;
   if(typeof v==='string'){
    if(!v.trim()||v.length>8192)return;
    const mimeType=first(parent,['mimeType','contentType','mime','type']);
    const url=S.media(v,base,mimeType);
    if(url)out.push({url,name:label||(/\.m3u8(?:\?|$)/i.test(url)?'Adaptive HLS':'Video'),...(mimeType?{mimeType}:{})});
    return;
   }
   if(visited.has(v))return;
   visited.add(v);
   if(Array.isArray(v)){for(const part of v.slice(0,100))walk(part,level+1,label);return}
   if(!safe(v)||skipChildren(v)||software(v)||v.externalUrl||v.ytId)return;
   const name=first(v,['quality','resolution','label','height'])||label||first(v,['name']);
   if(!level&&config.video){
    const keys=config.video.split('.');
    let cur=v;
    for(const k of keys.slice(0,-1)){
     cur=field(cur,k);
     if(!Array.isArray(cur)&&(!safe(cur)||skipChildren(cur)))return;
    }
    walk(field(v,config.video),1,name,v);return;
   }
   for(const key of [...mediaFields,...variants,'data','result','payload','response']){
    if(Object.hasOwn(v,key))walk(v[key],level+1,name,v);
   }
   for(const key of Object.keys(v)){
    if(/^(?:\d{3,4}p?|4k|sd|hd|fhd|uhd|auto|original|high|low)$/i.test(key))walk(v[key],level+1,key,v);
   }
  }
  walk(value);
  return S.streams(out,base);
 }
 function unwrap(value,keys=lists,depth=0){
  if(Array.isArray(value))return value;
  if(depth>=6||!safe(value)||skipChildren(value))return [];
  for(const key of keys){
   const v=value[key];
   if(Array.isArray(v))return v;
   if(record(v)){
    const rows=unwrap(v,keys,depth+1);
    if(rows.length)return rows;
    if(mediaFields.some(k=>typeof v[k]==='string')||variants.some(k=>v[k])||Array.isArray(v.episodes))return [v];
   }
  }
  return [];
 }
 function rowsOf(raw,path,keys){
  if(!path)return unwrap(raw,keys);
  let cur=raw;
  for(const key of path.split('.')){
   if(!Array.isArray(cur)&&(!safe(cur)||skipChildren(cur)))return [];
   cur=field(cur,key);
  }
  if(!Array.isArray(cur))throw Error('Could not find a list at “'+path+'”. Check the API fields.');
  return cur;
 }
 function episodesOf(raw,base,config,parentId){
  const parts=rowsOf(raw,config.episodeList,['episodes','seasons','chapters','data','response','results','items','list','videos','result','payload']);
  const result=[],seen=new Set();
  for(const [i,entry] of parts.slice(0,300).entries()){
   const ep=typeof entry==='string'?{url:entry}:entry;
   if(!safe(ep)||skipChildren(ep)||software(ep))continue;
   const remoteId=config.episodeId?text(field(ep,config.episodeId)):first(ep,['id','episodeId','episode_id','slug','number','episode','_id']);
   const choices=candidates(ep,base,config.streams?{}:config);
   const id=remoteId||String(i+1);
   if(seen.has(id)||(!choices.length&&!(config.streams&&remoteId&&parentId)))continue;
   seen.add(id);
   result.push({id,title:title(ep,'Episode '+(first(ep,['episode','number'])||String(i+1))),choices});
  }
  return result;
 }
 function itemFrom(entry,base,config,fallback){
  const row=typeof entry==='string'?{url:entry}:entry;
  if(!safe(row)||skipChildren(row)||software(row))return;
  const id=config.id?text(field(row,config.id)):first(row,['id','_id','slug','animeId','anime_id','videoId','guid']);
  const eps=Array.isArray(row.episodes)||Array.isArray(row.chapters)?episodesOf(row,base,{...config,episodeList:''},id):[];
  const choices=eps.length?[]:candidates(row,base,config.episodes||config.streams?{}:config);
  const name=(config.title?text(field(row,config.title)):title(row,''))||fallback||filename(choices[0]?.url||base);
  const info={title:name,description:first(row,['description','overview','synopsis','summary']),season:first(row,['season','year','releaseDate'])||'Video',playable:true};
  if(id)info.remoteId=id;
  if(choices.length===1)return {...info,mode:'direct',url:choices[0].url,mimeType:choices[0].mimeType};
  if(!eps.length&&!choices.length&&!(id&&(config.episodes||config.streams)))return;
  if(id&&!eps.length&&!choices.length)expand(base,config.episodes||config.streams,id);
  const item={...info,mode:'linked',base};
  if(eps.length)item.episodes=eps;
  else if(choices.length||!config.episodes)item.episodes=[{id:id||'1',title:name,choices}];
  if(config.episodes||config.streams)item.api=config;
  return item;
 }
 function parseFeed(raw,base,mapping={}){
  errorIfBlocked(raw);
  const config=options(mapping);
  let rows=rowsOf(raw,config.list);
  if(!rows.length&&!config.list&&!Array.isArray(raw))rows=[raw];
  const items=[],seen=new Set();
  let bytes=0,limited=rows.length>500;
  for(const entry of rows.slice(0,500)){
   const item=itemFrom(entry,base,config,rows.length===1?title(raw,''):'');
   if(!item)continue;
   const key=item.url||[item.remoteId,item.title,JSON.stringify(item.episodes)].join('/');
   if(seen.has(key))continue;
   seen.add(key);
   bytes+=JSON.stringify(item).length;
   if(bytes>1500000){limited=true;break}
   items.push(item);
  }
  return {name:first(raw,['name','title','provider'])||filename(base),items,notice:limited?'Showing the first part of a large collection.':''};
 }
 async function episodes(item){
  if(item.episodes)return item.episodes;
  const url=expand(item.base,item.api.episodes,item.remoteId);
  const raw=await S.json(url);
  errorIfBlocked(raw);
  return episodesOf(raw,url,item.api,item.remoteId);
 }
 async function resolve(item,ep){
  if(ep.choices?.length)return S.classifyStreams(ep.choices,item.base);
  const url=expand(item.base,item.api.streams,item.remoteId,ep.id);
  const reply=await S.readSource(url);
  if(/^#EXTM3U/i.test(reply.body||'')){
   const result=playlist(reply.body,reply.base);
   return S.classifyStreams(result.items.map(x=>({url:x.url,name:x.title,mimeType:x.mimeType})),reply.base);
  }
  if(reply.video)return S.classifyStreams([{url:reply.base,mimeType:reply.type}],reply.base);
  const raw=parseJSON(reply.body);
  errorIfBlocked(raw);
  const entries=item.api.streamList?rowsOf(raw,item.api.streamList):Array.isArray(raw)?raw:[raw];
  return S.classifyStreams(entries.slice(0,100).flatMap(v=>candidates(v,reply.base,item.api)),reply.base);
 }
 function parseJSON(body){
  try{return JSON.parse(body)}catch{throw Error('Expected JSON, a video or an M3U playlist. A website or script alone cannot supply streams.')}
 }
 function software(row){
  return !!(row?.apk||row?.jsCode||row?.payloadURI||row?.payloadUri||row?.scriptUrl||row?.sourceCode||
   typeof row?.code==='string'&&row.code.length>60||['onlinestream-provider','manga-provider','plugin','anime-torrent-provider'].includes(row?.type)||
   [row?.url,row?.src,row?.file,row?.sourceUrl,row?.source,row?.script,row?.link,row?.path,row?.js].some(x=>typeof x==='string'&&codeFile.test(x))||
   /^(?:javascript|typescript|dart)$/i.test(row?.language||''));
 }
 function directories(raw,base){
  const links=[],seen=new Set();
  let scripts=0,blocked=0;
  function add(value,name,explicit){
   if(typeof value!=='string'||!value.trim()||value.length>8192)return;
   if(!explicit&&!/\.(?:json|m3u8?|mp4|m4v|webm|mov)(?:[?#]|$)|^stremio:\/\//i.test(value))return;
   try{
    const url=normalize(value,base);
    if(!S.media(url,base)&&url!==base&&!seen.has(url)&&links.length<500){
     seen.add(url);links.push({url,name:name||filename(url)});
    }
   }catch{}
  }
  function visit(row,explicit){
   if(typeof row==='string'){if(codeFile.test(row))scripts++;else add(row,'',explicit);return}
   if(!record(row))return;
   if(!safe(row)||skipChildren(row)){blocked++;return}
   const name=title(row,'');
   for(const key of extensionField)add(row[key],name,true);
   if(software(row)){scripts++;return}
   for(const key of ['url','link','src','path','source','endpoint','api'])add(row[key],name,explicit||key==='endpoint'||key==='api');
  }
  if(Array.isArray(raw))raw.slice(0,10000).forEach(row=>visit(row,false));
  else if(record(raw)){
   visit(raw,false);
   for(const k of ['addons','extensions','providers','plugins','repositories','feeds','manifests','sources','items','results','data','links']){
    for(const row of list(raw[k]).slice(0,10000))visit(row,!['items','results','data','links','sources'].includes(k));
   }
  }
  const summary=[scripts?scripts+' software extension'+(scripts===1?'':'s')+' need a separate runtime.':'',blocked?blocked+' entries excluded by source checks.':''].filter(Boolean).join(' ');
  return {links,summary,scripts,blocked};
 }
 function direct(url,mimeType){
  return {name:filename(url),kind:'Video',items:[{title:filename(url),description:'',season:'Direct video',mode:'direct',playable:true,url,mimeType}]};
 }
 function playlist(body,base){
  if(/^#EXT-X-/mi.test(body)){
   if(body.split(/\r?\n/).some(line=>S.torrentMarker({url:line})))throw Error('This playlist contains P2P entries.');
   return direct(base,'application/vnd.apple.mpegurl');
  }
  const items=[],seen=new Set();
  let label='',blocked=false;
  for(const line of body.split(/\r?\n/)){
   const value=line.trim();
   if(!value)continue;
   if(/^#EXTINF:/i.test(value)){
    label=value.slice(value.indexOf(',')+1).trim().slice(0,150);
    blocked=S.restricted(value)||S.torrentMarker({title:value});
   }else if(value.startsWith('#')){
    if(/^#(?:EXTVLCOPT|KODIPROP|EXTHTTP)/i.test(value))blocked=true;
   }else{
    const url=S.media(value,base);
    if(url&&!blocked&&!seen.has(url)){
     seen.add(url);items.push({...direct(url).items[0],title:label||filename(url)});
     if(items.length===500)break;
    }
    label='';blocked=false;
   }
  }
  if(!items.length)throw Error('This playlist contains no supported direct video links.');
  return {name:filename(base),kind:'M3U playlist',items};
 }
 async function repository(url,signal){
  const parts=new URL(url).pathname.split('/').filter(Boolean);
  const [owner,project,op,branch,...path]=parts,repo=project?.replace(/\.git$/,'');
  if(!repo||op&&op!=='tree'||!/^[\w.-]+$/.test(owner)||!/^[\w.-]+$/.test(repo))throw Error('Use a public GitHub repo, folder or file link.');
  const ref=branch||'HEAD';
  const tree=await S.json('https://api.github.com/repos/'+owner+'/'+repo+'/git/trees/'+ref+'?recursive=1',{limit:4e6,signal});
  const folder=path.length?decodeURIComponent(path.join('/'))+'/':'';
  return repoFiles(repo,tree,folder,'https://raw.githubusercontent.com/'+owner+'/'+repo+'/'+ref+'/');
 }
 async function gitlab(url,signal){
  const [project,route='']=new URL(url).pathname.split('/-/');
  const fullName=project.slice(1).replace(/\/$/,'').replace(/\.git$/,'');
  if(!/^[\w.-]+(?:\/[\w.-]+)+$/.test(fullName))throw Error('Use a public GitLab repo, folder or raw file link.');
  const [op,branch,...path]=route.split('/').filter(Boolean);
  if(op&&op!=='tree')throw Error('Use a repo, folder or file link.');
  const folder=decodeURIComponent(path.join('/'));
  const api='https://gitlab.com/api/v4/projects/'+encodeURIComponent(fullName);
  const ref=branch||encodeURIComponent((await S.json(api,{signal})).default_branch||'HEAD');
  const query='?recursive=true&per_page=100&ref='+ref+(folder?'&path='+encodeURIComponent(folder):'');
  const tree=[];
  let truncated=true;
  for(let page=1;page<=5;page++){
   const chunk=await S.json(api+'/repository/tree'+query+'&page='+page,{signal});
   if(!Array.isArray(chunk))throw Error('GitLab did not return a file list.');
   tree.push(...chunk);
   if(chunk.length<100){truncated=false;break}
  }
  return repoFiles(fullName.split('/').pop(),{tree,truncated},folder?folder+'/':'','https://gitlab.com/'+fullName+'/-/raw/'+ref+'/');
 }
 function repoFiles(repo,tree,folder,rawBase){
  const links=[],videos=[];
  let softwareCount=0;
  for(const file of list(tree.tree)){
   const p=file?.path;
   if(file?.type!=='blob'||typeof p!=='string'||!p.startsWith(folder))continue;
   if(codeFile.test(p)){softwareCount++;continue}
   if(!/\.(?:json|m3u8?|mp4|m4v|webm|mov)$/i.test(p)||/(?:^|\/)(?:package(?:-lock)?|tsconfig|composer|vercel|jsconfig|deno)\.json$/i.test(p))continue;
   try{
    const raw=normalize(rawBase+p.split('/').map(encodeURIComponent).join('/'));
    if(S.media(raw,rawBase)){
     const video=direct(raw).items[0];
     video.title+=' · '+p.split('.').pop().toUpperCase();
     videos.push(video);
    }
    else links.push({name:p.slice(folder.length,folder.length+220),url:raw});
   }catch{}
  }
  const rank=x=>/(^|\/)(?:manifest|index(?:\.min)?|anime_index|main|catalog(?:ue)?|feed|sources)\.json$/i.test(x.name)?0:1;
  links.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
  if(!links.length&&!videos.length)throw Error(softwareCount?'This repo contains software. Paste the running API URL or a compatible JSON feed.':'No supported feeds, playlists or videos found in this folder.');
  return {name:repo,kind:rawBase.includes('gitlab.com/')?'GitLab repository':'GitHub repository',items:videos.slice(0,500),links:links.slice(0,500),notice:tree.truncated||links.length>500||videos.length>500?'Partial listing. Paste a file link for anything missing.':''};
 }
 function streamLookup(manifest,base){
  const types=['movie','series'].filter(t=>(!manifest.types?.length||manifest.types.includes(t))&&manifest.resources.some(r=>r==='stream'||r?.name==='stream'&&(!r.types?.length||r.types.includes(t))));
  if(!types.length)throw Error('This add-on offers metadata only. No HTTP stream resource was found.');
  return {name:text(manifest.name)||'Stream add-on',kind:'Stream add-on',items:[],lookup:{types,manifest,base:new URL('./',base).href}};
 }
 async function findStream(lookup,type,id){
  const {types,base,manifest}=lookup;
  id=id.trim();
  if(!types.includes(type)||!id||id.length>240||['.','..'].includes(id)||S.restricted(id)||S.torrentMarker({url:id})||!S.resources(manifest,'stream',type,id))throw Error('Enter a compatible movie or episode ID.');
  const report=await S.resolveDetailed({base,manifest,mediaType:type},{id});
  if(!report.choices.length)throw Error(S.diagnostic(report));
  return {...parseFeed({name:manifest.name,items:[{title:id,streams:report.choices}]},base),kind:'Add-on video'};
 }
 async function connect(input,mapping={},signal){
  if(typeof input==='string'&&input.trim().startsWith('{')){
   if(input.length>240000)throw Error('Pasted connector exceeds 240,000 characters.');
   const raw=parseJSON(input);
   errorIfBlocked(raw);
   const base=new URL('./',location.href).href;
   const legacy=root.VaultLibrary?.legacy(raw,base);
   if(legacy)return {...legacy,url:undefined};
   const result=await root.VaultOperations.connect(raw,base,signal);
   return {...result,collectionId:'inline-'+raw.id};
  }
  const url=normalize(input),u=new URL(url),config=options(mapping);
  const wiki=root.VaultLibrary?.fileQuery(url);
  if(wiki)return {...await connect(wiki,{},signal),url};
  const base=new URL('./',location.href).href;
  const provider=root.VaultProviderRegistry?.approved(base).find(p=>p.url===url);
  if(provider)return {...await root.VaultMangayomi.collection(provider.id,base),collectionId:provider.collection,kind:'Built-in provider',url};
  if(u.hostname==='github.com')return {...await repository(url,signal),url};
  if(u.hostname==='gitlab.com'&&!u.pathname.includes('/-/raw/'))return {...await gitlab(url,signal),url};
  if(S.media(url,base))return {...direct(url),url};
  const reply=await S.readSource(url,{limit:4e6,signal});
  const origin=reply.base;
  if(reply.video)return {...direct(origin,reply.type),url};
  if(/^#EXTM3U/i.test(reply.body)||/\.m3u$/i.test(u.pathname))return {...playlist(reply.body,origin),url};
  const raw=parseJSON(reply.body);
  errorIfBlocked(raw);
  if(record(raw)&&raw.operations)return {...await root.VaultOperations.connect(raw,origin,signal),url};
  const special=root.VaultLibrary?.legacy(raw,url)||root.VaultLibrary?.commons(raw,url)||root.VaultLibrary?.metadata(raw,url);
  if(special)return special;
  if(record(raw)&&Array.isArray(raw.resources)&&typeof raw.id==='string'){
   if(raw.behaviorHints?.configurationRequired)throw Error('This add-on requires configuration. Paste its configured manifest link.');
   if(!S.catalogues(raw).length)return {...streamLookup(raw,origin),url};
   const source=await S.addon(origin,raw,signal);
   if(!source.items.length&&!source.catalogSource.manifest.resources.some(v=>['meta','stream'].includes(v?.name||v)))throw Error('This catalogue has no metadata or stream endpoints.');
   return {...source,kind:'HTTP add-on',url};
  }
  const {links,summary,scripts,blocked}=directories(raw,origin);
  if(record(raw?.api)&&safe(raw.api)&&typeof raw.api.catalog==='string'){
   const catalog=normalize(raw.api.catalog,origin);
   if(catalog!==origin)links.unshift({url:catalog,name:text(raw.name)||'API catalogue',mapping:options(raw.api)});
  }
  // Script-based indexes are only inspected. Never treat their source files as videos.
  const data=software(raw)?[]:raw;
  const result=parseFeed(data,origin,config);
  if(!result.items.length&&!links.length){
   if(scripts)throw Error(summary+' '+unsupported);
   if(blocked)throw Error(summary+' No supported video links found.');
   throw Error('No direct videos found. This may be metadata only. For a multi-step API, open API settings and supply its episode or stream route.');
  }
  return {...result,kind:links.length?'Source index':'Video API',url,links,mapping:config,notice:[result.notice,summary].filter(Boolean).join(' ')};
 }
 root.VaultSources=Object.freeze({normalize,options,connect,episodes,resolve,parseFeed,playlist,findStream});
})(globalThis);
