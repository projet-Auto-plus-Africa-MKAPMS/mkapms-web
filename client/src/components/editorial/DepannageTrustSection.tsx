import { Clock, MapPin, FileCheck, ShieldAlert, Truck, Battery, Fuel, Wrench, CreditCard, Car, ClipboardList, AlertTriangle } from "lucide-react";
import { EditorialIntro, SpecialtyShowcase, PedagogicalDocument, TrustProofTimeline, LocalReachNote, EditorialFaq, EditorialPageEnd, THEME_ATELIER } from "./blocks";

const theme = {...THEME_ATELIER, titleColor:"text-[#23191B]",eyebrowColor:"text-[#A12A27]",iconText:"text-[#A12A27]",proofIconBg:"bg-[#FDECEA]",proofIconText:"text-[#A12A27]",cardTopBar:"bg-[#A12A27]",noteBg:"bg-[#FFF6F4]",noteBorder:"border-[#F0D8D4]"};

/** Guide complémentaire : aucune promesse de disponibilité, de délai ou de tarif sans devis. */
export default function DepannageTrustSection() {
 return <EditorialPageEnd>
  <EditorialIntro theme={theme} eyebrow="Assistance • Mobilité • Remorquage" title="Dépannage sur place ou remorquage : comprendre vos options"
   paragraphs={[
    "Une panne à domicile, sur un parking ou en déplacement peut nécessiter un équipement très différent. Le premier objectif est de déterminer si le véhicule peut être remis en état sur place sans compromettre la sécurité, ou s'il doit être transporté vers un atelier. Décrivez les symptômes, le lieu et l'état du véhicule : cela aide le professionnel à évaluer la mission avant de proposer un devis.",
    "MKA.P-MS enregistre les informations de votre demande et les devis qui lui sont associés. Une demande enregistrée n'est pas une intervention confirmée. L'intervention dépend de la présence de professionnels, de leurs moyens, de leurs autorisations locales et de leur réponse effective.",
   ]} photo={{src:"/b2b-pro/depannage.webp",alt:"Illustration d'un véhicule pris en charge sur un camion de remorquage"}}/>
  <SpecialtyShowcase theme={theme} title="Des situations très différentes, une demande adaptée" intro="Signalez le symptôme et le contexte, même si vous ne connaissez pas la cause de la panne."
   items={[
    {photo:{src:"/b2b-pro/atelier.webp",alt:"Atelier automobile équipé"},title:"Panne mécanique ou électrique",description:"Moteur qui ne démarre pas, calage, perte de puissance, voyant inhabituel ou batterie déchargée : indiquez ce que vous avez constaté, sans établir vous-même le diagnostic. Un professionnel décidera si une intervention locale ou un examen en atelier est nécessaire."},
    {photo:{src:"/b2b-pro/frein.webp",alt:"Roue démontée et organe de freinage"},title:"Pneumatique et immobilisation",description:"Précisez le type de véhicule, l'état apparent de la roue et la possibilité d'accès. Un remplacement ou une autre solution de dépannage dépendra du matériel et de l'état réel du véhicule. Ne poursuivez pas la route si la sécurité n'est pas assurée."},
    {photo:{src:"/b2b-pro/plateau.webp",alt:"Camion plateau de remorquage"},title:"Déplacement et remorquage",description:"Pour un véhicule qui ne peut plus rouler, le professionnel doit connaître son poids, sa catégorie, son état et la destination souhaitée. Un véhicule électrique, une moto ou un utilitaire peut nécessiter un matériel spécifique. Le trajet et le prix doivent être confirmés avant prise en charge."},
   ]}/>
  <PedagogicalDocument theme={theme} title="Les informations qui permettent un devis utile" subtitle="Exemple de dossier — aucun prix fictif" lines={[
   {icon:MapPin,label:"Le lieu exact",detail:"Adresse, ville, route, sens de circulation, sortie ou repère visible. Une position GPS approximative doit être complétée par un lieu précis."},
   {icon:Car,label:"Le véhicule",detail:"Marque, modèle, immatriculation, couleur et catégorie ; précisez si le véhicule est accessible ou immobilisé dans un parking."},
   {icon:Wrench,label:"Les symptômes",detail:"Indiquez les circonstances et ce que vous observez. Le choix du type de panne oriente le dossier, sans servir de diagnostic."},
   {icon:Truck,label:"Le trajet éventuel",detail:"Indiquez le garage ou la destination souhaitée si un transport est nécessaire. Le matériel et la distance doivent être confirmés."},
   {icon:CreditCard,label:"Le devis",detail:"Vérifiez déplacement, intervention, transport, suppléments éventuels et devise. Le montant payé doit correspondre au devis réellement présenté."},
  ]}/>
  <TrustProofTimeline theme={theme} title="Comprendre les étapes de prise en charge" intro="Le suivi repose sur les statuts enregistrés, pas sur un compte à rebours fictif." steps={[
    {icon:ShieldAlert,phase:"01 · Sécurité",title:"Sécurisez la situation",description:"Si vous êtes en danger, cessez d'utiliser le formulaire et sollicitez les secours ou l'exploitant de la route. Demandez de l'aide depuis un endroit sûr."},
    {icon:ClipboardList,phase:"02 · Demande",title:"Décrivez et vérifiez",description:"Sélectionnez le problème, indiquez le lieu et le véhicule, ajoutez des précisions facultatives, puis vérifiez votre récapitulatif avant envoi."},
    {icon:Clock,phase:"03 · Suivi",title:"Attendez une réponse réelle",description:"Une demande enregistrée reste à traiter tant qu'aucun professionnel n'a répondu. Consultez le statut et les éventuels devis depuis votre espace."},
    {icon:FileCheck,phase:"04 · Accord",title:"Vérifiez le prix et la mission",description:"Le devis précise la prestation et sa devise. Vous pouvez examiner ces informations avant d'autoriser un paiement ou une intervention."},
  ]}/>
  <section className="rounded-2xl bg-[#23191B] p-6 text-white md:p-9">
    <h2 className="text-center text-xl font-black md:text-2xl">Sur autoroute, en tunnel ou en situation dangereuse</h2>
    <p className="mt-4 leading-relaxed text-sm text-white/90">Les procédures d'assistance varient selon le pays et le gestionnaire de la route. Sur une autoroute concédée en France, l'intervention est réservée aux dépanneurs agréés sollicités par les dispositifs de l'exploitant. N'attendez pas une réponse de MKA.P-MS si votre situation exige une assistance immédiate ou un secours.</p>
    <a className="mt-4 inline-block text-sm font-bold text-white underline underline-offset-4" href="https://www.service-public.gouv.fr/particuliers/vosdroits/F11056" target="_blank" rel="noreferrer">Consulter les règles officielles en France</a>
  </section>
  <LocalReachNote theme={theme} title="Un service international avec une disponibilité locale" paragraph="La recherche et la demande doivent tenir compte du pays et de la zone d'immobilisation. Les professionnels enregistrés ne constituent pas une garantie de présence permanente, de disponibilité immédiate ou de couverture mondiale. Les délais, autorisations, tarifs et modes de paiement sont confirmés selon chaque situation. Vérifiez également les conditions de l'assistance de votre assureur avant tout engagement."/>
  <EditorialFaq theme={theme} title="Vos questions sur le dépannage et le remorquage" items={[
   {question:"Puis-je demander une aide sans connaître la panne exacte ?",answer:"Oui, décrivez le symptôme : démarrage impossible, voyant, pneu endommagé ou véhicule bloqué. Le diagnostic reste du ressort du professionnel."},
   {question:"Le devis comprend-il le transport jusqu'à mon garage ?",answer:"Vérifiez la distance et la destination dans le devis réel. Les frais supplémentaires, le stockage et les travaux en atelier doivent être distingués."},
   {question:"Dois-je payer avant d'envoyer ma demande ?",answer:"Non. Le formulaire enregistre une demande et éventuellement une préférence de paiement ; il ne débite rien. Un paiement en ligne est proposé après réception d'un devis compatible."},
   {question:"Que faire si aucun dépanneur n'est disponible ?",answer:"Ne considérez pas votre dossier comme une intervention confirmée. Contactez votre assistance habituelle ou un professionnel local, et les services d'urgence si nécessaire."},
   {question:"Le GPS est-il obligatoire ?",answer:"Non. Vous pouvez saisir manuellement le lieu ; la précision et la sécurité d'accès comptent davantage qu'une estimation de distance."},
   {question:"Mon véhicule électrique ou ma moto peut-il être remorqué ?",answer:"Indiquez le type de véhicule et ses contraintes. Le professionnel devra confirmer son matériel et ses compétences avant de prendre la mission."},
   {question:"Où retrouver ma demande ?",answer:"Les demandes enregistrées et leurs états sont consultables depuis votre compte ou le suivi de dépannage. Une demande ne devient pas automatiquement un rendez-vous confirmé."},
   {question:"Puis-je envoyer une photo depuis le formulaire ?",answer:"Dans le parcours principal, vous pouvez signaler le type de photo disponible et préciser les dommages. Ce parcours ne téléverse pas encore les photos ; n'envoyez aucune donnée sensible en dehors d'un canal convenu."},
  ]}/>
 </EditorialPageEnd>;
}
