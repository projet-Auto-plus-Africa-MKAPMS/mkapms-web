import { Link } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import { trpc } from "../lib/trpc";
import { offreIaProValide,type AccesPublicPro } from "@shared/public-assistant-policy";
export default function PublicProAccess({access,loading,refresh,loginNext="/intelligences"}:{access:AccesPublicPro;loading:boolean;refresh:()=>void;loginNext?:"/intelligences"|"/intelligences?domaine=professionnel"}){
 const catalogue=trpc.iaCommerce.catalog.useQuery(undefined,{retry:false});
 const offres=(catalogue.data??[]).filter(offreIaProValide);
 const mensuelles=offres.filter(p=>p.meta?.periodiciteLabel==="mensuel");
 const montre=mensuelles.length?mensuelles:offres;
 const motif=access.raison==="connexion"?"Connectez-vous pour vérifier votre abonnement IA professionnel.":access.raison==="credits"?"Votre abonnement est reconnu, mais les crédits IA disponibles sont insuffisants.":access.raison==="indisponible"?"Impossible de confirmer votre accès pour le moment.":"Un abonnement AL-HUDHUD·M professionnel actif est requis. Un abonnement automobile de la plateforme ou un essai ne suffit pas.";
 return <section className="min-w-0 rounded-xl border border-[#d6e0e8] bg-white p-3" data-testid="public-pro-access"><h3 className="flex items-center gap-2 text-sm font-bold text-[#163d61]"><LockKeyhole size={17}/> Travail & activité professionnelle</h3><p className="mt-1 text-xs leading-relaxed text-slate-600">{loading?"Vérification de l’abonnement…":motif}</p>
 {catalogue.isLoading?<p role="status" className="mt-2 text-xs text-slate-600">Vérification des offres IA…</p>:catalogue.isError?<p role="alert" className="mt-2 text-xs text-slate-600">Catalogue temporairement indisponible.</p>:offres.length===0?<p className="mt-2 text-xs font-medium text-slate-600">Aucune offre IA professionnelle éligible n’est actuellement active.</p>:<div className="mt-2 space-y-1" aria-label="Offres IA professionnelles actives">{montre.slice(0,3).map(p=><div key={p.code} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-[#edf4f8] p-2 text-xs"><span className="min-w-0 break-words font-bold">{p.name}</span><span className="shrink-0 text-[#163d61]">{p.price.toLocaleString("fr-FR")} {p.currency}</span></div>)}</div>}
 <div className="mt-3 flex flex-wrap gap-2"><Link to="/ia/abonnements?audience=professionnel" className="rounded-lg bg-[#163d61] px-3 py-2 text-xs font-bold text-white">Offres IA généralistes — Professionnels</Link>{access.raison==="connexion"?<Link to={`/connexion?next=${encodeURIComponent(loginNext)}`} className="rounded-lg border border-[#c7d7e5] px-3 py-2 text-xs font-bold text-[#163d61]">Se connecter</Link>:<button type="button" onClick={refresh} disabled={loading} className="rounded-lg border border-[#c7d7e5] px-3 py-2 text-xs font-bold text-[#163d61] disabled:opacity-50">Vérifier mon accès</button>}</div>
 <p className="mt-2 text-[10px] text-slate-600">Aucun achat ni débit ne se déclenche en sélectionnant ce domaine.</p>
 </section>;
}
