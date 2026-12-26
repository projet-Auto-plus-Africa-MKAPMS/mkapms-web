import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, Car, ClipboardCheck, FileText, Package, Recycle, RotateCcw, ScanSearch, ShieldCheck, Wrench } from "lucide-react";
import "./PartsDecisionGuide.css";

const SOURCES = {
  identity: "https://www.auto-doc.fr/pieces-auto",
  reuse: "https://www.opisto.fr/fr/entreprise/trouvez-la-piece-auto-dont-vous-avez-besoin/",
  refurbished: "https://www.economie.gouv.fr/particuliers/mes-droits-conso/eviter-les-arnaques/objets-doccasion-reconditionnes-quelles-garanties-pour-lacheteur",
  warranty: "https://www.service-public.gouv.fr/particuliers/vosdroits/F18954",
  order: "https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/vehicule-automobile-lordre-de-reparation-decrit-la-nature",
  brakes: "https://www.idgarages.com/fr-fr/prestations/disques-de-frein-et-plaquettes",
} as const;

const CONDITIONS = [
  {
    label: "Neuve", icon: Package, tone: "blue",
    detail: "Une pièce inutilisée peut être d'origine constructeur, d'un équipementier ou d'une autre marque. La qualité dépend de la référence, des caractéristiques, du fabricant et des preuves de conformité.",
    useful: "Pour un remplacement courant ou une pièce d'usure, choisissez la spécification exigée par le constructeur.",
    check: "Référence OE/OEM, marque, dimensions, contenu de la boîte et conditions du vendeur.",
  },
  {
    label: "D'occasion", icon: Recycle, tone: "green",
    detail: "Une pièce réemployée a déjà servi. Son état dépend de l'usage, de la dépose et du stockage. Une annonce ou une photo ne prouve pas à elle seule qu'elle a été contrôlée.",
    useful: "Pour une pièce de carrosserie ou d'équipement, le réemploi peut être une alternative lorsque son état et sa compatibilité sont établis.",
    check: "Origine traçable, photos réelles, état, kilométrage si connu, tests déclarés et garantie applicable.",
  },
  {
    label: "Reconditionnée", icon: Wrench, tone: "gold",
    detail: "Une pièce utilisée puis contrôlée et remise en état si nécessaire. Les opérations réalisées et les tests diffèrent selon la pièce et le reconditionneur.",
    useful: "Par exemple pour un alternateur : renseignez-vous sur le contrôle de fonctionnement et les éléments effectivement remplacés.",
    check: "Identité du reconditionneur, liste des opérations, preuve de test, marquage et conditions de garantie.",
  },
  {
    label: "Échange standard", icon: RotateCcw, tone: "violet",
    detail: "Une pièce de remplacement peut être proposée avec reprise de l'ancienne. Une consigne éventuelle s'ajoute au prix de la pièce et n'est pas une remise acquise.",
    useful: "Avant de remplacer l'organe, vérifiez si le vendeur peut reprendre l'élément déposé.",
    check: "Montant de consigne, délai et critères de reprise, frais de transport et modalités de remboursement.",
  },
] as const;

function Source({ href, children }: { href: string; children: string }) {
  return <a className="pgq-source" href={href} target="_blank" rel="noopener noreferrer">{children}<ArrowRight size={14} aria-hidden="true" /></a>;
}

type Props = { filter: (category: string, brand?: string, used?: boolean) => void };

/** Guidance only: no catalogue price, stock, certification, fitment or garage
 * availability is fabricated. This adds content below the existing guide
 * without changing its original imagery, filters, services or footer. */
