import { WORLD_COUNTRIES } from "@shared/countries";
const field = "mt-1 min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-slate-900";
export function CountryField({value,onChange}:{value:string; onChange:(s:string)=>void}){
  return <label className="text-sm font-semibold">Pays<select required value={value} onChange={e=>onChange(e.target.value)} className={field}><option value="">Choisir un pays</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
}
export function Feedback({pending,error,success}:{pending?:boolean;error?:{message:string}|null;success?:string}){
  return <>{pending&&<p role="status" className="mt-3 text-center text-sm text-slate-600">Chargement…</p>}{error&&<p role="alert" className="mt-3 break-words rounded-xl bg-red-50 p-3 text-center text-sm text-red-800">{error.message}</p>}{success&&<p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-800">{success}</p>}</>
}
