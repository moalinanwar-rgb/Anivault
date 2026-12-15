(function reviewed(root){
 'use strict';
 // The registry contains reviewed, bundled modules only. It never fetches code.
 class FilmProvider {
  constructor(film,base){this.film=film;this.base=base}
  async getPopular(page=1){const f=this.film;return {list:page===1?[{name:f.title,link:f.id}]:[],hasNextPage:false}}
  async search(query,page=1){return this.film.title.toLowerCase().includes(String(query).trim().toLowerCase())?this.getPopular(page):{list:[],hasNextPage:false}}
  async getDetail(link){const f=this.film;if(link!==f.id)throw Error('Unknown title.');return {title:f.title,description:f.description,episodes:[{name:f.episodeTitle,url:f.id+'-1'}]}}
  async getVideoList(link){const f=this.film;if(link!==f.id+'-1')throw Error('Unknown episode.');return [{url:f.media||this.base+'orbital.mp4',quality:f.quality}]}
 }
 const entries=Object.freeze([
  Object.freeze({id:'av-reviewed-orbital',collection:'mangayomi-original',name:'AniVault original animation',descriptor:'providers/mangayomi/orbital.json',film:Object.freeze({id:'orbital',title:'Orbital — Mangayomi edition',description:'AniVault original animation.',episodeTitle:'Episode 1',quality:'Original MP4'})}),
  Object.freeze({id:'av-reviewed-bbb',collection:'mangayomi-bbb',name:'Big Buck Bunny — open animation',descriptor:'providers/mangayomi/big-buck-bunny.json',film:Object.freeze({id:'big-buck-bunny',title:'Big Buck Bunny',description:'© 2008 Blender Foundation / www.bigbuckbunny.org. CC BY 3.0. MP4 conversion hosted by Adafruit.',episodeTitle:'Full short film',quality:'320p MP4',media:'https://adafruit-download.s3.amazonaws.com/bigbuckbunny320p.mp4'})})
 ]);
 function normalize(input){
  const u=typeof input==='string'?input.trim():'';
  if(u.length>1500||!/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\/[a-z0-9._~/%-]+$/i.test(u)||/%(?![0-9a-f]{2})/i.test(u)||/[\r\n]/.test(u))throw Error('Enter a complete HTTPS URL without credentials, query parameters or fragments.');
  return u;
 }
 function approved(base){return entries.map(x=>({url:base+x.descriptor,id:x.id,collection:x.collection,name:x.name}))}
 function inspect(input,base){const url=normalize(input),known=approved(base).find(x=>x.url===url);return known?{status:'approved',...known}:{status:'pending',url}}
 function create(id,base){const e=entries.find(x=>x.id===id);if(!e)throw Error('Provider is not in the reviewed Mangayomi registry.');return new FilmProvider(e.film,base)}
 function describe(id){const e=entries.find(x=>x.id===id);if(!e)throw Error('Unknown provider.');return {name:e.name,description:e.film.description}}
 root.VaultProviderRegistry=Object.freeze({normalize,approved,inspect,create,describe});
})(globalThis);
