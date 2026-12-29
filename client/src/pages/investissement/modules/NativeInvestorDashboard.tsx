import { ArrowRight, Banknote, ClipboardCheck, FileText, Layers, ShieldCheck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { getToken,useAuth } from "../../../lib/auth";
import { trpc } from "../../../lib/trpc";
import { useScopedRead } from "../../../lib/useScopedRead";
import { CandidaturesView } from "./Candidatures";
import { LABEL_STATUT } from "./MesInvestissements";
const TAB=(name:string)=>`/investissement?onglet=${name}`;
const KYC_LABEL:Record<string,string>={non_demarre:"Non commencé",en_cours:"En cours",en_validation:"En validation",valide:"Validé",refuse:"Refusé",expire:"Expiré"};
const date=(v:Date|string|null|undefined)=>{if(!v)return null;const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleDateString("fr-FR"):null;};
function cents(value:unknown):bigint|null {const s=String(value);if(!/^-?\d+(?:\.\d{1,2})?$/.test(s))return null;const sign=s.startsWith("-")?-1n:1n;const [whole,fraction=""]=s.replace(/^-/,'').split('.');return sign*(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')));}
function currencyText(n:bigint,devise:string){const abs=n<0n?-n:n;return `${n<0n?"−":""}${(abs/100n).toLocaleString("fr-FR")},${String(abs%100n).padStart(2,"0")} ${devise}`;}
function useNativeInvestorData(){
 const client=trpc.useUtils().client;
 return {profil:useScopedRead(true,"native-investor-profil",signal=>client.investment.monStatutKyc.query(undefined,{signal})),investissements:useScopedRead(true,"native-investor-dossiers",signal=>client.investment.mesInvestissements.query(undefined,{signal})),ledger:useScopedRead(true,"native-investor-ledger",signal=>client.investment.monLedger.query(undefined,{signal})),versements:useScopedRead(true,"native-investor-versements",signal=>client.investment.mesVersements.query(undefined,{signal})),candidatures:useScopedRead(true,"native-investor-candidatures",signal=>client.investment.mineCandidatures.query(undefined,{signal}))};
}
function Value({label,value,detail,to,icon:Icon}:{label:string;value:string;detail:string;to:string;icon:typeof Wallet}){return <Link to={to} className="mka-investor-overview-tile"><span className="mka-investor-tile-icon"><Icon size={20} aria-hidden="true"/></span><span>{label}</span><strong>{value}</strong><small>{detail}</small><ArrowRight size={16} aria-hidden="true" className="mka-investor-tile-arrow"/></Link>}
/** Only mounted inside the exact authenticated native Investor account shell.
 * Reads the same owner-scoped investment/KYC engines; never reads Direction. */
export function NativeInvestorDashboard(){
 const {token}=useAuth();const {profil,investissements,ledger,versements,candidatures}=useNativeInvestorData();
 const create=trpc.investment.devenirInvestisseur.useMutation({onSuccess:()=>{if(token===getToken()){profil.refetch();investissements.refetch();ledger.refetch();versements.refetch();}}});
 const confirmed=investissements.data?.filter(i=>i.isDemo===false)??[];
 const ids=new Set(confirmed.map(i=>i.id));
 const realLedger=ledger.data?.filter(l=>ids.has(l.investmentId))??[];const realPayouts=versements.data?.filter(p=>ids.has(p.investmentId))??[];
 const totals=new Map<string,bigint>();let unknown=false;
 for(const row of realLedger){const amount=cents(row.montantNet);if(amount===null||!/^[A-Z]{3}$/.test(row.devise)){unknown=true;continue;}totals.set(row.devise,(totals.get(row.devise)??0n)+amount);}
 const next=realPayouts.filter(p=>p.statut==="en_attente"&&date(p.datePrevue)).sort((a,b)=>new Date(a.datePrevue).getTime()-new Date(b.datePrevue).getTime())[0];
 const pending=confirmed.filter(i=>["AWAITING_SIGNATURE","AWAITING_PAYMENT","EXPIRING"].includes(i.status));
 const docs=confirmed.filter(i=>Number.isSafeInteger(i.contractDocumentId)&&Number(i.contractDocumentId)>0);
 const realReady=!!investissements.data&&!investissements.isLoading&&!investissements.isError;
 const kycStatus=profil.data===null?"Profil absent":profil.data?KYC_LABEL[profil.data.statut]??"Statut non reconnu":profil.isError?"Indisponible":"Chargement…";
 const label=(read:{isLoading:boolean;isError:boolean;data?:unknown},value:string)=>read.isError?"Indisponible":read.isLoading||read.data===undefined?"Chargement…":value;
 const ledgerValue=realReady?label(ledger,String(realLedger.length)):investissements.isError?"Indisponible":"Chargement…";
 const payoutValue=realReady?label(versements,next?date(next.datePrevue)??"Date non renseignée":"Aucun prévu"):investissements.isError?"Indisponible":"Chargement…";
 return <div className="mka-investor-dashboard" data-testid="native-investor-dashboard">
  <section className="mka-investor-overview" aria-label="Synthèse du compte"><div className="mka-investor-overview-title"><p>Votre suivi contractuel</p><h2>Vue d’ensemble</h2><p>Vos dossiers réellement enregistrés, sans valorisation fictive ni rendement garanti.</p></div><div className="mka-investor-overview-grid">
   <Value label="Candidatures récentes" value={label(candidatures,String(candidatures.data?.length??0))} detail="100 dernières demandes au maximum" to={TAB("dashboard")+"#candidatures"} icon={ClipboardCheck}/>
   <Value label="Contrats actifs" value={label(investissements,String(confirmed.filter(i=>i.status==="ACTIVE").length))} detail="Droits réels, hors démonstration" to={TAB("investissements")} icon={Layers}/>
   <Value label="Mouvements enregistrés" value={ledgerValue} detail="Grand livre, hors démonstration" to={TAB("ledger")} icon={Wallet}/>
   <Value label="Prochain versement" value={payoutValue} detail="Date prévue, non garantie" to={TAB("versements")} icon={Banknote}/>
  </div></section>
  <section className="mka-investor-dashboard-card" aria-label="Actions et vérification"><div className="mka-investor-dashboard-heading"><h2>Actions et suivi</h2><span className="mka-investor-status-pill">{kycStatus}</span></div>
   {profil.isError?<p role="alert">Vérification indisponible. <button onClick={profil.refetch} type="button">Réessayer</button></p>:profil.isLoading?<p role="status">Vérification du profil…</p>:profil.data===null?<div className="mka-investor-action-row"><ShieldCheck size={23} aria-hidden="true"/><div><h3>Créer mon profil investisseur</h3><p>La création d’un profil ne crée aucun droit économique ni contrat.</p><button className="mka-investor-account-primary" type="button" disabled={create.isPending||token!==getToken()} onClick={()=>{if(token===getToken())create.mutate({});}}>{create.isPending?"Création…":"Créer mon profil investisseur"}</button>{create.isError&&<p role="alert">Création non confirmée. Réessayez.</p>}</div></div>:<Link to={TAB("kyc")} className="mka-investor-action-row"><ShieldCheck size={23} aria-hidden="true"/><span><strong>{profil.data?.statut==="valide"?"Profil vérifié":"Vérification du profil"}</strong><small>Statut et justificatifs · ne vaut pas validation du contrat</small></span><ArrowRight size={17} aria-hidden="true"/></Link>}
   {realReady&&pending.length>0&&<Link to={TAB("investissements")} className="mka-investor-action-row"><FileText size={23} aria-hidden="true"/><span><strong>{pending.length} dossier{pending.length>1?"s":""} à consulter</strong><small>Signature, paiement ou échéance indiqués dans le statut contractuel. Aucune action automatique.</small></span><ArrowRight size={17} aria-hidden="true"/></Link>}
   {realReady&&confirmed.length===0&&<p>Aucun investissement MKA.P-MS enregistré. Il n’existe aucun contrat rattaché en dehors des dossiers de démonstration éventuels.</p>}
  </section>
  <CandidaturesView dossiers={candidatures}/>
  <section className="mka-investor-dashboard-card" aria-label="Dossiers contractuels"><div className="mka-investor-dashboard-heading"><h2>Mes dossiers contractuels</h2><Link to={TAB("investissements")}>Voir tous <ArrowRight size={14} aria-hidden="true"/></Link></div>
   {investissements.isLoading?<p role="status">Chargement…</p>:investissements.isError?<p role="alert">Dossiers indisponibles. <button type="button" onClick={investissements.refetch}>Réessayer</button></p>:!confirmed.length?<p>Aucun dossier contractuel réel rattaché à votre compte.</p>:<div className="mka-investor-contract-list">{confirmed.slice(-3).reverse().map(i=><article key={i.id}><div><h3>{i.universeId} · {i.countryCode}</h3><p>{date(i.startAt)??"Début non défini"} → {date(i.endAt)??"Fin non définie"}</p></div><span className="mka-investor-status-pill">{LABEL_STATUT[i.status]??"Statut non reconnu"}</span></article>)}</div>}
   {investissements.data?.some(i=>i.isDemo===true)&&<p role="status">Des dossiers de démonstration sont disponibles dans Mes investissements : ils ne confèrent aucun droit économique réel et ne sont pas inclus dans la synthèse.</p>}
   {docs.length>0&&<div className="mka-investor-document-note"><FileText size={20} aria-hidden="true"/><div><strong>{docs.length} dossier{docs.length>1?"s":""} avec document contractuel rattaché</strong><p>Aucun téléchargement contractuel direct n’est confirmé ici. Demandez l’accès au document via votre assistance.</p><Link to="/aide#contact">Contacter l’assistance</Link></div></div>}
  </section>
  <section className="mka-investor-dashboard-card" aria-label="Grand livre et versements"><div className="mka-investor-dashboard-heading"><h2>Grand livre et versements</h2><Link to={TAB("ledger")}>Détails <ArrowRight size={14} aria-hidden="true"/></Link></div><p>Net enregistré dans les mouvements des contrats réels, par devise. Pas un solde bancaire, ni des fonds disponibles ou un rendement garanti.</p>
   {!realReady||ledger.isLoading?<p role="status">{investissements.isError?"Données contractuelles indisponibles.":"Chargement des mouvements…"}</p>:ledger.isError?<p role="alert">Mouvements indisponibles. <button type="button" onClick={ledger.refetch}>Réessayer</button></p>:totals.size?<ul className="mka-investor-money-list">{[...totals].map(([devise,montant])=><li key={devise}><span>{devise}</span><strong>{currencyText(montant,devise)}</strong></li>)}</ul>:<p>Aucun mouvement réel enregistré pour les contrats rattachés.</p>}
   {unknown&&<p role="status">Certains mouvements ne peuvent pas être totalisés ; consultez les écritures originales.</p>}
   <Link to={TAB("versements")} className="mka-investor-action-row"><Banknote size={22} aria-hidden="true"/><span><strong>Mes versements</strong><small>Dates, devises et statuts enregistrés</small></span><ArrowRight size={16} aria-hidden="true"/></Link>
  </section>
  <section className="mka-investor-dashboard-card" aria-label="Compte et justificatifs"><h2>Mon compte</h2><div className="mka-investor-account-links"><Link to="/compte?tab=profil&section=infos">Profil du compte</Link>{profil.data&&<Link to="/documents">Justificatifs du compte</Link>}<Link to="/parametres">Paramètres</Link><Link to="/confidentialite">Confidentialité</Link><Link to={TAB("assistant")}>Assistant investisseur</Link></div></section>
 </div>;
}
