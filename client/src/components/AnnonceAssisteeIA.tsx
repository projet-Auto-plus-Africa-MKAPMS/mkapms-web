import { useEffect, useRef, useState } from "react";
import { getToken, useAuth } from "../lib/auth";
import { trpc } from "../lib/trpc";
import { Link } from "react-router-dom";
import { Sparkles, Check, ChevronDown, ClipboardList } from "lucide-react";
import { CHAMPS_OPTIONNELS, propositionFactuelle, type ChampOptionnel, type DonneesAnnonceAssistee, type PropositionAnnonce, type TypeAnnonceAssistee } from "@shared/annonce-assistance-preview";

/** Cette option reste honnêtement en attente de tarification unitaire/entitlement.
 * L'aperçu est un outil de préparation local, non une réponse IA facturée. */
export default function AnnonceAssisteeIA({typeAnnonce,donnees,onAppliquer}:{
  typeAnnonce:TypeAnnonceAssistee; donnees:DonneesAnnonceAssistee; onAppliquer:(p:PropositionAnnonce)=>void;
}) {
  const {user,token,isSessionLoading}=useAuth();
  const identite=user&&token===getToken()?user.id:0;
  return <Assistance key={identite} typeAnnonce={typeAnnonce} donnees={donnees} onAppliquer={onAppliquer} identite={!isSessionLoading?identite:0}/>;
}
function Assistance({typeAnnonce,donnees,onAppliquer,identite}:{typeAnnonce:TypeAnnonceAssistee;donnees:DonneesAnnonceAssistee;onAppliquer:(p:PropositionAnnonce)=>void;identite:number}) {
  const [ouvert,setOuvert]=useState(false);
  const [confirmees,setConfirmees]=useState<ChampOptionnel[]>([]);
  const [identiteConfirmee,setIdentiteConfirmee]=useState(false);
  const [valide,setValide]=useState(false);
  const [applique,setApplique]=useState(false);
  const [accordIA,setAccordIA]=useState(false);
  const [resultatIA,setResultatIA]=useState<PropositionAnnonce|null>(null);
  const [erreurIA,setErreurIA]=useState(false);
  const requeteCourante=useRef<{sessionUserId:number;type:TypeAnnonceAssistee;faits:{marque:string;modele:string}&Partial<Record<ChampOptionnel,string>>;unitesConfirmees:number;requete:string;accord:true}|null>(null);
  const statut=trpc.annonces.assistanceIAStatut.useQuery({type:typeAnnonce,sessionUserId:identite},{enabled:ouvert&&identite>0,retry:false,gcTime:0,staleTime:0});
  const preparer=trpc.annonces.assistanceIAPreparer.useMutation({onSuccess:(r,v)=>{if(requeteCourante.current?.requete!==v.requete)return;requeteCourante.current=null;setErreurIA(false);setResultatIA({...r.proposition,description:[r.proposition.description,donnees.description?.trim()].filter(Boolean).join("\n\n")});setAccordIA(false);setValide(false);void statut.refetch();},onError:(_e,v)=>{if(requeteCourante.current?.requete!==v.requete)return;setErreurIA(true);setAccordIA(false);void statut.refetch();}});
  const empreinte=JSON.stringify([typeAnnonce,donnees.marque,donnees.modele,...CHAMPS_OPTIONNELS.map(([cle])=>donnees[cle])]);
  useEffect(()=>{setConfirmees([]);setIdentiteConfirmee(false);setValide(false);setAccordIA(false);setResultatIA(null);requeteCourante.current=null;setErreurIA(false);},[empreinte]);
  useEffect(()=>{setValide(false);},[donnees.description,donnees.titre]);
  const proposition=identiteConfirmee?(resultatIA??propositionFactuelle(typeAnnonce,donnees,confirmees)):null;
  const modifier=()=>{setValide(false);setApplique(false);setAccordIA(false);setResultatIA(null);requeteCourante.current=null;setErreurIA(false);};
  return <section className="mb-4 overflow-hidden rounded-xl border border-[#d6dfe7] bg-[#f7fafc]" data-testid="annonce-assistee-ia" aria-label="Modes de préparation de l’annonce">
    <div className="flex items-center gap-2 p-3"><ClipboardList size={18} className="shrink-0 text-[#173c5b]"/><div><p className="text-sm font-bold text-[#173c5b]">Préparation manuelle</p><p className="text-xs text-slate-600">Continuez avec le formulaire habituel, sans supplément IA.</p></div></div>
    <button type="button" className="flex w-full items-center gap-2 border-t border-[#d6dfe7] bg-[#173c5b] p-3 text-left text-white" aria-expanded={ouvert} onClick={()=>setOuvert(v=>!v)}><Sparkles size={19} className="shrink-0 text-[#eaca76]"/><span className="min-w-0 flex-1"><span className="block text-sm font-bold">Publication assistée par AL-HUDHUD·M</span><span className="block text-xs text-[#eaca76]">{statut.data?.disponible?"Option payante · crédits prépayés":"Option payante · disponibilité à vérifier"}</span></span><ChevronDown size={18} className={ouvert?"rotate-180":""}/></button>
    {ouvert&&<div className="space-y-3 p-3">
      <p className="text-xs leading-relaxed text-slate-700">{statut.isFetching?"Vérification de l’offre et des crédits…":statut.data?.disponible?`${statut.data.offre} : ${statut.data.unites} unités prépayées par préparation réussie, sans prélèvement bancaire.`:statut.data?.motif??"Option IA payante à l’annonce indisponible : aucune facturation possible."} Les offres disponibles sont présentées dans les <Link to="/ia/abonnements/automobile" className="font-bold text-[#173c5b] underline">offres AL-HUDHUD·M</Link>.</p>
      <div className="rounded-lg border border-[#d6dfe7] bg-white p-3">
        <h3 className="text-sm font-bold text-[#173c5b]">Aperçu de préparation gratuit (sans IA)</h3><p className="mt-1 text-xs text-slate-600">Composez une description structurée localement à partir des informations que vous confirmez. Aucune annonce n’est enregistrée ou publiée par cet aperçu.</p>
        <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={identiteConfirmee} disabled={preparer.isPending||erreurIA||!donnees.marque.trim()||!donnees.modele.trim()} onChange={e=>{setIdentiteConfirmee(e.target.checked);modifier();}}/><span>Je confirme le véhicule : <strong>{[donnees.marque,donnees.modele].filter(Boolean).join(" ")||"Marque et modèle à renseigner"}</strong>.</span></label>
        <div className="mt-3 grid gap-2 md:grid-cols-2">{CHAMPS_OPTIONNELS.filter(([cle])=>donnees[cle]?.trim()).map(([cle,label])=><label key={cle} className="flex items-start gap-2 rounded-lg border border-slate-200 p-2 text-xs"><input type="checkbox" className="mt-0.5" checked={confirmees.includes(cle)} disabled={preparer.isPending||erreurIA} onChange={e=>{setConfirmees(v=>e.target.checked?[...v,cle]:v.filter(c=>c!==cle));modifier();}}/><span>{label}: <strong>{donnees[cle]}</strong></span></label>)}</div>
        {identiteConfirmee&&!erreurIA&&statut.data?.disponible&&<div className="mt-3 space-y-2 rounded-lg border border-[#d6dfe7] bg-[#edf4f8] p-3"><p className="text-xs font-bold">Générer une présentation IA à partir des seuls champs confirmés</p><label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={accordIA} disabled={preparer.isPending} onChange={e=>setAccordIA(e.target.checked)}/><span>J’accepte la consommation de {statut.data.unites} unités prépayées si la proposition IA réussit. Aucune publication, aucun paiement bancaire.</span></label><button type="button" disabled={!accordIA||preparer.isPending||!identite} className="rounded-lg bg-[#173c5b] px-3 py-2 text-xs font-bold text-white disabled:opacity-45" onClick={()=>{if(!statut.data?.disponible||!identite||!accordIA)return;setErreurIA(false);const faits={marque:donnees.marque,modele:donnees.modele,...Object.fromEntries(confirmees.map(c=>[c,donnees[c]]))};const demande={sessionUserId:identite,type:typeAnnonce,faits,unitesConfirmees:statut.data.unites,requete:crypto.randomUUID(),accord:true as const};requeteCourante.current=demande;preparer.mutate(demande);}}>{preparer.isPending?"Préparation en cours…":"Préparer avec AL-HUDHUD·M"}</button></div>}
        {erreurIA&&requeteCourante.current&&<div role="alert" className="mt-3 space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3"><p className="text-xs text-slate-800">La réception de la proposition n’a pas pu être confirmée. Réessayez la même demande : si elle a déjà été traitée, vous récupérerez la proposition sans nouveau débit.</p><button type="button" disabled={preparer.isPending||!identite} className="rounded-lg bg-[#173c5b] px-3 py-2 text-xs font-bold text-white disabled:opacity-45" onClick={()=>{const demande=requeteCourante.current;if(demande&&demande.sessionUserId===identite)preparer.mutate(demande);}}>{preparer.isPending?"Récupération en cours…":"Réessayer la même demande"}</button><button type="button" disabled={preparer.isPending} className="block text-xs font-semibold underline" onClick={()=>{requeteCourante.current=null;setErreurIA(false);setAccordIA(false);}}>Abandonner la récupération</button></div>}
        {proposition&&<div className="mt-3 space-y-3">
          <div className="rounded-lg bg-[#edf4f8] p-3"><p className="text-xs font-bold uppercase text-[#173c5b]">{resultatIA?"Proposition IA à relire":"Proposition factuelle à relire"}</p><p className="mt-1 break-words text-sm font-bold">{proposition.titre}</p><p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed">{proposition.description}</p></div>
          <label className="flex items-start gap-2 text-xs"><input className="mt-0.5" type="checkbox" checked={valide} onChange={e=>setValide(e.target.checked)}/><span>J’ai relu cette proposition. Je souhaite l’utiliser dans le titre et la description de mon formulaire, sans publier l’annonce.</span></label>
          <button type="button" disabled={!valide||applique||preparer.isPending} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#173c5b] p-2.5 text-sm font-bold text-white disabled:opacity-45" onClick={()=>{onAppliquer(proposition);setApplique(true);setValide(false);setOuvert(false);}}><Check size={16}/> Utiliser cette proposition</button>
        </div>}
      </div>
    </div>}
    {applique&&<p role="status" className="px-3 py-2 text-xs font-medium text-[#246442]">Proposition ajoutée au formulaire. Publication et paiement inchangés.</p>}
  </section>;
}
