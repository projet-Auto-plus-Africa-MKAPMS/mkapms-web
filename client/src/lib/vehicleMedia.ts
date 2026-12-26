/** Public media already returned by annonces.get. Never synthesize a model or image. */
export type VehicleClip = {url:string; kind:"video360"|"video"};
type PhotoRow={url:string;categorie?:string|null};
type VehicleMedia={videos360?:unknown;videosNormales?:unknown;photos?:unknown;photoCategories?:unknown;photoPrincipale?:unknown};
const videoExtension=/\.(?:mp4|m4v|webm|mov|ogv|ogg|mkv)(?:[?#]|$)/i;
export function vehicleVideoKind(category:unknown):VehicleClip["kind"]|undefined{
 if(typeof category!=="string")return;
 if(/^video360(?:_\d+)?$/i.test(category))return "video360";
 if(/^video(?:_\d+)?$/i.test(category))return "video";
}
function clipUrl(value:unknown){
 if(typeof value!=="string")return;
 const url=value.trim();
 if(!url||/[\\\u0000-\u0020\u007f]/.test(url))return;
 if(url.startsWith("/")&&!url.startsWith("//"))return url;
 try{const parsed=new URL(url);if(["https:","http:"].includes(parsed.protocol)&&!parsed.username&&!parsed.password)return url;}catch{}
}
const stringList=(value:unknown):string[]=>Array.isArray(value)?value.filter((v):v is string=>typeof v==="string"&&!!v.trim()):[];
const record=(value:unknown):Record<string,unknown>=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
export function projectVehicleMedia(media:VehicleMedia){
 const rawRows:PhotoRow[]=Array.isArray(media.photos)?media.photos.flatMap(row=>{
  const r=record(row);return typeof r.url==="string"&&r.url.trim()?[{url:r.url,categorie:typeof r.categorie==="string"?r.categorie:null}]:[];
 }):[];
 const rawCategories=record(media.photoCategories);
 const clips=new Map<string,VehicleClip>();
 function add(value:unknown,kind:VehicleClip["kind"]){
  const url=clipUrl(value);if(!url)return;
  const previous=clips.get(url);
  if(!previous||kind==="video360")clips.set(url,{url,kind});
 }
 // Preserve each supplied ordering, prefer the seller's recorded 360 category.
 for(const url of stringList(media.videos360))add(url,"video360");
 for(const [category,values] of Object.entries(rawCategories))if(vehicleVideoKind(category)==="video360")for(const url of stringList(values))add(url,"video360");
 for(const row of rawRows)if(vehicleVideoKind(row.categorie)==="video360")add(row.url,"video360");
 for(const url of stringList(media.videosNormales))add(url,"video");
 for(const [category,values] of Object.entries(rawCategories))if(vehicleVideoKind(category)==="video")for(const url of stringList(values))add(url,"video");
 for(const row of rawRows)if(vehicleVideoKind(row.categorie)==="video"||(!vehicleVideoKind(row.categorie)&&videoExtension.test(row.url)))add(row.url,"video");
 for(const [category,values] of Object.entries(rawCategories))if(!vehicleVideoKind(category))for(const url of stringList(values))if(videoExtension.test(url))add(url,"video");
 const isPhoto=(url:string)=>!clips.has(url.trim())&&!videoExtension.test(url);
 const photoRows=rawRows.filter(r=>!vehicleVideoKind(r.categorie)&&isPhoto(r.url));
 const photoCategories=Object.fromEntries(Object.entries(rawCategories).filter(([category])=>!vehicleVideoKind(category)).map(([category,values])=>[category,stringList(values).filter(isPhoto)]));
 const photoPrincipale=typeof media.photoPrincipale==="string"&&isPhoto(media.photoPrincipale)?media.photoPrincipale:undefined;
 return {clips:[...clips.values()],photoRows,photoCategories,photoPrincipale};
}
