import {useState} from "react";
import {Link,useNavigate,useParams} from "react-router-dom";
import {FileCheck2,Search,ShieldAlert,ShieldCheck} from "lucide-react";
import {trpc} from "../lib/trpc";

const validRef=(ref:string)=>/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(ref);
const TYPE_LABEL:Record<string,string>={facture:"Facture",facture_avoir:"Avoir",avoir:"Avoir",devis:"Devis",contrat_vente:"Contrat de vente",contrat_location:"Contrat de location",attestation:"Attestation",recu:"Reçu",bon_commande:"Bon de commande",bon_livraison:"Bon de livraison"};
type PublicDocument={reference:string;typeCode:string;status:string;version:number;issuedAt?:Date|string|null};

export function DocumentVerificationResult({state,doc}:{state:"idle"|"loading"|"error"|"invalid"|"valid";doc?:PublicDocument}){
 if(state==="loading")return <div role="status" className="rounded-2xl bg-slate-50 p-5 text-slate-600">Vérification en cours…</div>;
 if(state==="error")return <div role="alert" className="rounded-2xl bg-amber-50 p-5 text-amber-900">Le registre n’est pas accessible pour le moment. Réessayez plus tard.</div>;
 if(state==="invalid")return <div role="status" className="rounded-2xl bg-slate-100 p-5 text-slate-900"><ShieldAlert className="mb-2"/><h2 className="font-bold">Document non vérifiable</h2><p className="text-sm mt-2">Aucun document officiel actuellement vérifiable pour cette référence. Vérifiez le numéro ou contactez l’émetteur. Un brouillon n’est pas une preuve d’émission.</p></div>;
 if(state==="valid"&&doc&&["emis","signe"].includes(doc.status))return <div role="status" className="rounded-2xl bg-emerald-50 p-5 text-emerald-950">
  <ShieldCheck className="mb-2" /><h2 className="font-bold">Référence vérifiée dans le registre</h2>
  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
   <dt>Référence</dt><dd className="break-all font-bold">{doc.reference}</dd>
   <dt>Type</dt><dd className="font-semibold">{TYPE_LABEL[doc.typeCode]??"Document"}</dd>
   <dt>Statut</dt><dd className="font-semibold">{doc.status==="signe"?"Signé":"Émis"}</dd>
   <dt>Version</dt><dd>{doc.version}</dd>
   {doc.issuedAt&&<><dt>Date d’émission</dt><dd>{new Date(doc.issuedAt).toLocaleDateString("fr-FR")}</dd></>}
  </dl>
  <p className="mt-4 text-xs">Cette vérification confirme la référence et son état dans le registre, pas le contenu d’un fichier présenté. Aucun montant ni renseignement personnel n’est affiché.</p>
 </div>;
 return null;
}

export default function VerifierDocument(){
 const {reference=""}=useParams<{reference:string}>();
 const navigate=useNavigate();
 const [input,setInput]=useState(reference);
 const formatValide=validRef(reference);
 const query=trpc.documentOs.verify.useQuery({reference:formatValide?reference:"INVALID"},{enabled:formatValide,retry:false,staleTime:0});
 const state=!reference?"idle":!formatValide?"invalid":query.isLoading?"loading":query.isError?"error":query.data?.valid?"valid":"invalid";
 return <section className="min-h-screen bg-gradient-to-b from-slate-100 to-white px-4 py-8 pb-24">
  <div className="max-w-xl mx-auto rounded-3xl bg-white p-5 sm:p-8 shadow-sm">
   <div className="flex items-center gap-3 mb-5"><div className="rounded-2xl bg-[#111] p-3 text-[#D4AF37]"><FileCheck2 size={26}/></div><div><p className="text-xs font-bold tracking-widest text-[#9A7624] uppercase">MKA.P-MS · Documents</p><h1 className="text-2xl font-black text-[#111]">Vérifier un document</h1></div></div>
   <p className="text-sm text-slate-600 mb-5">Indiquez la référence figurant sur votre document. Aucune connexion ni donnée personnelle n’est nécessaire.</p>
   <form onSubmit={e=>{e.preventDefault();const clean=input.trim();if(validRef(clean))navigate("/verifier-document/"+encodeURIComponent(clean));}} className="space-y-2 mb-5">
    <label htmlFor="document-reference" className="font-semibold text-sm text-slate-900">Référence du document</label>
    <input id="document-reference" value={input} onChange={e=>setInput(e.target.value)} maxLength={64} className="w-full rounded-xl border border-slate-300 p-3 text-base" autoComplete="off" placeholder="Référence inscrite sur le document" />
    <button type="submit" disabled={!validRef(input.trim())} className="w-full rounded-xl bg-[#111] text-[#D4AF37] font-semibold p-3.5 flex justify-center items-center gap-2 disabled:opacity-50"><Search size={18}/> Vérifier</button>
   </form>
   <DocumentVerificationResult state={state} doc={query.data?.valid?query.data.document:undefined}/>
   {state==="error"&&<button type="button" className="text-sm font-bold text-slate-800 underline mt-3" onClick={()=>query.refetch()}>Réessayer la vérification</button>}
   <Link to="/aide" className="inline-flex mt-5 text-sm font-bold text-slate-800 underline">Besoin d’aide ?</Link>
  </div>
 </section>;
}
