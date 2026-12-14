const CACHE='animevault-iphone-v22';
const SHELL=['./index.html','./manifest.webmanifest','./icons/apple-touch-icon.png','./icons/icon-192.png','./icons/icon-512.png','./connectors/tms.json','./connectors/commons.json','./engine.js?v=22','./app.js?v=22','./vault.css?v=22','./CONNECTORS.md','./extensions.js?v=22','./extensions/tms.json','./extensions/commons.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(p=>new Request(new URL(p,self.location.href),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('animevault-iphone-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin)return;
 if(r.mode==='navigate'){e.respondWith(fetch(r,{cache:'no-cache'}).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(new URL('./index.html',self.location.href)))||Response.error()}));return;}
 if(SHELL.some(p=>new URL(p,self.location.href).href===r.url)){e.respondWith(fetch(r,{cache:'no-cache'}).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(r))||Response.error()}));}
});