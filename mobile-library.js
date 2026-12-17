// Built-in directory and adapters for public catalogues and earlier AniVault packages.
(function(root){
 'use strict';
 const S=root.VaultStreaming;
 const directory=[
  ['Early Japanese animation','5 short films · 1917–1931','./sources/early-anime.json','Connector'],
  ['Caminandes','2 Blender shorts · Wikimedia API','./sources/caminandes.json','Connector'],
  ['Anime! on TMS','Sonic X, Sherlock Hound and Monster Rancher · YouTube','./extensions/tms.json','Playlists'],
  ['Commons animation','Caminandes 3 · WebM','./extensions/commons.json','Extension'],
  ['MediaElement','Four sample videos · MP4 and WebM','https://github.com/mediaelement/mediaelement-files','GitHub'],
  ['Studio Ghibli films','Film details only · no video','https://ghibliapi.vercel.app/films','Catalogue'],
  ['Orbital','Original AniVault animation · MP4','./stremio/manifest.json','HTTP add-on']
 ];
 function legacy(raw,url){
  const def=raw?.format==='anivault-extension-v1'?raw.connector:raw;
  if(!def?.providerId||!def?.adapter||!Array.isArray(def.catalogue))return;
  const provider=root.AniEngine.validate(def);
  const items=root.AniEngine.resolve(provider).map(rec=>{
   const info={remoteId:rec.id,title:rec.title,season:rec.season,description:rec.description,playable:true};
   if(rec.kind==='playlist')return {...info,mode:'playlist',title:rec.title+' · '+rec.season.split(' · ')[0]};
   return {...info,mode:'direct',url:S.media(rec.url,url),description:rec.description+' © Blender · CC BY 3.0'};
  }).filter(x=>x.mode==='playlist'||x.url);
  if(!items.length)throw Error('No supported entries in this package.');
  return {kind:'AniVault extension',name:provider.displayName,items,url,notice:items[0].mode==='playlist'?'Official YouTube playlists. Playback depends on country and embedding permissions.':''};
 }
 function playlist(item,e){
  const rec=root.AniEngine.record(item.remoteId);
  if(rec?.providerId!=='tms-official'||!/^PL[\w-]{16,50}$/.test(rec.playlist))return '<p>Unavailable playlist.</p>';
  const playlist=rec.playlist;
  return '<iframe class="official-player" title="'+e(rec.title+' '+rec.season)+'" src="https://www.youtube.com/embed/videoseries?list='+playlist+'&amp;playsinline=1&amp;rel=0" referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'+
   '<p>Use the playlist menu to choose an episode. If embedding is unavailable, open the official playlist. Regional restrictions may apply.</p>'+
   '<a class="button" href="https://www.youtube.com/playlist?list='+playlist+'" target="_blank" rel="noopener">Open on YouTube ↗</a>';
 }
 function metadata(raw,url){
  const u=new URL(url);
  if(u.hostname!=='ghibliapi.vercel.app'&&u.hostname!=='api.jikan.moe')return;
  const ghibli=u.hostname==='ghibliapi.vercel.app';
  if(ghibli?!/^\/films(\/|$)/.test(u.pathname):!/^\/v4\/anime(?:\/\d+(?:\/full)?)?\/?$/.test(u.pathname))return;
  const rows=ghibli?raw:raw.data;
  const items=[];
  for(const x of (Array.isArray(rows)?rows:[rows]).slice(0,300)){
   if(!x||!S.allowed(x)||S.torrentMarker(x)||typeof x.title!=='string')continue;
   if(!ghibli&&!/^(?:G |PG |PG-13 )/.test(x.rating||''))continue;
   items.push({title:x.title.slice(0,180),season:String(x.release_date||x.year||'Film'),remoteId:String(x.id||x.mal_id),description:String(x.description||x.synopsis||'').slice(0,850),mode:'metadata',playable:false});
  }
  if(!items.length)throw Error('No suitable film records returned.');
  return {url,name:ghibli?'Studio Ghibli films':'Jikan anime',items,kind:'Catalogue only',notice:'This API supplies film information. No episode video was provided.'};
 }
 function commons(raw,url){
  const u=new URL(url);
  if(u.hostname!=='commons.wikimedia.org'||!raw?.query?.pages)return;
  const items=[];
  for(const row of Object.values(raw.query.pages).slice(0,100)){
   if(!S.allowed(row)||S.torrentMarker(row))continue;
   const file=row.imageinfo?.[0]||row.videoinfo?.[0];
   const src=S.media(file?.url,url);
   if(!src||new URL(src).hostname!=='upload.wikimedia.org'||!S.allowed(file)||S.torrentMarker(file))continue;
   items.push({title:String(row.title).replace(/^File:/,'').replace(/\.\w+$/,'').slice(0,180),remoteId:String(row.pageid||row.title),url:src,mode:'direct',playable:true,season:'Wikimedia Commons',description:'Source and attribution on Wikimedia Commons.',credit:row.title});
  }
  if(!items.length)throw Error('Commons returned no supported video file. Use an imageinfo query with iiprop=url.');
  return {url,name:'Commons video API',items,kind:'MediaWiki API'};
 }
 function fileQuery(url){
  const u=new URL(url);
  if(u.hostname!=='commons.wikimedia.org'||!u.pathname.startsWith('/wiki/File:'))return;
  const file=decodeURIComponent(u.pathname.slice(6));
  return 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url&origin=*&titles='+encodeURIComponent(file);
 }
 root.VaultLibrary={directory,legacy,metadata,commons,playlist,fileQuery};
})(globalThis);
