(function metadata(root){
 'use strict';
 const release='https://github.com/cedya77/anime-offline-database/releases/download/latest/anime-offline-database.jsonl';
 const maxBytes=100*1024*1024;
 const norm=x=>typeof x==='string'?x.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase():'';
 const restricted=x=>!!(x.adult||x.isAdult||x.nsfw||x.explicit||[...(Array.isArray(x.tags)?x.tags:[]),x.rating,x.title].some(t=>typeof t==='string'&&/\b(hentai|pornograph\w*|explicit sex|adult only|rx|erotica)\b/i.test(t)));
 function ids(sources){
   const out={};
   for(const x of Array.isArray(sources)?sources:[]){
    if(typeof x!=='string')continue;
    const m=x.match(/^https:\/\/(?:www\.)?(anilist\.co|myanimelist\.net|anidb\.net)\/anime\/([0-9]+)\/?$/i);
    if(m){const k={'anilist.co':'AniList','myanimelist.net':'MyAnimeList','anidb.net':'AniDB'}[m[1].toLowerCase()];if(out[k]&&out[k]!==m[2])out[k]='';else if(!(k in out))out[k]=m[2]}
   }
   return Object.fromEntries(Object.entries(out).filter(([,v])=>v));
 }
 function entry(x){
   if(!x||typeof x!=='object'||Array.isArray(x)||typeof x.title!=='string'||!Array.isArray(x.sources)||restricted(x))return null;
   const type=typeof x.type==='string'&&/^[a-z _-]{1,30}$/i.test(x.type)?x.type:'';
   const status=typeof x.status==='string'&&/^[a-z _-]{1,30}$/i.test(x.status)?x.status:'';
   const episodes=Number.isInteger(x.episodes)&&x.episodes>=0&&x.episodes<=100000?x.episodes:null;
   return {type,status,episodes,ids:ids(x.sources)};
 }
 function matcher(items){
   const wanted=new Map(),found=new Map(),ambiguous=new Set();
   for(const x of items){if(!x||typeof x.id!=='string'||!norm(x.title)||restricted(x))continue;const k=norm(x.title);if(!wanted.has(k))wanted.set(k,[]);wanted.get(k).push(x.id)}
   let lines=0,entries=0;
   function consume(line){
     if(!line.trim())return;
     if(line.length>2e6)throw Error('Database record exceeds the supported size.');
     let raw;try{raw=JSON.parse(line)}catch{throw Error('Invalid JSONL at record '+(lines+1)+'. Use the uncompressed .jsonl release file.')}
     lines++;
     if(!raw||typeof raw.title!=='string'||!Array.isArray(raw.sources))return;
     entries++;
     const k=norm(raw.title);if(!wanted.has(k))return;
     if(ambiguous.has(k))return;
     if(found.has(k)){found.delete(k);ambiguous.add(k);return}
     found.set(k,entry(raw));
   }
   function finish(){
     if(!entries)throw Error('No anime records found in the JSONL file.');
     const matches=Object.create(null);
     for(const [k,v] of found)if(v)for(const id of wanted.get(k))matches[id]=v;
     return {matches,entries,ambiguous:ambiguous.size};
   }
   return {consume,finish,get entries(){return entries}};
 }
 async function read(stream,items,onProgress=()=>{}){
   if(!stream?.getReader)throw Error('This browser cannot read the database stream.');
   const parser=matcher(items),reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
   let pending='',bytes=0,nextProgress=2*1024*1024;
   try{
     while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes)throw Error('Database exceeds the 100 MB limit.');
      pending+=decoder.decode(value,{stream:true});
      let at=0,nl;while((nl=pending.indexOf('\n',at))!==-1){parser.consume(pending.slice(at,nl));at=nl+1}pending=pending.slice(at);
      if(pending.length>2e6)throw Error('Expected JSONL records separated by newlines.');
      if(bytes>=nextProgress){onProgress(bytes,parser.entries);nextProgress=bytes+2*1024*1024}
     }
     pending+=decoder.decode();if(pending.trim())parser.consume(pending);
     return parser.finish();
   }finally{try{await reader.cancel()}catch{}reader.releaseLock()}
 }
 async function download(items,onProgress){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),180000);
   try{const r=await fetch(release,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,cache:'no-store'});if(!r.ok)throw Error('Download failed (HTTP '+r.status+').');return await read(r.body,items,onProgress)}
   finally{clearTimeout(timer)}
 }
 root.VaultMetadata=Object.freeze({release,maxBytes,matcher,read,download});
})(globalThis);
