/** Public media already returned by annonces.get. Never synthesize a model or image. */
export type VehicleClip = {url:string; kind:"video360"|"video"};
type PhotoRow={url:string;categorie?:string|null};
type VehicleMedia={videos360?:unknown;videosNormales?:unknown;photos?:unknown;photoCategories?:unknown;photoPrincipale?:unknown};
const videoExtension=/\.(?:mp4|m4v|webm|mov|ogv|ogg|mkv)(?:[?#]|$)/i;
// /api/upload returns non-image files as standard base64 data URLs and caps
// each file at 50 Mio. A video URL must not accept generic data or HTML.
export const MAX_UPLOADED_VIDEO_BYTES=50*1024*1024;
const MAX_VIDEO_BASE64_LENGTH=4*Math.ceil(MAX_UPLOADED_VIDEO_BYTES/3);
const uploadedVideoPrefix=/^data:(video\/(?:mp4|quicktime|webm|x-msvideo|avi|x-matroska|3gpp|3gpp2|x-m4v|m4v|ogg|mpeg));base64,/i;
const isVideoData=(url:string)=>/^data:video\//i.test(url.trim());
const base64Alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** A bounded, standard upload data URI. Decode only a short container header,
 * never the entire base64 file here. Native playback remains the final test. */
function isUploadedVideo(url:string):boolean{
 const prefix=uploadedVideoPrefix.exec(url);
 if(!prefix)return false;
 const length=url.length-prefix[0].length;
 if(!length||length>MAX_VIDEO_BASE64_LENGTH||length%4!==0)return false;
 const payload=url.slice(prefix[0].length);
 const padding=payload.endsWith("==")?2:payload.endsWith("=")?1:0;
 const decoded=length/4*3-padding;
 if(decoded<=0||decoded>MAX_UPLOADED_VIDEO_BYTES)return false;
 if(!/^[A-Za-z0-9+/]+={0,2}$(?![\s\S])/.test(payload))return false;
 // Canonical base64 padding, as emitted by Buffer.toString("base64").
 const last=base64Alphabet.indexOf(payload[length-padding-1]);
 if((padding===1&&last%4!==0)||(padding===2&&last%16!==0))return false;
 try{
  const header=atob(payload.slice(0,Math.min(24,length)));
  const mime=prefix[1].toLowerCase();
  if(mime==="video/webm"||mime==="video/x-matroska")return header.startsWith("\x1a\x45\xdf\xa3");
  if(mime==="video/ogg")return header.startsWith("OggS");
  if(mime==="video/x-msvideo"||mime==="video/avi")return header.startsWith("RIFF")&&header.slice(8,12)==="AVI ";
  if(mime==="video/mpeg")return header.startsWith("\x00\x00\x01\xba")||header.startsWith("\x00\x00\x01\xb3");
  // ISO BMFF/QuickTime: allow standard initial boxes, including older MOVs.
  return header.length>=8&&["ftyp","styp","moov","mdat","wide","free","skip","pnot","sidx","moof"].includes(header.slice(4,8));
 }catch{return false;}
}
const isVideoCandidate=(url:string)=>videoExtension.test(url)||isVideoData(url);
export function vehicleVideoKind(category:unknown):VehicleClip["kind"]|undefined{
 if(typeof category!=="string")return;
 if(/^video360(?:_\d+)?$/i.test(category))return "video360";
 if(/^video(?:_\d+)?$/i.test(category))return "video";
}
function clipUrl(value:unknown){
 if(typeof value!=="string")return;
 const url=value.trim();
 if(/^data:/i.test(url))return value===url&&isUploadedVideo(url)?url:undefined;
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
 for(const row of rawRows)if(vehicleVideoKind(row.categorie)==="video"||(!vehicleVideoKind(row.categorie)&&isVideoCandidate(row.url)))add(row.url,"video");
 for(const [category,values] of Object.entries(rawCategories))if(!vehicleVideoKind(category))for(const url of stringList(values))if(isVideoCandidate(url))add(url,"video");
 const isPhoto=(url:string)=>!clips.has(url.trim())&&!isVideoCandidate(url);
 const photoRows=rawRows.filter(r=>!vehicleVideoKind(r.categorie)&&isPhoto(r.url));
 const photoCategories=Object.fromEntries(Object.entries(rawCategories).filter(([category])=>!vehicleVideoKind(category)).map(([category,values])=>[category,stringList(values).filter(isPhoto)]));
 const photoPrincipale=typeof media.photoPrincipale==="string"&&isPhoto(media.photoPrincipale)?media.photoPrincipale:undefined;
 return {clips:[...clips.values()],photoRows,photoCategories,photoPrincipale};
}
