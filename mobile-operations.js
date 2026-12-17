// Declarative video connectors. Only named fields and operations are interpreted.
(function(root){
 'use strict';
 const S=root.VaultStreaming;
 const array=x=>Array.isArray(x)?x:[];
 const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const string=x=>typeof x==='string'||typeof x==='number'?String(x).trim().slice(0,8192):'';
 const safe=x=>!object(x)||(S.allowed(x)&&!S.torrentMarker(x)&&!x.drm&&!x.proxyHeaders&&!x.behaviorHints?.proxyHeaders&&!x.behaviorHints?.notWebReady);
 const deniedHeader='This connector requires custom request or playback headers. A browser cannot supply the requested origin, referrer or player identity. Use a browser-ready source.';
 const validKey=k=>/^[\w-]{1,70}$/.test(k)&&!['__proto__','prototype','constructor'].includes(k);
 function cap(n,max){
  if(n===undefined)return max;
  if(!Number.isSafeInteger(n)||n<1)throw Error('Invalid connector limit.');
  return Math.min(n,max);
 }
 function path(value,expr){
  if(!expr||expr==='$'||expr==='[*]')return value;
  if(typeof expr!=='string'||expr.length>260)throw Error('Unsupported field path.');
  const keys=expr.replace(/^\$\./,'').replace(/\[\*\]$/,'').replace(/\[(\d+)\]/g,'.$1').split('.');
  for(const key of keys){
   if(!validKey(key)||!value||!safe(value)||!Object.hasOwn(value,key))return;
   value=value[key];
  }
  return safe(value)?value:undefined;
 }
 function template(t,ctx,encode=true){
  if(typeof t!=='string'||t.length>8192)throw Error('Missing or invalid URL template.');
  return t.replace(/\{([\w-]+)\}/g,(_,k)=>{
   const v=validKey(k)&&Object.hasOwn(ctx,k)?string(ctx[k]):'';
   if(!v||v==='.'||v==='..')throw Error('Missing connector value for '+k+'.');
   return encode?encodeURIComponent(v):v;
  });
 }
 function allowedURL(input,graph,base){
  const u=S.endpoint(new URL(input,base).href);
  if(u.protocol!=='https:'&&u.origin!==location.origin)throw Error('Only HTTPS sources are supported.');
  if(!graph.allowedHosts.some(host=>host.startsWith('*.')?u.hostname.endsWith(host.slice(1)):host===u.hostname))throw Error('This connector does not allow '+u.hostname+'.');
  return u.href;
 }
 function validate(graph,base){
  if(!object(graph)||graph.schemaVersion!==1||graph.contentType!=='video'||!validKey(graph.id||'')||!string(graph.name)||!object(graph.operations))throw Error('Expected a schemaVersion 1 video connector with an ID, name and operations.');
  if(!safe(graph)||graph.status&&graph.status!=='active')throw Error('Inactive or filtered connector.');
  if(JSON.stringify(graph).length>240000)throw Error('Connector exceeds 240,000 characters.');
  const features=array(graph.requiredEngineFeatures);
  if(features.some(s=>s!=='typed-graph-context-v1'))throw Error('This connector needs another engine feature.');
  const hosts=graph.allowedHosts;
  if(!Array.isArray(hosts)||!hosts.length||hosts.length>32||hosts.some(h=>typeof h!=='string'||!/^(\*\.)?([a-z0-9-]+\.)+[a-z0-9-]+$/.test(h)))throw Error('List the public hostnames this connector uses in allowedHosts.');
  const op=graph.operations,sections=array(op.discovery?.sections),steps=array(op.streams?.steps);
  if(Object.keys(op.streams?.playbackHeaders||{}).length)throw Error(deniedHeader);
  if(!sections.length||sections.length>12||!steps.length||steps.length>6)throw Error('Provide 1–12 discovery sections and 1–6 stream steps.');
  if(new Set(sections.map(x=>x.id)).size!==sections.length||sections.some(x=>!validKey(x.id||'')||!safe(x)))throw Error('Invalid or duplicate discovery section.');
  const opts=graph.limits||{};
  cap(opts.timeoutMilliseconds,15000);cap(opts.maxResponseBytes,4e6);cap(opts.maxConcurrentRequests,2);
  for(const part of [...sections,op.search,op.details,op.episodes,...steps,op.streams.fallback].filter(Boolean)){
   const req=part.request;
   if(req?.method!=='GET'||typeof req.urlTemplate!=='string')throw Error('Only GET request templates are supported.');
   if(Object.keys(req.headers||{}).some(k=>k!=='Accept')||req.headers?.Accept&&!/^[a-zA-Z0-9.+* /,;-]{1,150}$/.test(req.headers.Accept))throw Error(deniedHeader);
   if(!['json','html','json-wrapped-html'].includes(part.response?.format))throw Error('Unsupported connector response format.');
   const absolute=req.urlTemplate.match(/^https?:\/\/[^/?#]+/i);
   if(absolute&&absolute[0].includes('{'))throw Error('Hostnames must be fixed.');
   allowedURL(req.urlTemplate.replace(/\{[\w-]+\}/g,'sample'),graph,base);
   if(part.pagination?.type&&part.pagination.type!=='pageParam')throw Error('Unsupported paging style.');
  }
  if(steps.some(s=>!s.extract)||!steps.at(-1).extract.fields?.url)throw Error('The last step needs a video URL field.');
  return graph;
 }
 const queues=new Map();
 async function request(source,op,ctx,signal){
  const {graph,base}=source,req=op.request,limits=graph.limits||{};
  const url=allowedURL(template(req.urlTemplate,ctx),graph,base);
  const key=graph.id+'@'+base;
  const queue=queues.get(key)||new Set();
  queues.set(key,queue);
  while(queue.size>=cap(limits.maxConcurrentRequests,2))await Promise.race(queue);
  const job=S.readSource(url,{signal,strict:true,accept:req.headers?.Accept,html:op.response.format==='html',limit:cap(limits.maxResponseBytes,4e6),timeout:cap(limits.timeoutMilliseconds,15000)});
  const barrier=job.then(()=>{},()=>{});
  queue.add(barrier);
  let reply;
  try{reply=await job}finally{queue.delete(barrier);if(!queue.size)queues.delete(key)}
  allowedURL(reply.base,graph,base);
  let data=reply.body;
  if(op.response.format!=='html'){
   try{data=JSON.parse(data)}catch{throw Error('Expected JSON from '+new URL(url).hostname+'.')}
   if(!safe(data))throw Error('Response excluded by source checks.');
   if(op.response.format==='json')return {data,html:false,url:reply.base};
   data=path(data,op.response.unwrapPath);
  }
  if(typeof data!=='string'||!data.trim())throw Error('Missing HTML in the connector response.');
  // Template content stays inert. Never attach remote nodes or attributes to the page.
  const inert=document.createElement('template');inert.innerHTML=data;
  return {data:inert.content,html:true,url:reply.base};
 }
 function select(node,selector){
  if(typeof selector!=='string'||!selector||selector.length>250||/:(?:has|matchesOwn|containsOwn)\(/i.test(selector))throw Error('This selector is not supported in the browser.');
  try{return Array.from(node.querySelectorAll(selector)).slice(0,300)}
  catch{throw Error('Invalid CSS selector in connector.')}
 }
 function transform(value,ops,ctx){
  if(array(ops).length>16)throw Error('Too many transforms.');
  let s=string(value);
  for(const rule of array(ops)){
   if(!s)break;
   switch(rule.op){
    case 'trim':s=s.trim();break;
    case 'lowercased':s=s.toLowerCase();break;
    case 'removePrefix':if(s.startsWith(rule.value))s=s.slice(rule.value.length);break;
    case 'removeSuffix':if(rule.value&&s.endsWith(rule.value))s=s.slice(0,-rule.value.length);break;
    case 'replaceFirst':s=s.replace(String(rule.find),()=>String(rule.with??''));break;
    case 'lastPathComponent':s=s.split(/[?#]/)[0].split('/').filter(Boolean).pop()||'';break;
    case 'firstInteger':s=s.match(/\d+/)?.[0]||'';break;
    case 'template':s=template(rule.value,{...ctx,value:s},rule.encodeValue!==false);break;
    default:throw Error('Unknown connector transform.');
   }
   if(s.length>8192)throw Error('Transformed value is too long.');
  }
  return s;
 }
 function readField(row,spec,html,ctx){
  for(const f of [spec,...array(spec.fallbacks).slice(0,5)]){
   let value=f.literal;
   if(value===undefined){
    if(!html)value=path(row,f.path||f.collection);
    else if(f.collection)value=select(row,f.collection).map(node=>node.textContent);
    else{
     const el=f.selector?select(row,f.selector)[0]:row;
     value=f.part==='attr'?el?.getAttribute(f.attr):el?.textContent;
    }
   }
   const clean=v=>transform(v,f.transforms||spec.transforms,ctx);
   const result=Array.isArray(value)?value.slice(0,40).map(clean).filter(Boolean):clean(value);
   if(result.length)return result;
  }
  return '';
 }
 function fields(row,defs,html,ctx){
  const out=Object.create(null);
  for(const [key,spec] of Object.entries(defs||{}).slice(0,40)){
   if(!validKey(key)||!object(spec))throw Error('Invalid extraction field.');
   out[key]=readField(row,spec,html,ctx);
  }
  return out;
 }
 function rows(doc,spec,ctx){
  const raw=doc.html?select(doc.data,spec.collection):path(doc.data,spec.collection);
  return (spec.collection==='$'&&object(raw)?[raw]:array(raw)).slice(0,300).filter(x=>doc.html||safe(x)).map(x=>fields(x,spec.fields,doc.html,ctx)).filter(safe);
 }
 function choose(doc,rule,ctx){
  if(doc.html||!array(rule.matches).length)throw Error('Use a JSON collection with match conditions.');
  const normalize=(v,mode)=>{
   v=string(v);
   if(mode==='integer')return /^\d+$/.test(v)?String(Number(v)):'';
   if(mode==='normalized-text')return v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
   if(mode!=='string')throw Error('Unsupported match rule.');
   return v;
  };
  const matches=array(path(doc.data,rule.collection)).slice(0,500).filter(safe).filter(row=>rule.matches.every(m=>{
   const expected=normalize(ctx[m.context],m.comparison);
   if(!expected)return !!m.optional;
   return array(m.paths).some(p=>normalize(path(row,p),m.comparison)===expected);
  }));
  if(matches.length!==1)throw Error('Could not identify one matching title.');
  return matches[0];
 }
 async function page(source,cat,input={},signal){
  const ops=source.graph.operations,section=ops.discovery.sections.find(s=>s.id===cat.id);
  if(!section)throw Error('Unknown discovery section.');
  const query=string(input.search).slice(0,160);
  if(S.restricted(query)||S.torrentMarker({title:query}))throw Error('Unsupported search term.');
  const op=query&&ops.search?ops.search:section;
  const start=op.pagination?.start??1,offset=Number(input.skip||0);
  const max=cap(op.pagination?.maxPages??1,100);
  if(!Number.isInteger(offset)||offset<0||offset>=max||!Number.isSafeInteger(start))throw Error('Page outside connector limits.');
  const ctx={page:start+offset,query},doc=await request(source,op,ctx,signal);
  const seen=new Set(),items=[];
  for(const row of rows(doc,op.items,ctx)){
   if(query&&op.localFilter&&!string(row.title).toLowerCase().includes(query.toLowerCase()))continue;
   const id=string(row.sourceID);
   if(!id||id.length>500||!string(row.title)||seen.has(id)||S.restricted(id)||S.torrentMarker({url:id}))continue;
   seen.add(id);
   let credit='';
   if(typeof row.creditURL==='string'&&row.creditURL.startsWith('https://commons.wikimedia.org/wiki/File:')){
    try{credit=decodeURIComponent(new URL(row.creditURL).pathname.slice(6))}catch{}
   }
   items.push({remoteId:id,credit,mode:'graph',mediaType:'series',playable:true,title:string(row.title).slice(0,180),description:string(row.synopsis).slice(0,500),season:string(section.title)||'Video',base:source.base});
  }
  return {items,rawCount:items.length,more:items.length>0&&offset+1<max,page:start+offset};
 }
 async function connect(graph,base,signal){
  validate(graph,base);
  const ops=graph.operations;
  const catalogs=ops.discovery.sections.map(s=>({id:s.id,name:string(s.title)||s.id,type:'series',extra:ops.search?[{name:'search'}]:[]}));
  const catalogSource={graph,base,manifest:{catalogs}};
  const first=await page(catalogSource,catalogs[0],{},signal);
  if(!first.items.length&&!ops.search)throw Error('No titles matched this section. Check the collection and field paths.');
  return {name:string(graph.name).slice(0,120),kind:'Video connector',catalogSource,items:first.items,notice:'Choose a section or search in Browse. Videos are resolved per episode.'};
 }
 async function episodes(x){
  const source={graph:x.graph,base:x.base},ops=x.graph.operations;
  const ctx={titleID:x.remoteId,sourceID:x.remoteId,title:x.title};
  if(ops.details){
   const doc=await request(source,ops.details,ctx);
   const detail=fields(doc.data,ops.details.extract,doc.html,ctx);
   if(!safe(detail))throw Error('This title was filtered.');
   Object.assign(ctx,detail);
  }
  const results=[];
  let entries=[{episodeID:x.remoteId,title:x.title}];
  if(ops.episodes){
   const doc=await request(source,ops.episodes,ctx);
   entries=rows(doc,ops.episodes.extract,ctx);
  }
  const seen=new Set();
  for(const row of entries){
   const eid=string(row.episodeID);
   if(!eid||S.restricted(eid)||S.torrentMarker({url:eid}))continue;
   const variants=array(ops.streams.variants).filter(v=>['sub','dub','original'].includes(v));
   for(const variant of variants.length?variants:['']){
    if(array(row.availableVariants).length&&!row.availableVariants.includes(variant))continue;
    const id=JSON.stringify([eid,variant]);
    if(seen.has(id))continue;seen.add(id);
    const label=string(row.title)||'Episode '+(row.episodeNumber||results.length+1);
    results.push({id,title:label+(variant?' · '+variant.toUpperCase():''),context:{...ctx,...row,episodeID:eid,variant}});
   }
  }
  return results;
 }
 async function execute(x,ep,steps){
  const source={graph:x.graph,base:x.base},ctx={...ep.context};
  for(const step of steps){
   const doc=await request(source,step,ctx),ex=step.extract;
   const match=ex.select?choose(doc,ex.select,ctx):doc.data;
   if(ex.context)Object.assign(ctx,fields(match,ex.context,doc.html,ctx));
   if(step!==steps.at(-1))continue;
   const results=[];
   for(const r of rows({...doc,data:match},ex,ctx)){
    if(!string(r.url))continue;
    try{
     const url=allowedURL(r.url,x.graph,doc.url);
     results.push({url,name:string(r.qualityLabel)||'Play video',mimeType:r.mediaTypeHint==='hls'?'application/vnd.apple.mpegurl':''});
    }catch{}
   }
   return S.classifyStreams(results,doc.url);
  }
 }
 async function resolve(x,ep){
  const {steps,fallback}=x.graph.operations.streams;
  let report;
  try{report=await execute(x,ep,steps)}
  catch(err){
   if(!fallback||!/^(?:Cannot reach|Source timed out|Source returned HTTP (?:429|5\d\d))/.test(err.message))throw err;
   return execute(x,ep,[fallback]);
  }
  return report;
 }
 root.VaultOperations=Object.freeze({connect,validate,page,episodes,resolve});
})(globalThis);
