import { FileText, Gauge, Wrench, AlertTriangle, Car, ShieldCheck, Clock, Search, Globe } from "lucide-react";
import { EditorialIntro, PedagogicalDocument, SpecialtyShowcase, TrustProofTimeline, LocalReachNote, EditorialFaq, EditorialPageEnd, THEME_SHOWROOM, type EditorialTheme } from "./blocks";

export default function HistoriqueVehiculeTrustSection({ theme = THEME_SHOWROOM }: { theme?: EditorialTheme } = {}) {
 return <EditorialPageEnd>
  <EditorialIntro theme={theme} eyebrow="Acheter en connaissance de cause" title="L'identité du véhicule n'est que le début de la vérification"
    paragraphs={[
      "Une immatriculation ou un numéro de série permet d'essayer d'identifier le véhicule. Ce résultat recense certaines caractéristiques techniques lorsque la source les fournit ; il ne retrace pas à lui seul les accidents, l'entretien ou la situation administrative. Un rapport d'historique répond à une autre question : quelles informations documentées permettent d'éclairer une décision d'achat ?",
      "MKA.P-MS distingue clairement l'identification disponible en ligne de la demande de rapport détaillé. L'équipe doit examiner les informations disponibles. Tant qu'aucun résultat n'a été vérifié et renseigné, le dossier reste en attente. L'absence de donnée n'est jamais assimilée à une absence de problème.",
    ]} photo={{src:"/b2b-pro/tableau.webp",alt:"Illustration d'un tableau de bord automobile"}}/>
  <PedagogicalDocument theme={theme} title="Les rubriques à examiner dans un rapport" subtitle="Guide de lecture ; seules les données effectivement établies pourront être renseignées" badge="Exemple pédagogique" lines={[
   {icon:Car,label:"Identité technique",detail:"Marque, modèle, génération, énergie et caractéristiques disponibles. Comparez les informations avec le véhicule et ses documents."},
   {icon:Gauge,label:"Kilométrage",detail:"Confrontez le relevé disponible, les dates, les factures et l'annonce. Un seul compteur ne permet pas de reconstituer tout l'historique."},
   {icon:FileText,label:"Contrôles techniques",detail:"Examinez les rapports et les dates lorsqu'ils sont disponibles, ainsi que les anomalies et les suites documentées."},
   {icon:Wrench,label:"Sinistres et entretien",detail:"Les événements documentés peuvent éclairer l'état et la maintenance ; toute intervention non enregistrée peut rester inconnue."},
   {icon:Clock,label:"Historique de propriété",detail:"Les informations connues de changement de titulaire ou d'utilisation, sans divulguer l'identité de précédents propriétaires."},
   {icon:ShieldCheck,label:"Rappels constructeur",detail:"Les informations disponibles sur les campagnes de rappel doivent être confirmées auprès du constructeur ou d'une source habilitée."},
   {icon:AlertTriangle,label:"Vol, gage et statut légal",detail:"Non vérifiés par le rapport MKA.P-MS à ce jour. Demandez les justificatifs officiels appropriés au pays ; ne déduisez rien de l'absence d'une mention."},
  ]}/>
  <SpecialtyShowcase theme={theme} title="Vérifier sur plusieurs fronts, pas uniquement sur un écran"
   items={[
    {photo:{src:"/b2b-pro/vente.webp",alt:"Véhicule dans un espace automobile"},title:"Avant de vous déplacer",description:"Demandez au vendeur le numéro de série, des informations précises sur le véhicule, ses documents et son entretien. Comparez les caractéristiques de l'annonce avec celles réellement disponibles. Pour un véhicule importé, vérifiez l'origine et les documents propres au pays."},
    {photo:{src:"/b2b-pro/frein.webp",alt:"Élément du système de freinage automobile"},title:"Lors de la visite",description:"Un historique ne remplace pas une inspection physique. Comparez le VIN du véhicule avec celui des documents, examinez l'état apparent et demandez un contrôle par un professionnel qualifié en cas de doute. Un essai ne doit être réalisé que si autorisé et sûr."},
    {photo:{src:"/b2b-pro/interieur.webp",alt:"Habitacle et sièges automobiles"},title:"Avant de vous engager",description:"Confrontez le résultat, les factures, le certificat d'immatriculation, les documents de cession et les conditions de vente. Ne payez pas sur la seule foi d'un rapport incomplet ou d'une annonce ; toute incohérence nécessite des vérifications supplémentaires."},
   ]}/>
  <TrustProofTimeline theme={theme} title="Comment fonctionne MKA.P-MS Historique" intro="Le dossier suit un traitement réel, sans score aléatoire ni garantie d'exhaustivité." steps={[
   {icon:Search,phase:"01 · Identification",title:"Saisir plaque ou VIN",description:"La recherche technique par plaque vise les immatriculations françaises. Le VIN permet une tentative d'identification lorsque la source répond ; le résultat peut être incomplet."},
   {icon:Globe,phase:"02 · International",title:"Préciser le pays d'immatriculation",description:"Pour une plaque étrangère, indiquez le pays réel et préparez la demande de rapport. Cela ne déclenche pas une interrogation automatique de tous les registres mondiaux."},
   {icon:FileText,phase:"03 · Demande",title:"Enregistrer depuis votre compte",description:"Vous pouvez demander l'examen du dossier, même si une identification technique n'a rien trouvé. L'enregistrement ne déclenche aucun prélèvement."},
   {icon:Clock,phase:"04 · Lecture",title:"Consulter l'état de traitement",description:"En attente, prêt ou indisponible : consultez le statut réel et les champs lorsqu'ils sont renseignés. Aucune durée de livraison ne peut être garantie."},
  ]}/>
  <section className="rounded-3xl bg-[#171717] p-6 text-white md:p-9">
   <h2 className="text-center text-xl font-black md:text-2xl">Pour une immatriculation française : les sources officielles</h2>
   <p className="mt-3 text-sm leading-relaxed text-white/90">HistoVec est un service gratuit du ministère de l'Intérieur. Le titulaire du certificat d'immatriculation génère le rapport officiel et peut le partager avec un acheteur. MKA.P-MS ne dispose pas d'un accès direct à ce registre et ne remplace pas les justificatifs officiels.</p>
   <a href="https://histovec.interieur.gouv.fr/histovec/" target="_blank" rel="noreferrer" className="mt-4 inline-block font-bold text-[#F0D78C] underline underline-offset-4 text-sm">Consulter le service public HistoVec</a>
  </section>
  <LocalReachNote theme={theme} title="Des données qui varient selon les territoires et les véhicules" paragraph="Le pays d'immatriculation, l'âge du véhicule, la disponibilité des sources et les restrictions d'accès influencent les données. Une plaque seule n'identifie pas universellement un véhicule. Aucune vérification d'un accident, d'un vol, d'un kilométrage ou d'un contrôle technique ne doit être présumée à partir d'une information manquante."/>
  <EditorialFaq theme={theme} title="Questions fréquentes sur l'historique d'un véhicule" items={[
   {question:"Où trouver le VIN ?",answer:"Il figure habituellement sur le certificat d'immatriculation et sur le véhicule. Comparez les deux avant la demande. Les formats anciens ou propres à certains marchés peuvent nécessiter une vérification complémentaire."},
   {question:"Le rapport est-il généré immédiatement ?",answer:"Non. L'identification technique peut répondre en ligne, mais le rapport approfondi fait l'objet d'une demande distincte. Le statut réel est disponible dans votre compte."},
   {question:"Puis-je demander un rapport sans résultat d'identification ?",answer:"Oui, si l'identifiant saisi est exploitable. Une absence de résultat technique n'est pas une confirmation de l'état ou de l'identité du véhicule."},
   {question:"Puis-je saisir une plaque étrangère ?",answer:"Oui, en choisissant le pays correspondant depuis le parcours international. Ces demandes sont à examiner et ne sont pas une identification automatique sur un registre étranger."},
   {question:"Le rapport garantit-il un véhicule sans sinistre ?",answer:"Non. Des événements jamais documentés peuvent être absents. Faites examiner l'état réel du véhicule, en particulier avant une transaction importante."},
   {question:"Le vol et le gage sont-ils vérifiés ?",answer:"Non, ces informations ne sont pas vérifiées par ce service à ce jour. Utilisez les justificatifs officiels locaux et demandez au vendeur les documents pertinents."},
   {question:"Un paiement est-il nécessaire pour enregistrer la demande ?",answer:"Aucun débit n'est effectué par ce parcours d'enregistrement. Si les modalités de service évoluent, les conditions devront être présentées séparément avant engagement."},
   {question:"Pourquoi mon dossier est-il toujours en attente ?",answer:"L'enregistrement ne signifie pas que toutes les données ont été obtenues. Tant qu'un résultat n'est pas établi, le statut reste en attente ; contactez l'assistance avec sa référence si nécessaire."},
  ]}/>
 </EditorialPageEnd>;
}
