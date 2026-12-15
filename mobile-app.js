(function app(){'use strict';
const $=s=>document.querySelector(s),root=$('#main'),nav=$('#nav');
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='anivault-mobile-3';
const demo={id:'demo',title:'Orbital',description:'A short original animation bundled with AniVault.',season:'Original animation',source:'AniVault Originals',playable:true};
let state={saved:[],history:{},progress:{},collections:[],extensions:[]};
try{let s=JSON.parse(localStorage.getItem(key)||'null');if(s&&Array.isArray(s.saved)&&Array.isArray(s.collections)&&Array.isArray(s.extensions))state={...state,...s}}catch{}
let metadataMatches=Object.create(null);try{const saved=JSON.parse(localStorage.getItem('av34:metadata')||'null');if(saved&&typeof saved==='object'&&!Array.isArray(saved))metadataMatches=saved}catch{}
function metadataPanel(){return `<div class="panel"><h3>Anime metadata database</h3><p>Match titles already in your vault to episode counts, status and provider IDs. No videos or playback sources are added.</p><div class="row"><button id="metadata-sync" type="button" class="primary">Sync latest database</button><button id="metadata-clear" type="button">Clear metadata</button></div><label for="metadata-file">Or import the uncompressed JSONL release file</label><input type="file" id="metadata-file" accept=".jsonl,application/jsonl,application/x-ndjson,text/plain"><p><a href="https://github.com/cedya77/anime-offline-database/releases" target="_blank" rel="noopener noreferrer">Database releases</a></p><p id="metadata-status" class="status" role="status">${Object.keys(metadataMatches).length} matched titles on this device.</p><small>Data: cedya77 and manami-project anime-offline-database · <a href="https://github.com/cedya77/anime-offline-database/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">ODbL 1.0 / DbCL 1.0</a></small></div>`}
function bindMetadata(){
 const sync=$('#metadata-sync'),file=$('#metadata-file'),clear=$('#metadata-clear'),status=$('#metadata-status');if(!sync)return;
 let busy=false;
 async function run(local){if(busy)return;busy=true;sync.disabled=file.disabled=clear.disabled=true;status.textContent='Reading database…';try{
  const targets=items().filter(x=>!['demo','apple-hls-test'].includes(x.id)&&!['addon-demo','seanime-demo'].some(p=>x.id.startsWith(p+':')));
  if(!targets.length)throw Error('Add a catalogue or import your own collection first.');
  const progress=(b,n)=>{if(status.isConnected)status.textContent='Scanned '+n.toLocaleString()+' entries · '+(b/1048576).toFixed(1)+' MB'};
  if(local&&local.size>VaultMetadata.maxBytes)throw Error('File exceeds the 100 MB limit.');
  const result=local?await VaultMetadata.read(local.stream(),targets,progress):await VaultMetadata.download(targets,progress);
  metadataMatches=result.matches;let kept=true;try{localStorage.setItem('av34:metadata',JSON.stringify(metadataMatches))}catch{kept=false}
  if(status.isConnected)status.textContent='Matched '+Object.keys(metadataMatches).length+' titles from '+result.entries.toLocaleString()+' records. '+result.ambiguous+' ambiguous titles skipped.'+(kept?'':' Device storage unavailable; matches last for this session.');
 }catch(err){if(status.isConnected)status.textContent=(local?'Import failed: ':'Sync failed: ')+err.message+(local?'':' If browser access is blocked, download the JSONL file from Database releases and import it here.')}
 finally{busy=false;sync.disabled=file.disabled=clear.disabled=false;file.value=''}
 }
 sync.onclick=()=>run(null);file.onchange=()=>{if(file.files[0])run(file.files[0])};
 clear.onclick=()=>{if(busy)return;metadataMatches=Object.create(null);try{localStorage.removeItem('av34:metadata')}catch{}status.textContent='Metadata cleared.'};
}
function titleMetadata(x){const m=Object.prototype.hasOwnProperty.call(metadataMatches,x.id)?metadataMatches[x.id]:null;if(!m||typeof m!=='object')return '';const fields=[m.type,m.status,Number.isInteger(m.episodes)&&m.episodes>0?m.episodes+' episodes':''].filter(Boolean).map(e).join(' · ');const refs=Object.entries(m.ids||{}).filter(([k,v])=>['AniList','MyAnimeList','AniDB'].includes(k)&&/^[0-9]+$/.test(String(v))).map(([k,v])=>e(k)+': '+e(v)).join(' · ');return `<div class="panel"><h3>Anime metadata</h3><p>${fields||'Episode information unavailable'}</p>${refs?`<p>${refs}</p>`:''}<small>Exact-title match, not a verified identity. Source: cedya77 / manami-project anime-offline-database.</small></div>`}
let storageError=false;
function persist(){try{localStorage.setItem(key,JSON.stringify(state));storageError=false}catch{storageError=true}}
const views=[['home','⌂','Home'],['explore','▦','Explore'],['saved','♡','Watchlist'],['sources','▧','Sources'],['extensions','◇','Extensions']];
const hlsTest={id:'apple-hls-test',title:'HLS playback test',description:'Official Apple Bip Bop developer test stream. No torrent or third-party anime provider involved.',season:'HTTP video test',source:'Apple Developer',playable:true,mode:'direct',url:'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8'};
function items(){return [demo,hlsTest,...state.collections.filter(x=>x.enabled).flatMap(x=>x.items)]}
function go(s){if(location.hash==='#'+s)render();else location.hash=s}
function card(x){return `<article class="tile"><div class="poster">${e(x.title)}<small>${(['addon','seanime','mangayomi'].includes(x.mode))?'ADD-ON':x.mode==='direct'?'VIDEO':x.playable?'ORIGINAL ANIMATION':'CATALOGUE'}</small></div><h3>${e(x.title)}</h3><p>${e(x.source)}</p><div class="row"><button class="primary" data-detail="${e(x.id)}">Explore</button><button data-save="${e(x.id)}">${state.saved.includes(x.id)?'Saved ✓':'＋ Save'}</button></div></article>`}
function grid(xs,empty='No titles yet.'){return xs.length?`<div class="grid">${xs.map(card).join('')}</div>`:`<div class="empty">${empty}</div>`}
function top(label,title,desc=''){return `<div class="eyebrow">${label}</div><h1>${title}</h1>${desc?`<p>${desc}</p>`:''}`}
function importForm(type){return `<form id="importForm"><label for="jsonfile">Choose a JSON file</label><input id="jsonfile" type="file" accept=".json,application/json,text/plain"><label for="jsontext">Or paste JSON</label><textarea id="jsontext" rows="5" placeholder='{"name":"My collection","items":[]}' spellcheck="false"></textarea>${type==='extensions'?'<label for="family">Extension family</label><select id="family"><option value="auto">Auto-detect</option><option value="nuvio">Nuvio</option><option value="anymex">AnymeX generic index</option><option value="hayase">Hayase</option><option value="animetail">Animetail</option></select>':'<label for="collectionName">Collection name (optional)</label><input id="collectionName" maxlength="80" placeholder="My collection">'}<div class="row" style="margin-top:12px"><button type="submit" class="primary">${type==='extensions'?'Inspect JSON':'Import catalogue'}</button></div><p class="status" id="status" role="status"></p></form>`}
function bindImport(type){const form=$('#importForm');if(!form)return;$('#jsonfile').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;try{if(f.size>2000000)throw Error('File exceeds 2 MB.');$('#jsontext').value=await f.text()}catch(err){$('#status').textContent=err.message}};form.onsubmit=ev=>{ev.preventDefault();const status=$('#status');try{const txt=$('#jsontext').value;if(txt.length>2000000)throw Error('File exceeds 2 MB.');const raw=JSON.parse(txt);const id=crypto.randomUUID?.()??String(Date.now())+Math.random();if(type==='extensions'){const x=VaultFormats.inspect(raw,$('#family').value);state.extensions.unshift({...x,id});persist();render();$('#status').textContent=`${x.family}: ${x.entries.length} entries recognised. Metadata only.`}else{const x=VaultFormats.catalogue(raw);if(!x.length)throw Error('No named catalogue entries.');const name=$('#collectionName').value.trim()||(typeof raw.name==='string'?raw.name.slice(0,80):'Imported collection');state.collections.unshift({id,name,enabled:true,items:x.map((v,i)=>({...v,id:id+':'+i,source:name,playable:false}))});persist();render();$('#status').textContent=`Imported ${x.length} titles.`}}catch(err){status.textContent=err.message}}}
function remoteForm(mode){return `<div class="panel"><h3>${mode==='addon'?'Connect HTTP add-on':'Connect video JSON feed'}</h3><p>${mode==='addon'?'For your own or authorised age-appropriate Stremio/Nuvio HTTP add-ons with catalogues and direct MP4/HLS streams.':'For your own or authorised age-appropriate JSON catalogues containing MP4/HLS video URLs.'} No torrent or executable extension support.</p><form id="remoteForm" data-mode="${mode}"><label for="remoteUrl">HTTPS source URL</label><input id="remoteUrl" type="url" required placeholder="https://example.com/${mode==='addon'?'manifest.json':'catalogue.json'}"><label class="row"><input type="checkbox" id="remoteConsent" required style="width:auto;min-height:auto"> I have permission to use this source and its content is age-appropriate.</label><button type="submit" class="primary">Connect source</button><p class="status" id="remoteStatus" role="status"></p></form></div>`}
function addCollection(result,id){state.collections=state.collections.filter(x=>x.id!==id);state.collections.unshift({id,name:result.name,enabled:true,...(result.catalogSource?{catalogSource:result.catalogSource}:{}),items:result.items.map((x,i)=>({...x,id:id+':'+i,source:result.name}))});persist()}
function bindRemote(){const f=$('#remoteForm');if(!f)return;f.onsubmit=async ev=>{ev.preventDefault();const status=$('#remoteStatus'),btn=f.querySelector('button'),url=$('#remoteUrl').value.trim();btn.disabled=true;status.textContent='Connecting…';try{if(!$('#remoteConsent').checked)throw Error('Confirm source permissions first.');const mode=f.dataset.mode;let result;if(mode==='addon'){if(url===VaultMarketplace.source)throw Error('This is a Seanime marketplace index. Use Scan marketplace below, not Connect source.');result=await VaultStreaming.addon(url)}else{const raw=await VaultStreaming.json(url);result={name:typeof raw.name==='string'?raw.name.slice(0,80):'Video feed',items:VaultStreaming.feed(raw,url)}}if(!result.items.length&&!result.catalogSource)throw Error('No compatible videos.');const id=crypto.randomUUID?.()??String(Date.now())+Math.random();addCollection(result,id);if(f.isConnected){render();$('#remoteStatus').textContent=`Connected ${result.items.length} entries. ${result.catalogSource?'Use Remote catalogue in Explore for searches and filters.':'Find them in Explore.'} ${result.notice||''}`}}catch(err){status.textContent=err.message==='Failed to fetch'?'Connection blocked or unavailable. The source must allow browser CORS requests.':err.message}finally{btn.disabled=false}}}
let marketplaceReport=null;
function marketplacePanel(){
 const c=marketplaceReport?.counts,l=marketplaceReport?.languages;
 return `<div class="panel"><h3>Seanime Marketplace</h3><p>Inspect the marketplace index to check extension types. External JavaScript and TypeScript providers are not installed or executed by this browser build.</p><div class="row"><button type="button" class="primary" id="market-sync">Scan marketplace</button><button type="button" id="market-clear">Clear results</button></div><label for="market-file">Or import marketplace JSON</label><input type="file" id="market-file" accept=".json,application/json,text/plain"><p id="market-status" class="status" role="status"></p><div id="market-results">${c?`<p><strong>${c.total} records scanned</strong></p><p>${c.online} online providers (${l.javascript} JavaScript, ${l.typescript} TypeScript, ${l.other} other) · native runtime required</p><p>${c.torrent} torrent providers · blocked</p><p>${c.plugin} plugins · unsupported</p><p>${c.manga+c.custom+c.unknown+c.invalid} other or invalid entries · unsupported</p><p><strong>0 external providers installable.</strong> The reviewed built-in Seanime test remains available below.</p>`:''}</div></div>`
}
function bindMarketplace(){
 const sync=$('#market-sync'),clear=$('#market-clear'),file=$('#market-file'),status=$('#market-status');if(!sync)return;
 let busy=false;
 async function run(local){if(busy)return;busy=true;sync.disabled=clear.disabled=file.disabled=true;status.textContent='Scanning marketplace…';
  try{
   if(local&&local.size>VaultMarketplace.maxBytes)throw Error('Marketplace exceeds 4 MB.');
   const r=local?VaultMarketplace.inspect(JSON.parse(await local.text())):await VaultMarketplace.sync();
   if(!status.isConnected)return;marketplaceReport=r;render();$('#market-status').textContent='Scan complete. No downloaded code was executed.';
  }catch(err){if(status.isConnected)status.textContent='Scan failed: '+err.message+'. If the online scan is blocked, import the JSON file.'}
  finally{busy=false;sync.disabled=clear.disabled=file.disabled=false;file.value=''}
 }
 sync.onclick=()=>run(null);file.onchange=()=>{if(file.files[0])run(file.files[0])};clear.onclick=()=>{if(busy)return;marketplaceReport=null;render()};
}

async function bindEpisodes(x){
 const panel=$('#episode-picker'),video=$('#video');if(!panel||!video)return;
 try{
  const eps=await (x.mode==='mangayomi'?VaultMangayomi.episodes(x):x.mode==='seanime'?VaultSeanime.episodes(x):VaultStreaming.episodes(x));if(!panel.isConnected)return;
  if(!eps.length){panel.textContent='No supported episode information is available.';return}
  panel.innerHTML='<label for="epChoice">'+(x.mediaType==='movie'?'Video':'Episode')+'</label><select id="epChoice">'+eps.map((v,i)=>`<option value="${i}">${e(v.title)}</option>`).join('')+'</select><button class="primary" id="loadStreams" type="button">Find video</button><div id="streamChoices" class="status" role="status"></div>';
  const load=$('#loadStreams'),select=$('#epChoice'),dest=$('#streamChoices');let request=0;
  function clearVideo(){video.pause();delete video.dataset.progressKey;video.removeAttribute('src');video.hidden=true;video.load();const status=$('#player-status');if(status)status.textContent=''}
  select.onchange=()=>{request++;load.disabled=false;dest.replaceChildren();dest.onclick=null;clearVideo()};
  load.onclick=async()=>{const ticket=++request,ep=eps[Number(select.value)];if(!ep)return;load.disabled=true;dest.textContent='Looking up video…';dest.onclick=null;clearVideo();
   try{
    const report=await (x.mode==='mangayomi'?VaultMangayomi.resolve(x,ep):x.mode==='seanime'?VaultSeanime.resolve(x,ep):VaultStreaming.resolveDetailed(x,ep)),choices=report.choices;if(!panel.isConnected||ticket!==request)return;
    dest.replaceChildren();
    if(!choices.length){dest.textContent=VaultStreaming.diagnostic(report);return}
    for(const v of choices){const b=document.createElement('button');b.type='button';b.textContent=v.name;b.onclick=()=>{
     if(ticket!==request||!panel.isConnected)return;
     const checked=VaultStreaming.media(v.url,x.base);if(!checked){dest.textContent='Blocked unsupported stream.';return}
     clearVideo();video.dataset.progressKey=x.id+':'+ep.id;video.src=checked;video.hidden=false;video.load();video.play().catch(()=>{const status=$('#player-status');if(status&&video.isConnected)status.textContent='Tap Play to start the video.'});
    };dest.append(b)}
    if(Object.values(report.counts).some(Boolean)){const note=document.createElement('p');note.textContent=VaultStreaming.diagnostic(report);dest.append(note)}
   }catch(err){if(ticket===request&&panel.isConnected)dest.textContent=err.message}
   finally{if(ticket===request&&panel.isConnected)load.disabled=false}
  };
 }catch(err){if(panel.isConnected)panel.textContent=err.message}
}
function remoteCataloguePanel(){
 const sources=state.collections.filter(c=>c.enabled&&c.catalogSource);
 if(!sources.length)return '';
 return `<div class="panel"><h3>Remote catalogue</h3><p>Search a connected catalogue using the filters it declares.</p><label for="catalog-source">Source</label><select id="catalog-source">${sources.map((c,i)=>`<option value="${i}">${e(c.name)}</option>`).join('')}</select><label for="catalog-choice">Catalogue</label><select id="catalog-choice"></select><form id="catalog-form"><div id="catalog-filters"></div><div class="row"><button type="submit" class="primary">Search catalogue</button><button type="button" id="catalog-next" disabled>Next page</button></div></form><p class="status" id="catalog-status" role="status"></p><div id="catalog-results"></div></div>`
}
function bindCatalogue(){
 const sourceSelect=$('#catalog-source');if(!sourceSelect)return;
 const sources=state.collections.filter(c=>c.enabled&&c.catalogSource),catSelect=$('#catalog-choice'),form=$('#catalog-form'),fields=$('#catalog-filters'),next=$('#catalog-next'),status=$('#catalog-status'),dest=$('#catalog-results');
 let cats=[],ticket=0,offset=0,last=null;
 const source=()=>sources[Number(sourceSelect.value)],cat=()=>cats[Number(catSelect.value)];
 function reset(){ticket++;last=null;offset=0;next.disabled=true;status.textContent='';dest.replaceChildren();form.querySelector('button[type=submit]').disabled=false}
 function draw(){
  reset();const c=cat();fields.replaceChildren();if(!c)return;
  for(const p of VaultStreaming.filterSpecs(c)){
   if(p.name==='skip')continue;
   const label=document.createElement('label');label.textContent=p.name+(p.required?' (required)':'');label.htmlFor='catalog-param-'+p.name;fields.append(label);
   if(!p.supported){label.textContent+=' — unsupported';continue}
   const el=document.createElement(p.options.length?'select':'input');el.id=label.htmlFor;el.name=p.name;el.required=p.required;
   if(p.options.length){if(!p.required)el.append(new Option('Any',''));for(const v of p.options)el.append(new Option(v,v))}
   else{el.type='text';el.maxLength=160;el.placeholder=p.name==='search'?'Search titles':'Enter '+p.name}
   fields.append(el);
  }
 }
 function selectSource(){cats=VaultStreaming.catalogues(source().catalogSource.manifest);catSelect.replaceChildren(...cats.map((c,i)=>new Option(c.name||c.id,String(i))));draw()}
 function appendItems(col,results){
  const returned=[];
  for(const x of results){
   let old=col.items.find(v=>v.remoteId===x.remoteId&&v.mediaType===x.mediaType);
   if(!old){if(col.items.length>=600)continue;old={...x,id:col.id+':'+(crypto.randomUUID?.()??String(Date.now())+Math.random()),source:col.name};col.items.push(old)}
   returned.push(old);
  }
  persist();return returned;
 }
 async function run(isNext){
  const c=cat(),col=source();if(!c||!col)return;
  if(!isNext){offset=0;last=Object.fromEntries(new FormData(form).entries())}
  if(!last)return;
  const wanted=offset,request=++ticket,button=form.querySelector('button[type=submit]');button.disabled=true;next.disabled=true;status.textContent='Loading catalogue…';
  try{
   const page=await VaultStreaming.catalogPage(col.catalogSource,c,{...last,skip:wanted});
   if(request!==ticket||!dest.isConnected)return;
   const matched=appendItems(col,page.items);
   dest.innerHTML=grid(matched,'No compatible results on this page.');
   status.textContent=matched.length+' results · offset '+wanted+(col.items.length>=600?' · source storage limit reached':'');
   const supportsSkip=VaultStreaming.filterSpecs(c).some(p=>p.name==='skip');
   offset=wanted+100;next.disabled=!supportsSkip||page.rawCount<100||offset>10000||col.items.length>=600;
  }catch(err){if(request===ticket&&dest.isConnected){status.textContent=err.message;next.disabled=!isNext}}
  finally{if(request===ticket&&dest.isConnected)button.disabled=false}
 }
 sourceSelect.onchange=selectSource;catSelect.onchange=draw;fields.oninput=()=>reset();form.onsubmit=ev=>{ev.preventDefault();run(false)};next.onclick=()=>run(true);selectSource();
}

function render(){let [view,id]=location.hash.slice(1).split('/');view=view||'home';const active=['detail','player'].includes(view)?'explore':view;nav.innerHTML=views.map(([v,ic,t])=>`<a href="#${v}" class="${active===v?'active':''}" ${active===v?'aria-current="page"':''}><span aria-hidden="true">${ic}</span>${t}</a>`).join('');let html='';
 if(view==='home'){const recent=items().filter(x=>state.history[x.id]).sort((a,b)=>state.history[b.id]-state.history[a.id]);html=`<div class="hero"><div class="eyebrow">ANI VAULT / DISCOVER</div><h1>Every adventure starts somewhere<span style="color:var(--accent)">.</span></h1><p>Your anime collections, extension library and original animation player. Built for iPhone.</p><div class="row"><a class="button primary" href="#explore">Explore catalogue →</a><a class="button" href="#extensions">Extensions</a></div><p style="margin-bottom:0">${items().length} titles · ${state.collections.filter(c=>c.enabled).length} enabled sources</p></div><div class="row spread"><h2>Recently opened</h2><button data-clear>Clear</button></div>${grid(recent,'Recently opened titles will appear here.')}<h2>In your vault</h2>${grid(items())}`}
 else if(view==='explore'){html=top('DISCOVER','Explore anime')+`<label for="search">Search your catalogue</label><input type="search" id="search" placeholder="Search titles"><label for="sort">Sort</label><select id="sort"><option value="default">Collection order</option><option value="az">A–Z</option><option value="za">Z–A</option></select>${remoteCataloguePanel()}<div id="results" style="margin-top:14px">${grid(items())}</div>`}
 else if(view==='saved'){html=top('PERSONAL LIBRARY','Your watchlist','Your saved titles stay on this device.')+grid(items().filter(x=>state.saved.includes(x.id)),'Your watchlist is empty.')}
 else if(view==='sources'){html=top('COLLECTION ENGINE','Sources & connectors','Import catalogues or connect an authorised video feed.')+`${remoteForm("feed")}${metadataPanel()}<div class="panel"><h3>Import collection</h3>${importForm('sources')}</div><h2>Your sources</h2><div class="panel"><h3>AniVault Originals</h3><p>Original MP4 + official Apple HLS test</p></div>${state.collections.map(x=>`<div class="panel"><h3>${e(x.name)}</h3><p>${x.items.length} titles · ${x.enabled?'Enabled':'Disabled'}</p><div class="row"><button data-toggle="${e(x.id)}">${x.enabled?'Disable':'Enable'}</button><button data-remove="${e(x.id)}">Remove</button></div></div>`).join('')}<button data-export>Export catalogue JSON</button>`}
 else if(view==='extensions'){html=top('EXTENSION MANAGER','Extensions','HTTP-only playback for authorised, age-appropriate sources. Torrent, magnet, script and APK playback are not supported.')+`<div class="panel"><h3>Stremio / Nuvio HTTP add-ons</h3><p>Compatible JSON catalogues, episode information and direct MP4/HLS videos.</p></div>${remoteForm("addon")}${marketplacePanel()}<div class="panel"><h3>Playback tests</h3><p>Check the Safari video player independently of your installed sources.</p><div class="row"><a class="button primary" href="#player/apple-hls-test">Test HLS</a><a class="button" href="#player/demo">Test MP4</a></div><p>Apple Developer HLS sample and AniVault's original MP4.</p></div><div class="panel"><h3>Seanime — reviewed provider adapter</h3><p>Runs a built-in provider through the Seanime online-video method interface. Remote code and torrent extensions are not supported.</p><button class="primary" data-seanime>${state.collections.some(c=>c.id==='seanime-demo')?'Remove Seanime test':'Install Seanime test'}</button><p class="status" id="seanime-status" role="status"></p><h3>Open animation provider</h3><p>Runs a bundled reviewed provider for Big Buck Bunny (CC BY 3.0). This does not install marketplace scripts.</p><button type="button" class="primary" data-open-animation>${state.collections.some(c=>c.id==='seanime-open-animation')?'Remove open animation':'Install open animation'}</button><p class="status" id="open-animation-status" role="status"></p></div><div class="panel"><h3>Mangayomi — reviewed original provider</h3><p>Uses Mangayomi-style catalogue, episode and video methods with AniVault’s own animation. External extensions cannot run.</p><button type="button" class="primary" data-mangayomi>${state.collections.some(c=>c.id==='mangayomi-original')?'Remove original provider':'Install original provider'}</button><p class="status" id="mangayomi-status" role="status"></p></div><div class="panel"><h3>HTTP add-on demo</h3><p>Bundled catalogue, metadata and stream responses.</p><button class="primary" data-demo>${state.collections.some(c=>c.id==='addon-demo')?'Remove demo':'Install demo'}</button><p class="status" id="demo-status" role="status"></p></div>`}
 else if(view==='detail'||view==='player'){const x=items().find(y=>y.id===id);if(!x){html='<div class="empty">This title is unavailable.</div><a class="button" href="#explore">Back to Explore</a>'}else if(view==='detail'){html=`<a class="button" href="#explore">← Explore</a><div class="panel"><div class="poster">${e(x.title)}</div>${top('SHOW DETAILS',e(x.title),e(x.description))}<p>${e(x.season)} · ${e(x.source)}</p><div class="row"><button data-save="${e(x.id)}">${state.saved.includes(x.id)?'Saved ✓':'＋ Save'}</button>${x.playable?`<a class="button primary" href="#player/${e(x.id)}">${(['addon','seanime','mangayomi'].includes(x.mode))?'Choose episode':'Watch'}</a>`:''}</div>${x.playable?'':'<p>Catalogue entry only. No playback supplied.</p>'}</div>${titleMetadata(x)}`}else if(x.playable){state.history[x.id]=Date.now();persist();html=`<a class="button" href="#detail/${e(x.id)}">← Back to title</a>${top('NOW PLAYING',e(x.title),e(x.season))}${(['addon','seanime','mangayomi'].includes(x.mode))?'<div id="episode-picker" class="panel">Loading episodes…</div>':''}<video id="video" controls playsinline preload="metadata" ${(['addon','seanime','mangayomi'].includes(x.mode))?'hidden':`src="${e(x.mode==='direct'?(VaultStreaming.media(x.url,location.href)||''):'orbital.mp4')}"`}></video><p class="status" id="player-status" role="status"></p><div class="row"><button type="button" id="retry-video">Retry</button><button type="button" id="full-video">Fullscreen</button></div><p>Inline playback · HTTP only · resume on this device</p>`}else html='<div class="empty">Playback is not available for this catalogue entry.</div>'}
 else{go('home');return}
 root.innerHTML=html+(storageError?'<p class="status">Device storage unavailable. Changes may not persist.</p>':'');
 if(view==='explore'){const update=()=>{let q=$('#search').value.trim().toLowerCase();let xs=items().filter(x=>(x.title+' '+x.description).toLowerCase().includes(q));let sort=$('#sort').value;if(sort!=='default')xs.sort((a,b)=>(sort==='az'?1:-1)*a.title.localeCompare(b.title));$('#results').innerHTML=grid(xs,'No matching titles.')};$('#search').oninput=update;$('#sort').onchange=update;bindCatalogue()}
 if(view==='sources'||view==='extensions'){bindImport(view);bindRemote();if(view==='sources')bindMetadata();else bindMarketplace()}
 if(view==='player'){const x=items().find(y=>y.id===id);if((['addon','seanime','mangayomi'].includes(x?.mode)))bindEpisodes(x)}
 const video=$('#video');if(video){
  let last=0;const status=$('#player-status');
  const progressKey=()=>video.dataset.progressKey||(video.closest('#main')&&video.hasAttribute('src')&&!['addon','seanime','mangayomi'].includes(items().find(y=>y.id===id)?.mode)?id:null);
  const save=()=>{const k=progressKey();if(k&&video.hasAttribute('src')&&VaultPlayer.canSave(video.currentTime,video.duration,video.readyState)){state.progress[k]=video.currentTime;persist()}};
  video.onloadedmetadata=()=>{last=0;const t=VaultPlayer.resumeTime(state.progress[progressKey()],video.duration);if(t>0){try{video.currentTime=t}catch{}}};
  video.ontimeupdate=()=>{if(Math.abs(video.currentTime-last)>1){last=video.currentTime;save()}};
  video.onpause=save;video.onended=()=>{const k=progressKey();if(k){state.progress[k]=0;persist()}};
  video.onwaiting=()=>{if(video.hasAttribute('src')&&status)status.textContent='Buffering…'};
  video.onplaying=()=>{if(status)status.textContent=''};
  video.onerror=()=>{if(status&&video.hasAttribute('src'))status.textContent=VaultPlayer.errorMessage(video.error?.code)};
  $('#retry-video').onclick=()=>{if(!video.getAttribute('src')){if(status)status.textContent='Select a video first.';return}save();video.load();video.play().catch(()=>{if(status)status.textContent='Tap Play to start the video.'})};
  $('#full-video').onclick=async()=>{if(video.hidden||!video.getAttribute('src')){if(status)status.textContent='Select a video first.';return}try{if(typeof video.webkitEnterFullscreen==='function')video.webkitEnterFullscreen();else if(video.requestFullscreen)await video.requestFullscreen();else if(status)status.textContent='Use the video controls for fullscreen.'}catch{if(status)status.textContent='Use the video controls for fullscreen.'}};
 }
}
root.onclick=async ev=>{const b=ev.target.closest('button');if(!b||b.type==='submit'&&b.closest('form'))return;const d=b.dataset;if(d.detail){go('detail/'+d.detail);return}if(d.save){state.saved=state.saved.includes(d.save)?state.saved.filter(x=>x!==d.save):[...state.saved,d.save]}else if('clear'in d){state.history={};state.progress={}}else if(d.toggle){state.collections=state.collections.map(x=>x.id===d.toggle?{...x,enabled:!x.enabled}:x)}else if(d.remove){state.collections=state.collections.filter(x=>x.id!==d.remove)}else if(d.removeExt){state.extensions=state.extensions.filter(x=>x.id!==d.removeExt)}else if('seanime'in d){if(state.collections.some(c=>c.id==='seanime-demo')){state.collections=state.collections.filter(c=>c.id!=='seanime-demo')}else{b.disabled=true;try{const result=await VaultSeanime.collection('av-reviewed-hls',location.href);addCollection(result,'seanime-demo')}catch(err){const status=$('#seanime-status');if(status)status.textContent=err.message;b.disabled=false;return}}}else if('openAnimation'in d){if(state.collections.some(c=>c.id==='seanime-open-animation')){state.collections=state.collections.filter(c=>c.id!=='seanime-open-animation')}else{b.disabled=true;try{const result=await VaultSeanime.collection('av-reviewed-open-animation',location.href);addCollection(result,'seanime-open-animation')}catch(err){const status=$('#open-animation-status');if(status)status.textContent=err.message;b.disabled=false;return}}}else if('mangayomi'in d){if(state.collections.some(c=>c.id==='mangayomi-original')){state.collections=state.collections.filter(c=>c.id!=='mangayomi-original')}else{b.disabled=true;try{const result=await VaultMangayomi.collection('av-reviewed-orbital',new URL('./',location.href).href);addCollection(result,'mangayomi-original')}catch(err){const status=$('#mangayomi-status');if(status)status.textContent=err.message;b.disabled=false;return}}}else if('demo'in d){if(state.collections.some(c=>c.id==='addon-demo')){state.collections=state.collections.filter(c=>c.id!=='addon-demo')}else{b.disabled=true;try{const result=await VaultStreaming.addon(new URL('stremio/manifest.json',location.href).href);addCollection(result,'addon-demo')}catch(err){const s=$('#demo-status');if(s)s.textContent=err.message;b.disabled=false;return}}}else if('export'in d){const blob=new Blob([JSON.stringify({name:'AniVault collection',items:items().map(({title,description,season})=>({title,description,season}))},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download='anivault-collection.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);return}else return;persist();render()};
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});render();if('serviceWorker'in navigator&&isSecureContext&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});
})();
