import { useState, type FormEvent } from "react";
import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { CountryField, Feedback } from "./Fields";

const field="mt-1 min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-slate-900";
const textField="mt-1 min-h-24 w-full min-w-0 rounded-xl border border-slate-300 p-3";
const button="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 py-2 text-center font-bold text-white disabled:opacity-50";
const sectors=[["automotive","Automobile"],["construction","Construction & bâtiment"],["transport","Transport"],["logistics","Logistique"],["industry","Industrie"],["sawmill","Scierie & maintenance industrielle"],["energy","Énergie"],["technology","Informatique & technologie"],["agriculture","Agriculture"],["retail","Commerce & distribution"],["other","Autre secteur"]] as const;
const jobs=[["mechanic","Mécanicien automobile"],["sawmill_mechanic","Mécanicien de scierie"],["industrial_technician","Technicien industriel"],["electrician","Électricien"],["plumber","Plombier"],["developer","Développeur / technicien IT"],["other","Autre professionnel"]] as const;
const categoryChoices=["Mécanique rapide","Mécanique générale","Mécanique lourde","Diagnostic","Carrosserie","Préparation VO","Maintenance industrielle","Autre prestation"];
type Mode="renfort"|"lot"|"devis";
type Kind="mission"|"emploi";
type Unit="hour"|"day";
type Lot={id:number;service:string;quantity:string;unitPrice:string};
const positive=(v:string)=>v.trim()!==""&&Number.isFinite(Number(v))&&Number(v)>0;
const clean=(v:string)=>v.trim()||undefined;
const split=(v:string)=>v.split(",").map(x=>x.trim()).filter(Boolean);
const asIso=(v:string)=>new Date(v).toISOString();
export function MissionForm(){
 const utils=trpc.useUtils();
 const [title,setTitle]=useState("");
 const [kind,setKind]=useState<Kind>("mission");
 const [mode,setMode]=useState<Mode>("renfort");
 const [sector,setSector]=useState("automotive");
 const [profession,setProfession]=useState("mechanic");
 const [country,setCountry]=useState("");
 const [city,setCity]=useState("");
 const [currency,setCurrency]=useState("");
 const [rateMin,setRateMin]=useState("");
 const [rateMax,setRateMax]=useState("");
 const [skills,setSkills]=useState("");
 const [description,setDescription]=useState("");
 const [headcount,setHeadcount]=useState("1");
 const [experience,setExperience]=useState("0");
 const [start,setStart]=useState("");
 const [end,setEnd]=useState("");
 const [remote,setRemote]=useState(false);
 const [unit,setUnit]=useState<Unit>("day");
 const [quantity,setQuantity]=useState("");
 const [categories,setCategories]=useState<string[]>([]);
 const [extra,setExtra]=useState("");
 const [conditions,setConditions]=useState("");
 const [lots,setLots]=useState<Lot[]>([{id:1,service:"",quantity:"",unitPrice:""}]);
 const [nextId,setNextId]=useState(2);
 const [detail,setDetail]=useState("");
 const [marque,setMarque]=useState("");
 const [modele,setModele]=useState("");
 const [year,setYear]=useState("");
 const [motorisation,setMotorisation]=useState("");
 const [info,setInfo]=useState("");
 const [error,setError]=useState<string|null>(null);
 const create=trpc.professionalMarketplace.missionCreate.useMutation({onSuccess:()=>utils.professionalMarketplace.missionMine.invalidate()});
 const editLot=(id:number,patch:Partial<Lot>)=>setLots(old=>old.map(row=>row.id===id?{...row,...patch}:row));
 const services=[...categories.filter(s=>s!=="Autre prestation"),...split(extra)];
 function save(event:FormEvent){
  event.preventDefault();setError(null);
  if(!start||!end||!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||Date.parse(end)<=Date.parse(start)){setError("Choisissez une date de début et une date de fin postérieure.");return}
  if((rateMin&&!positive(rateMin))||(rateMax&&!positive(rateMax))||(rateMin&&rateMax&&Number(rateMin)>Number(rateMax))){setError("Vérifiez la fourchette de prix.");return}
  if(kind==="mission"&&mode==="renfort"&&(!positive(quantity)||!services.length)){setError("Précisez la durée de renfort et au moins un service.");return}
  if(kind==="mission"&&mode==="lot"&&lots.some(l=>!l.service.trim()||!positive(l.quantity)||!Number.isInteger(Number(l.quantity))||(l.unitPrice&&!positive(l.unitPrice)))){setError("Chaque ligne doit avoir une prestation, une quantité entière positive et, si renseigné, un prix unitaire valide.");return}
  if(kind==="mission"&&mode==="devis"&&detail.trim().length<10){setError("Décrivez précisément le travail demandé.");return}
  const pricing=kind==="emploi"?undefined:mode==="renfort"?{mode:"renfort" as const,unit,quantity:Number(quantity),services,conditions:clean(conditions)}:mode==="lot"?{mode:"lot" as const,items:lots.map(l=>({service:l.service.trim(),quantity:Number(l.quantity),unitPrice:l.unitPrice?Number(l.unitPrice):undefined})),conditions:clean(conditions)}:{mode:"devis" as const,detail:detail.trim(),vehicle:marque||modele||motorisation||year||info?{marque:clean(marque),modele:clean(modele),motorisation:clean(motorisation),year:year?Number(year):undefined,informations:clean(info)}:undefined,conditions:clean(conditions)};
  create.mutate({title:title.trim(),missionType:kind,sectorCode:sector,professionCodes:[profession.trim()],description:description.trim(),countryCode:country,city:city.trim(),currency:currency?currency.toUpperCase():undefined,remoteAllowed:remote,slots:[{start:asIso(start),end:asIso(end)}],startDate:asIso(start),endDate:asIso(end),headcount:Number(headcount),experienceMinYears:Number(experience),requiredSkills:split(skills),rateMin:rateMin?Number(rateMin):undefined,rateMax:rateMax?Number(rateMax):undefined,rateUnit:kind==="emploi"?"month":mode==="renfort"?unit:"fixed",pricing});
 }
 return <form className="grid gap-4 sm:grid-cols-2" onSubmit={save}>
 <label className="text-sm font-semibold sm:col-span-2">Intitulé du besoin<input required minLength={4} maxLength={190} value={title} onChange={e=>setTitle(e.target.value)} className={field}/></label>
 <label className="text-sm font-semibold">Type<select value={kind} onChange={e=>{setKind(e.target.value as Kind);setRateMin("");setRateMax("")}} className={field}><option value="mission">Mission / prestation</option><option value="emploi">Emploi durable</option></select></label>
 <label className="text-sm font-semibold">Secteur<select value={sector} onChange={e=>setSector(e.target.value)} className={field}>{sectors.map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
 <label className="text-sm font-semibold">Métier recherché<input required minLength={2} maxLength={64} list="prestations-metiers" value={profession} onChange={e=>setProfession(e.target.value)} className={field}/><datalist id="prestations-metiers">{jobs.map(([code,label])=><option key={code} value={code}>{label}</option>)}</datalist></label>
 <CountryField value={country} onChange={setCountry}/>
 <label className="text-sm font-semibold">Ville / zone<input required minLength={2} maxLength={120} value={city} onChange={e=>setCity(e.target.value)} className={field}/></label>
 <label className="text-sm font-semibold">Devise (code ISO facultatif)<input value={currency} onChange={e=>setCurrency(e.target.value.toUpperCase())} pattern="[A-Z]{3}" maxLength={3} className={field} placeholder="Devise du pays si disponible"/></label>
 <label className="text-sm font-semibold">Début prévu (heure locale)<input type="datetime-local" required value={start} onChange={e=>setStart(e.target.value)} className={field}/></label>
 <label className="text-sm font-semibold">Fin prévue (heure locale)<input type="datetime-local" min={start||undefined} required value={end} onChange={e=>setEnd(e.target.value)} className={field}/></label>
 <label className="text-sm font-semibold">Nombre de professionnels nécessaires<input type="number" min="1" max="500" step="1" required value={headcount} onChange={e=>setHeadcount(e.target.value)} className={field}/></label>
 <label className="text-sm font-semibold">Expérience minimale (années)<input type="number" min="0" max="70" step="1" required value={experience} onChange={e=>setExperience(e.target.value)} className={field}/></label>
 <label className="flex items-center justify-center gap-2 rounded-xl border p-3 text-sm sm:col-span-2"><input type="checkbox" checked={remote} onChange={e=>setRemote(e.target.checked)}/> Intervention à distance possible</label>
 {kind==="mission"&&<fieldset className="min-w-0 space-y-3 rounded-2xl border border-slate-200 p-3 sm:col-span-2 sm:p-4"><legend className="px-2 text-center text-base font-black">Mode de prestation</legend><div className="grid gap-2 sm:grid-cols-3">{([["renfort","Renfort horaire ou journalier"],["lot","Contrat par volume ou lot"],["devis","Devis personnalisé"]] as const).map(([v,label])=><label key={v} className={"flex min-w-0 items-center gap-2 rounded-xl border p-3 text-sm font-bold "+(mode===v?"border-amber-500 bg-amber-50":"border-slate-200")}><input type="radio" name="pricing-mode" value={v} checked={mode===v} onChange={()=>{setMode(v);setRateMin("");setRateMax("")}}/>{label}</label>)}</div>
 {mode==="renfort"&&<div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Unité de durée<select className={field} value={unit} onChange={e=>setUnit(e.target.value as Unit)}><option value="day">Journée</option><option value="hour">Heure</option></select></label><label className="text-sm font-semibold">Nombre de {unit==="day"?"journées":"heures"}<input type="number" min="0.5" max="10000" step="0.5" required className={field} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><div className="sm:col-span-2"><p className="text-center text-sm font-semibold">Services concernés</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{categoryChoices.map(c=><label key={c} className="flex gap-2 rounded-lg border p-2 text-sm"><input type="checkbox" checked={categories.includes(c)} onChange={e=>setCategories(old=>e.target.checked?[...old,c]:old.filter(x=>x!==c))}/>{c}</label>)}</div><label className="mt-3 block text-sm font-semibold">Autres services (séparés par des virgules)<input className={field} value={extra} onChange={e=>setExtra(e.target.value)}/></label></div></div>}
 {mode==="lot"&&<><p className="text-center text-sm text-slate-600">Précisez chaque type d’intervention et la quantité prévue.</p>{lots.map((row,index)=><div className="grid min-w-0 gap-3 rounded-xl border p-3 sm:grid-cols-2" key={row.id}><label className="text-sm font-semibold sm:col-span-2">Prestation {index+1}<input required className={field} maxLength={190} value={row.service} onChange={e=>editLot(row.id,{service:e.target.value})}/></label><label className="text-sm font-semibold">Quantité<input type="number" min="1" max="10000" step="1" required className={field} value={row.quantity} onChange={e=>editLot(row.id,{quantity:e.target.value})}/></label><label className="text-sm font-semibold">Prix unitaire (facultatif)<input type="number" min="0.01" step="0.01" className={field} value={row.unitPrice} onChange={e=>editLot(row.id,{unitPrice:e.target.value})}/></label>{lots.length>1&&<button type="button" className="inline-flex items-center justify-center gap-2 text-sm font-bold text-red-700 sm:col-span-2" onClick={()=>setLots(old=>old.filter(l=>l.id!==row.id))}><Trash2 size={16}/>Retirer cette ligne</button>}</div>)}<button type="button" className={button+" w-full"} disabled={lots.length>=80} onClick={()=>{setLots(old=>[...old,{id:nextId,service:"",quantity:"",unitPrice:""}]);setNextId(n=>n+1)}}><Plus size={17}/>Ajouter une prestation au lot</button></>}
 {mode==="devis"&&<div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold sm:col-span-2">Travail demandé (détail exact)<textarea required minLength={10} maxLength={12000} value={detail} onChange={e=>setDetail(e.target.value)} className={textField}/></label><p className="text-center text-sm text-slate-600 sm:col-span-2">Informations du véhicule si la prestation le concerne.</p><label className="text-sm font-semibold">Marque<input className={field} value={marque} onChange={e=>setMarque(e.target.value)}/></label><label className="text-sm font-semibold">Modèle<input className={field} value={modele} onChange={e=>setModele(e.target.value)}/></label><label className="text-sm font-semibold">Année<input type="number" step="1" min="1886" max={new Date().getFullYear()+2} className={field} value={year} onChange={e=>setYear(e.target.value)}/></label><label className="text-sm font-semibold">Motorisation<input className={field} value={motorisation} onChange={e=>setMotorisation(e.target.value)}/></label><label className="text-sm font-semibold sm:col-span-2">Informations techniques complémentaires<textarea className={textField} value={info} onChange={e=>setInfo(e.target.value)}/></label></div>}
 <label className="block text-sm font-semibold">Conditions, limites de capacité, calendrier et moyens disponibles<textarea className={textField} maxLength={4000} value={conditions} onChange={e=>setConditions(e.target.value)} placeholder="Organisation, matériel, horaires, responsabilités et conditions convenues"/></label>
 </fieldset>}
 <label className="text-sm font-semibold">Montant proposé minimum ({kind==="emploi"?"mensuel":mode==="renfort"?(unit==="day"?"par jour":"par heure"):"total"}, facultatif)<input type="number" min="0.01" step="0.01" className={field} value={rateMin} onChange={e=>setRateMin(e.target.value)}/></label>
 <label className="text-sm font-semibold">Montant proposé maximum (facultatif)<input type="number" min="0.01" step="0.01" className={field} value={rateMax} onChange={e=>setRateMax(e.target.value)}/></label>
 <p className="text-center text-xs text-slate-500 sm:col-span-2">Les prix proposés restent à confirmer par les parties avant le début des travaux.</p>
 <label className="text-sm font-semibold sm:col-span-2">Compétences ou qualifications requises<input className={field} value={skills} onChange={e=>setSkills(e.target.value)}/></label>
 <label className="text-sm font-semibold sm:col-span-2">Description détaillée<textarea required minLength={20} maxLength={12000} className={textField} value={description} onChange={e=>setDescription(e.target.value)}/></label>
 <button type="submit" className={button+" sm:col-span-2"} disabled={create.isPending}>{create.isPending?"Enregistrement…":"Enregistrer en brouillon"}<ArrowRight size={17}/></button>
 <div className="sm:col-span-2">{error&&<Feedback error={{message:error}}/>}<Feedback error={create.error} success={create.isSuccess?"Brouillon enregistré : "+create.data.reference+". Vérifiez-le dans Mes missions.":undefined}/></div>
 </form>;
}
