/** Villes issues des annonces publiées du pays demandé, pas un registre géographique exhaustif. */
const field = "mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm";
type Props = {country:string;value:string;onChange:(value:string)=>void; cities:ReadonlyArray<{valeur:string;n:number}>;loading?:boolean;error?:boolean};
export function MarketCityField({country,value,onChange,cities,loading,error}:Props){
  const options = [...new Set(cities.map(city=>city.valeur.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  return <div className="min-w-0">
    {country && options.length>0&&<label className="block text-xs font-semibold text-slate-700">Choisir une ville (facultatif)<select aria-label="Villes des annonces" className={field} value={options.includes(value)?value:""} onChange={event=>onChange(event.target.value)}><option value="">Sélectionner une ville</option>{options.map(city=><option key={city} value={city}>{city}</option>)}</select></label>}
    <label className="mt-1 block text-xs font-semibold text-slate-700">{country&&options.length>0?"Autre ville (saisie facultative)":"Ville (facultatif)"}<input aria-label="Ville des annonces" maxLength={120} value={value} onChange={event=>onChange(event.target.value)} placeholder="Ville" className={field}/></label>
    {country&&<p className="mt-1 text-[11px] leading-4 text-slate-600" role="status">{loading?"Chargement des villes…":error?"Liste momentanément indisponible. Saisissez votre ville.":options.length?"Villes des annonces publiées. Vous pouvez aussi saisir une autre ville.":"Aucune ville d’annonce disponible. Saisissez votre ville si vous le souhaitez."}</p>}
  </div>;
}
