import {useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {MapPin,Star,Wrench} from "lucide-react";
import {trpc} from "../lib/trpc";
import {useAuth} from "../lib/auth";
import {countryName} from "@shared/countries";
import {HOME_MECHANIC_SERVICE, HOME_MECHANIC_QUOTE_PATH} from "@shared/garage-services";

type Draft={marque:string;modele:string;annee:string;country:string;city:string;keys:string[];description:string};
function ReviewSummary({id}:{id:number}){
  const r=trpc.reputationEngine.reputation.useQuery({targetType:"garage",targetId:id,univers:"garage"},{retry:false});
  if(r.isLoading)return <p className="text-sm text-slate-500">Chargement des avis…</p>;
  if(r.isError)return <p className="text-sm text-slate-500">Avis indisponibles.</p>;
  if(!r.data?.totalReviews)return <p className="text-sm text-slate-600">Aucun avis publié.</p>;
  return <p className="flex items-center gap-2 text-sm"><Star size={16} className="text-amber-600"/><strong>{Number(r.data.averageRating).toFixed(1)}/5</strong> · {r.data.totalReviews} avis publiés</p>;
}
export default function HomeMechanicSelection({draft,onBack}:{draft:Draft;onBack:()=>void}){
  const {user}=useAuth();
  const navigate=useNavigate();
  const [selected,setSelected]=useState<number|null>(null);
  const [error,setError]=useState("");
  const q=trpc.garages.domicile.useQuery({country:draft.country,city:draft.city},{retry:false});
  const create=trpc.devis.create.useMutation({onSuccess:d=>navigate(`/compte?devis=DEV-${d.id}`),onError:e=>setError(e.message)});
  const submit=(id?:number)=>{
    if(!user)return;
    setError("");
    create.mutate({contactNom:user.name||user.email,contactEmail:user.email,
      vehiculeMarque:draft.marque,vehiculeModele:draft.modele,vehiculeAnnee:Number(draft.annee)||undefined,
      typeIntervention:HOME_MECHANIC_SERVICE,description:draft.description,
      requestedServices:draft.keys,pays:draft.country,ville:draft.city,garageId:id});
  };
  return <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="domicile-provider-selection">
    <header className="text-center"><Wrench className="mx-auto text-[#087B91]" size={30}/><h2 className="mt-2 text-xl font-black">Choisissez votre mécanicien à domicile</h2>
      <p className="mt-2 text-sm text-slate-600"><MapPin size={16} className="inline"/> {draft.city} · {countryName(draft.country)}</p>
      <p className="text-sm text-slate-600">{draft.marque} {draft.modele} {draft.annee} · {draft.keys.length} prestation(s)</p>
      <button onClick={onBack} type="button" className="mt-2 text-sm font-bold text-[#087B91] underline">Modifier les détails</button>
    </header>
    {q.isLoading&&<p role="status" className="text-center text-sm">Recherche des prestataires référencés…</p>}
    {q.isError&&<p role="alert" className="text-center text-sm text-red-700">Recherche indisponible. Réessayez avant de sélectionner un prestataire.</p>}
    {q.isSuccess&&q.data.length===0&&<p className="rounded-xl bg-slate-100 p-4 text-center text-sm">Aucun mécanicien à domicile référencé dans cette ville. Vous pouvez enregistrer votre demande sans l’attribuer.</p>}
    {q.data?.map(p=><article key={p.id} className="rounded-xl border border-slate-200 p-4">
      <h3 className="break-words font-bold">{p.name}</h3><p className="mt-1 text-sm text-slate-600">{p.city} · {countryName(p.country)}</p>
      <ReviewSummary id={p.id}/>
      <p className="mt-2 text-sm">Disponibilité et tarif à confirmer sur devis.</p>
      <button type="button" onClick={()=>setSelected(p.id)} aria-pressed={selected===p.id} className="mt-3 w-full rounded-xl border border-[#087B91] p-3 font-bold text-[#087B91]">{selected===p.id?"Prestataire sélectionné":"Choisir ce prestataire"}</button>
    </article>)}
    <p className="text-center text-xs text-slate-500">Aucune réservation ni aucun paiement n’est effectué à cette étape. Vos échanges restent dans la plateforme.</p>
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    {user?<button type="button" onClick={()=>submit(selected??undefined)} disabled={q.isLoading||q.isError||create.isPending||(!!q.data?.length&&!q.data.some(p=>p.id===selected))} className="w-full rounded-xl bg-[#087B91] p-4 font-black text-white disabled:opacity-50">{create.isPending?"Enregistrement…":selected?"Envoyer ma demande au prestataire":"Enregistrer ma demande sans prestataire"}</button>:<Link to={`/connexion?next=${encodeURIComponent(HOME_MECHANIC_QUOTE_PATH)}`} className="block rounded-xl bg-[#087B91] p-3 text-center font-bold text-white">Connexion pour préparer le devis</Link>}
  </section>;
}
