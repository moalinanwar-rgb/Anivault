'use strict';
const E=window.AniEngine,X=window.AniExtensions,$=id=>document.getElementById(id);
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{message('Device storage is unavailable.')}};
const node=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n};
const button=(t,fn,cls)=>{const n=node('button',t,cls);n.type='button';n.onclick=fn;return n};
const link=(t,href)=>{const n=node('a',t);n.href=href;n.target='_blank';n.rel='noopener noreferrer';return n};
const message=t=>$('message').textContent=t;
let settings=read('av2:collections',{});if(!settings||typeof settings!=='object'||Array.isArray(settings))settings={};const active=new Map(), states=new Map(), loading=new Set();
const savedData=read('av2:saved',read('av16:saved',[]));let saved=new Set((Array.isArray(savedData)?savedData:[]).filter(id=>E.record(id)));
let history=read('av2:history',{}), progress=read('av2:progress',read('av16:progress',{}));
if(!history||typeof history!=='object'||Array.isArray(history))history={};
if(!progress||typeof progress!=='object'||Array.isArray(progress))progress={};
let current=null, selected=null, currentPage='home', objectUrl=null, epoch=0;
const video=$('video');
function manifestFor(p){try{return E.validate(settings?.[p.providerId]?.manifest??E.defaults(p.providerId))}catch{return E.defaults(p.providerId)}}
function enabled(p){return settings?.[p.providerId]?.enabled??p.providerId==='tms-official'}
function persist(p,m,on,custom=settings[p.providerId]?.custom??false){settings[p.providerId]={manifest:m,enabled:on,custom};write('av2:collections',settings)}
function all(){return E.catalogue([...active.values()])}
function groups(items){const g=new Map();for(const x of items){if(!g.has(x.show))g.set(x.show,[]);g.get(x.show).push(x)}return [...g.values()]}
function showPage(id){if(!['home','browse','saved','sources','extensions','detail','player'].includes(id))return;if(currentPage==='player'&&id!=='player')stop();currentPage=id;document.querySelectorAll('main>section').forEach(n=>n.hidden=n.id!==id);document.querySelectorAll('[data-page]').forEach(n=>{if(n.dataset.page===id)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')});window.scrollTo(0,0)}
document.addEventListener('click',event=>{const n=event.target.closest('[data-page]');if(!n)return;event.preventDefault();showPage(n.dataset.page);if(n.dataset.page==='extensions')renderExtensions();});
function save(id){if(saved.has(id))saved.delete(id);else saved.add(id);write('av2:saved',[...saved]);render();if(currentPage==='detail'&&selected)detail(selected)}
function poster(x){const p=node('div',undefined,'poster '+x.show);p.append(node('span',x.title,'poster-title'),node('small',x.kind==='video'?'OPEN ANIMATION':'ANIME COLLECTION'));return p}
function card(items){const x=items[0],c=node('article',undefined,'card'),p=button('',()=>detail(x.show),'poster-button');p.setAttribute('aria-label','Open '+x.title);p.append(poster(x));c.append(p,node('h3',x.title),node('p',items.length+' '+(items.length===1?'collection':'collections')+' · '+(x.kind==='video'?'Open film':'English dub'),'muted'));const r=node('div',undefined,'row');r.append(button('Explore',()=>detail(x.show),'accent'),button(items.every(i=>saved.has(i.id))?'Saved ✓':'＋ Save show',()=>{const remove=items.every(i=>saved.has(i.id));for(const i of items){if(remove)saved.delete(i.id);else saved.add(i.id)}write('av2:saved',[...saved]);render()}));c.append(r);return c}
function renderGrid(id,items,empty){const root=$(id);root.replaceChildren();if(!items.length){root.append(node('p',empty,'empty'));return}for(const a of groups(items))root.append(card(a))}
function render(){
 const list=all(),q=$('query').value.trim().toLowerCase(),provider=$('providerFilter').value,order=$('sort').value;
 let filtered=list.filter(x=>(!provider||x.providerId===provider)&&(x.title+' '+x.description+' '+x.season).toLowerCase().includes(q));
 if(order==='az')filtered.sort((a,b)=>a.title.localeCompare(b.title));if(order==='za')filtered.sort((a,b)=>b.title.localeCompare(a.title));
 renderGrid('featured',list,'Enable a collection in Sources.');renderGrid('results',filtered,'No matching titles.');renderGrid('savedGrid',list.filter(x=>saved.has(x.id)),'No saved titles in enabled collections.');
 const recent=$('recent');recent.replaceChildren();const past=list.filter(x=>history[x.id]).sort((a,b)=>Number(history[b.id])-Number(history[a.id]));
 if(!past.length)recent.append(node('p','Your recently opened titles will appear here.','empty'));
 for(const x of past.slice(0,8)){const b=node('div',undefined,'history-item');b.append(node('strong',x.title),node('small',x.season+(x.kind==='video'&&Number(progress[x.id])>0?' · '+Math.floor(progress[x.id])+'s saved':'')),button('Open',()=>play(x),'accent'));recent.append(b)}
 $('stats').textContent=groups(list).length+' titles · '+list.length+' collections · '+active.size+' sources';
 renderSources();renderExtensions();
}
function detail(show){const items=all().filter(x=>x.show===show);if(!items.length){showPage('browse');return}selected=show;const x=items[0];$('detailTitle').textContent=x.title;$('description').textContent=x.description;$('detailArt').replaceChildren(poster(x));const root=$('seasons');root.replaceChildren();for(const a of items){const r=node('div',undefined,'episode');const info=node('div');info.append(node('strong',a.season),node('small',a.kind==='playlist'?'Official playlist · episode menu in player':'Open animation · native video'));r.append(info,button('Watch',()=>play(a),'accent'),button(saved.has(a.id)?'Saved ✓':'＋ Save',()=>save(a.id)));root.append(r)}showPage('detail')}
function remember(){if(current?.kind==='video'&&Number.isFinite(video.currentTime)){progress[current.id]=video.currentTime;write('av2:progress',progress)}}
function stop(){remember();current=null;video.pause();video.removeAttribute('src');video.load();$('embed').replaceChildren();$('embed').hidden=true;video.hidden=true;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}}
function play(x){if(!all().includes(x))return;stop();current=x;history[x.id]=Date.now();write('av2:history',history);$('playerTitle').textContent=x.title;$('playerSub').textContent=x.season;$('playerLinks').replaceChildren();$('speed').hidden=x.kind!=='video';$('playerEmpty').hidden=true;
 if(x.kind==='playlist'){const frame=node('iframe');frame.title=x.title+' '+x.season;frame.src='https://www.youtube.com/embed/videoseries?list='+encodeURIComponent(x.playlist)+'&playsinline=1&rel=0';frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';$('embed').hidden=false;$('embed').append(frame);$('playerLinks').append(node('p','Choose an episode, captions or quality using the official player controls. Availability may vary by region.','muted'),link('Open official playlist','https://www.youtube.com/playlist?list='+encodeURIComponent(x.playlist)))}
 else{video.hidden=false;video.src=x.url;video.onloadedmetadata=()=>{if(current===x&&Number(progress[x.id])>0&&Number(progress[x.id])<video.duration)video.currentTime=Number(progress[x.id])};$('playerLinks').append(link('Original source and licence',x.credit));video.play().catch(()=>{})}
 showPage('player');render();
}
video.addEventListener('pause',remember);let last=0;video.addEventListener('timeupdate',()=>{if(Date.now()-last>4000){last=Date.now();remember()}});video.addEventListener('error',()=>{if(current)message('Video could not load. Try the original source link.')});$('rate').onchange=()=>video.playbackRate=Number($('rate').value);
$('fullscreen').onclick=()=>{const stage=$('stage');if(document.fullscreenElement)document.exitFullscreen?.();else if(stage.requestFullscreen)stage.requestFullscreen().catch(()=>message('Use the player fullscreen control.'));else if(!video.hidden&&video.webkitEnterFullscreen)video.webkitEnterFullscreen();else message('Use the embedded player fullscreen control.')};
function renderSources(){const root=$('sourceCards');root.replaceChildren();for(const p of E.providers){const on=active.has(p.providerId),c=node('article',undefined,'source-card'),top=node('div',undefined,'row spread');top.append(node('h3',p.displayName),node('span',on?'Enabled':'Disabled',on?'pill on':'pill'));c.append(top,node('p',p.description,'muted'),node('p',states.get(p.providerId)||'Ready to load','small'));const r=node('div',undefined,'row');const toggle=button(on?'Disable':'Enable',()=>{if(on){active.delete(p.providerId);persist(p,manifestFor(p),false);if(current?.providerId===p.providerId){stop();showPage('browse')}states.set(p.providerId,'Disabled on this device');render()}else{activate(p,manifestFor(p));if(!settings[p.providerId]?.custom)refresh(p)}},on?'':'accent');toggle.disabled=loading.has(p.providerId);const reload=button('Reload JSON',()=>refresh(p));reload.disabled=loading.has(p.providerId);r.append(toggle,reload,link('View JSON','./'+p.file));c.append(r);root.append(c)}}
function activate(p,m,custom=settings[p.providerId]?.custom??false){const validated=E.validate(m);active.set(p.providerId,validated);persist(p,validated,true,custom);states.set(p.providerId,validated.catalogue.length+' approved entries');render()}
async function refresh(p){if(loading.has(p.providerId))return;loading.add(p.providerId);states.set(p.providerId,'Fetching connector…');renderSources();const initialSetting=settings[p.providerId];const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{const r=await fetch('./'+p.file,{credentials:'same-origin',redirect:'error',cache:'no-cache',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);const m=E.validate(await r.json());if(m.providerId!==p.providerId)throw Error('Provider mismatch');if(settings[p.providerId]!==initialSetting){states.set(p.providerId,'Newer collection selection retained');return}const on=active.has(p.providerId);persist(p,m,on,false);if(on)active.set(p.providerId,m);states.set(p.providerId,'JSON loaded · '+m.catalogue.length+' approved entries');
 if(on&&p.providerId==='commons-open'&&m.catalogue.includes('caminandes-3')){try{const u=new URL('https://commons.wikimedia.org/w/api.php');u.search=new URLSearchParams({action:'query',titles:'File:Caminandes 3 - Llamigos - Blender Animated Short.webm',prop:'imageinfo',iiprop:'mime',format:'json',formatversion:'2',origin:'*'});const a=await fetch(u,{credentials:'omit',redirect:'error',signal:controller.signal});if(!a.ok)throw Error('HTTP error');const d=await a.json();if(!d.query?.pages?.some(z=>z.imageinfo?.[0]?.mime==='video/webm'))throw Error('Unexpected metadata');states.set(p.providerId,'JSON loaded · Commons API responded')}catch{states.set(p.providerId,'JSON loaded · Commons API unavailable; reviewed file retained')}}
 }catch{states.set(p.providerId,'Could not reload JSON · previous selection retained')}finally{clearTimeout(timer);loading.delete(p.providerId);render()}}
$('importForm').onsubmit=e=>{e.preventDefault();try{const raw=$('jsonText').value;if(raw.length>24000)throw Error('Connector is too large');const parsed=JSON.parse(raw),batch=Array.isArray(parsed)?parsed:[parsed];if(!batch.length||batch.length>E.providers.length)throw Error('Invalid collection size');const manifests=batch.map(E.validate);if(new Set(manifests.map(m=>m.providerId)).size!==manifests.length)throw Error('Duplicate provider');for(const m of manifests)activate(E.providers.find(p=>p.providerId===m.providerId),m,true);$('jsonText').value='';message('Imported '+manifests.length+' approved connector(s).')}catch(err){message('Import rejected: '+err.message)}};
$('jsonFile').onchange=async()=>{const f=$('jsonFile').files[0];if(!f)return;if(f.size>24000){message('Connector file is too large.');return}try{$('jsonText').value=await f.text();message('JSON ready for validation. Press Import.')}catch{message('Unable to read file.')}};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify([...active.values()],null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='anivault-collection.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('query').oninput=()=>{showPage('browse');render()};$('providerFilter').onchange=render;$('sort').onchange=render;$('clearHistory').onclick=()=>{history={};write('av2:history',history);render()};

const extSaved=read('av21:installedExtensions',[]);
const installed=new Set((Array.isArray(extSaved)?extSaved:[]).filter(id=>X.entries.some(p=>p.extensionId===id)));
let installing=false;
function persistExtensions(){write('av21:installedExtensions',[...installed])}
function extensionStatus(t){$('extensionStatus').textContent=t}
function renderExtensions(){
 const root=$('extensionCards');root.replaceChildren();
 for(const x of X.entries){
  const p=E.providers.find(p=>p.providerId===x.extensionId),has=installed.has(x.extensionId),on=active.has(x.extensionId);
  const card=node('article',undefined,'source-card'),head=node('div',undefined,'row spread');
  head.append(node('h3',x.name),node('span',has?(on?'Enabled':'Disabled'):'Not installed',has&&on?'pill on':'pill'));
  card.append(head,node('p',p.description,'muted'));
  const r=node('div',undefined,'row');
  if(!has){const b=button('Install',()=>installExtension(x),'accent');b.disabled=installing;r.append(b)}
  else{
   const toggle=button(on?'Disable':'Enable',()=>{if(on){active.delete(p.providerId);persist(p,manifestFor(p),false);if(current?.providerId===p.providerId){stop();showPage('extensions')}render()}else activate(p,manifestFor(p),true)});
   const remove=button('Remove',()=>{installed.delete(x.extensionId);persistExtensions();active.delete(p.providerId);delete settings[p.providerId];persist(p,E.defaults(p.providerId),false);if(current?.providerId===p.providerId){stop();showPage('extensions')}extensionStatus(x.name+' removed and source disabled.');render()});
   toggle.disabled=installing;remove.disabled=installing;r.append(toggle,remove)
  }
  r.append(link('Package JSON','./'+x.path),button('Copy link',async()=>{const url='https://moalinanwar-rgb.github.io/Anivault/'+x.path;try{await navigator.clipboard.writeText(url);extensionStatus('Package link copied.')}catch{$('extensionUrl').value=url;extensionStatus('Link placed in the input field.')}}));
  card.append(r);root.append(card)
 }
}
async function installExtension(x){
 if(installing)return;installing=true;$('extensionInstall').disabled=true;extensionStatus('Loading reviewed package…');renderExtensions();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const r=await fetch('./'+x.path,{credentials:'same-origin',redirect:'error',cache:'no-cache',signal:controller.signal});
  if(!r.ok)throw Error('HTTP '+r.status);
  const manifest=X.validate(await r.json(),x.extensionId),p=E.providers.find(p=>p.providerId===x.extensionId);
  installed.add(x.extensionId);persistExtensions();activate(p,manifest,true);
  $('extensionUrl').value='';extensionStatus(x.name+' installed · '+manifest.catalogue.length+' approved entries. Open Explore to watch.');
 }catch(e){extensionStatus('Install failed: '+e.message)}
 finally{clearTimeout(timer);installing=false;$('extensionInstall').disabled=false;renderExtensions()}
}
$('extensionForm').onsubmit=e=>{e.preventDefault();try{installExtension(X.findLink($('extensionUrl').value))}catch(err){extensionStatus(err.message)}};

for(const p of E.providers){const opt=node('option',p.displayName);opt.value=p.providerId;$('providerFilter').append(opt);if(enabled(p))active.set(p.providerId,manifestFor(p))}
render();for(const p of E.providers)if(active.has(p.providerId)&&!settings[p.providerId]?.custom)refresh(p);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
