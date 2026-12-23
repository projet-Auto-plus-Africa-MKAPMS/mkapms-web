import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase,Globe,ArrowRight } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useServiceNavigation } from "../../lib/serviceNavigation";

export default function Offer(){
 const countries=trpc.proPortal.countries.useQuery();
 const [country,setCountry]=useState("");
 const [job,setJob]=useState("");
 const [priority,setPriority]=useState<string[]>([]);
 const [show,setShow]=useState(false);
 const professions=trpc.proPortal.professions.useQuery(country?{countryCode:country}:undefined);
 const allowed=!!country&&!!professions.data?.some(p=>p.code===job);
 const modules=trpc.proPortal.modules.useQuery({professionCode:job,countryCode:country},{enabled:show&&allowed});
 const {go,follow}=useServiceNavigation("/b2b");
 const navigate=useNavigate();
 const match=(s:string)=>priority.some(t=>(t==="Vente"?/annonce|vente|stock|vendeur/i:t==="Atelier"?/atelier|garage|devis|réparation/i:/transport|livraison|trajet/i).test(s));
 return <div className="bpOffer"><form onSubmit={e=>{e.preventDefault();setShow(true)}}>
 <label><Briefcase/>Votre métier<select required value={job} onChange={e=>{setJob(e.target.value);setShow(false)}}><option value="">Choisir une activité</option>{professions.data?.map(p=><option key={p.code} value={p.code}>{p.label}</option>)}</select></label>
 <label><Globe/>Votre pays<select required value={country} onChange={e=>{setCountry(e.target.value);setShow(false)}}><option value="">Sélectionner un pays</option>{countries.data?.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
 <fieldset><legend>Vos priorités</legend><div className="bpChoices">{["Vente","Atelier","Transport"].map(t=><button key={t} type="button" aria-pressed={priority.includes(t)} onClick={()=>setPriority(v=>v.includes(t)?v.filter(x=>x!==t):[...v,t])}>{priority.includes(t)?"✓ ":""}{t}</button>)}</div></fieldset>
 {professions.isError||countries.isError||!countries.data?.length&&!countries.isLoading||!professions.data?.length&&!professions.isLoading?<p>Liste indisponible. <a href="/abonnements" onClick={e=>follow(e,"/abonnements")}>Voir les abonnements →</a></p>:<button className="bpGold" type="submit" disabled={professions.isLoading||countries.isLoading}>Comparer les formules <ArrowRight/></button>}
 </form>
 {show&&<div aria-live="polite">{!allowed?<p>Choisissez une activité disponible dans ce pays.</p>:modules.isLoading?<p>Recherche des offres…</p>:modules.isError||!modules.data?.length?<p>Aucun tarif disponible pour cette sélection.</p>:<>
 <h3>Services et tarifs</h3>{priority.length>0&&<p>Les services correspondant à vos priorités apparaissent en premier.</p>}
 {[...modules.data].sort((a,b)=>Number(match(b.label))-Number(match(a.label))).map(m=><details key={m.code}><summary>{m.label} <b>{m.price==null||!m.currency?"Sur demande":new Intl.NumberFormat("fr",{style:"currency",currency:m.currency}).format(m.price)+(m.periodicity==="monthly"?" / mois":"")}</b></summary><p>{m.description||m.label}{m.required?" · Obligatoire":""}</p></details>)}
 <button className="bpGold" onClick={()=>void go("/pro/demarrer",()=>navigate("/pro/demarrer",{state:{offer:{country,job}}}))}>Composer mon offre →</button></>}
 <a className="bpLine" href="/abonnements" onClick={e=>follow(e,"/abonnements")}>Toutes les formules →</a></div>}</div>
}