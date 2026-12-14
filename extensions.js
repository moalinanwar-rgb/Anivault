'use strict';
window.AniExtensions=(function makeExtensionRegistry(E, entries){
 const records=new Map(entries.map(x=>[x.extensionId,Object.freeze({...x})]));
 function findLink(input){
  if(typeof input!=="string")throw Error("Enter an approved HTTPS extension link.");
  const value=input.trim();
  for(const p of records.values()){
   const official="https://moalinanwar-rgb.github.io/Anivault/"+p.path;
   const raw="https://raw.githubusercontent.com/moalinanwar-rgb/Anivault/main/"+p.path;
   if(value===official||value===raw)return p;
  }
  throw Error("This link is not an approved AniVault extension. Mangayomi scripts and repository indexes are not compatible.");
 }
 function validate(data,expected){
  if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).length!==3||data.format!=="anivault-extension-v1"||data.extensionId!==expected||!records.has(expected))throw Error("Invalid or incompatible extension package.");
  const manifest=E.validate(data.connector);
  if(manifest.providerId!==expected)throw Error("Extension provider mismatch.");
  return manifest;
 }
 return Object.freeze({entries:Object.freeze([...records.values()]),findLink,validate});
})(window.AniEngine,[
  {
    "extensionId": "tms-official",
    "name": "Anime! on TMS",
    "path": "extensions/tms.json"
  },
  {
    "extensionId": "commons-open",
    "name": "Wikimedia Commons",
    "path": "extensions/commons.json"
  }
]);
