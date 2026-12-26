import {useEffect,useRef,useState} from "react";
import {Download,Eye,FileText,Share2} from "lucide-react";
import {getToken,useAuth} from "../lib/auth";
import {tracerEdition} from "../lib/documents";
import {renderConsultationPdf,type ConsultationSheet} from "../lib/documentPdfBinary";
type Prepared={blob:Blob;url:string;name:string;token:string;file?:File};
/** User chooses a second explicit action once the asynchronous file exists. */
export default function ConsultationPdfActions({sheet,filename="journal-comptable-selection"}:{sheet:ConsultationSheet;filename?:string}){
 const {token}=useAuth();const [prepared,setPrepared]=useState<Prepared|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const currentRef=useRef(false),pending=useRef(false),urlRef=useRef<string|null>(null);
 useEffect(()=>{currentRef.current=true;return()=>{currentRef.current=false;if(urlRef.current){URL.revokeObjectURL(urlRef.current);urlRef.current=null;}};},[token]);
 const current=()=>currentRef.current&&!!token&&token===getToken();
 async function prepare(){if(!current()||pending.current)return;pending.current=true;setBusy(true);setError("");try{
  const now=new Date(),blob=await renderConsultationPdf(sheet,now);if(!current())return;const name=`${filename}-${now.toISOString().slice(0,19).replace(/[:T]/g,"-")}.pdf`;
  if(urlRef.current)URL.revokeObjectURL(urlRef.current);const url=URL.createObjectURL(blob);urlRef.current=url;
  const file=typeof File!=="undefined"?new File([blob],name,{type:"application/pdf"}):undefined;
  setPrepared({blob,url,name,token:token!,file});tracerEdition({typeCode:"export_donnees",canal:"fichier",titre:sheet.titre,referenceEcran:name,lignes:sheet.lignes.length});
 }catch{if(current())setError("La préparation du PDF a échoué. Réessayez ou utilisez le CSV pour tableur.");}finally{pending.current=false;if(current())setBusy(false);}}
 const ready=!!prepared&&prepared.token===token&&token===getToken();let share=false;
 if(ready&&prepared?.file&&typeof navigator.share==="function"&&typeof navigator.canShare==="function")try{share=navigator.canShare({files:[prepared.file]});}catch{/* PDF sharing not supported */}
 async function partager(){if(!ready||!prepared?.file||!share)return;setError("");try{await navigator.share({files:[prepared.file],title:sheet.titre});}catch(e){if(current()&&!(e instanceof DOMException&&e.name==="AbortError"))setError("Partage indisponible. Vous pouvez ouvrir ou télécharger le PDF.");}}
 return <div className="space-y-2"><button type="button" disabled={busy||!token||!sheet.lignes.length} onClick={()=>void prepare()} className="inline-flex items-center gap-2 rounded-lg bg-[#102334] px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50"><FileText size={17}/>{busy?"Préparation…":ready?"Préparer à nouveau le PDF":"Préparer le PDF de consultation"}</button>{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}{ready&&prepared&&<div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50 p-3"><p role="status" className="break-all text-sm font-bold text-sky-950">PDF de consultation prêt : {prepared.name}</p><p className="text-xs text-slate-600">Ouvrez le fichier pour le lire. Sur iPhone/iPad, le menu Partager permet de l’enregistrer dans Fichiers si le navigateur n’effectue pas un téléchargement direct.</p><div className="flex flex-wrap gap-2"><a aria-label="Ouvrir le PDF" className="inline-flex items-center gap-1 rounded-lg bg-white border px-3 py-2 text-sm font-bold" href={prepared.url} target="_blank" rel="noopener noreferrer"><Eye size={16}/> Ouvrir le PDF</a><a aria-label="Télécharger le PDF" className="inline-flex items-center gap-1 rounded-lg bg-white border px-3 py-2 text-sm font-bold" href={prepared.url} download={prepared.name}><Download size={16}/> Télécharger</a>{share&&<button type="button" onClick={()=>void partager()} className="inline-flex items-center gap-1 rounded-lg bg-white border px-3 py-2 text-sm font-bold"><Share2 size={16}/> Partager</button>}</div></div>}</div>;
}
