(function connectUI(root){
 'use strict';
 const fields=[
  ['list','Title list','data.results'],['title','Title field','title'],['id','Title ID','id'],
  ['episodes','Episode URL','/episodes/{id}'],['episodeList','Episode list','data.episodes'],['episodeId','Episode ID','id'],
  ['streams','Stream URL','/watch/{episodeId}'],['streamList','Stream list','sources'],['video','Video field','file']
 ];
 const icons={
  link:'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  check:'m5 12 4 4 10-10'
 };
 const icon=k=>'<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
 const attr='autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false"';
 const uid=()=>crypto.randomUUID?.()??String(Date.now())+Math.random();
 function panel(e,queue){
  return '<div class="connect-page"><a href="#manage" class="text-link">‹ Manage</a>'+
   '<h1>Add a source</h1><p>Paste a link or connector JSON, or choose a source below.</p>'+
   '<section class="panel connect-panel"><form id="link-form">'+
   '<label for="source-link">Source link</label><div class="url-wrap">'+icon('link')+'<textarea required rows="1" id="source-link" maxlength="240000" '+attr+' placeholder="https://… or paste JSON"></textarea></div>'+
   '<button class="primary" id="connect-link" type="submit">Connect '+icon('arrow')+'</button>'+
   '<p class="hint">Use age-appropriate sources you have permission to watch. Links are saved on this device. Leave out passwords and private keys.</p>'+
   '<details id="api-settings"><summary>API settings <small>Optional</small></summary><p>For custom JSON APIs, fill in only the fields that differ. Use dot paths and same-site GET routes. {id} is the title ID and {episodeId} is the selected episode ID.</p><div class="map-fields">'+
   fields.map(([k,name,placeholder])=>'<label>'+name+'<input name="'+k+'" placeholder="'+placeholder+'" '+attr+' maxlength="2000"></label>').join('')+
   '</div><button id="reset-api" type="button">Clear settings</button></details></form>'+
   '<div id="connect-result" role="status" aria-live="polite"></div><div id="link-actions"></div></section>'+
   '<div class="row spread"><h2>Source directory</h2><a class="text-link" href="./sources/index.json" target="_blank" rel="noopener">View JSON ↗</a></div>'+
   '<div class="directory">'+VaultLibrary.directory.map(([name,note,url,kind],i)=>'<button type="button" data-source="'+i+'"><span><small>'+e(kind)+'</small><b>'+e(name)+'</b><span>'+e(note)+'</span></span>'+icon('arrow')+'</button>').join('')+'</div>'+
   '<div class="row spread"><h2>Try a sample link</h2><button type="button" class="text-link" id="sample-link">Use sample '+icon('arrow')+'</button></div>'+
   '<p>Open the bundled Orbital collection to test playback and browse an example add-on.</p>'+
   '<details class="help"><summary>Which links work?</summary><p>Direct MP4, M4V, MOV, WebM and HLS video, M3U playlists, JSON feeds and compatible Stremio or Nuvio add-ons. Format support depends on your browser.</p>'+
   '<p>Paste a public GitHub or GitLab repository, folder or file to find feeds. Other hosts can serve data through a raw link. A repo containing only software needs a running API. Scripts, APKs, torrents and P2P are blocked.</p></details>'+
   (queue.length?'<details class="help"><summary>Previously queued links ('+queue.length+')</summary>'+queue.map((url,i)=>'<div class="queue-row"><span>'+e(url)+'</span><button type="button" data-queued="'+i+'">Use</button><button type="button" data-remove-review="'+i+'">Remove</button></div>').join('')+'</details>':'')+
   '</div>';
 }
 function identity(x){
  if(x.remoteId)return [x.mode,x.mediaType,x.remoteId].join(':');
  if(x.url){const u=new URL(x.url);return u.origin+u.pathname+':'+x.title}
  return x.title+':'+x.season;
 }
 function install(state,result,persist){
  const old=state.collections.find(c=>result.collectionId?c.id===result.collectionId:c.link===result.url&&!!result.url);
  const existing=new Map();
  for(const row of old?.items||[]){
   const key=identity(row);
   if(!existing.has(key))existing.set(key,[]);
   existing.get(key).push(row.id);
  }
  const id=old?.id||result.collectionId||uid();
  const items=result.items.map(x=>{
   const savedId=existing.get(identity(x))?.shift();
   const entry={...x,id:savedId||id+':'+uid(),source:result.name};
   // The add-on manifest is stored once per collection.
   if(result.catalogSource)delete entry.manifest;
   return entry;
  });
  if(result.catalogSource&&old?.catalogSource?.base===result.catalogSource.base){
   const kept=new Set(items.map(x=>x.id));
   for(const item of old.items){
    if(items.length>=600)break;
    if(!kept.has(item.id)&&(state.saved?.includes(item.id)||state.history?.[item.id]))items.push({...item,source:result.name});
   }
  }
  const col={id,items,name:result.name,enabled:true,link:result.url,kind:result.kind,mapping:result.mapping,catalogSource:result.catalogSource};
  state.collections=[col,...state.collections.filter(c=>c.id!==id)];
  persist();
  return {col,updated:!!old};
 }
 function bind({state,queue,persist,storageError,escape:e,prefill,forget}){
  const $=s=>document.querySelector(s),form=$('#link-form'),input=$('#source-link'),submit=$('#connect-link'),status=$('#connect-result'),actions=$('#link-actions'),settings=$('#api-settings');
  let controller=null;
  function stop(){
   controller?.abort();controller=null;submit.disabled=false;
   status.replaceChildren();actions.replaceChildren();
  }
  function load(url='',mapping={}){
   stop();input.value=url;
   for(const [key] of fields)form.elements.namedItem(key).value=mapping?.[key]||'';
   settings.open=false;
  }
  function explain(message,error=false){
   status.className=error?'issue':'';
   status.textContent=message;
  }
  function back(parent){
   if(!parent)return;
   const btn=document.createElement('button');btn.type='button';btn.className='text-link';btn.textContent='‹ Back to '+parent.result.name;
   btn.onclick=()=>{load(parent.result.url,parent.result.mapping);show(parent.result,parent.parent,false)};
   actions.append(btn);
  }
  function directory(result,parent){
   const area=document.createElement('div'),links=result.links;
   area.className='link-list';
   area.innerHTML='<h3>Choose a link ('+links.length+')</h3>'+(links.length>6?'<input type="search" placeholder="Filter links" aria-label="Filter links">':'')+'<div class="source-list"></div>';
   const list=area.querySelector('.source-list');
   function draw(q=''){
    list.replaceChildren();
    for(const link of links.filter(link=>link.name.toLowerCase().includes(q.toLowerCase()))){
     const b=document.createElement('button');b.type='button';
     b.innerHTML='<span>'+e(link.name)+'<small>'+e(new URL(link.url).hostname)+'</small></span>'+icon('arrow');
     b.onclick=()=>{load(link.url,link.mapping);run(()=>VaultSources.connect(link.url,link.mapping,controller.signal),{result,parent})};
     list.append(b);
    }
    if(!list.childElementCount)list.textContent='No matching links.';
   }
   const filter=area.querySelector('input');
   if(filter)filter.oninput=()=>draw(filter.value);
   draw();actions.append(area);
  }
  function lookup(result,parent){
   const el=document.createElement('form');
   el.innerHTML='<label for="lookup-type">Media type</label><select id="lookup-type">'+result.lookup.types.map(t=>'<option value="'+t+'">'+(t==='series'?'Episode':'Movie')+'</option>').join('')+'</select>'+
    '<label for="lookup-id">Video ID supplied by the add-on</label><input id="lookup-id" required '+attr+' maxlength="240"><button type="submit" class="primary">Find video</button>';
   el.onsubmit=ev=>{
    ev.preventDefault();const type=$('#lookup-type').value,id=$('#lookup-id').value;
    run(()=>VaultSources.findStream(result.lookup,type,id),{result,parent});
   };
   actions.append(el);
  }
  function show(result,parent,save=true){
   actions.replaceChildren();
   const count=result.items.length,hasData=count||result.catalogSource;
   if(hasData&&save){
    const {col,updated}=install(state,result,persist);
    if(result.url)forget(result.url);
    const one=count===1&&col.items[0].playable?col.items[0]:null;
    status.innerHTML='<strong>'+icon('check')+e(updated?'Updated':'Added')+' · '+e(result.name)+'</strong><small>'+e(result.kind)+' · '+(count?count+(count===1?' title':' titles'):'Search in Browse')+'</small>';
    if(storageError())status.append(' Storage is full or unavailable. Changes may only last this session.');
    actions.innerHTML='<div class="row">'+(one?'<a class="button primary" href="#player/'+e(one.id)+'">'+(one.mode==='direct'?'Open video':'Choose video')+'</a>':'')+'<a href="#explore" class="button '+(one?'':'primary')+'">Browse</a><a class="text-link" href="#sources">My sources</a></div>';
    if(count>1&&count<=10){
     const list=document.createElement('div');list.className='imported-titles';
     for(const item of col.items.slice(0,10)){
      const a=document.createElement('a');a.className='text-link';a.href=(item.playable?'#player/':'#detail/')+item.id;
      a.textContent=item.title+' ›';list.append(a);
     }
     actions.append(list);
    }
   }else explain(result.name+(result.lookup?' · This add-on needs a movie or episode ID.':''));
   if(result.notice){const p=document.createElement('p');p.textContent=result.notice;actions.append(p)}
   if(result.lookup)lookup(result,parent);
   if(result.links?.length)directory(result,parent);
   back(parent);
  }
  async function run(request,parent){
   stop();
   const mine=controller=new AbortController();
   submit.disabled=true;explain('Checking source…');
   try{
    const result=await request();
    if(mine.signal.aborted||!form.isConnected)return;
    show(result,parent);
   }catch(err){
    if(!mine.signal.aborted&&form.isConnected){explain(err.message||'Source unavailable.',true);back(parent)}
   }finally{if(controller===mine)submit.disabled=false}
  }
  form.oninput=ev=>{
   stop();
   if(ev.target===input){
    for(const [key] of fields)form.elements.namedItem(key).value='';
    settings.open=false;
   }
  };
  form.onsubmit=ev=>{
   ev.preventDefault();
   const config=Object.fromEntries(new FormData(form));
   run(()=>VaultSources.connect(input.value,config,controller.signal));
  };
  input.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.shiftKey&&!input.value.trim().startsWith('{')){ev.preventDefault();form.requestSubmit()}};
  document.querySelectorAll('[data-source]').forEach(button=>button.onclick=()=>{
   const entry=VaultLibrary.directory[Number(button.dataset.source)];
   load(new URL(entry[2],location.href).href);
   form.requestSubmit();
   form.scrollIntoView({block:'start'});
  });
  $('#reset-api').onclick=()=>load(input.value);
  $('#sample-link').onclick=()=>{load(new URL('./samples/index.json',location.href).href);input.focus()};
  document.querySelectorAll('[data-queued]').forEach(b=>b.onclick=()=>{load(queue[Number(b.dataset.queued)]);input.focus()});
  if(prefill){load(prefill.link,prefill.mapping);if(prefill.refresh)form.requestSubmit()}
  return stop;
 }
 root.VaultConnect={panel,bind,install};
})(globalThis);
