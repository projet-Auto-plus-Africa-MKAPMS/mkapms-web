import { useState } from "react";
import { trpc } from "../lib/trpc";
import { getToken, useAuth } from "../lib/auth";
import { useScopedRead } from "../lib/useScopedRead";
import type { ManualMobilityInput } from "../../../server/knowledge-engine/manual-mobility";

const empty = {countryCode:"",sourceCode:"",sourceLabel:"",sourceRef:"",licenseRef:"",rightsNote:"",label:"",summary:""};
const field = "block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm";
export default function ManualMobilityReference({onSaved}:{onSaved:()=>void}) {
  const {user,token}=useAuth();
  const isPdg=user?.role==="super_admin"&&!!token;
  const client=trpc.useUtils().client.knowledgeEngine;
  const countries=useScopedRead(isPdg,"pays-reference-mobilite",signal=>client.paysReferenceMobilite.query(undefined,{signal}));
  const [values,setValues]=useState(empty);
  const [reviewed,setReviewed]=useState(false);
  const [preview,setPreview]=useState<{input:ManualMobilityInput;data:Awaited<ReturnType<typeof client.apercuReferenceMobilite.query>>}|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const current=()=>isPdg&&token===getToken();
  function update(key:keyof typeof empty,value:string){setValues(v=>({...v,[key]:value,...(key==="countryCode"?{sourceCode:`mobilite_ref_${value.toLowerCase()}_`}:{})}));setPreview(null);setMessage("");setReviewed(false);}
  if(!isPdg)return null;
  const ready=reviewed&&Object.values(values).every(v=>v.trim().length>0);
  async function check(){
    if(!current()||!ready||busy)return;
    setBusy(true);setPreview(null);setMessage("");
    const input={...values,reviewed:true as const};
    try{const data=await client.apercuReferenceMobilite.query(input);if(current())setPreview({input,data});}
    catch(e){if(current())setMessage(`Aperçu refusé : ${e instanceof Error?e.message:"erreur inconnue"}`);}
    finally{if(current())setBusy(false);}
  }
  async function save(){
    if(!current()||!preview||busy)return;
    setBusy(true);setMessage("");
    try{
      const saved=await client.enregistrerReferenceMobilite.mutate(preview.input);
      if(!current())return;
      setPreview(null);onSaved();
      try{
        const mem=await client.memoire.query({nodeId:saved.id});
        if(!current())return;
        if(mem?.node.countryCode===preview.input.countryCode&&mem.node.status==="propose"&&!mem.publiable&&mem.provenance.some(p=>p.sourceCode===preview.input.sourceCode&&p.countryCode===preview.input.countryCode&&p.sourceRef===preview.input.sourceRef&&p.licenseRef===preview.input.licenseRef&&p.license==="publique")){
          setMessage(`${saved.created?"Référence enregistrée":"Référence déjà enregistrée"} #${saved.id}, relue pour ${saved.countryCode}. Proposition interne, non publiée. Aucune tâche clôturée.`);
          setValues(empty);setReviewed(false);
        }else setMessage(`Réponse d'enregistrement #${saved.id} reçue ; relecture non conforme. Vérifier la mémoire avant toute autre action.`);
      }catch{if(current())setMessage(`Réponse d'enregistrement #${saved.id} reçue ; relecture indisponible. Ne pas clôturer l'action.`);}
    }catch(e){if(current()){setPreview(null);setMessage(`Enregistrement non confirmé : ${e instanceof Error?e.message:"erreur inconnue"}`);}}
    finally{if(current())setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 break-words" aria-label="Saisie manuelle PDG de référence mobilité">
    <h2 className="text-sm font-bold">Référence officielle de mobilité par pays</h2>
    <p className="text-xs text-slate-600">Réservé au PDG. Une référence institutionnelle, une seule proposition interne. Utiliser uniquement des métadonnées publiques dont les droits de réutilisation sont vérifiés. Ne pas recopier une réglementation, un catalogue, des données personnelles ou une licence supposée. Aucun collecteur, aucune publication ni clôture d'action.</p>
    {countries.isError&&<p role="alert" className="text-xs text-red-700">Pays indisponibles. <button type="button" className="underline" onClick={countries.refetch}>Réessayer</button></p>}
    <fieldset disabled={busy} className="space-y-3 min-w-0">
      <label className="block text-xs font-bold">Pays actif<select aria-label="Pays actif" className={field} value={values.countryCode} onChange={e=>update("countryCode",e.target.value)}><option value="">Sélectionner un pays</option>{(countries.data??[]).map(c=><option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}</select></label>
      <label className="block text-xs font-bold">Code unique de source<input className={field} maxLength={64} value={values.sourceCode} onChange={e=>update("sourceCode",e.target.value)} placeholder="mobilite_ref_ca_exemple" /></label>
      <label className="block text-xs font-bold">Organisme et titre de la source<input className={field} maxLength={160} value={values.sourceLabel} onChange={e=>update("sourceLabel",e.target.value)} /></label>
      <label className="block text-xs font-bold">URL officielle de la référence<input className={field} type="url" maxLength={2000} value={values.sourceRef} onChange={e=>update("sourceRef",e.target.value)} /></label>
      <label className="block text-xs font-bold">URL officielle de la licence ou base de réutilisation<input className={field} type="url" maxLength={2000} value={values.licenseRef} onChange={e=>update("licenseRef",e.target.value)} /></label>
      <label className="block text-xs font-bold">Justificatif des droits (périmètre, attribution, restrictions)<textarea className={field} rows={3} maxLength={500} value={values.rightsNote} onChange={e=>update("rightsNote",e.target.value)} /></label>
      <label className="block text-xs font-bold">Titre de la connaissance (sans code pays)<input className={field} maxLength={230} value={values.label} onChange={e=>update("label",e.target.value)} /></label>
      <label className="block text-xs font-bold">Résumé original de navigation<textarea className={field} rows={4} maxLength={1000} value={values.summary} onChange={e=>update("summary",e.target.value)} /></label>
      <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={reviewed} onChange={e=>{setReviewed(e.target.checked);setPreview(null);}}/><span>J'ai vérifié l'autorité, le pays, la référence et les droits de réutilisation de ces métadonnées. Le résumé est original et limité à cette ressource; aucune donnée personnelle ni information juridique non vérifiée n'est copiée.</span></label>
      <button type="button" disabled={!ready||busy||countries.isLoading||countries.isError} onClick={check} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold disabled:opacity-40">Vérifier et afficher l’aperçu</button>
    </fieldset>
    {preview&&<div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs" aria-label="Aperçu sans écriture">
      <h3 className="font-bold">Aperçu (aucune écriture)</h3><div>{preview.data.country.name} ({preview.data.country.code}) · {preview.data.sourceExists?"Source déjà identique":"Nouvelle source à déclarer"}</div>
      <p className="font-bold">{preview.data.sourceLabel} · {preview.data.sourceCode}</p><p className="break-all">{preview.data.sourceRef}</p><p className="break-all">Droits : {preview.data.licenseRef}</p><p>{preview.data.rightsNote}</p>
      <p className="font-bold">{preview.data.label}</p><p>{preview.data.summary}</p><p>Proposition interne uniquement. Aucune publication, synchronisation ou action clôturée.</p>
      <button type="button" disabled={busy} onClick={save} className="w-full rounded-lg bg-[#111] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Confirmer la source et enregistrer une proposition</button>
    </div>}
    {message&&<p role="status" className="text-xs text-slate-700" aria-live="polite">{message}</p>}
  </section>;
}
