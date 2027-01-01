import { ArrowRight, BookOpen, Camera, CheckCircle2, ChevronDown, CircleDot, ClipboardList, CreditCard, FileText, Globe2, Info, MapPin, Paintbrush, ScanLine, ShieldCheck, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { estNavigateurAccueilOrdinaire } from "../../lib/native";

type Mode = "all" | "repair" | "tires" | "body";
type Example = { id: string; title: string; explanation: string; lines: { label: string; cents: number }[]; note: string };
const consulted = "26/12/2026";
const sources = {
  maintenance: {label:"idGarages · baromètre 2026, France",url:"https://www.idgarages.com/fr-fr/a-propos/barometre-entretien-auto-2026", detail:"372,09 € de panier moyen pour une révision générale, sur les devis du réseau au 1er trimestre 2026."},
  engine: {label:"idGarages · repère joint de culasse",url:"https://www.idgarages.com/fr-fr/prestations/joint-de-culasse",detail:"Environ 700 € en moyenne pour cette intervention particulière, avec fortes variations selon le moteur et les dégâts. Ce n’est pas le prix d’un moteur complet."},
  body: {label:"idGarages · rénovation d’éléments de carrosserie",url:"https://www.idgarages.com/fr-fr/prestations/renovation-piece-carrosserie",detail:"Ordre de grandeur proche de 200 € pour de légères rayures sans déformation, dans ce réseau français. Aucun montant ne couvre par défaut un choc structurel."},
  tire: {label:"Norauto · montage 17–18 pouces",url:"https://www.norauto.fr/p/montage-pneu-17-et-18-montage-equilibrage-valve-F0426.html",detail:"Prix affiché à partir de 13,95 € pour le montage d’un pneu, avec équilibrage et valve ou joint. Le pneu lui-même est distinct."},
  tireProduct: {label:"Norauto · exemple de pneumatique 225/45 R17",url:"https://www.norauto.fr/p/pneu-goodyear-vector-all-season-4-225-45-r17-94-w-xl-2891205.html",detail:"Prix affiché de 99,90 € pour un modèle précis, hors montage : la marque, les caractéristiques et le centre modifient le coût."},
  rights: {label:"DGCCRF · ordre de réparation et devis en France",url:"https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/vehicule-automobile-lordre-de-reparation-decrit-la-nature",detail:"Conseils publics français pour documenter les travaux demandés et vérifier la facture. Les règles et recours diffèrent selon les pays."},
  tireService:{label:"Euromaster · contenu de la prestation de montage",url:"https://www.euromaster.fr/services/services-atelier-pneus/montage-pneus",detail:"La dimension, la technologie du pneu, les valves et les prestations du centre influencent le coût."},
};
const examples: Record<Exclude<Mode,"all">, Example[]> = {
  repair:[
    {id:"revision",title:"Révision générale",explanation:"Une révision avec vidange, contrôles et consommables, sur un véhicule courant.",lines:[{label:"Huile, filtres et consommables",cents:12500},{label:"Main-d’œuvre",cents:15000},{label:"Contrôles prévus",cents:2500}],note:"Vérifiez le plan constructeur, les références des filtres et l’huile prescrite. Un contrôle ne signifie pas le remplacement de toutes les pièces."},
    {id:"moteur",title:"Remplacement complet du moteur",explanation:"Cas fictif d’une voiture nécessitant un moteur de remplacement ; il illustre un budget important de 7 000 €, pas un prix moyen.",lines:[{label:"Moteur de remplacement (hypothèse)",cents:420000},{label:"Dépose, pose et main-d’œuvre",cents:105000},{label:"Pièces annexes et fluides",cents:40000},{label:"Diagnostic et contrôles",cents:18333}],note:"La provenance, le kilométrage s’il est d’occasion, la compatibilité, la garantie, les pièces annexes et le contrôle de la cause de la panne déterminent la proposition. Une réparation ciblée peut être préférable lorsque techniquement possible."},
  ],
  body:[
    {id:"peinture",title:"Rénovation esthétique d’un élément",explanation:"Cas fictif : rayure légère sur une portière, sans déformation ni dommage caché.",lines:[{label:"Préparation et réparation locale",cents:10500},{label:"Peinture, vernis et consommables",cents:5000},{label:"Finition et contrôle",cents:1500}],note:"Une teinte spéciale, un raccord, un élément déformé ou un capteur endommagé nécessitent une autre proposition technique."},
  ],
  tires:[
    {id:"pneus",title:"Deux pneus, montage et équilibrage",explanation:"Cas fictif : deux pneus de dimension autorisée, à 75 € HT pièce, et interventions à 15 € HT par roue.",lines:[{label:"2 pneus × 75 € HT",cents:15000},{label:"2 montages / équilibrages × 15 € HT",cents:3000}],note:"La géométrie, les capteurs de pression, les valves spécifiques ou d’autres interventions ne sont pas inclus par défaut. Confirmez le modèle, les indices et les opérations exactes."},
  ],
};
const modeContent: Record<Mode,{eyebrow:string;title:string;intro:string;photo?:{src:string;alt:string};icon:typeof Wrench;checklist:string[];faq:{q:string;a:string}[]}> = {
  all:{
    eyebrow:"Réseau et services automobile",title:"Maîtriser son entretien, du choix du garage à la restitution",intro:"Mécanique, vitrage, carrosserie et pneumatiques : préparez une demande précise et comparez des propositions portant sur les mêmes travaux. Un devis réel tient compte de votre véhicule, de votre zone et des capacités du professionnel.",icon:Wrench,photo:{src:"/images/services/garage.jpg",alt:"Atelier automobile équipé d’un pont"},
    checklist:["Symptômes, kilométrage et historique d’entretien.","Pièces ou zones concernées et photos si utiles.","Pays, ville, délai souhaité et disponibilité à confirmer."],
    faq:[{q:"Comment choisir entre mécanique, carrosserie et pneus ?",a:"Un voyant, une panne ou un bruit relève d’abord d’un diagnostic mécanique. Un impact, une rayure ou un vitrage concerne la carrosserie. Les pneus nécessitent une vérification des dimensions et indices autorisés."}],
  },
  repair:{
    eyebrow:"Mécanique et atelier",title:"Préparer une réparation de manière professionnelle",intro:"Du contrôle initial aux réparations complexes, le bon dossier décrit le véhicule, les symptômes et les interventions attendues. La cause réelle de la panne et le coût doivent être confirmés après diagnostic.",icon:Wrench,photo:{src:"/images/services/garage.jpg",alt:"Véhicule sur un pont dans un atelier mécanique"},
    checklist:["Moteur : voyants, bruits, pertes de puissance, historique de surchauffe ou consommation inhabituelle.","Freinage, suspension et transmission : symptômes, côté concerné, circonstances d’apparition.","Entretien : kilométrage, dernière révision, carnet constructeur, pièces souhaitées."],
    faq:[{q:"Une panne moteur nécessite-t-elle toujours un moteur complet ?",a:"Non. Le diagnostic peut révéler un problème localisé ou plusieurs dommages. Demandez les contrôles réalisés, les alternatives et la garantie avant de décider."},{q:"Le coût du diagnostic entre-t-il dans le devis ?",a:"Cela dépend du professionnel. Demandez s’il est facturé séparément, déduit d’une intervention ultérieure ou déjà inclus, et obtenez son montant avant l’accord."}],
  },
  body:{
    eyebrow:"Carrosserie, peinture et vitrage",title:"Remettre en état sans négliger la structure ni la sécurité",intro:"Une finition esthétique n’est pas une réparation structurelle. Le carrossier doit identifier les éléments touchés, l’état des supports, les matériaux et les aides à la conduite avant de proposer la méthode adaptée.",icon:Paintbrush,photo:{src:"/images/services/carrosserie.jpg",alt:"Atelier de restauration de carrosserie"},
    checklist:["Photographiez chaque zone, une vue d’ensemble et les détails du choc, sans exposer de documents personnels.","Précisez le côté, le type d’impact, les éléments et équipements concernés : caméra, radar, optique ou vitre.","Indiquez le dossier assurance et le besoin éventuel d’un véhicule de courtoisie, à confirmer avec le professionnel."],
    faq:[{q:"Quelle différence entre débosselage et remplacement ?",a:"Un élément réparable peut être redressé ou débosselé ; une pièce fissurée, trop déformée ou affectant la structure et les équipements peut exiger une autre méthode. L’inspection décide."},{q:"Le recalibrage des aides à la conduite est-il inclus ?",a:"Demandez au carrossier de préciser si les capteurs ou caméras sont concernés et les contrôles, réglages ou recalibrages requis selon les instructions du constructeur."},{q:"L’assurance ou la voiture de courtoisie sont-elles garanties ?",a:"Non. Ces conditions dépendent du contrat d’assurance, de l’accord de prise en charge, des franchises et de la disponibilité de l’atelier. Faites confirmer le reste à charge avant travaux."}],
  },
  tires:{
    eyebrow:"Pneumatiques et montage",title:"Choisir la bonne monte et connaître le coût complet",intro:"Une dimension seule ne suffit pas : la compatibilité du véhicule, les indices de charge et vitesse, la saison, les caractéristiques du pneu et le type de jante doivent être vérifiés.",icon:CircleDot,
    checklist:["Relevez la dimension et les indices homologués par le constructeur, pas seulement la taille montée actuellement.","Précisez le nombre de pneus, la saison, le type de véhicule et les capteurs TPMS éventuels.","Vérifiez si le prix concerne une enveloppe seule, la pose, l’équilibrage, une valve ou un contrôle de géométrie."],
    faq:[{q:"Puis-je monter un pneu acheté ailleurs ?",a:"Certains ateliers l’acceptent sous réserve de conformité et de contrôle. Faites confirmer le coût de la prestation, les conditions et la responsabilité concernant le pneu fourni."},{q:"Les pneus de la bonne dimension sont-ils automatiquement compatibles ?",a:"Non. Vérifiez aussi les indices de charge et vitesse, les montes homologuées et les spécificités du véhicule. Demandez conseil en cas de doute."},{q:"Faut-il prévoir une géométrie ?",a:"C’est une prestation distincte du montage ou de l’équilibrage. Un professionnel peut la recommander après contrôle, notamment en cas d’usure irrégulière."}],
  },
};

export function pedagogicalTotals(lines: Example["lines"]) {
  const net = lines.reduce((sum,line)=>sum+line.cents,0);
  const tax = Math.round(net*20/100);
  return {net,tax,total:net+tax};
}
const euros=(cents:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(cents/100);
function ExampleCard({example}:{example:Example}) {
  const {net,tax,total}=pedagogicalTotals(example.lines);
  return <article data-guide-example={example.id} className="min-w-0 overflow-hidden rounded-2xl border border-[#CBD8E5] bg-white shadow-sm">
    <div className="border-b border-[#DCE6EE] bg-[#F3F8FA] p-3 sm:p-4">
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1CB] px-2 py-1 text-[11px] font-bold text-[#604C15]"><Info size={12} /> Exemple fictif · France, EUR</span>
      <h3 className="mt-2 text-base font-extrabold leading-snug text-[#102A43]">{example.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-[#475569]">{example.explanation}</p>
    </div>
    <dl className="space-y-2 p-3 text-sm sm:p-4">
      {example.lines.map(line=><div key={line.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2"><dt className="text-xs leading-relaxed text-[#475569]">{line.label}</dt><dd className="text-right font-semibold tabular-nums text-[#102A43]">{euros(line.cents)}</dd></div>)}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t border-[#DCE6EE] pt-2"><dt className="text-[#475569]">Total HT</dt><dd className="font-semibold tabular-nums">{euros(net)}</dd></div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt className="text-xs text-[#475569]">TVA illustrative (20 %)</dt><dd className="font-semibold tabular-nums">{euros(tax)}</dd></div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-[#102A43] p-2.5 text-white"><dt className="text-xs font-semibold">Total TTC fictif</dt><dd data-guide-total={total} className="text-base font-black tabular-nums text-[#F6D76B]">{euros(total)}</dd></div>
    </dl>
    <p className="px-3 pb-3 text-xs leading-relaxed text-[#475569] sm:px-4 sm:pb-4">{example.note}</p>
  </article>;
}

export default function GarageServiceGuide({mode="all"}:{mode?:Mode}) {
  const {user}=useAuth();
  const content=modeContent[mode];
  const cards=mode==="all"?[...examples.repair,...examples.body,...examples.tires]:examples[mode];
  const references = mode==="repair"?[sources.maintenance,sources.engine]:mode==="body"?[sources.body]:mode==="tires"?[sources.tire,sources.tireProduct,sources.tireService]:[sources.maintenance,sources.engine,sources.body,sources.tire,sources.tireProduct];
  const app=!estNavigateurAccueilOrdinaire();
  const modeNotes:Record<Mode,string[]>={
    all:["Partez du véhicule, puis choisissez la famille de prestation.","Cherchez un établissement référencé ou la prestation adaptée.","Comparez seulement des propositions portant sur les mêmes travaux.","Retrouvez vos demandes et documents dans votre compte."],
    repair:["Précisez le voyant, le bruit ou la panne observée, sans supposer la cause.","Vérifiez si un diagnostic est nécessaire avant une réparation complexe.","Demandez des lignes distinctes pour le diagnostic, les pièces et la main-d’œuvre.","Vérifiez les contrôles de fin d’intervention et la garantie des travaux."],
    body:["Repérez les éléments touchés et les équipements d’aide à la conduite.","Précisez si le dommage est esthétique, structurel ou concerne le vitrage.","Vérifiez matériaux, peinture, raccords et éventuel recalibrage des équipements.","Contrôlez la finition, les éléments réparés et les documents associés."],
    tires:["Vérifiez dimensions, indices de charge et vitesse autorisés.","Choisissez montage, équilibrage, crevaison ou géométrie selon le besoin.","Vérifiez dans le devis le pneu lui-même, le montage et les prestations annexes.","Demandez le contrôle final et les conditions propres aux pneumatiques."],
  };
  const steps=[
    {icon:ScanLine,label:"Identifier le véhicule",text:"Indiquez les caractéristiques fiables, le kilométrage et les symptômes. Utilisez la saisie manuelle si l’identification n’aboutit pas."},
    {icon:MapPin,label:"Préciser le besoin et la zone",text:"Sélectionnez les opérations pertinentes, le pays ou la localisation disponibles dans le parcours, et ajoutez les informations nécessaires."},
    {icon:FileText,label:"Obtenir et comparer les propositions",text:"Vérifiez le professionnel, les pièces, le montant de la main-d’œuvre, les taxes, la disponibilité et les délais. Une indication n’est pas une offre signée."},
    {icon:ShieldCheck,label:"Valider, suivre et réceptionner",text:"Acceptez seulement les travaux et conditions compris. Demandez une trace des modifications, le document final et les conditions de garantie applicables."},
  ];
  const commonFaq=[
    {q:"Les montants des exemples sont-ils les prix de MKA.P-MS ?",a:"Non. Ces simulations illustrent un calcul, indépendamment de tout garage ou pays sélectionné. Les repères externes sont des observations françaises datées, non des offres MKA.P-MS. Un vrai devis doit être chiffré par le professionnel."},
    {q:"Puis-je consulter un devis réellement chiffré ?",a:"Oui, les devis liés à votre compte sont consultables depuis l’écran de validation. En l’absence de lignes chiffrées, aucun montant réel n’est disponible. Vérifiez les conditions avant de valider."},
    {q:"Comment les garanties et frais supplémentaires sont-ils traités ?",a:"Les garanties légales et contractuelles varient selon le pays, le professionnel et la nature des travaux. Demandez leur périmètre et durée par écrit. Tout travail supplémentaire doit être discuté et accepté avant engagement."},
    {q:"Aucun atelier ne répond dans ma zone, que faire ?",a:"Le réseau ne garantit pas la présence d’un atelier partout. Modifiez la zone si vous le souhaitez ou contactez l’assistance pour être orienté ; aucun autre pays ou garage ne doit être présenté comme disponible sans confirmation."},
  ];
  return <section data-testid="garage-service-guide" data-guide-mode={mode} data-presentation={app?"application":"site"} aria-labelledby="garage-guide-title" className="mx-auto mt-8 w-full min-w-0 max-w-6xl space-y-5 px-3 pb-8 text-[#102A43] md:px-5 md:mt-12 md:space-y-7">
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#102A43] via-[#174660] to-[#087B91] text-white shadow-sm md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="p-4 text-center sm:p-6 md:p-8"><span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F6D76B]"><content.icon size={16}/> {content.eyebrow}</span>
        <h2 id="garage-guide-title" className="mt-2 text-xl font-black leading-snug sm:text-2xl md:text-3xl">{content.title}</h2><p className="mt-2 text-sm leading-relaxed text-white/85">{content.intro}</p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white"><Globe2 size={15}/> Des conditions adaptées à chaque pays</span>
      </div>
      {content.photo?<img src={content.photo.src} alt={content.photo.alt} loading="lazy" decoding="async" className="h-36 w-full object-cover sm:h-44 md:h-full md:min-h-48"/>:<div className="flex items-center justify-center bg-[#123E56] py-5"><div className="relative grid h-28 w-28 place-items-center rounded-full border-[10px] border-[#203D52] bg-[#0E263A]"><div className="absolute inset-2 rounded-full border-2 border-[#F6D76B]/30"/><CircleDot size={64} className="text-[#F6D76B]" aria-hidden="true"/></div></div>}
    </div>

    <section className="min-w-0">
      <h3 className="text-center text-lg font-extrabold">Les étapes de votre intervention</h3>
      <div className="mt-3 grid gap-2 md:grid-cols-2 lg:grid-cols-4">
        {steps.map(({icon:Icon,label,text},i)=><article key={label} className={`min-w-0 rounded-xl border border-[#DCE6EE] bg-white p-3 ${app?"text-center":""}`}><span className={`flex items-center gap-2 text-xs font-bold text-[#087B91] ${app?"justify-center":""}`} ><Icon size={20} className="shrink-0"/> ÉTAPE {i+1}</span><h4 className="mt-2 font-bold">{label}</h4><p className="mt-1 text-xs leading-relaxed text-[#475569]">{text}</p><p className="mt-2 border-t border-slate-200 pt-2 text-xs font-medium text-[#102A43]">{modeNotes[mode][i]}</p></article>)}
      </div>
    </section>
    <section className="rounded-2xl border border-[#DCE6EE] bg-white p-3 sm:p-5">
      <h3 className="flex items-center justify-center gap-2 text-center text-lg font-extrabold"><ClipboardList size={21} className="shrink-0 text-[#087B91]"/> Avant d’envoyer votre demande</h3>
      <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#475569]">{content.checklist.map(item=><li key={item} className="flex items-start gap-2"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-[#16806A]"/><span className="min-w-0">{item}</span></li>)}</ul>
      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-[#FFF9E8] p-3 text-xs leading-relaxed text-[#744A12]"><ShieldCheck size={19} className="shrink-0"/><p><strong>Sécurité d’abord.</strong> En cas de défaut de freinage, direction, pneu endommagé, surchauffe, choc structurel ou visibilité compromise, n’utilisez pas le véhicule avant un avis professionnel adapté. Si nécessaire, sollicitez un dépannage plutôt que de rouler.</p></div>
    </section>

    <section data-testid="garage-price-examples" className="min-w-0">
      <h3 className="text-center text-lg font-extrabold">Comprendre un budget de réparation</h3>
      <p className="mt-1 text-center text-sm leading-relaxed text-[#475569]">Le prix réel dépend du véhicule, de la zone, des travaux, des pièces, de la devise et des taxes applicables. Aucun pays ou tarif n’est imposé par défaut.</p>
      <details key={mode} data-testid="garage-educational-examples" className="mt-3 rounded-xl border border-[#CBD8E5] bg-white p-3"><summary className="flex min-h-11 cursor-pointer items-center justify-center gap-2 text-center text-sm font-bold text-[#087B91]">Consulter les exemples pédagogiques de calcul <ChevronDown size={18}/></summary>
            <p className="mt-1 text-sm leading-relaxed text-[#475569]"><strong>Les montants ci-dessous sont des exemples pédagogiques fictifs</strong>, exprimés en euros dans un scénario France (TVA illustrée 20 %). Ils ne sont ni des tarifs MKA.P-MS, ni une promotion, ni une offre d’un garage disponible. Aucun montant n’est appliqué à votre demande.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">{cards.map(example=><ExampleCard key={example.id} example={example}/>)}</div></details>
      <details className="mt-3 overflow-hidden rounded-xl border border-[#CBD8E5] bg-white">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 p-3 text-sm font-bold text-[#087B91] [&::-webkit-details-marker]:hidden"><BookOpen size={18} className="shrink-0"/><span className="min-w-0 flex-1">Repères de marché externes · France · sources consultées le {consulted}</span><ChevronDown size={18} className="shrink-0"/></summary>
        <div className="space-y-3 border-t border-[#DCE6EE] p-3 text-xs leading-relaxed text-[#475569]">{references.map(ref=><div key={ref.url}><a href={ref.url} target="_blank" rel="noopener noreferrer" className="break-words font-bold text-[#087B91] underline">{ref.label} ↗</a><p className="mt-0.5">{ref.detail}</p></div>)}<p>Prix observés chez des tiers, susceptibles d’évoluer. Ni conversion automatique en monnaie locale, ni tarif contractuel, ni lien de commande.</p></div>
      </details>
    </section>

    <section data-testid="garage-real-quote" className="grid min-w-0 gap-3 rounded-2xl border border-[#B7DCE5] bg-[#EAF8FA] p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0"><span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#087B91]"><CreditCard size={16}/> Devis réel de votre compte</span><h3 className="mt-1 text-lg font-extrabold">Un prix chiffré, pas un exemple</h3><p className="mt-1 text-sm leading-relaxed text-[#475569]">L’écran de validation existant consulte vos propres demandes. Quand le professionnel enregistre les lignes réellement chiffrées, la consultation de ce dossier présente le montant HT, les taxes et la devise du pays calculés côté serveur. Un dossier non chiffré n’a aucun montant à valider : les exemples ne remplacent jamais ces données.</p><p className="mt-1 text-xs text-[#475569]">Les tarifs individuels ne sont jamais repris dans le guide public.</p></div>
      {user ? <Link to="/garage/validation-client" className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-[#102A43] px-3 py-2.5 text-center text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-[#087B91]">Consulter mes devis réels <ArrowRight size={16} className="shrink-0"/></Link> : <Link to="/connexion" className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-[#102A43] px-3 py-2.5 text-center text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-[#087B91]">Me connecter pour consulter mes devis <ArrowRight size={16} className="shrink-0"/></Link>}
    </section>
    <section className="min-w-0 rounded-2xl border border-[#DCE6EE] bg-white p-3 sm:p-5">
      <h3 className="text-center text-lg font-extrabold">Examiner un devis avant de s’engager</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {[
          {icon:FileText,title:"Prestations et pièces",text:"Désignation, référence, quantité, provenance et compatibilité des pièces. Vérifiez ce qui est inclus ou exclu."},
          {icon:CreditCard,title:"Montants et conditions",text:"Main-d’œuvre, pièces, frais éventuels, taxes, monnaie, prix total et durée de validité. Exigez des conditions claires."},
          {icon:Camera,title:"Traçabilité des travaux",text:"Conservez l’ordre de réparation, les photos utiles, les accords sur travaux additionnels et la facture de fin d’intervention."},
          {icon:ShieldCheck,title:"Garanties et litiges",text:"Vérifiez le périmètre, la durée et les exclusions des garanties applicables. En cas de désaccord, conservez vos documents et sollicitez une résolution."},
        ].map(({icon:Icon,title,text})=><article key={title} className="flex min-w-0 items-start gap-2"><Icon size={21} className="mt-0.5 shrink-0 text-[#087B91]"/><div className="min-w-0"><h4 className="text-sm font-bold">{title}</h4><p className="mt-1 text-xs leading-relaxed text-[#475569]">{text}</p></div></article>)}
      </div>
      <p className="mt-3 border-t border-[#DCE6EE] pt-3 text-xs leading-relaxed text-[#475569]"><a href={sources.rights.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[#087B91] underline">{sources.rights.label} ↗</a> (consulté le {consulted}). {sources.rights.detail}</p>
    </section>

    <section className="min-w-0">
      <h3 className="text-center text-lg font-extrabold">Questions fréquentes</h3>
      <div className="mt-3 space-y-2">{[...content.faq,...commonFaq].map(faq=><details key={faq.q} className="rounded-xl border border-[#DCE6EE] bg-white"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-bold [&::-webkit-details-marker]:hidden"><span className="min-w-0 flex-1">{faq.q}</span><ChevronDown size={17} className="shrink-0 text-[#087B91]"/></summary><p className="border-t border-[#DCE6EE] px-3 py-3 text-sm leading-relaxed text-[#475569]">{faq.a}</p></details>)}</div>
    </section>
    <div className="grid gap-2 rounded-2xl bg-[#102A43] p-3 text-white md:grid-cols-3">
      <Link to="/garages" className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm font-bold hover:bg-white/10"><MapPin size={18} className="shrink-0 text-[#F6D76B]"/><span className="min-w-0 flex-1">Réseau de garages</span><ArrowRight size={15} className="shrink-0"/></Link>
      {mode==="body"?<Link to="/devis?estimation=1" className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm font-bold hover:bg-white/10"><Wrench size={18} className="shrink-0 text-[#F6D76B]"/><span className="min-w-0 flex-1">Mécanique et pneus</span><ArrowRight size={15} className="shrink-0"/></Link>: <Link to="/garage/carrosserie-garage" className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm font-bold hover:bg-white/10"><Paintbrush size={18} className="shrink-0 text-[#F6D76B]"/><span className="min-w-0 flex-1">Carrosserie et vitrage</span><ArrowRight size={15} className="shrink-0"/></Link>}
       <Link to="/aide#contact" className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm font-bold hover:bg-white/10"><Info size={18} className="shrink-0 text-[#F6D76B]"/><span className="min-w-0 flex-1">Assistance et réclamations</span><ArrowRight size={15} className="shrink-0"/></Link>
    </div>
  </section>;
}
