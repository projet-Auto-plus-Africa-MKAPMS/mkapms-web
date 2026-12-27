import { Link,useSearchParams } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { trpc } from "../../lib/trpc";
import { useScopedRead } from "../../lib/useScopedRead";
import DossierPartenaire from "./DossierPartenaire";
import {partnerOwnerUrl} from "@shared/partner-application-fields";
import { partnerJourney } from "@shared/partner-journeys";
const states:Record<string,string>={recue:"Reçue",en_examen:"En cours d’examen",acceptee:"Dossier accepté",refusee:"Dossier refusé"};
export default function MesCandidatures(){
 const [params]=useSearchParams();const {user,isSessionLoading}=useAuth();const utils=trpc.useUtils();
 const raw=params.get("reference")??"";
 const reference=/^PART-[A-Z0-9]+-[A-Z0-9]{1,5}$/.test(raw)&&raw.length<=24?raw:undefined;
 const detail=!!reference&&params.get("detail")==="1";
 const result=useScopedRead(!!user&&!detail,"mes-candidatures:"+String(reference),signal=>utils.client.partnerEngine.mineApplications.query({reference},{signal}));
 if(detail&&reference&&user)return <DossierPartenaire key={reference+":"+String(user?.id)} reference={reference} admin={false}/>;
 return <main className="mx-auto max-w-3xl px-4 py-8 pb-24"><Link to="/partenaires" className="text-sm underline">Retour aux partenaires</Link><h1 className="mt-4 text-2xl font-bold">Mes candidatures partenaires</h1>
 <p className="mt-2 text-slate-600">Retrouvez les dossiers déposés depuis votre compte. Le dépôt ou l’acceptation ne constitue pas un contrat ni une activation commerciale.</p>
 {isSessionLoading?<p>Chargement…</p>:!user?<Link className="inline-block mt-4 rounded-lg bg-[#07182c] text-white px-4 py-3" to={`/connexion?next=${encodeURIComponent("/partenaires/mes-candidatures"+(reference?"?reference="+reference+(detail?"&detail=1":""):""))}`}>Me connecter</Link>:<>
 {reference&&<Link className="block mt-4 underline" to="/partenaires/mes-candidatures">Toutes mes candidatures</Link>}
 {result.isLoading&&<p className="mt-4">Chargement…</p>}
 {result.isError&&<p role="alert" className="mt-4">Suivi indisponible. <button className="underline" onClick={result.refetch}>Réessayer</button></p>}
 {result.data?.length===0&&<p className="mt-4">Aucun dossier correspondant déposé depuis ce compte.</p>}
 {result.data?.map(a=><article key={a.reference} className="mt-4 rounded-xl border p-4 bg-white break-words"><h2 className="font-bold"><Link className="underline" to={partnerOwnerUrl(a.reference)}>{a.companyName}</Link></h2><Link className="inline-flex min-h-11 items-center underline text-sm" to={partnerOwnerUrl(a.reference)}>Ouvrir les détails et messages →</Link><p>{partnerJourney(a.profession)?.label??a.profession} · {a.city??a.countryCode}</p><p className="text-sm text-slate-600">{a.reference} · {new Date(a.createdAt).toLocaleDateString("fr-FR")}</p><p className="mt-3 font-semibold">{states[a.status]??a.status}</p>{a.status==="acceptee"&&<p>Votre partenaire n’est pas automatiquement mis en service. Les prochaines étapes restent à confirmer par l’équipe.</p>}{a.reviewedAt&&<p className="text-sm">Dernier examen : {new Date(a.reviewedAt).toLocaleDateString("fr-FR")}</p>}</article>)}
 </>}<p className="mt-6 text-sm">Pour une candidature investisseur, retrouvez <Link className="underline" to="/investissement">votre espace investisseur</Link>.</p><p className="mt-6 text-sm">Pour un dossier déposé sans compte, conservez sa référence et <Link className="underline" to="/aide">contactez l’assistance</Link>.</p></main>
}