export default function PartsDecisionGuide({ filter }: Props) {
  return <>
    <section className="pgq" aria-labelledby="parts-quality-heading">
      <div>
        <h2>06　/　État et qualité</h2>
        <h3 id="parts-quality-heading">Choisir une pièce selon le besoin, pas seulement le prix</h3>
        <p>Neuf, occasion, reconditionné et échange standard décrivent des situations différentes. Aucun de ces états ne dispense de vérifier les caractéristiques techniques ni ne garantit à lui seul la qualité. Comparez l'état réel et les preuves fournies pour la pièce.</p>
        <div className="pgq-alert">
          <ShieldCheck size={25} aria-hidden="true" />
          <div><h4>Les organes liés à la sécurité</h4><p>Pour le freinage, la direction, les airbags, les courroies, les éléments haute tension ou toute pièce dont une défaillance pourrait être dangereuse, demandez l'avis d'un professionnel qualifié. Les règles de réemploi peuvent varier selon le pays et la pièce.</p></div>
        </div>
        <div className="pgq-actions">
          <button type="button" className="pgq-action pgq-action-primary" onClick={() => filter("", "", false)}>Voir les pièces neuves <ArrowRight size={17} aria-hidden="true" /></button>
          <button type="button" className="pgq-action" onClick={() => filter("", "", true)}>Voir les pièces d’occasion <ArrowRight size={17} aria-hidden="true" /></button>
        </div>
        <p className="pgq-small">Les états reconditionné et échange standard sont accessibles dans le filtre « État » du catalogue. Les références effectivement disponibles dépendent des vendeurs et du pays sélectionné.</p>
      </div>
      <div className="pgq-condition-grid">
        {CONDITIONS.map(({ label, icon: Icon, tone, detail, useful, check }) => <article key={label} className={`pgq-card pgq-${tone}`}>
          <div className="pgq-card-heading"><span className="pgq-icon"><Icon size={22} aria-hidden="true" /></span><h4>{label}</h4></div>
          <p>{detail}</p>
          <p><strong>Quand l’envisager :</strong> {useful}</p>
          <p><strong>À vérifier :</strong> {check}</p>
        </article>)}
        <div className="pgq-source-row">
          <Source href={SOURCES.reuse}>Repères sur les pièces de réemploi : Opisto</Source>
          <Source href={SOURCES.refurbished}>Définition et garanties du reconditionné : DGCCRF (France)</Source>
        </div>
      </div>
    </section>

    <section className="pgq" aria-labelledby="parts-compatibility-heading">
      <div>
        <h2>07　/　Identification et traçabilité</h2>
        <h3 id="parts-compatibility-heading">Trois vérifications avant de commander</h3>
        <p>La sélection du véhicule réduit le nombre de résultats. Pour une même année ou motorisation, des équipements différents peuvent néanmoins exister. Une correspondance d'apparence, de modèle ou de photo n'est pas une confirmation de montage.</p>
        <div className="pgq-checklist">
          <article><span aria-hidden="true">01</span><div><h4>Identifier le véhicule</h4><p>Utilisez le formulaire du catalogue : plaque française lorsque l’identification est disponible, VIN ou numéro de châssis, ou saisie manuelle de la marque, du modèle, de l’année et de la motorisation. Vérifiez le véhicule proposé avant d'appliquer les filtres. En cas d'échec, passez à la saisie manuelle.</p></div></article>
          <article><span aria-hidden="true">02</span><div><h4>Comparer la référence OE / OEM</h4><p>Relevez le marquage de l'ancienne pièce ou consultez la documentation du constructeur. Une référence équipementier peut être différente : cherchez une correspondance documentée. Ne concluez pas à la compatibilité sur le seul nom de la marque.</p></div></article>
          <article><span aria-hidden="true">03</span><div><h4>Vérifier le montage exact</h4><p>Comparez dimensions, côté gauche ou droit, connecteurs, fixations et caractéristiques. Pour les éléments électriques, certains montages nécessitent un paramétrage. Faites contrôler les informations manquantes avant paiement ou montage.</p></div></article>
        </div>
        <Source href={SOURCES.identity}>Méthode de référence OE et limites des filtres : AUTODOC</Source>
      </div>
      <div>
        <div className="pgq-panel">
          <div className="pgq-card-heading"><span className="pgq-icon"><ScanSearch size={22} aria-hidden="true" /></span><h4>Exemples de contrôle</h4></div>
          <div className="pgq-example"><strong>Phare avant</strong><p>Le même modèle peut exister avec phare halogène, LED ou une fonction directionnelle. Vérifiez le côté, le connecteur, les options et la référence exacte.</p></div>
          <div className="pgq-example"><strong>Alternateur</strong><p>La puissance nominale, la poulie et les connecteurs peuvent varier d'une version à l'autre. Comparez la référence d'origine et le montage prévu.</p></div>
          <div className="pgq-example"><strong>Plaquettes / disques de frein</strong><p>Le diamètre du disque et le type d'étrier peuvent changer selon la monte. Faites confirmer le montage, en particulier si la référence ou l'essieu n'est pas identifié.</p></div>
          <p className="pgq-small">Illustrations pédagogiques générales : aucun de ces exemples ne désigne une pièce disponible ou compatible avec un véhicule précis.</p>
        </div>
        <div className="pgq-alert pgq-neutral"><BadgeCheck size={25} aria-hidden="true" /><div><h4>Traçabilité avant paiement</h4><p>Sur la fiche, repérez le vendeur, la référence OEM lorsqu’elle est renseignée, l’état, la description et les caractéristiques. Demandez les justificatifs manquants (origine, état, test, facture). N'affichez pas votre VIN ou votre immatriculation dans un espace public.</p></div></div>
      </div>
    </section>

    <section className="pgq" aria-labelledby="parts-cost-heading">
      <div>
        <h2>08　/　Budget et garanties</h2>
        <h3 id="parts-cost-heading">Le prix de la pièce n’est pas toujours le coût de la réparation</h3>
        <p>Comparez le coût total dans la devise du pays : prix de la pièce et quantité, taxes applicables, livraison, accessoires nécessaires et main-d’œuvre. Si une consigne est demandée, vérifiez les conditions de remboursement avant de la déduire du budget.</p>
        <div className="pgq-budget">
          <h4>Repères publics en France</h4>
          <p className="pgq-small">Source : iDGARAGES, consultée le 26/12/2026. Ordres de grandeur indicatifs d'une autre plateforme ; aucun tarif de vente MKA.P-MS, aucun prix en direct ni devis applicable à votre véhicule.</p>
          <div className="pgq-cost"><div><strong>50 à 150 €</strong><span>Disques seuls, la paire</span></div><div><strong>120 à 300 €</strong><span>Disques + plaquettes, par essieu, pièces et main-d’œuvre</span></div></div>
          <p>Ces montants ne sont pas directement comparables : le second inclut un ensemble de pièces et la prestation de l'atelier. Le devis réel dépend notamment du véhicule, de l'essieu, des pièces, du professionnel et du lieu.</p>
          <Source href={SOURCES.brakes}>Source du repère tarifaire : iDGARAGES (France)</Source>
        </div>
      </div>
      <div>
        <div className="pgq-panel">
          <div className="pgq-card-heading"><span className="pgq-icon"><FileText size={22} aria-hidden="true" /></span><h4>Garantie : les éléments à demander</h4></div>
          <dl className="pgq-definitions">
            <div><dt>Vendeur et justificatif</dt><dd>Identité du vendeur, professionnel ou particulier, référence de commande et facture ou preuve d'achat.</dd></div>
            <div><dt>Ce qui est couvert</dt><dd>Durée, défauts couverts, exclusions, procédure de demande et prise en charge éventuelle de la dépose, du montage ou des transports.</dd></div>
            <div><dt>Vos droits légaux</dt><dd>Les conditions commerciales du vendeur ne remplacent pas les protections légales impératives applicables. Elles varient selon le pays et la qualité du vendeur et de l’acheteur. En France, les achats à un vendeur professionnel et à un particulier n’ont pas les mêmes garanties.</dd></div>
          </dl>
          <Source href={SOURCES.warranty}>Repères sur les droits lors d'un achat : Service Public (France)</Source>
          <Link className="pgq-action" to="/pieces/retours-pieces">Consulter les retours et garanties <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>

    <section className="pgq" aria-labelledby="parts-mount-heading">
      <div>
        <h2>09　/　Devis et montage</h2>
        <h3 id="parts-mount-heading">Préparer une demande à un atelier automobile</h3>
        <p>Avant d'acheter une pièce à monter, vérifiez si le garage concerné accepte les pièces achetées séparément. Si vous préférez qu'il fournisse la pièce, demandez une offre qui distingue clairement fourniture, main-d’œuvre et autres frais.</p>
        <div className="pgq-checklist">
          <article><span aria-hidden="true">01</span><div><h4>Indiquez le véhicule et la localisation</h4><p>Renseignez le véhicule, la ville et le pays d'intervention, la référence ou le type de pièce souhaité, et précisez si vous possédez déjà la pièce. N'envoyez que les informations nécessaires à la demande.</p></div></article>
          <article><span aria-hidden="true">02</span><div><h4>Décrivez le travail attendu</h4><p>Précisez la panne ou la prestation, les références à vérifier et les éventuelles opérations complémentaires. Ajoutez une photo de la pièce ou de son marquage si cela aide à l'identification.</p></div></article>
          <article><span aria-hidden="true">03</span><div><h4>Attendez une confirmation réelle</h4><p>Une estimation n'est pas un devis accepté, ni une réservation de montage. Vérifiez l'offre écrite de l'atelier, les pièces, le montant final, les délais et disponibilités avant de vous déplacer.</p></div></article>
        </div>
        <Source href={SOURCES.order}>Conseils sur l'ordre de réparation et le détail des travaux : DGCCRF (France)</Source>
      </div>
      <div>
        <div className="pgq-panel pgq-final">
          <div className="pgq-card-heading"><span className="pgq-icon"><ClipboardCheck size={24} aria-hidden="true" /></span><h4>Les parcours de la plateforme</h4></div>
          <div className="pgq-route"><Car size={22} aria-hidden="true" /><div><strong>Estimer une intervention</strong><p>Le parcours d'estimation vous aide à préparer le budget avec les critères de votre véhicule. Les résultats restent indicatifs et dépendent des données disponibles.</p><Link className="pgq-action" to="/devis?estimation=1">Préparer une estimation <ArrowRight size={17} aria-hidden="true" /></Link></div></div>
          <div className="pgq-route"><Wrench size={22} aria-hidden="true" /><div><strong>Demander un devis ou le montage</strong><p>Choisissez l'intervention ou « Autre » dans le formulaire et décrivez précisément la pièce et le travail. La demande nécessite une connexion pour être enregistrée. Elle ne confirme pas automatiquement un atelier disponible ni un rendez-vous.</p><Link className="pgq-action pgq-action-primary" to="/garage/demande-devis">Ouvrir la demande de devis <ArrowRight size={17} aria-hidden="true" /></Link></div></div>
          <div className="pgq-route"><FileText size={22} aria-hidden="true" /><div><strong>Conserver les justificatifs</strong><p>Gardez la référence, les photos, le devis accepté et la facture. En cas de question, retrouvez vos commandes ou contactez l'assistance.</p><Link className="pgq-action" to="/aide">Consulter le centre d’aide <ArrowRight size={17} aria-hidden="true" /></Link></div></div>
        </div>
      </div>
    </section>
  </>;
}
