import {useState} from "react";
import {MapPin,Navigation,X} from "lucide-react";
import {useAuth} from "../lib/auth";
import {useCurrency} from "../lib/currency";
const KEY="mkapms_destination_hint_v1";
let dismissed=false;
function wasDismissed(){try{return dismissed||localStorage.getItem(KEY)==="1";}catch{return dismissed;}}
function remember(){dismissed=true;try{localStorage.setItem(KEY,"1");}catch{/* optional device preference */}}
/** Non-modal, dismissible first-entry invitation. No permission API or GPS
 * call here except from the user's own affirmative button handler. */
export function DestinationFirstVisit({onCountry,onPosition}:{onCountry:()=>void;onPosition:()=>void}){
 const {user,isSessionLoading}=useAuth();
 const {selectedCountry}=useCurrency();
 const [open,setOpen]=useState(()=>!wasDismissed());
 if(!open||isSessionLoading||selectedCountry||user?.country)return null;
 const close=()=>{remember();setOpen(false);};
 return <aside data-testid="destination-first-visit" className="relative my-2 rounded-xl border border-slate-200 bg-white p-3 pr-9 text-slate-800">
   <button type="button" className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-lg text-slate-600" aria-label="Plus tard, choisir ma destination" onClick={close}><X size={16}/></button>
   <h2 className="text-sm font-bold">Où souhaitez-vous rechercher ?</h2>
   <p className="mt-1 text-xs leading-5 text-slate-600">Choisissez le pays ou utilisez votre position approximative pour les offres proches. Facultatif, sans compte.</p>
   <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={()=>{close();onCountry();}} className="inline-flex min-h-11 items-center gap-1 rounded-lg border px-3 text-xs font-bold"><MapPin size={14}/>Choisir mon pays</button><button type="button" onClick={()=>{close();onPosition();}} className="inline-flex min-h-11 items-center gap-1 rounded-lg border px-3 text-xs font-bold"><Navigation size={14}/>Utiliser ma position</button></div>
 </aside>;
}
