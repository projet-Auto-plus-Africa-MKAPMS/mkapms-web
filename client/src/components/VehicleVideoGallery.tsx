import {useState,useId} from "react";
import {Film, RotateCw, Play, X} from "lucide-react";
import type {VehicleClip} from "../lib/vehicleMedia";

/** Explicit, native playback of videos supplied with this listing; no autoplay. */
export default function VehicleVideoGallery({clips}:{clips:VehicleClip[]}){
 const [selected,setSelected]=useState<string|null>(null);
 const [failed,setFailed]=useState(false),[revision,setRevision]=useState(0);
 const playerId=useId(),titleId=useId();
 const current=clips.find(c=>c.url===selected);
 function choose(url:string){setSelected(url);setFailed(false);setRevision(n=>n+1);}
 if(!clips.length)return null;
 let round=0,normal=0;
 const options=clips.map(clip=>({...clip,label:clip.kind==="video360"?`Vidéo 360° · ${++round}`:`Vidéo · ${++normal}`}));
 const label=options.find(c=>c.url===selected)?.label;
 return <section aria-labelledby={titleId} className="min-w-0 overflow-hidden rounded-xl border border-slate-300 bg-gradient-to-br from-white to-slate-100 p-3" data-testid="vehicle-video-gallery">
  <h2 id={titleId} className="flex items-center gap-2 text-sm font-bold text-slate-900"><Film size={18} className="text-amber-700"/> Vidéos du véhicule</h2>
  <p className="mt-1 text-xs leading-relaxed text-slate-600">{round>0?"Les vidéos 360° présentent une visite filmée du véhicule, et non un modèle 3D interactif. ":""}Médias fournis avec l’annonce.</p>
  <div className="mt-2 flex gap-2 overflow-x-auto py-1" role="group" aria-label="Choisir une vidéo">
   {options.map(clip=><button type="button" key={clip.url} aria-pressed={selected===clip.url} aria-controls={playerId} onClick={()=>choose(clip.url)} className={"inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold "+(selected===clip.url?"border-[#163d61] bg-[#163d61] text-white":"border-slate-300 bg-white text-slate-700")}>{clip.kind==="video360"?<RotateCw size={15}/>:<Play size={15}/>} {clip.label}</button>)}
  </div>
  <div id={playerId}>
   {current&&<div className="mt-2">
    <div className="mb-1 flex items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-700">{label}</p><button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-slate-700" onClick={()=>{setSelected(null);setFailed(false);}}><X size={15}/> Fermer la vidéo</button></div>
    {!failed?<video key={current.url+":"+revision} aria-label={label} src={current.url} controls playsInline preload="none" onError={()=>setFailed(true)} className="aspect-video max-h-[60dvh] w-full rounded-lg bg-black object-contain"/>:<div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Vidéo indisponible ou format non pris en charge. <button type="button" className="min-h-11 underline font-bold" onClick={()=>choose(current.url)}>Réessayer</button></div>}
   </div>}
  </div>
 </section>;
}
