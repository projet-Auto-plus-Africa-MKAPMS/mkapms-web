import { VehicleDeliveryDestination } from "../VehicleDeliveryDestination";
import { useState } from "react";
import { z } from "zod";
import { Link, Navigate, useParams, useLocation, useNavigate } from "react-router-dom";
import { CarFront, MapPin, CalendarDays, ArrowLeft, ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import { getMarketplaceAnnonceUrl } from "../../lib/annonceUrl";
import { rentalAmount, rentalDateQuery, RentalGuide } from "./RentalCatalog";
import ShareButton from "../ShareButton";
import VehicleVideoGallery from "../VehicleVideoGallery";
import {projectVehicleMedia} from "../../lib/vehicleMedia";

// Projection stricte de annonces.get : aucune propriété privée ni valeur
// de démonstration. Les champs JSONB et les décimaux du serveur sont
// explicitement traités; une réponse invalide ne doit jamais être réservée.
const optionalText = z.string().nullish();
const optionalInteger = z.number().int().nullish();
const money = z.union([z.string(),z.number()]).nullish();
const list = z.array(z.unknown()).catch([]);
const offerSchema = z.object({
  id: z.number().int().positive(),
  type: z.literal("location"),
  status: z.literal("publiee"),
  titre: z.string().min(1),
  devise: z.string().min(1),
  categorie: optionalText, categorieAnnonce: optionalText,
  vendeurType: optionalText, segmentLocation: optionalText,
  selectionMka: z.boolean().optional(),
  ville: optionalText, pays: optionalText, description: optionalText,
  annee: optionalInteger, kilometrage: optionalInteger, places: optionalInteger,
  portes: optionalInteger, puissanceCv: optionalInteger,
  couleur: optionalText, carburant: optionalText, boite: optionalText,
  prixJour: money, prixSemaine: money, prixMois: money,
  photos: z.array(z.object({url:z.string().min(1),categorie:optionalText})).catch([]),
  videos360:list,videosNormales:list,
  equipements:list, pointsForts:list, confort:list, securite:list,
  multimedia:list, imperfections:list, garanties:list,
  vendeur:z.object({
    id:z.number().int().positive(), name:optionalText,
    rating:money, reviewCount:optionalInteger, phone:optionalText,
  }).nullish(),
});
type OfferData=z.infer<typeof offerSchema>;

export default function RentalDetail() {
  const {id}=useParams(), location=useLocation(), {user}=useAuth();
  const valid=!!id&&/^[1-9][0-9]{0,9}$/.test(id)&&Number(id)<=2147483647;
  const query=trpc.annonces.get.useQuery({id:valid?Number(id):0},{enabled:valid,retry:false});
  if(!valid)return <Empty/>;
  if(query.isLoading)return <p className="p-6">Chargement de l'annonce…</p>;
  if(query.isError||!query.data)return <Empty/>;
  const parsed=offerSchema.safeParse(query.data);
  if(!parsed.success||parsed.data.id!==Number(id))return <Empty/>;
  const canonical=getMarketplaceAnnonceUrl(parsed.data);
  if(location.pathname!==canonical)return <Navigate replace to={canonical+location.search}/>;
  return <Offer key={id+":"+ (user?.id??"public")} data={parsed.data}/>;
}
function Empty(){return <div className="mx-auto max-w-xl p-6"><h1 className="text-xl font-bold">Annonce indisponible</h1><p className="mt-2 text-sm">Cette offre de location n'est pas accessible. Consultez les annonces publiées.</p><Link className="mt-4 inline-block rounded-lg bg-slate-900 p-3 text-white" to="/louer">Rechercher une location</Link></div>}
function Offer({data:a}:{data:OfferData}){
 const {user}=useAuth(), navigate=useNavigate(), location=useLocation();
 const [index,setIndex]=useState(0),[debut,setDebut]=useState(new URLSearchParams(location.search).get("debut")||""),[fin,setFin]=useState(new URLSearchParams(location.search).get("fin")||"");
 const [error,setError]=useState(""),[reference,setReference]=useState(""),[favMessage,setFavMessage]=useState("");
 const [photoCat,setPhotoCat]=useState("toutes"),[gallery,setGallery]=useState(false);
 const media=projectVehicleMedia(a);
 const categories=[...new Set(media.photoRows.map(p=>p.categorie||"autres"))];
 const photos=media.photoRows.filter(p=>photoCat==="toutes"||(p.categorie||"autres")===photoCat).map(p=>p.url).filter(Boolean);
 const request=trpc.reservations.requestLocation.useMutation({onSuccess:r=>setReference(r.reference),onError:e=>setError(e.message)});
 const favorite=trpc.favoris.set.useMutation({onSuccess:()=>setFavMessage("Ajouté aux favoris"),onError:e=>setFavMessage(e.message)});
 const wait=trpc.waitlist.join.useMutation();
 const owner=user&&a.vendeur?.id===user.id;
 const goLogin=()=>navigate("/connexion?next="+encodeURIComponent(location.pathname+rentalDateQuery(debut,fin)));
 const sections=[["Équipements",a.equipements],["Points forts",a.pointsForts],["Confort",a.confort],["Sécurité",a.securite],["Multimédia",a.multimedia],["État signalé",a.imperfections],["Garanties annoncées",a.garanties]] as const;
 const fields=[["Catégorie",a.categorie],["Année",a.annee],["Kilométrage",a.kilometrage!=null?a.kilometrage.toLocaleString("fr")+" km":null],["Énergie",a.carburant],["Transmission",a.boite],["Places",a.places],["Portes",a.portes],["Couleur",a.couleur],["Puissance",a.puissanceCv?a.puissanceCv+" ch":null]];
 return <main className="mx-auto max-w-6xl space-y-5 px-4 pb-24 pt-4">
  <Link to={location.pathname.split("/vehicule/")[0]+rentalDateQuery(debut,fin)} className="inline-flex items-center gap-2 text-sm font-bold text-slate-700"><ArrowLeft size={16}/> Retour aux offres</Link>
  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
   <section className="min-w-0 space-y-3"><div className="relative aspect-video overflow-hidden rounded-xl bg-slate-100">{photos[index]?<button className="h-full w-full" aria-label="Agrandir la photo" onClick={()=>setGallery(true)}><img src={photos[index]} alt={a.titre} className="h-full w-full object-contain"/></button>:<div className="flex h-full flex-col items-center justify-center gap-2 text-slate-500"><CarFront size={36}/>Photo non fournie</div>}{photos.length>1&&<><button aria-label="Photo précédente" className="absolute left-2 top-1/2 rounded-full bg-white p-2" onClick={()=>setIndex(i=>(i+photos.length-1)%photos.length)}><ChevronLeft/></button><button aria-label="Photo suivante" className="absolute right-2 top-1/2 rounded-full bg-white p-2" onClick={()=>setIndex(i=>(i+1)%photos.length)}><ChevronRight/></button></>}</div>
    {categories.length>1&&<div className="flex flex-wrap gap-2">{["toutes",...categories].map(c=><button className={"rounded-md border px-2 py-1 text-xs "+(c===photoCat?"bg-slate-900 text-white":"bg-white")} key={c} onClick={()=>{setPhotoCat(c);setIndex(0)}}>{c.replaceAll("_"," ")}</button>)}</div>}{photos.length>1&&<div className="flex gap-2 overflow-auto">{photos.map((src,i)=><button key={i} aria-label={"Photo "+(i+1)} onClick={()=>setIndex(i)} className={"shrink-0 overflow-hidden rounded-lg border "+(i===index?"border-amber-600":"border-slate-200")}><img src={src} alt="" className="h-14 w-20 object-cover"/></button>)}</div>}
    <VehicleVideoGallery key={a.id} clips={media.clips}/>
   </section>
   <section className="rounded-2xl border bg-white p-5"><p className="text-xs font-bold uppercase text-amber-700">{a.categorieAnnonce==="officielle"?"MKA.P-MS Officiel":"Annonce de location"}{a.selectionMka?" · Sélection MKA.P-MS":""}</p><h1 className="mt-2 text-2xl font-bold">{a.titre}</h1><p className="mt-2 flex gap-1 text-sm text-slate-600"><MapPin size={16}/>{[a.ville,a.pays].filter(Boolean).join(" · ")||"Lieu à préciser"}</p><div className="mt-4 grid grid-cols-3 gap-2">{([["Jour",a.prixJour],["Semaine",a.prixSemaine],["Mois",a.prixMois]] as const).map(([label,price])=><div key={label} className="rounded-lg bg-slate-100 p-2"><p className="text-xs text-slate-600">{label}</p><p className="mt-1 break-words text-sm font-bold">{rentalAmount(price,a.devise)||"Sur demande"}</p></div>)}</div>
    <VehicleDeliveryDestination id={a.id} kind="rental" originCountry={a.pays} originCity={a.ville}/>
    <div className="mt-3 flex flex-wrap items-center gap-2"><button onClick={()=>user?favorite.mutate({annonceId:a.id,favori:true}):goLogin()} disabled={favorite.isPending} className="rounded-lg border px-3 py-2 text-sm font-semibold"><Heart size={16} className="inline mr-1"/>Favoris</button><ShareButton title={a.titre}/><p className="text-xs text-slate-600" role="status">{favMessage}</p></div>
    <form className="mt-5 space-y-3" onSubmit={e=>{e.preventDefault();setError("");if(!rentalDateQuery(debut,fin)){setError("Indiquez les dates de départ et de retour.");return;}if(!user){goLogin();return;}request.mutate({univers:location.pathname.split("/")[2],vehiculeRef:String(a.id),vehiculeTitre:a.titre,dateDebut:debut,dateFin:fin,devise:a.devise});}}>
      <h2 className="font-bold flex items-center gap-2"><CalendarDays size={18}/>Demande de location</h2>
      <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-xs font-semibold">Départ<input className="w-full min-w-0 rounded-lg border p-2 text-sm" required type="date" value={debut} onChange={e=>setDebut(e.target.value)}/></label><label className="grid gap-1 text-xs font-semibold">Retour<input className="w-full min-w-0 rounded-lg border p-2 text-sm" required type="date" min={debut||undefined} value={fin} onChange={e=>setFin(e.target.value)}/></label></div>
      <p className="text-xs text-slate-600">La disponibilité, le tarif total, la caution, l'assurance et les modalités de remise doivent être confirmés. Cette demande ne réserve pas automatiquement le véhicule et ne déclenche aucun paiement.</p>
      {owner?<p className="text-sm">Vous êtes le loueur de cette annonce.</p>:reference?<div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Demande enregistrée : {reference}. <Link className="font-bold underline" to="/louer/historique">Suivre la demande</Link></div>:<button type="submit" disabled={request.isPending} className="w-full rounded-lg bg-slate-900 p-3 text-sm font-bold text-white">{request.isPending?"Envoi…":!user?"Se connecter pour envoyer":"Envoyer ma demande au loueur"}</button>}
      {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
   </section>
  </div>
  <section className="rounded-xl border bg-white p-5"><h2 className="text-lg font-bold">Caractéristiques de l'offre</h2><dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{fields.filter(([,v])=>v!=null&&v!=="").map(([label,v])=><div key={label} className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-sm font-semibold">{v}</dd></div>)}</dl>{a.description&&<p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{a.description}</p>}{sections.map(([label,values])=>{const entries=values.map(v=>typeof v==="string"?v: v&&typeof v==="object"&&"type" in v?String(v.type):null).filter(Boolean);return entries.length?<div key={label} className="mt-4"><h3 className="font-bold">{label}</h3><ul className="mt-2 flex flex-wrap gap-2">{entries.map((v,i)=><li className="rounded-md bg-slate-100 px-2 py-1 text-sm" key={i}>{v}</li>)}</ul></div>:null})}</section>
  <section className="rounded-xl border bg-white p-5"><h2 className="text-lg font-bold">Loueur</h2><p className="mt-2 font-semibold">{a.vendeur?.name||"Identité à confirmer"}</p>{a.vendeur?.reviewCount&&a.vendeur.rating?<p className="text-sm">{a.vendeur.rating}/5 · {a.vendeur.reviewCount} avis</p>:null}{a.vendeur?.phone&&<a href={"tel:"+a.vendeur.phone} className="mt-3 inline-block rounded-lg border p-2 text-sm font-bold">Appeler le loueur</a>}<p className="mt-2 text-sm text-slate-600">Privilégiez une demande suivie pour confirmer les exigences du loueur.</p></section>
  {!owner&&<section className="rounded-xl border bg-white p-5"><h2 className="font-bold">Liste d’attente</h2><p className="mt-2 text-sm text-slate-600">Inscription dans la file de ce véhicule, sans réservation ni notification automatique de disponibilité.</p><button disabled={wait.isPending||wait.isSuccess} onClick={()=>user?wait.mutate({annonceId:a.id}):goLogin()} className="mt-3 rounded-lg border p-2 text-sm font-bold">{wait.isSuccess?"Inscription enregistrée":"Rejoindre la liste"}</button>{wait.error&&<p role="alert" className="mt-2 text-sm text-red-700">{wait.error.message}</p>} <Link className="text-sm font-bold underline" to="/louer/liste-attente">Mes inscriptions</Link></section>}
  {gallery&&photos[index]&&<div role="dialog" aria-modal="true" aria-label="Galerie photo" className="fixed inset-0 z-[100] grid place-items-center bg-black/95 p-4"><button className="absolute right-4 top-4 rounded-lg bg-white p-3 font-bold" onClick={()=>setGallery(false)}>Fermer</button><img src={photos[index]} alt={a.titre} className="max-h-[80vh] max-w-full object-contain"/>{photos.length>1&&<><button aria-label="Photo précédente" className="absolute left-3 top-1/2 rounded-full bg-white p-2" onClick={()=>setIndex(i=>(i+photos.length-1)%photos.length)}><ChevronLeft/></button><button aria-label="Photo suivante" className="absolute right-3 top-1/2 rounded-full bg-white p-2" onClick={()=>setIndex(i=>(i+1)%photos.length)}><ChevronRight/></button></>}</div>}
  {a.segmentLocation==="vtc_taxi"&&<section className="rounded-xl border bg-white p-5"><h2 className="text-lg font-bold">Documents et conditions VTC / Taxi</h2><p className="mt-2 text-sm text-slate-600">Confirmez votre autorisation professionnelle, les documents et les conditions du véhicule dans votre juridiction. Les documents ne sont pas joints à cette demande de disponibilité.</p><div className="mt-3 flex flex-wrap gap-3"><Link to="/louer/controle-documents" className="rounded-lg border p-2 text-sm font-bold">Mon dossier documentaire</Link><Link to="/louer/programme-vtc" className="rounded-lg border p-2 text-sm font-bold">Conditions professionnelles</Link></div></section>}
  <RentalGuide/>
 </main>;
}
