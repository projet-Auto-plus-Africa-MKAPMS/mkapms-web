import type { PartnerJourney } from "@shared/partner-journeys";

export default function PartnerPhotoCredits({journeys}:{journeys:PartnerJourney[]}) {
 const credits=journeys.filter(j=>j.credit);
 if(!credits.length)return null;
 return <details className="mt-4 text-xs text-slate-600"><summary className="cursor-pointer">Crédits des photos d’illustration</summary><ul className="mt-2 space-y-1">
 {credits.map(j=><li key={j.code}>{j.label} : <a className="underline" href={j.credit!.source} target="_blank" rel="noreferrer">{j.credit!.author}</a>, <a className="underline" href={j.credit!.licenseUrl} target="_blank" rel="noreferrer">{j.credit!.license}</a> (recadrage et redimensionnement). Photographie illustrative, sans implication de partenariat.</li>)}</ul></details>;
}
