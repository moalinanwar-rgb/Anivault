'use strict';
const {test,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base='https://vault.test/Anivault/';
global.location=new URL(base+'#connect');
for(const file of ['streaming','registry','mangayomi','sources','connect'])require('../mobile-'+file+'.js');
const {connect,episodes,resolve}=VaultSources;
const S=VaultStreaming;
const file=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const replies=new Map(),calls=[];
beforeEach(()=>{
 replies.clear();calls.length=0;
 global.fetch=async (url,opts)=>{
  calls.push(url);
  assert.equal(opts.credentials,'omit');
  assert.equal(opts.referrerPolicy,'no-referrer');
  if(url.startsWith(base))return new Response(file(url.slice(base.length)));
  if(!replies.has(url))throw Error('Unexpected request '+url);
  const data=replies.get(url);
  return data instanceof Response?data:new Response(JSON.stringify(data));
 };
});
test('bundled index and HTTP add-on resolve the actual demo',async()=>{
 const index=await connect(base+'samples/index.json');
 assert.equal(index.items[0].url,base+'orbital.mp4');
 assert.equal(index.links.length,2);
 const add=await connect(index.links[0].url);
 assert.equal(calls.filter(v=>v.endsWith('manifest.json')).length,1);
 const [ep]=await S.episodes(add.items[0]);
 assert.equal((await S.resolveDetailed(add.items[0],ep)).choices[0].url,base+'orbital.mp4');
});
test('catalogue, episode and stream API mapping works from a single descriptor',async()=>{
 const source=await connect(base+'samples/api.json');
 const {url,mapping}=source.links[0],result=await connect(url,mapping);
 const item=result.items[0];
 assert.equal(item.title,'Orbital');
 const [ep]=await episodes(item);
 assert.equal(ep.id,'one');
 const v=await resolve(item,ep);
 assert.equal(v.choices[0].url,base+'orbital.mp4');
 assert.equal(v.choices[0].name,'Original MP4');
});
test('episodes with quality labels, duplicates, nested data and blocked media',async()=>{
 const url='https://feed.example/titles/list.json';
 replies.set(url,{data:{results:[
  {title:'Series',episodes:[{id:'ep1',sources:[{quality:'HD',file:'../hd.mp4'},{url:'../hd.mp4'},{file:'./sd.m3u8',quality:'SD'},{url:'hidden.mp4',infoHash:'abc'}]},{title:'Extra',videoUrl:'bonus.m4v'}]},
  {name:'Another',src:'../other.mov'},
  {name:'Skipped',sources:[{adult:true,url:'bad.mp4'}]},
  {name:'Skipped',nsfw:true,url:'bad.mp4'},
  {name:'Skipped',url:'bad.mp4',headers:{Referer:'no'}},
  {name:'Skipped',type:'anime-torrent-provider',url:'bad.mp4'}
 ]}});
 const source=await connect(url);
 assert.equal(source.items.length,2);
 const item=source.items[0],eps=await episodes(item);
 assert.equal(eps.length,2);
 const report=await resolve(item,eps[0]);
 assert.deepEqual(report.choices.map(x=>x.name),['HD','SD']);
 assert.equal(report.choices[0].url,'https://feed.example/hd.mp4');
 assert.equal(source.items[1].mode,'direct');
});
test('direct links and signed queries stay intact, extensionless media uses MIME type',async()=>{
 for(const ext of ['mov','mp4','m3u8','m4v','webm']){
  const url='https://media.example/path/test.'+ext+'?t=1%2B2';
  assert.equal((await connect(url)).items[0].url,url);
 }
 assert.equal(calls.length,0);
 const url='https://feed.example/watch?id=1';
 replies.set(url,new Response('video',{headers:{'content-type':'video/mp4'}}));
 const item=(await connect(url)).items[0];
 assert.equal(S.media(item.url,base,item.mimeType),url);
});
test('GitHub tree, folder, file and generic data indexes',async()=>{
 const api='https://api.github.com/repos/demo/library/git/trees/';
 const tree=['index.json','package.json','folder/manifest.json','a.js','test.mp4','other.apk','skip.torrent','folder/playlist.m3u'].map(path=>({type:'blob',path}));
 replies.set(api+'HEAD?recursive=1',{tree});replies.set(api+'stable?recursive=1',{tree});
 const root=await connect('github.com/demo/library.git');
 assert.equal(root.items.length,1);assert.equal(root.links.length,3);
 const folder=await connect('https://github.com/demo/library/tree/stable/folder');
 assert.equal(folder.links.length,2);
 const raw='https://raw.githubusercontent.com/demo/library/stable/index.json';
 replies.set(raw,{providers:[{name:'One',url:'../data.json'},{name:'Two',manifestUrl:'stremio://addon.example/manifest.json'},{url:'x.js'},{nsfw:true,url:'bad.json'}]});
 const result=await connect('https://github.com/demo/library/blob/stable/index.json?raw=1');
 assert.equal(result.url,raw);
 assert.deepEqual(result.links.map(x=>x.name),['One','Two']);
 assert.equal(result.links[1].url,'https://addon.example/manifest.json');
 assert.equal(calls.length,3);
});
test('unknown scripts, archives, private and torrent URLs do not trigger requests',async()=>{
 for(const url of ['https://host.test/test.js','https://host.test/thing.apk','https://host.test/file.zip','magnet:?xt=urn:btih:x','javascript:alert(1)','https://127.0.0.1/test','https://u:p@host.test/feed','https://host.test/a.torrent','https://host.test/file.mp4?infoHash=abc','https://host.test/file.mp4?src=magnet%253A%253Fxt%253Dabc','https://host.test/p2p/v.mp4','https://192.168.0.1/','https://host.example/nsfw/manifest.json'])await assert.rejects(connect(url));
 assert.equal(calls.length,0);
});
test('Stremio stream-only lookup honours the declared media type and ID prefixes',async()=>{
 const url='https://addon.example/manifest.json';
 replies.set(url,{id:'org.example',resources:[{name:'stream',types:['series'],idPrefixes:['show']}],catalogs:[]});
 const {lookup}=await connect('stremio://addon.example/manifest.json');
 assert.deepEqual(lookup.types,['series']);
 await assert.rejects(VaultSources.findStream(lookup,'movie','show1'));
 await assert.rejects(VaultSources.findStream(lookup,'series','film'));
 replies.set('https://addon.example/stream/series/show%3A1.json',{streams:[{infoHash:'abc'},{url:'a.mp4'}]});
 const video=await VaultSources.findStream(lookup,'series','show:1');
 assert.equal(video.items[0].url,'https://addon.example/a.mp4');
});
test('plain playlists, HLS manifests and unsafe entries',async()=>{
 replies.set('https://abc.example/play.m3u',new Response('#EXTM3U\n#EXTINF:-1,First\none.mp4\n#EXTINF:-1,Second\ntwo.m3u8\nmagnet:?x\n#EXTVLCOPT:http-referrer=x\nthree.mp4\n'));
 const result=await connect('https://abc.example/play.m3u');
 assert.deepEqual(result.items.map(x=>x.title),['First','Second']);
 const hls=VaultSources.playlist('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\na.ts','https://abc.example/playlist');
 assert.equal(hls.items[0].mimeType,'application/vnd.apple.mpegurl');
});
test('old registry providers still work locally',async()=>{
 const result=await connect(base+'providers/mangayomi/orbital.json');
 assert.equal(result.collectionId,'mangayomi-original');
 assert.equal(calls.length,0);
});
test('re-import keeps local IDs when title order and URL signatures change',()=>{
 const state={collections:[]},url='https://example.org/feed',save=()=>{};
 const load=rows=>VaultConnect.install(state,{...VaultSources.parseFeed(rows,url),url},save);
 const a=load([{url:'a.mp4?k=old'},{url:'b.mp4'}]).col;
 const b=load([{url:'b.mp4'},{url:'a.mp4?k=new'}]).col;
 assert.equal(a.items[0].id,b.items[1].id);
 assert.equal(state.collections.length,1);
});
test('scripts and native extensions are inspected without fetching code',async()=>{
 const url='https://feed.example/extensions.json';
 replies.set(url,[{type:'onlinestream-provider',id:'x',payloadURI:'https://host.test/run.js'},{sourceCode:'x',sourceUrl:'https://host.test/source.js'}]);
 await assert.rejects(connect(url),/runtime/);
 assert.deepEqual(calls,[url]);
});
test('custom fields and same-host API restriction',async()=>{
 const url='https://feed.example/catalogue';
 replies.set(url,{data:{rows:[{key:37,preview:{name:'One'}}]}});
 const mapping={list:'data.rows',id:'key',title:'preview.name',episodes:'/e/{id}'};
 const result=await connect(url,mapping);
 assert.equal(result.items[0].title,'One');
 await assert.rejects(connect(url,{...mapping,episodes:'https://another.test/e/{id}'}),/catalogue host/);
 assert.deepEqual(calls,[url,url]);
});
test('malformed, oversized, metadata-only and restricted documents fail cleanly',async()=>{
 const url='https://feed.example/';
 for(const [body,pattern] of [
  [new Response('invalid'),/Expected JSON/],[new Response('',{status:403}),/HTTP 403/],
  [new Response('x'.repeat(4000001)),/exceeds/],[{name:'Example',items:[{title:'One'}]},/metadata only/],
  [{nsfw:true,items:[{url:'x.mp4'}]},/content checks/],
  [{type:'anime-torrent-provider',url:'x.mp4'},/P2P/]
 ]){replies.set(url,body);await assert.rejects(connect(url),pattern)}
});
test('all script and style references are included in the service worker',()=>{
 const html=file('index.html'),worker=file('sw.js');
 for(const [,name] of html.matchAll(/(?:src|href)="([^"]+\?v=\d+)"/g))assert.ok(worker.includes("'./"+name+"'"),name);
 for(const [,name] of worker.matchAll(/'\.\/([^?']+)(?:\?v=\d+)?'/g))assert.ok(fs.existsSync(path.resolve(__dirname,'..',name)),name);
});
test('GitLab project and nested raw links use the default branch',async()=>{
 const api='https://gitlab.com/api/v4/projects/group%2Fsubgroup%2Fcatalog';
 replies.set(api,{default_branch:'stable'});
 replies.set(api+'/repository/tree?recursive=true&per_page=100&ref=stable&page=1',[
  {type:'blob',path:'index.json'},{type:'blob',path:'src/example.js'},{type:'blob',path:'movie 1.mp4'}]);
 const root=await connect('https://gitlab.com/group/subgroup/catalog');
 assert.equal(root.items.length,1);
 assert.equal(root.links[0].url,'https://gitlab.com/group/subgroup/catalog/-/raw/stable/index.json');
 assert.ok(root.items[0].url.endsWith('/movie%201.mp4'));
});
test('playlist MIME alone does not turn ordinary M3U links into an HLS stream',async()=>{
 const url='https://video.example/channels.m3u';
 replies.set(url,new Response('#EXTM3U\none.mp4\ntwo.mp4',{headers:{'content-type':'application/x-mpegurl'}}));
 assert.equal((await connect(url)).items.length,2);
});
test('a mixed extension index keeps only direct video and JSON links',async()=>{
 const url='https://repo.example/extensions/index.json';
 replies.set(url,{extensions:[{name:'Feed',url:'feed.json'},{type:'anime-torrent-provider',url:'b.json'},{name:'C',sourceUrl:'c.js'}],items:[{title:'One',url:'one.mp4'},{isAdult:true,url:'other.mp4'}]});
 const result=await connect(url);
 assert.equal(result.links.length,1);
 assert.equal(result.items.length,1);
 assert.equal(result.links[0].url,'https://repo.example/extensions/feed.json');
 assert.deepEqual(calls,[url]);
});
test('a failed initial catalogue request does not replace a working source',async()=>{
 const url='https://addon.test/manifest.json';
 replies.set(url,{id:'x',resources:['meta','stream'],catalogs:[{id:'series',type:'series'}]});
 replies.set('https://addon.test/catalog/series/series.json',new Response('',{status:503}));
 await assert.rejects(connect(url),/503/);
});
test('a search-only catalogue accepts a declared filter and returns movie streams',async()=>{
 const url='https://addon.test/manifest.json';
 replies.set(url,{id:'x',resources:['stream'],catalogs:[{id:'films',type:'movie',extra:[{name:'search',isRequired:true}]}]});
 const source=(await connect(url)).catalogSource;
 replies.set('https://addon.test/catalog/movie/films/search=short%20film.json',{metas:[{name:'One',id:'film1'}]});
 const page=await S.catalogPage(source,source.manifest.catalogs[0],{search:'short film'});
 replies.set('https://addon.test/stream/movie/film1.json',{streams:[{url:'video.mp4'}]});
 const [ep]=await S.episodes(page.items[0]);
 assert.equal((await S.resolveDetailed(page.items[0],ep)).choices[0].url,'https://addon.test/video.mp4');
});
test('inline provider indexes can return videos directly',async()=>{
 const url='https://repo.example/extension.json';
 replies.set(url,{providers:[{name:'Example',sources:[{quality:'1080p',url:'hd.mp4'}]},{scriptUrl:'app.js',url:'fake.mp4'}]});
 const result=await connect(url);
 assert.equal(result.items.length,1);
 assert.equal(result.items[0].url,'https://repo.example/hd.mp4');
});
