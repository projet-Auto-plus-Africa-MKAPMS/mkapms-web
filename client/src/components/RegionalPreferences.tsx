import {Link} from "react-router-dom";
import {dedicatedAuthVariant} from "../lib/appVariant";
import {useState} from "react";
import {useAuth,getToken} from "../lib/auth";
import {useCurrency} from "../lib/currency";
import {trpc} from "../lib/trpc";
import {useOwnerResource} from "../lib/useOwnerResource";
import {selectCountryManually} from "./CountrySelectModal";
import {WORLD_COUNTRIES} from "@shared/countries";
import {CURRENCIES} from "@shared/currency";

/** Market selection is local-device state; language preference is an actual
 * owner-scoped Language OS setting, not a promise of full UI translation. */
export function RegionalPreferences(){
 const {token,user}=useAuth();
 const {country,currency,setCountry,setCurrency,auto}=useCurrency();
 const client=trpc.useUtils().client;
 const languages=trpc.language.list.useQuery({activeOnly:true});
 const pref=useOwnerResource(signal=>client.language.preferences.me.query(undefined,{signal}));
 const [chosen,setChosen]=useState("");
 const [saved,setSaved]=useState(false);
 const update=trpc.language.preferences.update.useMutation({onSuccess:()=>{if(token===getToken()){setSaved(true);setChosen("");pref.refetch();}}});
 return <section className="space-y-3 p-4">
  <label className="block text-xs font-semibold">Pays de consultation<select aria-label="Pays de consultation" value={country??""} onChange={e=>{if(e.target.value)selectCountryManually(e.target.value,setCountry);}} className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm"><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
  <p className="text-xs text-slate-500">Pays utilisé pour la consultation sur cet appareil, sans modifier votre adresse renseignée dans votre compte. Il est proposé pour la livraison, qui reste à confirmer par produit.</p>
  {user?.role!=="super_admin"&&!dedicatedAuthVariant()&&<Link to="/recherche" className="inline-flex min-h-11 items-center rounded-lg border px-3 text-xs font-bold">Rechercher autour de moi (GPS facultatif)</Link>}
  <label className="block text-xs font-semibold">Devise d’affichage<select aria-label="Devise d’affichage" value={auto?"auto":currency} onChange={e=>{if(e.target.value==="auto"){if(country)setCountry(country);}else setCurrency(e.target.value);}} className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm"><option value="auto" disabled={!country}>Automatique ({currency})</option>{Object.keys(CURRENCIES).map(c=><option key={c} value={c}>{c}</option>)}</select></label>
  {pref.isLoading?<p role="status" className="text-xs">Chargement de la langue enregistrée…</p>:pref.error||languages.isError?<p role="alert" className="text-xs text-red-600">Préférences linguistiques indisponibles. <button onClick={()=>{pref.refetch();void languages.refetch();}} className="underline">Réessayer</button></p>:pref.data&&languages.data&&<><label className="block text-xs font-semibold">Langue préférée du compte<select aria-label="Langue préférée du compte" value={chosen||pref.data.preferredLanguage} onChange={e=>{setChosen(e.target.value);setSaved(false);}} className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm">{languages.data.map(l=><option key={l.code} value={l.code}>{l.nameFr} ({l.nameNative})</option>)}</select></label><p className="text-xs text-slate-500">Cette préférence est enregistrée dans votre compte. Toutes les pages ne sont pas encore traduites dans chaque langue.</p><button type="button" disabled={!chosen||update.isPending} onClick={()=>{if(token===getToken()&&chosen&&languages.data?.some(l=>l.code===chosen))update.mutate({preferredLanguage:chosen});}} className="rounded-xl bg-[#102334] px-4 py-3 text-sm font-bold text-white disabled:opacity-40">Enregistrer ma langue préférée</button>{saved&&<p role="status" className="text-xs text-emerald-700">Langue préférée enregistrée.</p>}{update.error&&<p role="alert" className="text-xs text-red-600">Enregistrement non confirmé.</p>}</>}
 </section>;
}
