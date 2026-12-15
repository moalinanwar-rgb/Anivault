(function localMedia(root){
 'use strict';
 const key='av42:local-progress';
 function supported(f){return !!f&&Number.isFinite(f.size)&&f.size>0&&typeof f.name==='string'&&(/\.(mp4|m4v|mov)$/i.test(f.name))&&(!f.type||/^video\/(mp4|quicktime|x-m4v|m4v)$/i.test(f.type)||f.type==='application/octet-stream')}
 function identity(f){return JSON.stringify([f.name,f.size,f.lastModified||0])}
 function duration(t){if(!Number.isFinite(t)||t<0)return '—';const s=Math.floor(t);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
 function loadProgress(storage){try{const p=JSON.parse(storage.getItem(key)||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{}}catch{return {}}}
 function remember(storage,id,time){try{const p=loadProgress(storage);delete p[id];p[id]=time;const entries=Object.entries(p).slice(-100);storage.setItem(key,JSON.stringify(Object.fromEntries(entries)));return true}catch{return false}}
 function bind(panel,env=root){
  const $=s=>panel.querySelector(s),input=$('#local-file'),video=$('#local-video'),status=$('#local-status'),info=$('#local-info'),clear=$('#local-clear');
  let url=null,id=null,last=0,closed=false;
  let storage;try{storage=env.localStorage}catch{}
  const save=()=>{if(id&&video.readyState>=1&&Number.isFinite(video.currentTime)&&video.currentTime>=0)remember(storage,id,video.ended?0:video.currentTime)};
  function release(){save();id=null;last=0;video.pause();video.removeAttribute('src');video.load();if(url){env.URL.revokeObjectURL(url);url=null}video.hidden=true;info.textContent='';clear.disabled=true}
  function select(file){
   release();status.textContent='';
   if(!file)return;
   if(!supported(file)){status.textContent='Select a non-empty MP4, M4V or MOV video. Other formats may not play in Safari.';return}
   try{url=env.URL.createObjectURL(file);id=identity(file);info.textContent=file.name+' · '+(file.size/1000000).toFixed(1)+' MB';video.hidden=false;clear.disabled=false;video.src=url;video.load();status.textContent='Loading local video…'}catch{release();status.textContent='Unable to open this file. Make sure it is downloaded to your iPhone.'}
  }
  input.onchange=()=>{const file=input.files?.[0];if(file)select(file)};
  clear.onclick=()=>{release();input.value='';status.textContent='Video closed.'};
  video.onloadedmetadata=()=>{if(!id||closed)return;const saved=loadProgress(storage)[id];if(Number.isFinite(saved)&&saved>0&&saved<video.duration-0.5)try{video.currentTime=saved}catch{};info.textContent=input.files?.[0]?.name+' · '+video.videoWidth+' × '+video.videoHeight+' · '+duration(video.duration);status.textContent='Ready. Tap Play.'};
  video.ontimeupdate=()=>{if(Math.abs(video.currentTime-last)>=3){last=video.currentTime;save()}};
  video.onpause=save;video.onended=()=>{if(id)remember(storage,id,0)};
  video.onplaying=()=>{status.textContent=''};
  video.onerror=()=>{if(id&&!closed)status.textContent='Safari could not play this file. Its video or audio codec may be unsupported, or the download incomplete.'};
  const onHide=()=>save();env.addEventListener('pagehide',onHide);
  return ()=>{closed=true;release();env.removeEventListener('pagehide',onHide)};
 }
 root.VaultLocalMedia=Object.freeze({supported,identity,duration,loadProgress,remember,bind});
})(globalThis);
