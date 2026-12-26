import {useState} from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, FileText, Clock, CreditCard } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import {useOwnerResource} from "../../lib/useOwnerResource";
import OwnerPage from "../../components/OwnerPage";
import DocumentFileActions from "../../components/DocumentFileActions";
import {isStoredDocumentReference} from "@shared/document-files";

export default function ContratsFinanciers(){return <OwnerPage><ContratsContent/></OwnerPage>;}
function ContratsContent() {
  const { user } = useAuth();
  const client=trpc.useUtils().client;
  const [selected,setSelected]=useState<number|null>(null);
  const contratsLoa=useOwnerResource(signal=>client.financeplus.mesContrats.query(undefined,{signal}));
  const demandesFractionne=useOwnerResource(signal=>client.installments.mine.query(undefined,{signal}));
  const detail=useOwnerResource(signal=>selected!==null&&contratsLoa.data?.some(c=>c.id===selected)?client.financeplus.contrat.query({id:selected},{signal}):Promise.resolve(null),String(selected));

  const isLoading = contratsLoa.isLoading || demandesFractionne.isLoading;
  const vide = (contratsLoa.data ?? []).length === 0 && (demandesFractionne.data ?? []).length === 0;

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/finance" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Finance</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><FileText size={20} className="text-[#D4AF37]" /> Contrats financiers</h1>
      </div>
      <div className="px-4 mt-4 space-y-2">
        {!user ? (
          <p className="text-center text-sm text-[#6B7280] mt-4">Connecte-toi pour voir tes contrats financiers.</p>
        ) : isLoading ? (
          <p className="text-center text-sm text-[#6B7280] mt-4">Chargement…</p>
        ) : contratsLoa.isError || demandesFractionne.isError ? (<p role="alert" className="rounded-xl bg-white p-4 text-sm">Registre momentanément indisponible. <button className="underline" onClick={()=>{contratsLoa.refetch();demandesFractionne.refetch();}}>Réessayer</button></p>) : vide ? (
          <p className="rounded-xl bg-white border border-[#E5E7EB] p-4 text-center text-sm text-[#6B7280]">Aucun contrat financier pour le moment.</p>
        ) : (
          <>
            {(contratsLoa.data ?? []).map((c) => (
              <article key={`loa-${c.id}`} className="rounded-xl bg-white border border-[#E5E7EB] p-3"><button type="button" className="flex items-center gap-3 w-full text-left" aria-expanded={selected===c.id} onClick={()=>setSelected(selected===c.id?null:c.id)}>
                <Clock size={14} className="text-purple-600" />
                <div className="flex-1">
                  <h3 className="text-sm text-[#111]">LOA {c.vehiculeMarque ?? ""} {c.vehiculeModele ?? ""}</h3>
                  <p className="text-[9px] text-[#6B7280]">Statut : {c.status} · {new Date(c.createdAt).toLocaleDateString("fr-FR")}</p>
                </div>
              </button>{selected===c.id&&<section className="mt-3 space-y-3 border-t pt-3">{detail.isLoading?<p>Chargement…</p>:detail.error?<p role="alert">{detail.error} <button type="button" className="underline" onClick={detail.refetch}>Réessayer</button></p>:detail.data?<><h4 className="font-bold text-sm">Documents originaux liés au contrat</h4>{detail.data.documents.length?detail.data.documents.map(d=><div key={d.id} className="border rounded-lg p-2 space-y-1"><p className="text-sm break-words">{d.nom} · {d.statut}</p>{isStoredDocumentReference(d.url)?<DocumentFileActions url={d.url} name={d.nom??"document"}/>:<p className="text-xs text-slate-600">Fichier non disponible depuis ce registre.</p>}</div>):<p className="text-sm text-slate-600">Aucun document enregistré pour ce contrat.</p>}</>:<p>Contrat indisponible.</p>}<Link className="text-sm font-bold underline" to="/finance/l-o-a-finance">Consulter le service LOA</Link></section>}</article>
            ))}
            {(demandesFractionne.data ?? []).map((d) => (
              <div key={`fr-${d.id}`} className="rounded-xl bg-white border border-[#E5E7EB] p-3 flex items-center gap-3">
                <CreditCard size={14} className="text-blue-600" />
                <div className="flex-1">
                  <h3 className="text-sm text-[#111]">Demande de fractionné {d.nbEcheances}x — {d.montantTotal} {d.currency||"Devise non renseignée"}</h3>
                  <p className="text-[9px] text-[#6B7280]">Statut : {d.status} · {new Date(d.createdAt).toLocaleDateString("fr-FR")}</p>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
