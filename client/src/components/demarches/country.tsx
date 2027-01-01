import {isMainInstalledPresentation} from "../../lib/appVariant";
import {useSearchParams} from "react-router-dom";
import {useCurrency} from "../../lib/currency";
import {trpc} from "../../lib/trpc";
export function useDemarcheCountry(){
 const [params,setParams]=useSearchParams();
 const {country,selectedCountry}=useCurrency();
 const pays=trpc.carteGrise.catalogue.useQuery(undefined,{staleTime:300000});
 const raw=params.get("pays")??(isMainInstalledPresentation()?selectedCountry:country)??"";
 const countryCode=pays.data?.countries.some(c=>c.code===raw)?raw:"";
 function setCountryCode(code:string){setParams(prev=>{const p=new URLSearchParams(prev);if(code)p.set("pays",code);else p.set("pays","");return p;},{replace:true});}
 return {countryCode,setCountryCode,countries:pays.data?.countries??[],isLoading:pays.isLoading,isError:pays.isError};
}
export function DemarcheCountrySelect({countryCode,setCountryCode,countries,isLoading,isError}:ReturnType<typeof useDemarcheCountry>){
 return <label className="block text-sm font-bold text-slate-900">Pays d’immatriculation / de la formalité *<select value={countryCode} onChange={e=>setCountryCode(e.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3 text-base"><option value="">{isLoading?"Chargement des pays…":"Sélectionnez le pays applicable"}</option>{countries.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select>{isError&&<span role="alert" className="text-red-700">Liste des pays indisponible. Réessayez.</span>}<span className="mt-1 block text-xs font-normal text-slate-600">Choisissez le pays de la démarche, pas nécessairement votre lieu de résidence.</span></label>
}
