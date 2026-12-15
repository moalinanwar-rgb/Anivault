(function market(root){
 'use strict';
 const source='https://raw.githubusercontent.com/Bas1874/Seanime-Marketplace/main/Marketplace/Main.json';
 const maxBytes=4*1024*1024;
 function inspect(raw){
  if(!Array.isArray(raw)||raw.length>10000)throw Error('Expected a Seanime marketplace JSON array (up to 10,000 entries).');
  const counts={total:raw.length,online:0,torrent:0,plugin:0,manga:0,custom:0,unknown:0,invalid:0,installable:0};
  const languages={javascript:0,typescript:0,other:0};
  for(const item of raw){
   if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id.trim()||typeof item.type!=='string'){counts.invalid++;continue}
   switch(item.type){
    case 'anime-torrent-provider':counts.torrent++;break;
    case 'onlinestream-provider':counts.online++;{const lang=String(item.language??item.lang??'').toLowerCase();if(lang==='javascript'||lang==='typescript')languages[lang]++;else languages.other++}break;
    case 'plugin':counts.plugin++;break;
    case 'manga-provider':counts.manga++;break;
    case 'custom-source':counts.custom++;break;
    default:counts.unknown++;
   }
  }
  // Untrusted marketplace records are never converted into executable providers.
  return {counts,languages};
 }
 async function read(response){
   if(!response.ok)throw Error('Marketplace returned HTTP '+response.status+'.');
   const reader=response.body?.getReader();
   if(!reader)throw Error('This browser cannot read the marketplace response. Use JSON file import.');
   const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,body='';
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes)throw Error('Marketplace exceeds 4 MB.');body+=decoder.decode(value,{stream:true})}body+=decoder.decode();return inspect(JSON.parse(body))}
   finally{try{await reader.cancel()}catch{}reader.releaseLock()}
 }
 async function sync(){const c=new AbortController(),timer=setTimeout(()=>c.abort(),30000);try{return await read(await fetch(source,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:c.signal,redirect:'error'}))}finally{clearTimeout(timer)}}
 root.VaultMarketplace=Object.freeze({source,maxBytes,inspect,sync,read});
})(globalThis);
