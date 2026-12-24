import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, CalendarClock, ShieldCheck } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { trpc } from "../../lib/trpc";
import { useCurrency } from "../../lib/currency";

const CHECK_TYPES=["Contrôle périodique","Contrôle avant vente","Contre-visite","Pré-contrôle atelier","Autre demande"];
const VEHICLE_TYPES=["Voiture","Utilitaire","Moto / scooter","Camion / poids lourd","Camping-car","Autre"];
const field="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-3 bg-white text-sm";

/** Un dossier CT via le moteur de devis existant, non une réservation auprès d'un garage non vérifié. */
export default function ControleTechniqueRendezVous(){
 const {user}=useAuth();
 const {country}=useCurrency();
 const pays=trpc.proPortal.countries.useQuery();
 const [chosenCountry,setChosenCountry]=useState(country??"");
 const [ville,setVille]=useState("");
 const [kind,setKind]=useState(CHECK_TYPES[0]);
 const [vehicleType,setVehicleType]=useState(VEHICLE_TYPES[0]);
 const [vehicle,setVehicle]=useState("");
 const [plate,setPlate]=useState("");
 const [date,setDate]=useState("");
 const [time,setTime]=useState("");
 const [details,setDetails]=useState("");
 const [reference,setReference]=useState("");
 const [error,setError]=useState("");
 const demande=trpc.devis.create.useMutation({onSuccess:r=>{setReference("DEV-"+r.id);setError("");},onError:e=>setError(e.message)});
 const validCountry=!!pays.data?.some(p=>p.code===chosenCountry);
 const minDate=new Date().toLocaleDateString("sv-SE");
 function submit(e:React.FormEvent){
  e.preventDefault();
  if(!user||!validCountry||!ville.trim()||!vehicle.trim()||!date||date<minDate||demande.isPending)return;
  demande.mutate({contactNom:user.name,contactEmail:user.email,contactTelephone:user.phone??undefined,
   typeIntervention:kind==="Pré-contrôle atelier"?"Pré-contrôle technique":"Contrôle technique — "+kind,
   description:["Demande à étudier, sans centre ni créneau confirmé.",`Catégorie : ${vehicleType}. Véhicule : ${vehicle.trim()}.`,`Créneau souhaité : ${date}${time?" à "+time:""}.`,details.trim()].filter(Boolean).join(" "),
   immatriculation:plate.trim()||undefined,ville:ville.trim(),pays:chosenCountry});
 }
 return <div className="min-h-screen bg-[#F5F3EF] pb-24">
  <header className="bg-[#143A2C] px-4 py-8 text-white"><div className="max-w-3xl mx-auto"><Link to="/garage/controle-technique" className="inline-flex items-center gap-1 text-sm text-white/85"><ChevronLeft size={16}/> Contrôle technique</Link><h1 className="mt-4 text-2xl md:text-4xl font-black text-center">Demande de contrôle technique</h1><p className="mt-3 mx-auto max-w-xl text-center text-sm text-white/90">Indiquez le type de contrôle, le véhicule, le lieu et la date souhaitée. Un centre habilité devra confirmer le passage.</p></div></header>
  <div className="max-w-3xl mx-auto px-4 pt-5">
  {reference?<section className="rounded-2xl bg-white border border-green-200 p-5"><ShieldCheck size={24} className="text-green-700"/><h2 className="mt-3 text-xl font-black">Demande enregistrée</h2><p className="mt-2 text-sm">Référence {reference}. Le lieu, la date et le prix du contrôle restent à confirmer. Ce dossier n'est pas un rendez-vous confirmé.</p><Link to="/garage/controle-technique" className="mt-4 block rounded-xl bg-[#177044] p-3 text-center font-bold text-white">Retrouver mes demandes</Link></section>:
  <form onSubmit={submit} className="rounded-2xl bg-white border border-slate-200 p-4 md:p-6 space-y-4">
   <p className="rounded-xl bg-green-50 p-3 text-sm text-green-900"><CalendarClock size={17} className="inline mr-1"/> Aucun prix, centre ni disponibilité n’est inventé. Pour un contrôle officiel, vérifiez l’habilitation du centre avant tout rendez-vous.</p>
   <div><label htmlFor="ct-kind" className="font-bold text-sm">Motif de la demande</label><select id="ct-kind" className={field} value={kind} onChange={e=>setKind(e.target.value)}>{CHECK_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
   <div><label htmlFor="ct-category" className="font-bold text-sm">Catégorie du véhicule</label><select id="ct-category" className={field} value={vehicleType} onChange={e=>setVehicleType(e.target.value)}>{VEHICLE_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
   <div><label htmlFor="ct-vehicle" className="font-bold text-sm">Marque et modèle</label><input id="ct-vehicle" required maxLength={120} className={field} value={vehicle} onChange={e=>setVehicle(e.target.value)} placeholder="Marque, modèle, énergie si connue"/></div>
   <div><label htmlFor="ct-plate" className="font-bold text-sm">Immatriculation (facultative)</label><input id="ct-plate" maxLength={30} className={field} value={plate} onChange={e=>setPlate(e.target.value)} placeholder="Plaque du véhicule"/></div>
   <div className="grid sm:grid-cols-2 gap-3"><div><label htmlFor="ct-country" className="font-bold text-sm">Pays de la demande</label><select id="ct-country" required value={validCountry?chosenCountry:""} onChange={e=>setChosenCountry(e.target.value)} className={field}><option value="">Choisir un pays</option>{(pays.data??[]).map(p=><option key={p.code} value={p.code}>{p.name}</option>)}</select></div><div><label htmlFor="ct-city" className="font-bold text-sm">Ville ou secteur</label><input id="ct-city" required maxLength={100} value={ville} onChange={e=>setVille(e.target.value)} placeholder="Ville du centre recherché" className={field}/></div></div>
   {pays.isError&&<p role="alert" className="text-sm text-red-700">La liste des pays ouverts est indisponible. Réessayez plus tard.</p>}
   <div className="grid sm:grid-cols-2 gap-3"><div><label htmlFor="ct-date" className="font-bold text-sm">Date souhaitée</label><input id="ct-date" type="date" min={minDate} required value={date} onChange={e=>setDate(e.target.value)} className={field}/></div><div><label htmlFor="ct-time" className="font-bold text-sm">Heure souhaitée (facultative)</label><input id="ct-time" type="time" value={time} onChange={e=>setTime(e.target.value)} className={field}/></div></div>
   <div><label htmlFor="ct-details" className="font-bold text-sm">Informations utiles (facultatives)</label><textarea id="ct-details" maxLength={1000} rows={3} value={details} onChange={e=>setDetails(e.target.value)} className={field} placeholder="Échéance connue, contre-visite, centre souhaité, contraintes du véhicule…"/></div>
   {kind==="Pré-contrôle atelier"&&<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Ce choix concerne la préparation en atelier, pas un contrôle officiel.</p>}
   {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
   {!user?<Link className="block rounded-xl bg-[#143A2C] text-white text-center font-bold p-3" to="/connexion?next=%2Fgarage%2Fprise-rendez-vous%3Ftype%3DContr%C3%B4le%2520technique">Se connecter pour envoyer ma demande</Link>:<button type="submit" disabled={!validCountry||!ville.trim()||!vehicle.trim()||!date||date<minDate||demande.isPending} className="w-full rounded-xl bg-[#177044] p-3 text-white font-bold disabled:opacity-40">{demande.isPending?"Envoi…":"Envoyer ma demande de contrôle"}</button>}
   <p className="text-xs text-center text-slate-600">Aucun paiement ni confirmation de créneau automatique.</p>
  </form>}
  </div>
 </div>;
}
