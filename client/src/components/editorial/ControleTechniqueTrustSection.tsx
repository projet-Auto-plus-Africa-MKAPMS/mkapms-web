import { ShieldCheck, Gauge, Eye, Lightbulb, CircleDot, Car, Wrench, Wind, Fingerprint, ClipboardCheck, CalendarClock, FileWarning, FileText } from "lucide-react";
import { EditorialIntro, PedagogicalDocument, SpecialtyShowcase, TrustProofTimeline, LocalReachNote, EditorialFaq, EditorialPageEnd, THEME_ATELIER } from "./blocks";
const theme={...THEME_ATELIER,titleColor:"text-[#143A2C]",eyebrowColor:"text-[#177044]",iconText:"text-[#177044]",proofIconBg:"bg-[#E7F5EB]",proofIconText:"text-[#177044]",cardTopBar:"bg-[#177044]",noteBg:"bg-[#F2FAF4]",noteBorder:"border-[#CEE8D7]"};

/** Le contrôle officiel et les demandes de rendez-vous restent deux choses distinctes. */
export default function ControleTechniqueTrustSection() {
 return <EditorialPageEnd>
  <EditorialIntro theme={theme} eyebrow="Contrôle périodique • Sécurité • Prévention" title="Comprendre le contrôle technique avant de prendre rendez-vous"
   paragraphs={[
    "Le contrôle technique est un examen réalisé selon la réglementation applicable au véhicule et au pays. Il porte notamment sur les équipements de sécurité, l'identification et les éléments liés à l'environnement. L'enjeu est de repérer des défauts qui peuvent nécessiter une correction, et non de simplement obtenir une vignette.",
    "Un atelier peut aider à préparer le passage en vérifiant des symptômes et en corrigeant certains défauts. La décision officielle appartient toutefois au centre habilité. Une demande enregistrée sur MKA.P-MS, une révision ou un diagnostic ne valent ni contrôle officiel, ni rendez-vous confirmé, ni certificat de conformité.",
   ]} photo={{src:"/b2b-pro/controle.webp",alt:"Illustration d'une installation de contrôle technique"}}/>
  <SpecialtyShowcase theme={theme} title="Des démarches adaptées à votre véhicule" intro="Les obligations, catégories et périodicités dépendent de la réglementation locale. Identifiez celles qui s'appliquent à votre situation."
   items={[
    {photo:{src:"/b2b-pro/auto.webp",alt:"Véhicule particulier"},title:"Contrôle périodique ou avant une vente",description:"Préparez les informations d'immatriculation et le dernier rapport. Pour une vente ou une échéance proche, indiquez le contexte au centre et consultez les règles officielles. La date de validité ne se déduit pas d'une simple plaque sur MKA.P-MS."},
    {photo:{src:"/b2b-pro/frein.webp",alt:"Examen du système de freinage"},title:"Contre-visite et correction des défauts",description:"Le procès-verbal indique les défaillances à traiter et les modalités de nouvelle présentation. Demandez à un atelier compétent d'examiner les problèmes, puis vérifiez la procédure et le délai auprès du centre et de l'autorité compétente."},
    {photo:{src:"/b2b-pro/atelier.webp",alt:"Atelier automobile pour préparation du véhicule"},title:"Pré-contrôle en atelier",description:"Une inspection préparatoire, distincte du contrôle officiel, peut aider à repérer des éléments à corriger. Il ne faut jamais garantir un résultat favorable : des défauts non visibles ou non détectés lors de la préparation peuvent apparaître lors du passage officiel."},
   ]}/>
  <PedagogicalDocument theme={theme} title="Grandes familles de vérifications" subtitle="Repères généraux — les exigences précises varient avec la catégorie et le pays" badge="Guide de préparation" lines={[
    {icon:ShieldCheck,label:"Identification",detail:"Cohérence des documents, du numéro de série, de l'immatriculation et du véhicule présenté."},
    {icon:Gauge,label:"Freinage",detail:"État et efficacité du système de freinage ; tout comportement anormal doit être examiné par un professionnel."},
    {icon:Car,label:"Direction",detail:"Organes de direction et anomalies qui peuvent affecter la conduite."},
    {icon:Eye,label:"Visibilité",detail:"Pare-brise, essuie-glaces, rétroviseurs et champ de vision."},
    {icon:Lightbulb,label:"Éclairage",detail:"Feux, clignotants, signalisation et réglage des dispositifs concernés."},
    {icon:CircleDot,label:"Liaison au sol",detail:"Pneumatiques, jantes, suspension et éléments reliés à la tenue de route."},
    {icon:Wrench,label:"Structure",detail:"Carrosserie, châssis, fixations et dommages pouvant compromettre la sécurité."},
    {icon:Wind,label:"Environnement",detail:"Émissions et autres exigences environnementales selon le véhicule et les règles locales."},
    {icon:Fingerprint,label:"Équipements de sécurité",detail:"Ceintures, dispositifs de protection et autres équipements prévus pour la catégorie."},
  ]}/>
  <TrustProofTimeline theme={theme} title="Préparation, passage et suite du contrôle" steps={[
   {icon:ClipboardCheck,phase:"01 · Préparer",title:"Rassembler documents et informations",description:"Relevez la catégorie, le pays d'immatriculation, la date de première mise en circulation et les résultats antérieurs disponibles. Demandez quels documents sont exigés par le centre."},
   {icon:CalendarClock,phase:"02 · Demander",title:"Préciser le créneau souhaité",description:"MKA.P-MS enregistre une demande ; le centre habilité doit confirmer sa capacité à effectuer le contrôle, la date, le prix et les documents à présenter."},
   {icon:FileText,phase:"03 · Contrôler",title:"Obtenir le procès-verbal",description:"Le centre délivre son résultat selon les règles locales. Lisez le document et conservez-le avec les pièces du véhicule. MKA.P-MS ne remplace pas ce justificatif officiel."},
   {icon:FileWarning,phase:"04 · Agir",title:"Corriger les anomalies si nécessaire",description:"Respectez les restrictions de circulation et délais prescrits par le résultat. Faites appel à un professionnel pour les réparations ; une contre-visite peut être obligatoire selon la réglementation."},
  ]}/>
  <section className="rounded-2xl border border-[#CEE8D7] bg-[#F2FAF4] p-6 md:p-9">
   <h2 className="text-center text-xl font-black text-[#143A2C] md:text-2xl">Votre centre, votre véhicule, votre pays</h2>
   <p className="mt-3 text-sm leading-relaxed text-slate-700">Voitures, utilitaires, deux-roues, véhicules électriques et parcs professionnels n'obéissent pas nécessairement aux mêmes modalités. Interrogez un centre habilité pour connaître le type d'examen, les délais de présentation, le tarif et la procédure applicable. Une disponibilité, un agrément ou un prix ne sont pas déduits d'un profil garage.</p>
   <a className="mt-4 inline-block text-sm font-bold text-[#177044] underline underline-offset-4" href="https://www.service-public.gouv.fr/particuliers/vosdroits/F2878" target="_blank" rel="noreferrer">Règles officielles pour les voitures en France</a>
  </section>
  <LocalReachNote theme={theme} title="Tarifs et échéances : aucune estimation officielle inventée" paragraph="Le coût du passage et de la contre-visite varie suivant le pays, la catégorie, le centre et la réglementation applicable. Vérifiez le montant avant d'accepter. La dernière échéance et les décisions officielles se trouvent sur les documents ou services habilités ; MKA.P-MS ne dispose pas d'un registre de validité officiel."/>
  <EditorialFaq theme={theme} title="Questions utiles avant le contrôle technique" items={[
   {question:"Puis-je connaître mon échéance depuis MKA.P-MS ?",answer:"Non. Vérifiez le dernier procès-verbal et les règles applicables dans votre pays. Nous n'affichons pas de validité officielle sans source habilitée."},
   {question:"Quelle différence entre un contrôle technique et une révision ?",answer:"La révision est une opération d'entretien en atelier. Le contrôle officiel évalue des points réglementaires et donne lieu à un résultat délivré par un centre habilité."},
   {question:"Quels documents dois-je apporter ?",answer:"Préparez le certificat d'immatriculation et, si nécessaire, le rapport précédent. Les documents admis peuvent varier selon le pays et le type de contrôle."},
   {question:"Le rendez-vous est-il confirmé immédiatement ?",answer:"Non. Votre créneau est une préférence ; le prestataire doit confirmer sa disponibilité, sa capacité à traiter le véhicule et les conditions du passage."},
   {question:"Que se passe-t-il si le résultat est défavorable ?",answer:"Le procès-verbal et la réglementation locale déterminent les corrections à faire, les délais et l'éventuelle interdiction de circuler. Consultez le centre avant de déplacer le véhicule."},
   {question:"Puis-je préparer le contrôle de ma moto ou de mon véhicule électrique ?",answer:"Oui, indiquez sa catégorie et son énergie lors de la demande. Le centre doit confirmer les examens requis et son habilitation pour ce véhicule."},
   {question:"Le pré-contrôle garantit-il un résultat favorable ?",answer:"Non. Seul l'examen officiel permet au centre habilité de délivrer le résultat réglementaire."},
   {question:"Puis-je demander un contrôle depuis un autre pays ?",answer:"La demande doit identifier le pays et la ville. La présence de centres partenaires, les catégories et les règles locales déterminent les possibilités concrètes."},
  ]}/>
 </EditorialPageEnd>;
}
