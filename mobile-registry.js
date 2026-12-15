(function registry(root){
 'use strict';
 function normalize(input){
  const u=typeof input==='string'?input.trim():'';
  if(u.length>1500||!/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\/[a-z0-9._~/%-]+$/i.test(u)||/%(?![0-9a-f]{2})/i.test(u)||/[\r\n]/.test(u))throw Error('Enter a complete HTTPS URL without credentials, query parameters or fragments.');
  return u;
 }
 function approved(base){return [{url:base+'providers/mangayomi/orbital.json',id:'av-reviewed-orbital',collection:'mangayomi-original',name:'AniVault original animation'}]}
 function inspect(input,base){const url=normalize(input),known=approved(base).find(x=>x.url===url);return known?{status:'approved',...known}:{status:'pending',url}}
 root.VaultProviderRegistry=Object.freeze({normalize,approved,inspect});
})(globalThis);
