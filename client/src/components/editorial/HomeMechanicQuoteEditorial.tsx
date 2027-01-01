import { ArrowRight, Car, CheckCircle2, ChevronDown, ClipboardList, CreditCard, FileText, Globe2, MapPin, ShieldCheck, Wrench, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { countryName } from "@shared/countries";
import { HOME_MECHANIC_PRICE_EXAMPLES, homeMechanicEditorialGroups } from "@shared/home-mechanic-editorial";
import { estNavigateurAccueilOrdinaire } from "../../lib/native";

type Props={country:string;city:string;selectedKeys:readonly string[];onChoose:(serviceId:string,key?:string)=>void;onChooseZone:()=>void;onReturn:()=>void};

const FAQ=[
 ["Quel sera le prix de l’intervention ?","Le devis dépend du véhicule, de la panne, du pays, du lieu, de l’équipement, des pièces et du temps de travail. Un barème d’atelier, même local, ne justifie pas le prix d’une intervention à domicile. Demandez un devis personnalisé."],
 ["Le déplacement et les pièces sont-ils compris ?","Demandez au professionnel de préciser distinctement la main-d’œuvre, les pièces, le déplacement, les frais éventuels et les taxes. Aucun poste n’est présumé inclus avant l’offre écrite."],
 ["Toutes les prestations peuvent-elles être réalisées à domicile ?","Non. Le professionnel doit vérifier l’accès, les conditions de sécurité, les équipements nécessaires et les règles locales. Certaines interventions sont adaptées à un atelier et ne peuvent pas être réalisées sur place."],
 ["Que se passe-t-il si le diagnostic révèle d’autres travaux ?","Demandez un nouveau chiffrage précisant les travaux supplémentaires. Une indication de prix dans ce catalogue ne vaut pas accord pour des interventions additionnelles."],
 ["Comment suivre mon devis ?","Le devis enregistré et les échanges liés à la demande se retrouvent dans votre espace MKA.P-MS ; conservez votre référence. Les coordonnées directes des professionnels ne sont pas publiées dans ce parcours."],
 ["Que faire si aucun prix ou prestataire n’est affiché ?","Le catalogue permet de préparer une demande pour votre zone, sans prétendre qu’un professionnel est déjà disponible. Un prix manquant reste « Sur devis ». Vous pouvez enregistrer une demande non attribuée ou contacter l’assistance."],
];

export default function HomeMechanicQuoteEditorial({country,city,selectedKeys,onChoose,onChooseZone,onReturn}:Props){
  const app=!estNavigateurAccueilOrdinaire();
  const zone=!!country&&!!city.trim();
  const allGroups=homeMechanicEditorialGroups();
  return <section data-testid="home-mechanic-quote-editorial" data-presentation={app?"application":"site"} aria-labelledby="home-mechanic-services-title" className="mx-auto mt-8 w-full min-w-0 max-w-6xl space-y-6 px-3 pb-8 text-[#102A43] md:mt-10 md:px-6">
    <header className={app?"rounded-2xl bg-[#102A43] p-5 text-center text-white":"rounded-3xl bg-gradient-to-br from-[#102A43] via-[#174660] to-[#087B91] px-5 py-9 text-center text-white md:py-12"}>
      <Wrench size={30} className="mx-auto text-[#F6D76B]" aria-hidden="true"/>
      <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#F6D76B]">MKA.P-MS · Services automobiles</p>
      <h2 id="home-mechanic-services-title" className="mx-auto mt-2 max-w-3xl text-2xl font-black leading-tight md:text-3xl">Vos prestations et devis à domicile</h2>
      <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/85">Explorez les interventions, ajoutez celles dont vous avez besoin et préparez un devis personnalisé selon votre véhicule et votre zone. Chaque intervention reste à confirmer par le professionnel.</p>
    </header>

    <section aria-label="Repères de prix et prestations" className="min-w-0">
      <h3 className="text-center text-xl font-black md:text-2xl">Prestations courantes · quel prix prévoir ?</h3>{selectedKeys.length>=30&&<p role="status" className="mt-2 rounded-lg bg-amber-50 p-3 text-center text-sm text-amber-900">30 prestations sélectionnées. Retirez-en dans le formulaire avant d’en ajouter d’autres.</p>}
      <div className="mt-3 rounded-xl border border-[#B7DCE5] bg-white p-3 text-center text-sm text-slate-700">
        <p className="flex flex-wrap items-center justify-center gap-1 font-bold"><Globe2 size={16} className="text-[#087B91]"/>{zone?`${city.trim()} · ${countryName(country)}`:"Aucun pays ni ville sélectionnés"}</p>
        <p className="mt-2">{!zone?"Choisissez votre pays et votre ville dans le formulaire pour préparer un devis local.":"Votre demande sera étudiée dans cette zone, selon le véhicule et les conditions du professionnel."}</p>
        <p className="mt-1 text-xs text-slate-600">Les barèmes professionnels enregistrés ne distinguent pas encore un tarif atelier d’un tarif à domicile. Aucun montant ne sera donc annoncé par défaut : pièces, déplacement, taxes, compatibilité et prix final restent à chiffrer par le professionnel.</p>
        <button type="button" onClick={onChooseZone} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#087B91] px-4 py-2 text-sm font-bold text-[#087B91]"><MapPin size={16}/> {zone?"Modifier ma zone":"Choisir mon pays et ma ville"}</button>
        <Link to="/garage/validation-client" className="mt-2 block text-sm font-bold text-[#087B91] underline">Consulter mes devis chiffrés</Link>
      </div>
      <div className={`mt-4 grid min-w-0 gap-3 ${app?"sm:grid-cols-2":"sm:grid-cols-2 lg:grid-cols-3"}`}>
        {HOME_MECHANIC_PRICE_EXAMPLES.map(example=>{return <article key={example.key} data-service-key={example.key} className="min-w-0 rounded-2xl border border-[#DCE6EE] bg-white p-4 shadow-sm">
            <h4 className="font-black text-[#102A43]">{example.title}</h4>
            <p className="mt-2 text-lg font-black text-[#087B91]">Sur devis</p>
            <p className="mt-3 text-xs leading-relaxed text-slate-600"><strong>À préciser dans le devis :</strong> {example.detail}</p>
            <button type="button" aria-label={`Ajouter ${example.title} au formulaire`} onClick={()=>onChoose(example.key.split("::")[0],example.key)} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#087B91] px-3 py-2 text-sm font-bold text-white">{selectedKeys.includes(example.key)?"Déjà sélectionnée · modifier":"Préparer mon devis"} <ArrowRight size={16} className="shrink-0"/></button>
          </article>;
        })}
      </div>
    </section>

    <section aria-label="Catalogue des prestations" className="min-w-0 rounded-2xl border border-[#DCE6EE] bg-white p-3 md:p-5">
      <h3 className="text-center text-xl font-black md:text-2xl">Toutes les familles de prestations</h3>
      <p className="mx-auto mt-2 max-w-3xl text-center text-sm leading-relaxed text-slate-600">Choisissez une prestation dans le catalogue du formulaire. Le professionnel détermine ensuite ce qui peut être réalisé à domicile ; le catalogue ne garantit ni équipement, ni disponibilité, ni résultat.</p>
      {allGroups.map(group=><section key={group.title} className="mt-5 min-w-0"><h4 className="rounded-lg bg-[#EAF8FA] px-3 py-2 text-center text-sm font-black text-[#087B91]">{group.title}</h4>
        <div className={`mt-2 grid min-w-0 gap-2 ${app?"sm:grid-cols-2":"md:grid-cols-2 lg:grid-cols-3"}`}>
          {group.services.map(service=><article key={service.id} data-catalogue-service={service.id} className="min-w-0 rounded-xl border border-[#DCE6EE] bg-slate-50 p-3">
            <button type="button" onClick={()=>onChoose(service.id)} className="flex min-h-11 w-full items-start justify-between gap-2 text-left"><span className="min-w-0"><strong className="block text-sm font-bold">{service.label}</strong><span className="mt-1 block text-xs text-slate-600">{service.description}</span></span><ArrowRight className="shrink-0 text-[#087B91]" size={17}/></button>
            {service.manual?<p className="mt-1 text-xs font-medium text-slate-600">Décrivez votre besoin dans le formulaire.</p>:service.options.length>0&&<details className="mt-2"><summary className="flex min-h-10 cursor-pointer items-center justify-between gap-2 text-xs font-bold text-[#087B91]">Voir les interventions <ChevronDown size={16}/></summary><ul className="space-y-1">
              {service.options.map(option=><li key={option.key}><button type="button" onClick={()=>onChoose(service.id,option.key)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg bg-white px-2 py-2 text-left text-xs font-bold text-slate-700"><span className="min-w-0 break-words">{option.label}</span>{selectedKeys.includes(option.key)?<CheckCircle2 size={15} className="shrink-0 text-emerald-700"/>:<ArrowRight size={15} className="shrink-0 text-[#087B91]"/>}</button></li>)}
            </ul></details>}
          </article>)}
        </div></section>)}
    </section>

    <section className="min-w-0">
      <h3 className="text-center text-xl font-black md:text-2xl">Préparer un devis clair et détaillé</h3>
      <div className={`mt-4 grid gap-3 ${app?"sm:grid-cols-2":"md:grid-cols-2 lg:grid-cols-4"}`}>
        {[{Icon:Car,title:"Identifier le véhicule",text:"Marque, modèle, année, énergie et symptômes. Le véhicule doit être compatible avec les pièces choisies."},{Icon:MapPin,title:"Préciser l’intervention",text:"Pays, ville, accès au véhicule et conditions de travail. Le déplacement et la possibilité d’intervenir sur place doivent être confirmés."},{Icon:ClipboardList,title:"Vérifier les lignes",text:"Demandez les prestations, pièces, quantités, main-d’œuvre et frais séparés, ainsi que les taxes et la monnaie du devis."},{Icon:FileText,title:"Suivre la demande",text:"Conservez votre référence et l'offre détaillée. Vérifiez la durée de validité, les exclusions, les conditions et le suivi après intervention."}].map(({Icon,title,text},i)=><article key={title} className="min-w-0 rounded-xl border border-[#DCE6EE] bg-white p-4"><Icon size={24} className="mx-auto text-[#087B91]"/><h4 className="mt-2 text-center text-sm font-black">{i+1}. {title}</h4><p className="mt-2 text-xs leading-relaxed text-slate-600">{text}</p></article>)}
      </div>
      <div className="mt-4 flex min-w-0 items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900"><ShieldCheck size={23} className="shrink-0"/><p><strong>Sécurité d’abord.</strong> Une panne affectant les freins, la direction, les pneus, la structure ou la visibilité peut imposer d’immobiliser le véhicule. Sollicitez un professionnel ou un dépannage adapté plutôt que de rouler en cas de danger.</p></div>
    </section>

    <section className="min-w-0 rounded-2xl border border-[#DCE6EE] bg-white p-4 md:p-6">
      <h3 className="text-center text-xl font-black">Ce que votre devis doit préciser</h3>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {[{Icon:CreditCard,title:"Montants et conditions",text:"Prix HT, taxes, montant total, monnaie, échéances et frais éventuels. Seules les lignes chiffrées et émises par le professionnel constituent l’offre personnalisée."},{Icon:Zap,title:"Pièces et équipement",text:"Compatibilité avec le véhicule, références, provenance et disponibilité ; mention claire des postes inclus ou exclus."},{Icon:ClipboardList,title:"Modalités du déplacement",text:"Lieu d’intervention, créneau proposé, frais éventuels et contraintes d’accès. Les horaires ne sont pas réservés par la consultation du catalogue."},{Icon:ShieldCheck,title:"Garanties et suivi",text:"Périmètre et durée des conditions applicables, compte rendu, facture et procédure de réclamation. Demandez un écrit."}].map(({Icon,title,text})=><article key={title} className="flex min-w-0 items-start gap-3 rounded-xl bg-slate-50 p-3"><Icon size={21} className="shrink-0 text-[#087B91]"/><div><h4 className="font-bold">{title}</h4><p className="mt-1 text-sm leading-relaxed text-slate-600">{text}</p></div></article>)}
      </div>
    </section>

    <section aria-label="Questions fréquentes sur le devis à domicile" className="min-w-0">
      <h3 className="text-center text-xl font-black">Questions fréquentes</h3>
      <div className="mt-4 space-y-2">{FAQ.map(([q,a])=><details key={q} className="rounded-xl border border-[#DCE6EE] bg-white"><summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-bold"><span>{q}</span><ChevronDown size={17} className="shrink-0 text-[#087B91]"/></summary><p className="border-t border-slate-200 px-4 py-3 text-sm leading-relaxed text-slate-600">{a}</p></details>)}</div>
    </section>
    <section className="grid gap-2 rounded-2xl bg-[#102A43] p-4 text-center text-white sm:grid-cols-2">
      <button type="button" onClick={onReturn} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#F6D76B] px-3 py-3 text-sm font-bold text-[#102A43]">Revenir à mon formulaire <ArrowRight size={17}/></button>
      <Link to="/aide#contact" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/50 px-3 py-3 text-sm font-bold">Contacter l’assistance <ArrowRight size={17}/></Link>
    </section>
  </section>;
}
