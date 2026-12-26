import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ClipboardList, ChevronRight, Users } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import { canAccessModule } from "@shared/permissions";
import { orderPortalCapabilities } from "@shared/order-portal-access";
import "./Portail.css";
const ROOT="/vehicule-sur-commande";
const STATUT_LABEL: Record<string,string>={vehicule_selectionne:"Véhicule sélectionné",disponibilite_confirmee:"Disponibilité confirmée",documents_controles:"Documents contrôlés",prix_marge_valides:"Prix et marge validés",commande_fournisseur_creee:"Commande fournisseur créée",vehicule_en_preparation:"En préparation",transport_organise:"Transport organisé",inspection_realisee:"Inspection réalisée",pret_visite_livraison:"Prêt pour visite/livraison",decision_finale:"Décision finale",vendue:"Vendue",retour_en_cours:"Retour en cours",retournee:"Retournée",remise_en_stock:"Remise en stock",annulee:"Annulée",litige:"Litige",remboursee:"Remboursée"};
export default function MesVehiculesEmploye(){
 const {user,isSessionLoading}=useAuth();
 const cap=orderPortalCapabilities(user?.role);
 const allowed=cap.internal&&canAccessModule(user?.role,"back_office");
 const [params,setParams]=useSearchParams();
 const queue=params.get("vue")==="attributions";
 const own=trpc.orderEngine.mesVehiculesAttribues.useQuery(undefined,{enabled:allowed&&!queue});
 const file=trpc.orderEngine.fileAttributions.useQuery(undefined,{enabled:allowed&&queue});
 const staff=trpc.admin.staffList.useQuery(undefined,{enabled:allowed&&queue&&cap.direction});
 const [confirmation,setConfirmation]=useState<{id:number;reference:string;target:number}|null>(null);
 const [employee,setEmployee]=useState("");
 const utils=trpc.useUtils();
 const assign=trpc.orderEngine.attribuerEmploye.useMutation({onSuccess:()=>{setConfirmation(null);setEmployee("");void utils.orderEngine.fileAttributions.invalidate();void utils.orderEngine.mesVehiculesAttribues.invalidate();}});
 const query=queue?file:own;
 if(!allowed&&!isSessionLoading)return <div className="p-5 min-h-screen"><p>Accès interne non autorisé.</p><Link to={ROOT} className="underline">Retour au catalogue</Link></div>;
 return <div className="order-portal"><header className="order-hero"><div className="order-hero__content"><Link className="order-ghost" to={ROOT}><ChevronLeft size={15}/> Portail sur commande</Link><h1>{queue?(cap.direction?"File de commandes et attributions":"Dossiers à prendre en charge"):"Mes véhicules attribués"}</h1><p>{queue?"Consultez les 200 dossiers autorisés les plus récents. Toute attribution exige une confirmation explicite.":"Consultez les dossiers qui vous sont effectivement confiés."}</p></div></header>
 <main className="order-main order-section"><div className="order-empty__actions mb-3"><button className={queue?"order-outline":"order-primary"} onClick={()=>setParams({})}>Mes dossiers</button><button className={queue?"order-primary":"order-outline"} onClick={()=>setParams({vue:"attributions"})}>{cap.direction?"Toutes les attributions":"À prendre en charge"}</button></div>
 {isSessionLoading||query.isLoading?<p className="order-empty">Chargement…</p>:query.isError?<div className="order-empty"><strong>Impossible de charger les dossiers.</strong><button className="order-outline" onClick={()=>query.refetch()}>Réessayer</button></div>:!query.data?.length?<div className="order-empty"><ClipboardList size={32}/><strong>{queue?"Aucun dossier dans cette file actuellement.":"Aucun véhicule attribué pour l'instant."}</strong><p>Le suivi s'alimente à partir des commandes enregistrées.</p><Link className="order-outline" to={ROOT}>Retour au portail</Link></div>:<div className="grid gap-3 md:grid-cols-2">{query.data.map(c=><article key={c.id} className="rounded-xl border border-slate-200 bg-white p-3 min-w-0">
 <div className="flex flex-wrap gap-2 justify-between items-start"><div className="min-w-0 break-words"><p className="font-bold">{c.reference}</p><p className="text-xs text-slate-600">{new Date(c.updatedAt).toLocaleDateString("fr-FR")}</p></div><span className="text-xs text-slate-600">{STATUT_LABEL[c.status]??c.status}</span></div>
 {queue&&<p className="mt-2 text-sm">{c.assignedEmployeeId? `Attribué à l’employé #${c.assignedEmployeeId}`:"Non attribué"}</p>}
 <div className="mt-3 flex flex-wrap items-center gap-2">
 {(cap.direction||c.assignedEmployeeId===user?.id)&&<Link className="order-outline" to={ROOT+"/mes-vehicules/"+c.id}>Ouvrir <ChevronRight size={15}/></Link>}
 {queue&&!c.assignedEmployeeId&&user&&<button type="button" className="order-primary" disabled={assign.isPending} onClick={()=>setConfirmation({id:c.id,reference:c.reference,target:user.id})}>Prendre en charge <Users size={15}/></button>}
 {queue&&cap.direction&&<button type="button" className="order-outline" onClick={()=>{setEmployee("");setConfirmation({id:c.id,reference:c.reference,target:0});}}>Attribuer à un employé</button>}
 </div></article>)}</div>}
 {confirmation&&<div role="region" aria-label="Confirmation d'attribution" className="mt-4 rounded-xl border border-[#d6b966] bg-[#fffcf1] p-4 space-y-3"><strong>Confirmer l'attribution de {confirmation.reference} ?</strong>
 {confirmation.target===0?<label className="order-field">Employé interne<select className="input w-full min-w-0" value={employee} onChange={e=>setEmployee(e.target.value)}><option value="">{staff.isLoading?"Chargement…":staff.isError?"Liste indisponible":"Choisissez un employé"}</option>{(staff.data??[]).filter(s=>["employee","admin","super_admin"].includes(s.role)).map(s=><option key={s.id} value={s.id}>{s.name} — #{s.id}</option>)}</select></label>:<p>Attribuer ce dossier à votre compte.</p>}
 <div className="flex flex-wrap gap-2"><button className="order-outline" onClick={()=>setConfirmation(null)}>Annuler</button><button className="order-primary" disabled={assign.isPending||!confirmation.target&&(!Number.isSafeInteger(Number(employee))||Number(employee)<=0)} onClick={()=>assign.mutate({orderItemId:confirmation.id,employeeId:confirmation.target||Number(employee)})}>Confirmer</button></div></div>}
 {assign.isError&&<p role="alert" className="mt-3 text-red-700">{assign.error.message}</p>}{assign.isSuccess&&<p role="status" className="mt-3 text-green-700">Attribution enregistrée.</p>}
 </main></div>;
}
