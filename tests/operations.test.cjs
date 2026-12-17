'use strict';
const {test,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const site='https://moalinanwar-rgb.github.io/Anivault/';
global.location=new URL(site+'#connect');
global.window=global;
for(const file of ['engine','mobile-streaming','mobile-library','mobile-operations','mobile-sources','mobile-connect'])require('../'+file+'.js');
const load=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const {connect}=VaultSources;
const calls=[];
let response;
const good={query:{pages:[{title:'File:Clip.webm',pageid:125,imageinfo:[{url:'https://upload.wikimedia.org/demo.webm'}]}]}};
beforeEach(()=>{
 calls.length=0;
 response=()=>new Response(JSON.stringify(good));
 global.fetch=async (url,opts)=>{
  calls.push(url);
  if(url.startsWith(site))return new Response(load(url.slice(site.length)));
  assert.equal(opts.credentials,'omit');
  return response(url,opts);
 };
});
test('earlier AniVault packages resolve only the trusted records',async()=>{
 const tms=await connect(site+'extensions/tms.json');
 assert.equal(tms.items.length,7);
 assert.ok(tms.items.every(x=>x.mode==='playlist'));
 assert.match(VaultLibrary.playlist(tms.items[0],s=>s),/youtube\.com\/embed\/videoseries/);
 const c=await connect(site+'connectors/commons.json');
 assert.ok(c.items[0].url.endsWith('.webm'));
 const def=JSON.parse(load('extensions/tms.json'));
 def.connector.catalogue.push('some-external-id');
 await assert.rejects(connect(JSON.stringify(def)),/Unapproved/);
});
test('the directory presents seven links and does not auto-install them',async()=>{
 const dir=await connect(site+'sources/index.json');
 assert.equal(dir.links.length,7);
 assert.equal(calls.length,1);assert.equal(dir.items.length,0);
});
test('Caminandes supports a URL, raw JSON, discovery, search and remote streams',async()=>{
 const conn=await connect(site+'sources/caminandes.json');
 const raw=await connect(load('sources/caminandes.json'));
 assert.equal(conn.items.length,2);
 assert.equal(conn.items[0].base,site+"sources/caminandes.json");assert.equal(raw.items[0].base,site);
 assert.deepEqual(conn.items.map(({base,...x})=>x),raw.items.map(({base,...x})=>x));
 const {catalogSource:src}=conn;
 const page=await VaultOperations.page(src,{id:'all'},{search:'llamigos'});
 assert.equal(page.items.length,1);
 const x={...page.items[0],graph:src.graph};
 const [ep]=await VaultOperations.episodes(x);
 const v=await VaultOperations.resolve(x,ep);
 assert.equal(v.choices[0].url,good.query.pages[0].imageinfo[0].url);
 assert.match(calls.at(-1),/titles=File:Caminandes%203/);
 response=()=>new Response('busy',{status:503});
 assert.match((await VaultOperations.resolve(x,ep)).choices[0].url,/Caminandes_3/);
 response=()=>new Response('denied',{status:403});
 await assert.rejects(VaultOperations.resolve(x,ep),/403/);
});
test('third-party hosts, custom browser headers, executable features and private hosts fail closed',async()=>{
 const src=JSON.parse(load('sources/caminandes.json'));
 for(const mutate of [
  x=>x.allowedHosts.pop()&&x.allowedHosts.shift(),
  x=>x.operations.streams.playbackHeaders={Origin:'https://example.com'},
  x=>x.operations.discovery.sections[0].request.headers.Referer='https://example.com',
  x=>x.operations.streams.steps[0].request.method='POST',
  x=>x.operations.streams.fallback.request.urlTemplate='https://bad.example/data',
  x=>x.operations.streams.steps[0].request.urlTemplate='https://127.0.0.1/abc',
  x=>x.requiredEngineFeatures.push('eval'),x=>x.limits.maxConcurrentRequests=-1,
  x=>x.contentRating='adult'
 ]){
  const v=structuredClone(src);mutate(v);await assert.rejects(connect(JSON.stringify(v)));
 }
 assert.equal(calls.length,0);
});
test('typed context matches records, filters episode variants and enforces allowed final hosts',async()=>{
 const def=JSON.parse(load('sources/caminandes.json'));
 const op=def.operations;
 const req=s=>({request:{method:'GET',urlTemplate:'https://commons.wikimedia.org/'+s},response:{format:'json'}});
 op.details={...req('details'),extract:{sharedID:{path:'key',transforms:[{op:'removePrefix',value:'id:'}]}}};
 op.episodes={...req('episodes/{sharedID}'),extract:{collection:'list[*]',fields:{episodeID:{path:'id'},title:{path:'name'},availableVariants:{path:'audio',transforms:[{op:'lowercased'}]}}}};
 op.streams.variants=['sub','dub'];
 op.streams.steps=[{...req('search/{episodeID}'),extract:{select:{collection:'data',matches:[{paths:['name'],context:'title',comparison:'normalized-text'}]},context:{slug:{path:'id'}}}},
  {...req('lookup/{slug}/{variant}'),extract:{collection:'videos[*]',fields:{url:{path:'src'},qualityLabel:{path:'quality'}}}}];
 const {items,catalogSource}=await connect(JSON.stringify(def));
 const x={...items[0],graph:catalogSource.graph};
 response=(url,opts)=>{
  assert.equal(opts.redirect,'error');
  const p=new URL(url).pathname;
  const data={'/details':{key:'id:12'},'/episodes/12':{list:[{id:'4',name:'Four',audio:['DUB']},{id:'5',isAdult:true}]},
   '/search/4':{data:[{name:'Four',id:'chosen'},{name:'Other',id:'wrong'}]},
   '/lookup/chosen/dub':{videos:[{src:'https://outside.test/v.mp4'},{src:'https://upload.wikimedia.org/v.mp4',quality:'720p'},{src:'https://upload.wikimedia.org/w.mp4',infoHash:'x'}]}};
  assert.ok(data[p],p);return new Response(JSON.stringify(data[p]));
 };
 const eps=await VaultOperations.episodes(x);
 assert.equal(eps.length,1);assert.match(eps[0].title,/DUB/);
 const report=await VaultOperations.resolve(x,eps[0]);
 assert.deepEqual(report.choices,[{name:'720p',url:'https://upload.wikimedia.org/v.mp4'}]);
});
test('a Wikimedia file page resolves with the API instead of being mistaken for video',async()=>{
 const result=await connect('https://commons.wikimedia.org/wiki/File:Clip.webm');
 assert.equal(result.items[0].url,good.query.pages[0].imageinfo[0].url);
 assert.ok(calls[0].includes('imageinfo'));
});
test('metadata adapters never invent playback',async()=>{
 response=()=>new Response(JSON.stringify([{title:'Sample',id:'s',release_date:'1992'}]));
 const result=await connect('https://ghibliapi.vercel.app/films');
 assert.equal(result.items[0].playable,false);
 response=()=>new Response(JSON.stringify({data:[{title:'Example',mal_id:12,rating:'PG-13 - Teens'},{title:'Excluded',rating:'R+ - Restricted'}]}));
 const records=await connect('https://api.jikan.moe/v4/anime');
 assert.equal(records.items.length,1);assert.equal(records.items[0].playable,false);
});
test('all early film IDs and detail files lead to one Wikimedia source each',async()=>{
 const graph=JSON.parse(load('sources/early-anime.json'));
 VaultOperations.validate(graph,site+'sources/early-anime.json');
 const html=load('source-data/early.html'),ids=Array.from(html.matchAll(/data-id="film-([^"]+)"/g),m=>m[1]);
 assert.equal(ids.length,5);
 for(const id of ids){
  const record=JSON.parse(load('source-data/early/'+id+'.json'));
  assert.equal(record.id,id);
  assert.ok(record.result.includes('data-id="'+id+'"'));
  const result=await VaultOperations.resolve({graph,base:site+'sources/early-anime.json'},{context:{episodeID:id}});
  assert.equal(result.choices.length,1);
  assert.match(result.choices[0].url,/^https:\/\/upload\.wikimedia\.org\/.*\.webm$/);
 }
});
