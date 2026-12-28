import {Link} from "react-router-dom";
import {MapPin, Truck, AlertCircle} from "lucide-react";
import {WORLD_COUNTRIES,countryName} from "@shared/countries";
import {useAuth} from "../lib/auth";
import {useCurrency} from "../lib/currency";
import type {ProductDelivery} from "@shared/product-delivery";
import {selectCountryManually} from "./CountrySelectModal";

const countryCode=(code?:string|null)=>WORLD_COUNTRIES.some(c=>c.code===code)?code!:"";
type DeliveryKind="vehicle"|"rental"|"part"|"auction";
export type DeliveryOrigin={originCountry?:string|null;originCity?:string|null};
export function useProductDestinationCountry(){
 const {user}=useAuth();
 const {selectedCountry,setCountry}=useCurrency();
 return {destination:countryCode(selectedCountry)||countryCode(user?.country),setDestination:(country:string)=>selectCountryManually(country,setCountry)};
}
type DestinationSelection=ReturnType<typeof useProductDestinationCountry>;
type DeliveryResult={data?:ProductDelivery;isFetching:boolean;isError:boolean};
export function ProductDeliveryDestination({kind,originCountry,originCity,destination,setDestination,result}:DeliveryOrigin&DestinationSelection&{kind:DeliveryKind;result?:DeliveryResult}){
 const data=result?.data?.destination===destination?result.data:undefined;
 const from=countryCode(data?.originCountry??originCountry), city=data?.originCity??originCity;
 const lieu=[city,from&&countryName(from)].filter(Boolean).join(" · ");
 const params=new URLSearchParams();
 if(from)params.set("paysDepart",from);
 if(destination)params.set("paysArrivee",destination);
 if(city)params.set("villeDepart",city);
 const local=kind==="rental";
 const blocked=data?.status==="not_available";
 return <section data-testid="product-delivery-destination" aria-label="Destination de livraison" className="my-3 min-w-0 rounded-xl border border-slate-200 bg-white p-3 text-left text-slate-800">
   <h2 className="flex items-center gap-2 text-sm font-bold"><Truck size={18} className="shrink-0 text-[#0d607e]" aria-hidden="true"/>{local?"Lieu et remise du véhicule":"Destination de livraison"}</h2>
   <label className="mt-2 block text-xs font-semibold">{local?"Pays de votre demande":"Pays de livraison"}<select aria-label={local?"Pays de votre demande":"Pays de livraison"} value={destination} onChange={e=>{if(e.target.value)setDestination(e.target.value);}} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"><option value="" disabled={!!destination}>Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
   {lieu&&<p className="mt-2 flex items-start gap-1 text-xs text-slate-600"><MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true"/><span className="break-words">{local?"Lieu de location déclaré":kind==="part"?"Boutique située à":kind==="auction"?"Lieu indiqué pour le lot":"Lieu indiqué dans l’annonce"} : {lieu}</span></p>}
   <div aria-live="polite" className="mt-2 text-sm">
    {local?<><p className="font-semibold">Location sur place</p><p className="mt-1 text-xs leading-5 text-slate-600">La remise ou livraison à une autre adresse doit être convenue avec le loueur. Le prix de location ne confirme pas un acheminement.</p></>:
    !destination?<p className="text-xs leading-5 text-slate-600">Choisissez votre destination pour consulter les conditions, sans créer de compte.</p>:
    result?.isFetching&&!data?<p className="text-xs text-slate-600">Vérification de la destination…</p>:
    blocked?<><p className="flex items-start gap-1 font-bold text-red-800"><AlertCircle size={16} className="mt-0.5 shrink-0"/>Livraison non disponible vers {countryName(destination)}</p><p className="mt-1 text-xs leading-5 text-slate-600">Les territoires de vente configurés pour cette offre excluent cette destination.</p></>:
    <><p className="font-bold text-amber-800">Livraison à confirmer vers {countryName(destination)}</p><p className="mt-1 text-xs leading-5 text-slate-600">{result?.isError?"La vérification est momentanément indisponible. ":""}La desserte, les frais et les délais ne sont pas confirmés pour ce produit et cette destination. Demandez les modalités avant toute commande.</p></>}
   </div>
   {!local&&!blocked&&destination&&(kind==="vehicle"?
    <Link to={"/livraison-vehicule?"+params.toString()} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-[#0d607e] px-3 text-xs font-bold text-[#0d607e]">Étudier un devis de transport</Link>:
    <Link to={kind!=="auction"&&from===destination?"/livraison":"/aide#contact"} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-[#0d607e] px-3 text-xs font-bold text-[#0d607e]">{kind==="auction"?"Confirmer le transport du lot":from===destination?"Simuler un trajet local":"Confirmer la livraison auprès de l'assistance"}</Link>)}
   {!local&&<p className="mt-2 text-xs text-slate-500">{kind==="auction"?"Retrait du lot selon les conditions de vente. Le prix d’enchère ne confirme pas le transport.":kind==="vehicle"?"Remise/retrait à convenir avec le vendeur.":"Retrait en magasin : lieu et disponibilité à vérifier."}</p>}
 </section>;
}

/** Auctions concern a distinct lot, never an ordinary catalogue ID. */
export function AuctionDeliveryDestination(origin:DeliveryOrigin){
 return <ProductDeliveryDestination {...origin} {...useProductDestinationCountry()} kind="auction"/>;
}
