import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {trpc} from "../../../lib/trpc";
import {getToken,useAuth} from "../../../lib/auth";
import {useScopedRead} from "../../../lib/useScopedRead";

const CATALOGUE=[
 {title:"Railway",detail:"OAuth officiel : accès projet en lecture. Application OAuth dédiée à enregistrer ; aucune connexion personnelle active."},
 {title:"Boîte mail (Google)",detail:"Autorisation Gmail limitée à la lecture nécessaire. Vérification Google et contrat requis ; aucun accès actif."},
 {title:"Shopify",detail:"Application Shopify installée et autorisation par boutique. Aucune connexion active ; pas de mot de passe demandé."},
 {title:"MKA.P-MS SHOP",detail:"Câble de service isolé existant (Direction). Consentement par compte à raccorder ; aucun droit transféré automatiquement."},
 {title:"MKA.P-MS MAIN",detail:"Votre session personnelle est déjà authentifiée ; les droits existants restent limités à votre rôle."},
 {title:"Google Play Console",detail:"Compte de service/API Play distinct du compte utilisateur. Connexion personnelle non configurée ; aucun accès ni publication depuis ce portail."},
];
type RepoSnapshot={repository:string;defaultBranch:string;defaultCommit:string|null;branches:{name:string;commit:string|null;protected:boolean}[]|null;pullRequests:{number:number;state:string;title:string;draft:boolean;headCommit:string|null;updatedAt:string}[]|null};
const btn="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold disabled:opacity-50";
export function DeveloperConsent(){
 const {user,token}=useAuth();
 const utils=trpc.useUtils();
 const status=useScopedRead(!!user,"developer-consent",signal=>utils.client.developerConsent.status.query(undefined,{signal}));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[repo,setRepo]=useState<string[]>([]),[selected,setSelected]=useState(""),[runs,setRuns]=useState<{repository:string;runs:{id:number|null;name:string;status:string;conclusion:string|null;createdAt:string;commit:string|null}[]}|null>(null);
 const [snapshot,setSnapshot]=useState<RepoSnapshot|null>(null);
 const mounted=useRef(false);useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 useEffect(()=>{setMessage("");setRepo([]);setSelected("");setRuns(null);setSnapshot(null);setBusy(false)},[token,user?.id]);
 const s=status.data,c=s?.connection;
 useEffect(()=>{setSnapshot(null);setRuns(null)},[c?.selectedRepository,c?.expired,s?.tier]);
 async function act(kind:"begin"|"finish"|"repos"|"select"|"snapshot"|"runs"|"disconnect"){
  if(busy||!token||getToken()!==token)return;
  const valid=()=>mounted.current&&getToken()===token;
  setBusy(true);setMessage("");
  try{
   if(kind==="begin"){
    const r=await utils.client.developerConsent.beginGithub.mutate();
    if(!valid())return;
    const url=new URL(r.url);if(url.origin!=="https://github.com"||url.pathname!=="/login/oauth/authorize")throw Error("Portail non vérifié.");
    window.location.assign(url.href);return;
   }
   if(kind==="finish"){await utils.client.developerConsent.finishGithub.mutate();if(valid()){setMessage("Autorisation GitHub personnelle enregistrée. Choisissez un dépôt.");status.refetch();}}
   if(kind==="repos"){const rows=await utils.client.developerConsent.repositories.query();if(valid()){setRepo(rows);setSelected(c?.selectedRepository??rows[0]??"");setRuns(null);}}
   if(kind==="select"&&selected){await utils.client.developerConsent.selectRepository.mutate({repository:selected});if(valid()){setRuns(null);setSnapshot(null);setMessage("Dépôt de lecture sélectionné.");status.refetch();}}
   if(kind==="snapshot"&&c?.selectedRepository){setSnapshot(null);const r=await utils.client.developerConsent.repositorySnapshot.query({repository:c.selectedRepository});if(valid())setSnapshot(r);}
   if(kind==="runs"){const r=await utils.client.developerConsent.workflowRuns.query();if(valid())setRuns(r);}
   if(kind==="disconnect"){const r=await utils.client.developerConsent.disconnectGithub.mutate();if(valid()){setRepo([]);setSelected("");setRuns(null);setSnapshot(null);setMessage(r.remoteRevoked?"Connexion supprimée et jeton révoqué chez GitHub.":"Connexion locale supprimée. Vérifiez la révocation dans les applications autorisées de GitHub.");status.refetch();}}
  }catch(e){if(valid())setMessage(e instanceof Error?e.message:"Opération indisponible.");}
  finally{if(valid())setBusy(false);}
 }
 return <section id="alhud-developer-consent" className="rounded-xl border border-slate-200 bg-white p-3 md:p-4 space-y-3">
 <h2 className="text-base font-black">Connecter mes outils</h2><p className="text-xs text-slate-600">Autorisez chaque service depuis son portail officiel, avec votre propre compte. Les accès restent personnels, révocables et limités ; aucun token à coller dans le chat. Ce portail n’autorise ni modification de fichiers, ni fusion, ni déploiement, ni lancement de workflow. Les données lues restent dans votre session : elles ne sont pas envoyées automatiquement à une IA.</p>
 {status.isLoading?<p role="status" className="text-sm">Vérification…</p>:status.isError?<p role="alert" className="text-sm">État indisponible. <button className="underline" onClick={status.refetch}>Réessayer</button></p>:s&&<>
 <div className="rounded-xl border border-slate-200 p-3 space-y-2"><strong>GitHub App</strong><p className="text-xs text-slate-600">Dépôts choisis par le compte GitHub, permissions de lecture uniquement. Dev Solo : un dépôt actif. Dev Pro et Studio : choix des dépôts autorisés et lecture des exécutions CI/CD. Aucune automatisation. Les branches et les demandes de fusion sont consultables uniquement si les permissions de lecture sont effectivement accordées. Si le navigateur intégré refuse le portail, utilisez le site web officiel.</p>
 <p className="text-sm font-bold">{!s.configured?"Application OAuth non configurée":c?(c.expired?"Autorisation expirée":"Autorisation personnelle enregistrée"):s.pendingReady?"Consentement reçu, validation requise":s.pending?"Consentement en attente":"Non connecté"}</p>
 {!s.tier&&<p className="text-xs">Forfait développeur IA payé, actif et crédits disponibles requis. <Link className="font-bold underline" to="/ia/abonnements">Consulter les offres existantes</Link>.</p>}
 {s.configured&&s.tier&&!c&&!s.pendingReady&&(s.portalOrigin===window.location.origin?<button className={btn} disabled={busy} onClick={()=>void act("begin")}>Autoriser GitHub</button>:s.portalOrigin&&<a href={s.portalOrigin+"/intelligence?connecteurs=1"} className="text-sm font-bold underline">Ouvrir le portail officiel de connexion</a>)}
 {s.configured&&s.tier&&s.pendingReady&&<button className={btn} disabled={busy} onClick={()=>void act("finish")}>Finaliser mon autorisation GitHub</button>}
 {c&&<><p className="text-xs break-all">Compte : {c.login} · expire le {new Date(c.expiresAt).toLocaleString("fr-FR")}</p>{c.selectedRepository&&<p className="text-xs break-all">Dépôt sélectionné : {c.selectedRepository}</p>}
 {s.configured&&s.tier&&!c.expired&&<div className="space-y-2"><button className={btn} disabled={busy} onClick={()=>void act("repos")}>Lister mes dépôts autorisés</button>{repo.length>0&&<><label className="block text-xs font-bold">Dépôt à lire<select className="input w-full mt-1" value={selected} onChange={e=>setSelected(e.target.value)}>{repo.map(r=><option key={r} value={r}>{r}</option>)}</select></label><button className={btn} disabled={busy||!selected} onClick={()=>void act("select")}>Sélectionner ce dépôt</button></>}{c.selectedRepository&&<button className={btn} disabled={busy} onClick={()=>void act("snapshot")}>Lire le dépôt sélectionné</button>}
 {snapshot&&snapshot.repository===c.selectedRepository&&<section aria-label="État du dépôt" className="space-y-2 rounded-lg border p-3 break-words min-w-0">
 <h3 className="font-bold text-sm">État du dépôt · lecture seule</h3><p className="text-xs break-all">{snapshot.repository}</p><p className="text-xs">Branche principale : {snapshot.defaultBranch} · {snapshot.defaultCommit?.slice(0,12)??"Commit non fourni"}</p>
 <strong className="block text-xs">Branches (10 au maximum)</strong>{snapshot.branches===null?<p className="text-xs">Permission de lecture des branches non accordée.</p>:snapshot.branches.length===0?<p className="text-xs">Aucune branche trouvée.</p>:snapshot.branches.map(b=><div key={b.name} className="rounded bg-slate-50 p-2 text-xs"><b>{b.name}</b> · {b.commit?.slice(0,12)??"Commit non fourni"}{b.protected?" · protégée":""}</div>)}
 <strong className="block text-xs">Demandes de fusion ouvertes (10 au maximum)</strong>{snapshot.pullRequests===null?<p className="text-xs">Permission de lecture des demandes de fusion non accordée.</p>:snapshot.pullRequests.length===0?<p className="text-xs">Aucune demande ouverte trouvée.</p>:snapshot.pullRequests.map(p=><div key={p.number} className="rounded bg-slate-50 p-2 text-xs"><b>#{p.number} · {p.title}</b><p>{p.draft?"Brouillon":"Ouverte"} · {p.headCommit?.slice(0,12)??"Commit non fourni"} · {p.updatedAt}</p></div>)}
 </section>}
 {c.selectedRepository&&s.tier!=="solo"&&<button className={btn} disabled={busy} onClick={()=>void act("runs")}>Lire les 10 dernières exécutions GitHub</button>}{runs&&<div className="space-y-1"><strong className="text-xs break-all">{runs.repository}</strong>{runs.runs.length===0?<p className="text-xs">Aucune exécution trouvée.</p>:runs.runs.map((r,i)=><div key={r.id??i} className="rounded-lg bg-slate-50 p-2 text-xs break-words"><b>{r.name||"Exécution"} · {r.status} {r.conclusion??""}</b><p>{r.createdAt} · {r.commit?.slice(0,12)??"Commit non fourni"}</p></div>)}</div>}</div>}</>}
 {(c||s.pending)&&<button className={btn+" text-red-800"} disabled={busy} onClick={()=>void act("disconnect")}>Déconnecter / révoquer mon accès</button>}
 <a href="https://github.com/settings/connections/applications" target="_blank" rel="noopener noreferrer" className="block text-xs underline">Gérer les applications autorisées chez GitHub</a>
 </div></>}
 {message&&<p role="status" className="text-sm break-words">{message}</p>}
 <p className="text-xs text-slate-600">Chantier : préparation du travail et consultation des résultats existants. L’édition, les tests et la création de branches ou de PR nécessitent un environnement d’exécution isolé et des autorisations distinctes ; ils ne sont pas disponibles ici.</p>
 <div className="grid gap-2 md:grid-cols-2">{CATALOGUE.map(p=><article key={p.title} className="rounded-lg border p-3"><strong className="text-sm">{p.title}</strong><p className="mt-1 text-xs text-slate-600">{p.detail}</p></article>)}</div>
 </section>;
}
