(function formats(root){'use strict';
const str=(x,def='')=>typeof x==='string'?x.slice(0,300):def;
const arr=x=>Array.isArray(x)?x:[];
function inspect(raw,hint='auto'){
 if(!raw||typeof raw!=='object')throw Error('Expected a JSON object or array.');
 const list=Array.isArray(raw)?raw:arr(raw.extensions).length?raw.extensions:arr(raw.plugins).length?raw.plugins:arr(raw.providers).length?raw.providers:arr(raw.sources).length?raw.sources:[raw];
 let family='';
 if(!Array.isArray(raw)&&typeof raw.id==='string'&&Array.isArray(raw.types)&&Array.isArray(raw.resources))family='Stremio / Nuvio';
 else if(list.some(x=>x&&Number.isInteger(x.manifestVersion)&&typeof x.code==='string'&&typeof x.id==='string'))family='Hayase';
 else if(list.some(x=>x&&typeof x.pkg==='string'&&typeof x.apk==='string'))family='Animetail / Aniyomi';
 else if(!Array.isArray(raw)&&(Array.isArray(raw.plugins)||Array.isArray(raw.providers))&&hint==='nuvio')family='Nuvio plugin repository';
 else if(!Array.isArray(raw)&&typeof raw.language==='string'&&typeof raw.type==='string'&&typeof raw.id==='string')family='Seanime';
 else if(hint==='anymex'&&(Array.isArray(raw)||Array.isArray(raw.extensions)||Array.isArray(raw.sources)))family='AnymeX (generic index, unverified schema)';
 else if(hint==='nuvio'&&(Array.isArray(raw)||Array.isArray(raw.extensions)))family='Nuvio (generic index, unverified schema)';
 else if(Array.isArray(raw.extensions))family='Generic extension index';
 if(!family)throw Error('Unrecognised extension format. Select the app for generic index inspection, or import a catalogue in Sources.');
 const entries=list.slice(0,200).filter(x=>x&&typeof x==='object').map(x=>({name:str(x.name??x.title??x.pkg,'Unnamed entry'),version:str(x.version??x.versionName),type:str(x.type??x.lang??x.language),id:str(x.id??x.pkg)}));
 return {family,name:str(raw.name,family+' import'),entries,mode:'Metadata only'};
}
function catalogue(raw){let list=Array.isArray(raw)?raw:raw?.items??raw?.results??raw?.data?.results??raw?.metas;if(!Array.isArray(list))throw Error('Expected an array or an items/results/metas list.');return list.slice(0,500).filter(x=>x&&typeof(x.title??x.name)==='string'&&!x.adult&&!x.nsfw&&!x.isAdult&&!x.explicit).map(x=>({title:str(x.title??x.name),description:str(x.description??x.synopsis),season:str(x.season,'Collection')}));}
root.VaultFormats={inspect,catalogue};
})(globalThis);
