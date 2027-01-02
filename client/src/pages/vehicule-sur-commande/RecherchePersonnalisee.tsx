import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { useAuth } from "../../lib/auth";
import { WORLD_COUNTRIES } from "@shared/countries";
import { VEHICLE_SEARCH_CATEGORIES, VEHICLE_SEARCH_CATEGORY_LABEL, vehicleOrderSearchSchema } from "@shared/vehicle-order-search";
import { orderPortalCapabilities } from "@shared/order-portal-access";

const ROOT="/vehicule-sur-commande";
export default function RecherchePersonnalisee(){
 const {user,isSessionLoading}=useAuth();
 const {hash,search}=useLocation();
 useEffect(()=>{if((hash==="#demande"||search==="?vue=demande")&&!isSessionLoading)document.getElementById("demande")?.scrollIntoView();},[hash,search,isSessionLoading]);
 // The form is mounted only in installed MAIN and keyed by the session owner.
 if(!isSessionLoading&&user&&!orderPortalCapabilities(user.role).customer)return null;
 return <section id="demande" className="order-section scroll-mt-24" aria-label="Demande de recherche de véhicule"><div className="order-section-heading"><div><p className="order-eyebrow">Recherche sur mesure</p><h2>Un véhicule précis en tête ?</h2><p>Décrivez votre besoin, même si aucune offre n'est publiée. Votre demande sera enregistrée pour examen par l'équipe MKA.P-MS. Aucun véhicule commandé, aucun paiement.</p></div></div>{isSessionLoading?<p>Chargement…</p>:!user?<Link className="order-primary" to={"/connexion?next="+encodeURIComponent(ROOT+"?vue=demande")}>Se connecter pour déposer ma demande <ArrowRight size={16}/></Link>:<SearchForm key={user.id}/>}</section>;
}
function SearchForm(){
 const [category,setCategory]=useState<typeof VEHICLE_SEARCH_CATEGORIES[number]>("auto");
 const [make,setMake]=useState("");const [model,setModel]=useState("");
 const [country,setCountry]=useState("");const [city,setCity]=useState("");
 const [budget,setBudget]=useState("");const [currency,setCurrency]=useState("");const [details,setDetails]=useState("");
 const [error,setError]=useState("");
 const utils=trpc.useUtils();
 const submit=trpc.orderEngine.demanderRechercheVehicule.useMutation({onSuccess:()=>{void utils.orderEngine.mesRecherchesVehicule.invalidate();void utils.support.myTickets.invalidate();}});
 if(submit.isSuccess)return <div className="order-empty" role="status"><Search size={25}/><strong>Demande enregistrée · {submit.data.reference}</strong><p>Ce dossier permet d'échanger avec notre équipe. L'offre, le prix et la disponibilité ne sont pas confirmés.</p><Link className="order-primary" to={`/aide/dossier/${submit.data.id}`}>Suivre ma demande <ArrowRight size={16}/></Link><button type="button" className="order-outline" onClick={()=>{submit.reset();setMake("");setModel("");setCountry("");setCity("");setBudget("");setCurrency("");setDetails("");}}>Nouvelle demande</button></div>;
 return <form className="grid gap-3 md:grid-cols-2" onSubmit={e=>{e.preventDefault();if(submit.isPending)return;const parsed=vehicleOrderSearchSchema.safeParse({category,make,model:model.trim()||undefined,country,city,budget:budget.trim()||undefined,currency:currency.trim().toUpperCase()||undefined,details:details.trim()||undefined});if(!parsed.success){setError(parsed.error.issues[0]?.message??"Vérifiez les informations.");return;}setError("");submit.mutate(parsed.data);}}>
 <label className="order-field"><span>Type de véhicule *</span><select value={category} onChange={e=>setCategory(e.target.value as typeof category)}>{VEHICLE_SEARCH_CATEGORIES.map(c=><option key={c} value={c}>{VEHICLE_SEARCH_CATEGORY_LABEL[c]}</option>)}</select></label>
 <label className="order-field"><span>Marque recherchée *</span><input required maxLength={100} value={make} onChange={e=>setMake(e.target.value)} placeholder="Marque ou choix ouvert"/></label>
 <label className="order-field"><span>Modèle (facultatif)</span><input maxLength={100} value={model} onChange={e=>setModel(e.target.value)}/></label>
 <label className="order-field"><span>Pays de destination *</span><select required value={country} onChange={e=>setCountry(e.target.value)}><option value="">Sélectionnez un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
 <label className="order-field"><span>Ville de destination *</span><input required maxLength={100} value={city} onChange={e=>setCity(e.target.value)}/></label>
 <label className="order-field"><span>Budget indicatif (facultatif)</span><input inputMode="decimal" maxLength={15} value={budget} onChange={e=>setBudget(e.target.value)} placeholder="Montant souhaité"/></label>
 <label className="order-field"><span>Devise du budget (code ISO)</span><input autoCapitalize="characters" maxLength={3} value={currency} onChange={e=>setCurrency(e.target.value.toUpperCase())} placeholder="EUR, GNF, XOF…"/></label>
 <label className="order-field md:col-span-2"><span>Précisions (année, kilométrage, énergie, options…)</span><textarea rows={3} maxLength={1200} className="input" value={details} onChange={e=>setDetails(e.target.value)} placeholder="Ne saisissez ni données bancaires ni documents personnels."/></label>
 {(error||submit.isError)&&<p role="alert" className="text-red-700 md:col-span-2">{error||"Impossible d'enregistrer la demande. Réessayez."}</p>}
 <button className="order-primary md:col-span-2" disabled={submit.isPending} type="submit">{submit.isPending?"Enregistrement…":"Déposer ma demande de recherche"} <ArrowRight size={16}/></button>
 </form>;
}
