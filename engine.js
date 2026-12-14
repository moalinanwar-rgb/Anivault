'use strict';
window.AniEngine=(function makeEngine(entries,providers){
 const records=new Map(entries.map(x=>[x.id,Object.freeze({...x})]));
 const sources=new Map(providers.map(x=>[x.providerId,Object.freeze({...x})]));
 const allowed=new Set(["schemaVersion","providerId","displayName","adapter","catalogue"]);
 function validate(m){
  if(!m||typeof m!=="object"||Array.isArray(m)||Object.keys(m).some(k=>!allowed.has(k)))throw Error("Unsupported connector fields");
  const source=sources.get(m.providerId);
  if(m.schemaVersion!==1||!source||source.adapter!==m.adapter||m.displayName!==source.displayName||!Array.isArray(m.catalogue)||m.catalogue.length>records.size)throw Error("Unknown or incompatible connector");
  const ids=m.catalogue;
  if(new Set(ids).size!==ids.length||ids.some(id=>typeof id!=="string"||records.get(id)?.providerId!==source.providerId))throw Error("Unapproved or duplicate catalogue entry");
  return Object.freeze({schemaVersion:1,providerId:source.providerId,displayName:source.displayName,adapter:source.adapter,catalogue:Object.freeze([...ids])});
 }
 function defaults(id){const s=sources.get(id);if(!s)throw Error("Unknown provider");return validate({schemaVersion:1,providerId:id,displayName:s.displayName,adapter:s.adapter,catalogue:[...records.values()].filter(x=>x.providerId===id).map(x=>x.id)});}
 function resolve(m){return validate(m).catalogue.map(id=>records.get(id));}
 function catalogue(manifests){return manifests.flatMap(resolve);}
 return Object.freeze({validate,defaults,resolve,catalogue,providers:Object.freeze([...sources.values()]),record:id=>records.get(id)});
})([
  {
    "id": "tms-monster-1",
    "title": "Monster Rancher",
    "season": "Season 1 · English dub",
    "playlist": "PLj2Ugc-vxcWFBzvU-nuA19309XyDM8GdF",
    "providerId": "tms-official",
    "kind": "playlist",
    "show": "monster",
    "description": "Genki enters a world of monsters and joins a group of companions on an adventure."
  },
  {
    "id": "tms-monster-2",
    "title": "Monster Rancher",
    "season": "Season 2 · English dub",
    "playlist": "PLj2Ugc-vxcWGoNKi6GSSrbcPKnQ6Ecwms",
    "providerId": "tms-official",
    "kind": "playlist",
    "show": "monster",
    "description": "Genki enters a world of monsters and joins a group of companions on an adventure."
  },
  {
    "id": "tms-monster-3",
    "title": "Monster Rancher",
    "season": "Season 3 · English dub",
    "playlist": "PLj2Ugc-vxcWGuUFo22NYfhSGjBB57ffzA",
    "providerId": "tms-official",
    "kind": "playlist",
    "show": "monster",
    "description": "Genki enters a world of monsters and joins a group of companions on an adventure."
  },
  {
    "id": "tms-sonic-1",
    "title": "Sonic X",
    "season": "Season 1 · English dub",
    "playlist": "PLj2Ugc-vxcWEQlpeFnutiOvQ7B1KNuzLU",
    "thumb": "9CGih4gMRlk",
    "providerId": "tms-official",
    "kind": "playlist",
    "show": "sonic",
    "description": "Sonic and his friends find themselves in a new world, where adventures await."
  },
  {
    "id": "tms-sonic-2",
    "title": "Sonic X",
    "season": "Season 2 · English dub",
    "playlist": "PLj2Ugc-vxcWGJbICmPjp8DADICabaURqC",
    "thumb": "9CGih4gMRlk",
    "providerId": "tms-official",
    "kind": "playlist",
    "show": "sonic",
    "description": "Sonic and his friends find themselves in a new world, where adventures await."
  },
  {
    "id": "tms-sonic-3",
    "title": "Sonic X",
    "season": "Season 3 · English dub",
    "playlist": "PLj2Ugc-vxcWGeCxC1zubwBBaUMLYSUJ7j",
    "thumb": "9CGih4gMRlk",
    "providerId": "tms-official",
    "kind": "playlist",
    "show": "sonic",
    "description": "Sonic and his friends find themselves in a new world, where adventures await."
  },
  {
    "id": "tms-hound-1",
    "title": "Sherlock Hound",
    "season": "Series playlist · English dub",
    "playlist": "PLj2Ugc-vxcWHS09WPvSgcqZGSZ5-9z1Qy",
    "thumb": "hRQSoaSZWpQ",
    "providerId": "tms-official",
    "kind": "playlist",
    "show": "hound",
    "description": "An animated detective adventure following Sherlock Hound and his companions."
  },
  {
    "id": "caminandes-3",
    "title": "Caminandes: Llamigos",
    "show": "caminandes",
    "season": "Animated short · 2016",
    "providerId": "commons-open",
    "kind": "video",
    "description": "A short animated comedy from the Blender Institute.",
    "url": "https://upload.wikimedia.org/wikipedia/commons/a/ab/Caminandes_3_-_Llamigos_-_Blender_Animated_Short.webm",
    "credit": "https://commons.wikimedia.org/wiki/File:Caminandes_3_-_Llamigos_-_Blender_Animated_Short.webm"
  }
],[
  {
    "providerId": "tms-official",
    "displayName": "Anime! on TMS",
    "adapter": "reviewed-youtube-playlists",
    "file": "connectors/tms.json",
    "description": "Official distributor playlists · English dub"
  },
  {
    "providerId": "commons-open",
    "displayName": "Wikimedia Commons",
    "adapter": "reviewed-commons-video",
    "file": "connectors/commons.json",
    "description": "Openly licensed Blender animation"
  }
]);
