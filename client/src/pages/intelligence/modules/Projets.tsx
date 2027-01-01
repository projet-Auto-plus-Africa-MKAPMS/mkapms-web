/**
 * MKA.P-MS AI — module Projets (LOT IA02B).
 *
 * Liste réelle des projets du Chantier de développement
 * (server/intelligences/chantier/projets.ts::mesProjets) — même moteur que
 * celui construit dans le lot précédent, pas de duplication.
 */
import { FolderKanban, ChevronLeft, Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { getToken, useAuth } from "../../../lib/auth";
import { CAPACITE_DOSSIERS_PERSONNELS, MODELES_PROJETS_PERSONNELS, TYPES_PROJETS_PERSONNELS, LIMITE_CONSTRUCTION, type TypeProjetPersonnel } from "@shared/projets-personnels";
import { trpc } from "../../../lib/trpc";
import AIResponseReport, { type AIResponseReference } from "../../../components/AIResponseReport";

const LABEL_STATUT: Record<string, string> = {
  cree: "Créé",
  en_cours: "En cours",
  pret: "Prêt",
  erreur: "Erreur",
  archive: "Archivé",
};

const CLASSE_STATUT: Record<string, string> = {
  cree: "bg-black/5 text-black/50",
  en_cours: "bg-[#FFFBEA] text-[#8B7500]",
  pret: "bg-[#E9F7EF] text-[#1a7f37]",
  erreur: "bg-red-50 text-red-600",
  archive: "bg-black/5 text-black/40",
};

function ProjetsDirection() {
  const projets = trpc.intelligences.chantierProjets.useQuery({ limit: 40 });

  return (
    <div className="rounded-xl border border-black/10 p-4">
      <div className="mb-3 flex items-center gap-2">
        <FolderKanban className="h-5 w-5 text-black/40" />
        <h2 className="text-base font-black text-[#111]">Projets Chantier</h2>
      </div>

      {projets.isLoading && <p className="text-sm text-black/40">Chargement…</p>}
      {projets.data?.length === 0 && (
        <p className="text-sm text-black/40">
          Aucun projet créé pour l'instant. Un projet naît d'une demande en langage naturel dans le
          module Code &amp; développement, quand il sera construit.
        </p>
      )}

      <ul className="divide-y divide-black/5">
        {projets.data?.map((p) => (
          <li key={p.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#111]">{p.nom}</span>
                <span className="text-[11px] text-black/30">{p.typeProjet}</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-black/50">{p.description}</p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${CLASSE_STATUT[p.statut] ?? "bg-black/5 text-black/50"}`}
            >
              {LABEL_STATUT[p.statut] ?? p.statut}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const champ="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500";
const bouton="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
function ProjetsPersonnels({uid}:{uid:number}){
  const cle={sessionUserId:uid};
  const utils=trpc.useUtils();
  const acces=trpc.intelligences.accesTravail.useQuery(cle,{staleTime:0,gcTime:0,refetchOnWindowFocus:true,refetchInterval:30_000});
  const autorise=acces.isFetchedAfterMount&&!acces.isError&&acces.data?.disponible===true;
  const dossiers=trpc.intelligences.projetsPersonnels.useQuery(cle,{gcTime:0,staleTime:0});
  const [detail,setDetail]=useState<number|null>(null);
  const [creation,setCreation]=useState(false);
  const [type,setType]=useState<TypeProjetPersonnel>("site_web");
  const [nom,setNom]=useState("");
  const [description,setDescription]=useState("");
  const [plan,setPlan]=useState("");
  const [reponse,setReponse]=useState<{texte:string;reference?:AIResponseReference}|null>(null);
  const [erreur,setErreur]=useState("");
  const [confirmation,setConfirmation]=useState("");
  const creer=trpc.intelligences.projetPersonnelCreer.useMutation({onSuccess:p=>{
    void utils.intelligences.projetsPersonnels.invalidate(cle);
    setCreation(false);setNom("");setDescription("");setDetail(p.id);setPlan(p.plan);setErreur("");
  },onError:e=>{setErreur(e.data?.code==="CONFLICT"?"Capacité technique de dossiers personnels atteinte.":"Impossible de créer le dossier. Vérifiez votre abonnement puis réessayez.");void utils.intelligences.projetsPersonnels.invalidate(cle);}});
  const enregistrer=trpc.intelligences.projetPersonnelPlan.useMutation({onSuccess:()=>{
    void utils.intelligences.projetsPersonnels.invalidate(cle);setConfirmation("Plan enregistré.");setErreur("");
  },onError:()=>setErreur("Le plan n’a pas été enregistré. Réessayez.")});
  const preparer=trpc.intelligences.projetPersonnelPreparer.useMutation({onSuccess:r=>{
    if(r.ok){setReponse({texte:r.reponse,reference:r.responseId?{sessionId:r.sessionId,responseId:r.responseId}:undefined});setConfirmation("Préparation IA disponible et conservée dans vos conversations.");setErreur("");}
    else setErreur(r.motif||"Aucune préparation obtenue.");
  },onError:()=>setErreur("La préparation n’a pas abouti. Vérifiez votre accès Travail et réessayez.")});
  const occupe=creer.isPending||enregistrer.isPending||preparer.isPending;
  const dossier=dossiers.data?.find(p=>p.id===detail);
  const capaciteAtteinte=!!dossiers.data&&dossiers.data.length>=CAPACITE_DOSSIERS_PERSONNELS;
  const ouvrir=(id:number,p:string)=>{setDetail(id);setPlan(p);setReponse(null);setErreur("");setConfirmation("");};
  return <section className="mx-auto max-w-3xl space-y-4 rounded-2xl bg-white p-3 text-slate-900 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Mes projets</h2><p className="text-sm text-slate-500">Préparez vos développements et dossiers, dans tous les domaines.</p></div>
      {detail!==null||creation?<button type="button" className="min-h-11 inline-flex items-center gap-1 text-sm font-medium" disabled={occupe} onClick={()=>{setDetail(null);setCreation(false);setErreur("");setConfirmation("");setReponse(null);}}><ChevronLeft className="h-4 w-4"/>Mes projets</button>:autorise?<button type="button" className={bouton} disabled={capaciteAtteinte||!dossiers.data} onClick={()=>setCreation(true)}><Plus className="h-4 w-4"/>Nouveau projet</button>:null}
    </header>
    {!autorise&&!acces.isLoading&&<div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">L’accès Travail permet de créer et préparer un projet avec l’IA. Vos dossiers existants restent consultables. <Link className="font-semibold underline" to="/ia/abonnements?audience=developpeur">Voir les offres développeur</Link></div>}
    <p className="text-xs text-slate-500">Capacité technique : {dossiers.data?.length??"—"}/{CAPACITE_DOSSIERS_PERSONNELS} dossiers. Dossiers privés. Préparation et analyse uniquement : aucun dépôt modifié, aucun test exécuté, aucun déploiement.</p>
    {erreur&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erreur}</p>}
    {confirmation&&<p role="status" className="text-sm text-emerald-700">{confirmation}</p>}
    {creation&&<form className="space-y-3 rounded-xl border border-slate-200 p-4" onSubmit={e=>{e.preventDefault();setErreur("");creer.mutate({...cle,type,nom,description});}}>
      <label className="block text-sm font-medium">Domaine<select className={champ+" mt-1"} value={type} onChange={e=>setType(e.target.value as TypeProjetPersonnel)}>{TYPES_PROJETS_PERSONNELS.map(t=><option key={t} value={t}>{MODELES_PROJETS_PERSONNELS[t].nom}</option>)}</select></label>
      <label className="block text-sm font-medium">Nom du projet<input className={champ+" mt-1"} required minLength={2} maxLength={120} value={nom} onChange={e=>setNom(e.target.value)} placeholder="Nom du dossier"/></label>
      <label className="block text-sm font-medium">Objectif et besoins<textarea className={champ+" mt-1"} required minLength={2} maxLength={2500} rows={4} value={description} onChange={e=>setDescription(e.target.value)}/></label>
      <div className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-semibold">Livrables à préparer</p><ul className="mt-1 list-disc space-y-1 pl-5">{MODELES_PROJETS_PERSONNELS[type].livrables.map(t=><li key={t}>{t}</li>)}</ul>{(type==="construction"||type==="industrie")&&<p className="mt-2 text-xs text-slate-600">{LIMITE_CONSTRUCTION}</p>}</div>
      <button className={bouton} disabled={!autorise||occupe||capaciteAtteinte||!dossiers.data||nom.trim().length<2||description.trim().length<2} type="submit">{creer.isPending?"Création…":"Créer le dossier"}</button>
    </form>}
    {!creation&&detail===null&&<div className="space-y-2">
      {dossiers.isLoading&&<p role="status" className="text-sm text-slate-500">Chargement des dossiers…</p>}
      {dossiers.isError&&<button type="button" className="min-h-11 text-sm underline" onClick={()=>void dossiers.refetch()}>Réessayer le chargement</button>}
      {dossiers.data?.length===0&&<div className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">Aucun dossier personnel créé.</div>}
      {dossiers.data?.map(p=><button type="button" key={p.id} onClick={()=>ouvrir(p.id,p.plan)} className="flex w-full min-h-14 items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"><FolderKanban className="h-5 w-5 shrink-0 text-blue-600"/><span className="min-w-0"><span className="block break-words text-sm font-semibold">{p.nom}</span><span className="block text-xs text-slate-500">{MODELES_PROJETS_PERSONNELS[p.type].nom}</span></span></button>)}
    </div>}
    {!creation&&detail!==null&&dossier&&<div className="space-y-4 rounded-xl border border-slate-200 p-4">
      <div><p className="text-xs text-blue-700">{MODELES_PROJETS_PERSONNELS[dossier.type].nom}</p><h3 className="break-words text-lg font-semibold">{dossier.nom}</h3><p className="whitespace-pre-wrap break-words text-sm text-slate-600">{dossier.description}</p></div>
      {(dossier.type==="construction"||dossier.type==="industrie")&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-slate-700">{LIMITE_CONSTRUCTION}</p>}
      <label className="block text-sm font-medium">Plan de travail<textarea className={champ+" mt-1"} maxLength={4000} rows={9} value={plan} onChange={e=>{setPlan(e.target.value);setConfirmation("");}} disabled={occupe}/></label>
      <div className="flex flex-wrap gap-2"><button type="button" className={bouton} disabled={occupe||plan===dossier.plan} onClick={()=>enregistrer.mutate({...cle,id:dossier.id,plan})}>{enregistrer.isPending?"Enregistrement…":"Enregistrer le plan"}</button>
      {autorise&&<button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50" disabled={occupe||plan!==dossier.plan} onClick={()=>{setErreur("");setConfirmation("");setReponse(null);preparer.mutate({...cle,id:dossier.id});}}><Sparkles className="h-4 w-4"/>{preparer.isPending?"Préparation…":"Préparer avec l’IA (crédits)"}</button>}</div>
      {plan!==dossier.plan&&<p className="text-xs text-slate-500">Enregistrez le plan avant de le soumettre à l’IA.</p>}
      {reponse&&<article className="rounded-xl bg-slate-50 p-4"><h4 className="mb-2 text-sm font-semibold">Proposition de l’IA</h4><p className="whitespace-pre-wrap break-words text-sm">{reponse.texte}</p>{reponse.reference&&<AIResponseReport key={`${reponse.reference.sessionId}:${reponse.reference.responseId}`} reference={reponse.reference} menu/>}</article>}
    </div>}
  </section>;
}
export function Projets(){
  const {user,token,isSessionLoading}=useAuth();
  if(!user||!token||token!==getToken()||isSessionLoading)return null;
  return user.role==="super_admin"?<ProjetsDirection/>:<ProjetsPersonnels key={user.id} uid={user.id}/>;
}
