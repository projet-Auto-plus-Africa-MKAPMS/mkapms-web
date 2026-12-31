import { AudienceConsent } from "../components/AudienceConsent";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { useCurrency } from "../lib/currency";

/**
 * Politique de confidentialité publique — exigée par Google Play et Apple pour
 * chacune des cinq applications, et par la réglementation des pays où la
 * plateforme est ouverte.
 *
 * Elle décrit ce que le site, les applications et le serveur font réellement :
 * aucune donnée annoncée qui n'est pas collectée, aucune collecte non annoncée.
 * Les durées et l'usage par les prestataires d'IA viennent du serveur, donc des
 * réglages appliqués. Une collecte ou un destinataire ajouté au code s'ajoute ici.
 */
const MISE_A_JOUR = "25 décembre 2026";

/** Texte de loi et autorité à saisir, dans chaque pays ouvert où ils ont été vérifiés. */
const RGPD = "RGPD (UE 2016/679)";
const LOI_NATIONALE = "loi nationale sur les données personnelles";
const AUTORITES: Record<string, { pays: string; nom: string; regime: string }> = {
  FR: { pays: "France", nom: "CNIL", regime: `${RGPD} et loi Informatique et Libertés` },
  BE: { pays: "Belgique", nom: "APD", regime: RGPD },
  DE: { pays: "Allemagne", nom: "BfDI", regime: RGPD },
  ES: { pays: "Espagne", nom: "AEPD", regime: RGPD },
  IT: { pays: "Italie", nom: "Garante per la protezione dei dati personali", regime: RGPD },
  LU: { pays: "Luxembourg", nom: "CNPD", regime: RGPD },
  PT: { pays: "Portugal", nom: "CNPD", regime: RGPD },
  CH: { pays: "Suisse", nom: "PFPDT", regime: "loi fédérale sur la protection des données (LPD)" },
  GB: { pays: "Royaume-Uni", nom: "ICO", regime: "UK GDPR et Data Protection Act 2018" },
  CA: { pays: "Canada", nom: "Commissariat à la protection de la vie privée", regime: "LPRPDE / PIPEDA" },
  MA: { pays: "Maroc", nom: "CNDP", regime: "loi n° 09-08" },
  TN: { pays: "Tunisie", nom: "INPDP", regime: "loi n° 2004-63" },
  DZ: { pays: "Algérie", nom: "ANPDP", regime: "loi n° 18-07" },
  SN: { pays: "Sénégal", nom: "CDP", regime: "loi n° 2008-12" },
  CI: { pays: "Côte d'Ivoire", nom: "ARTCI", regime: "loi n° 2013-450" },
  ML: { pays: "Mali", nom: "APDP", regime: LOI_NATIONALE },
  BF: { pays: "Burkina Faso", nom: "CIL", regime: LOI_NATIONALE },
};

const SOMMAIRE = [
  ["donnees", "Vos données"],
  ["choix-confidentialite", "Gérer mes cookies"],
  ["applications", "Par application"],
  ["destinataires", "Qui les reçoit"],
  ["droits", "Vos droits"],
  ["suppression", "Suppression"],
  ["responsable", "Nous contacter"],
] as const;

const APPLICATIONS = [
  {
    nom: "MKA.P-MS",
    texte:
      "Acheter, vendre, louer, faire réparer. Elle utilise les données ci-dessus selon les services que vous choisissez. Depuis la version 1.7.8, c'est la seule qui peut demander la position sur Android : approximative et facultative.",
  },
  {
    nom: "MKA.P-MS PRO",
    texte:
      "Compte professionnel : identité et pièces de l'entreprise, RIB, annonces, clients, rendez-vous et factures. Les fiches clients que vous y saisissez sont sous votre responsabilité ; nous les gardons pour vous.",
  },
  {
    nom: "MKA.P-MS AI",
    texte: "AL-HUDHUD·M : vos conversations, les fichiers joints, ce que vous lui demandez de retenir et vos crédits.",
  },
  {
    nom: "MKA.P-MS Investisseur",
    texte: "Votre candidature, vos contrats, vos revenus et vos versements, vos pièces d'identité.",
  },
  {
    nom: "MKA.P-MS COMMAND",
    texte:
      "Réservée à l'équipe MKA.P-MS. Chaque personne voit ce que son rôle permet, et ses actions sensibles sont inscrites dans un journal.",
  },
];

const DESTINATAIRES = [
  ["Railway (États-Unis)", "héberge le site et sa base de données."],
  ["Stripe (Irlande, États-Unis)", "encaisse les paiements par carte et les abonnements."],
  ["Google (Irlande, États-Unis)", "connexion « Continuer avec Google », cartes et polices d'écriture."],
  ["Prestataires d'intelligence artificielle (États-Unis, France)", "produisent les réponses d'AL-HUDHUD·M."],
  ["Service d'envoi d'e-mails", "achemine les messages que nous vous adressons."],
  ["Service de données d'immatriculation", "reçoit la plaque ou le numéro de châssis pour décrire le véhicule."],
  ["La personne ou le professionnel concerné", "reçoit votre message, votre réservation, votre devis ou votre dossier, rien d'autre."],
  ["Autorités", "seulement quand la loi l'impose."],
];

function Donnee({ titre, base, duree, children }: { titre: string; base: string; duree?: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="font-semibold text-slate-800">{titre}</h3>
      <div className="mt-1 space-y-2 text-sm text-slate-600">{children}</div>
      <p className="mt-3 text-xs text-slate-500"><b>Base légale :</b> {base}.</p>
      {duree ? <p className="mt-1 text-xs text-slate-500"><b>Durée :</b> {duree}</p> : null}
    </div>
  );
}

function Section({ id, titre, children }: { id: string; titre: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-24">
      <h2 className="text-xl font-bold text-slate-800">{titre}</h2>
      <div className="mt-3 space-y-3 text-sm text-slate-600">{children}</div>
    </section>
  );
}

export default function Confidentialite() {
  const legal = trpc.meta.legal.useQuery().data;
  const reglages = trpc.suppressionCompte.conditions.useQuery().data;
  const { country } = useCurrency();
  const autorite = country ? AUTORITES[country] : undefined;

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-extrabold text-slate-900">Politique de confidentialité</h1>
      <p className="mt-2 text-sm text-slate-600">
        Pour la plateforme MKA.P-MS et ses cinq applications : MKA.P-MS, MKA.P-MS PRO, MKA.P-MS AI, MKA.P-MS
        Investisseur et MKA.P-MS COMMAND. Mise à jour le {MISE_A_JOUR}.
      </p>

      <ul className="card mt-6 list-disc space-y-1 py-5 pl-9 pr-5 text-sm text-slate-700">
        <li>Vos données ne sont ni vendues ni louées. Aucun réseau publicitaire ne les reçoit.</li>
        <li>Votre position n'est demandée que si vous touchez le bouton de localisation, jamais en arrière-plan.</li>
        <li>Les pièces d'identité de votre dossier ne sont pas envoyées à une intelligence artificielle.</li>
        <li>Vous pouvez supprimer vous-même votre compte et vos données.</li>
      </ul>

      <nav aria-label="Sommaire" className="mt-6 flex flex-wrap gap-2">
        {SOMMAIRE.map(([id, titre]) => (
          <Link key={id} to={`#${id}`} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400">
            {titre}
          </Link>
        ))}
      </nav>

      <section id="donnees" className="mt-10 scroll-mt-24">
        <h2 className="text-xl font-bold text-slate-800">Vos données : lesquelles, pourquoi, combien de temps</h2>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <Donnee titre="Compte" base="contrat" duree="tant que votre compte existe.">
            <p>
              Nom, e-mail et mot de passe sont nécessaires. Téléphone, adresse et photo sont facultatifs. Un compte
              professionnel ajoute l'identité de l'entreprise.
            </p>
            <p>
              Avec « Continuer avec Google », Google nous transmet votre nom, votre e-mail, votre photo et un
              identifiant, jamais votre mot de passe.
            </p>
          </Donnee>

          <Donnee titre="Annonces et véhicules" base="contrat" duree="en ligne 30 jours, renouvelables ; dans votre compte tant qu'il existe.">
            <p>
              Une annonce est publique : textes, photos, prix, ville, nom et téléphone de contact (celui de votre compte
              si vous n'en indiquez pas). Les visiteurs ne reçoivent ni la plaque, ni le numéro de châssis, ni votre
              e-mail, ni votre position exacte.
            </p>
            <p>
              La plaque ou le numéro de châssis est envoyé à un service de données d'immatriculation, pour remplir la
              fiche à votre place.
            </p>
          </Donnee>

          <Donnee
            titre="Pièces d'identité et justificatifs"
            base="contrat, et lutte contre la fraude (intérêt légitime)"
            duree={
              reglages &&
              `${reglages.durees.pieces} Celles d'une location ou d'une immatriculation conclue restent avec le dossier.`
            }
          >
            <p>
              Pièce d'identité, permis, justificatif de domicile, Kbis, RIB, carte grise ou contrôle technique, selon
              votre démarche. Elles servent à vérifier un professionnel, un locataire, un investisseur ou un dossier
              d'immatriculation.
            </p>
            <p>
              Elles sont accessibles à l'équipe MKA.P-MS et, pour une immatriculation, à l'agence qui suit votre dossier.
            </p>
          </Donnee>

          <Donnee titre="Position" base="votre accord, retirable à tout moment dans les réglages de l'appareil" duree="gardée avec une demande d’assistance lorsqu’elle est nécessaire ; pour la recherche, utilisée pour répondre à la demande. Les journaux techniques de sécurité peuvent être traités selon les durées applicables.">
            <p>
              Quand vous choisissez une recherche autour de vous, les coordonnées nécessaires à la recherche peuvent être transmises à nos serveurs pour filtrer les résultats et calculer les distances. Sur l’accueil elles sont arrondies ; leur précision dans les autres services dépend de votre appareil et de vos autorisations. Vous pouvez effectuer une recherche manuelle par pays, ville ou code postal sans partager votre position GPS.
            </p>
            <p>
              Pour un dépannage ou une assistance, la position, l'adresse et les photos sont enregistrées avec votre
              demande, pour que l'aide vous trouve. Vous pouvez refuser et écrire l'adresse.
            </p>
          </Donnee>

          <Donnee titre="Messages, avis et demandes d'aide" base="contrat, et sécurité des échanges (intérêt légitime)" duree="tant que votre compte existe. L'autre personne garde les messages reçus.">
            <p>
              Votre interlocuteur lit vos messages ; notre équipe peut les consulter pour traiter un signalement ou un
              litige. Vos avis sont publics, et peuvent être analysés automatiquement pour écarter injures et arnaques.
            </p>
          </Donnee>

          <Donnee titre="Paiements et factures" base="contrat, et obligations comptables" duree="factures et paiements : 10 ans, comme la loi française l'impose. IBAN : tant que votre compte existe.">
            <p>
              Le numéro de carte est saisi chez Stripe : nous ne le voyons pas et ne le gardons pas. Nous gardons le
              montant, la date, l'état du paiement et la facture.
            </p>
            <p>Si vous devez recevoir de l'argent, nous gardons votre IBAN pour faire le virement.</p>
          </Donnee>

          <Donnee titre="AL-HUDHUD·M, l'assistant d'intelligence artificielle" base="contrat" duree="jusqu'à ce que vous effaciez la conversation, ou votre compte.">
            <p>
              Selon la fonctionnalité, les autorisations du compte et la configuration active, votre question,
              les messages utiles, les éléments de mémoire autorisés et les fichiers joints nécessaires peuvent
              être traités par le moteur local ou transmis à un prestataire d’intelligence artificielle autorisé.
              Les lieux de traitement et durées des prestataires dépendent du service et des garanties applicables ;
              les informations contractuelles peuvent être demandées via l’assistance. {reglages?.entrainementIa}
            </p>
            <p>N'y écrivez ni mot de passe, ni numéro de carte, ni information médicale.</p>
            <p>
              Dans l’application IA Android, la dictée utilise le service de reconnaissance local de l’appareil
              lorsqu’il est disponible, ou, après votre autorisation explicite, le fournisseur de dictée du système
              qui peut traiter votre voix à distance. Le pont de dictée Android de MKA.P-MS n’enregistre pas le son :
              il remet uniquement le texte reconnu. En dictée dans la zone de saisie, ce texte n’est transmis à l’assistant que si vous choisissez de l’envoyer.
              En conversation vocale mains libres par tours, après activation de ce mode, le texte final reconnu est envoyé automatiquement à l’assistant et la réponse est lue à voix haute par une voix compatible. Vous pouvez couper le microphone ou raccrocher ; l’écoute et la lecture s’arrêtent lorsque cet écran quitte le premier plan.
              Les règles de traitement du fournisseur système s’appliquent à sa propre reconnaissance.
              La dictée du navigateur peut également convertir la voix en texte. Les autres parcours de transcription
              de fichiers ou du microphone et la conversation vocale en temps réel, lorsqu’ils sont disponibles et
              demandés, peuvent aussi transmettre le flux audio au moteur autorisé pour transcription ou réponse.
              La dictée mobile ne stocke pas l’audio dans la mémoire ni dans la base de conversations de MKA.P-MS.
              L’accès au microphone reste lié à votre action et aux autorisations de l’appareil.
            </p>
          </Donnee>

          <Donnee titre="Investissement" base="contrat, et obligations légales" duree="contrats et versements : le temps imposé par la loi. Pièces : comme ci-dessus.">
            <p>
              Votre candidature (coordonnées, profil, montant et durée envisagés), vos contrats, vos revenus et vos
              versements.
            </p>
            <p>
              L'assistant de cet espace reçoit votre question, l'activité, le pays, l'état et les dates de vos contrats,
              vos totaux et le prochain versement. Ni votre nom ni vos pièces ne lui sont transmis.
            </p>
          </Donnee>

          <Donnee titre="Utilisation du site et sécurité" base="accord pour la mesure d’audience ; sécurité (intérêt légitime)" duree={reglages?.durees?.journaux}>
            <p>
              Avec votre accord : pages publiques ouvertes (sans identifiant de dossier ou de compte dans le chemin), durée de la visite, type d’appareil et catégorie de provenance, rattachées à votre compte quand vous êtes connecté. Les recherches, erreurs, adresses IP et navigateurs peuvent être traités pour exécuter le service et assurer la sécurité.
            </p>
            <p>La mesure est faite sur nos serveurs : aucun outil d’analyse extérieur. Un choix distinct permet de compter les recherches par catégorie du catalogue, marché choisi et résultat, sans conserver leur texte libre, leur ville ni identifiant de compte dans les nouvelles statistiques. La mémoire commune apprend uniquement les catégories contrôlées du catalogue. Retirez l’un ou l’autre accord à tout moment ci-dessous ; la recherche reste disponible. Les données historiques antérieures suivent les durées applicables sans être réinjectées dans de nouvelles propositions de recherche.</p>
            <AudienceConsent inline />
          </Donnee>

          <Donnee titre="E-mails" base="contrat ; votre accord pour la lettre d'information" duree="tant que votre compte existe, ou jusqu'à votre désinscription.">
            <p>
              Nous vous écrivons par e-mail et dans votre compte ; aujourd'hui, ni SMS ni notification push. La lettre
              d'information part seulement si vous vous y inscrivez, avec un lien pour l'arrêter dans chaque envoi.
            </p>
          </Donnee>

          <Donnee titre="Cookies et stockage du navigateur" base="nécessaire au fonctionnement du site">
            <p>
              Des cookies techniques conservent notamment votre langue et vos choix de mesure d’audience et de statistiques de recherche (180 jours). Votre navigateur garde aussi votre connexion, votre pays, votre devise,
              votre panier, vos brouillons et vos réglages : vous pouvez tout effacer dans ses paramètres. Aucun cookie
              publicitaire.
            </p>
          </Donnee>

          <Donnee titre="Contenus chargés depuis d'autres sites" base="affichage des pages (intérêt légitime)">
            <p>
              Cartes (Google Maps, OpenStreetMap), polices et connexion Google, photos d'illustration (Unsplash),
              recherche de ville (service public français). Votre appareil les charge directement : ces sites reçoivent
              votre adresse IP.
            </p>
          </Donnee>
        </div>
      </section>

      <Section id="applications" titre="Par application">
        <p>Un seul compte sert dans les cinq applications. Chacune affiche le même site, sur l'espace qui lui correspond.</p>
        <div className="grid gap-3 md:grid-cols-2">
          {APPLICATIONS.map((a) => (
            <div key={a.nom} className="card p-5">
              <h3 className="font-semibold text-slate-800">{a.nom}</h3>
              <p className="mt-1">{a.texte}</p>
            </div>
          ))}
        </div>
        <p>
          Aucune ne lit vos contacts, vos SMS ou votre galerie. L'appareil photo s'ouvre seulement quand vous choisissez
          de prendre une photo.
        </p>
      </Section>

      <Section id="destinataires" titre="Qui reçoit des données">
        <ul className="list-disc space-y-1 pl-5">
          {DESTINATAIRES.map(([qui, role]) => (
            <li key={qui}><b>{qui} :</b> {role}</li>
          ))}
        </ul>
        <p>
          Des données peuvent donc être traitées aux États-Unis. Les contrats de ces prestataires prévoient des garanties
          pour ces transferts, comme les clauses types de la Commission européenne. Écrivez-nous pour en avoir le détail.
        </p>
      </Section>

      <Section id="droits" titre="Vos droits">
        <p>
          Vous pouvez demander à voir vos données, les corriger, les effacer, les recevoir dans un fichier, limiter leur
          usage ou vous y opposer, et retirer un accord donné. Vous pouvez aussi dire ce qu'elles deviendront après votre
          décès. Écrivez à <b className="break-words">{legal?.email}</b> : réponse sous un mois, gratuitement.
        </p>
        <p>
          Aucune décision importante n'est prise par une machine seule : vérifications de compte, litiges et demandes
          d'investissement sont décidés par une personne.
        </p>
        <p>
          MKA.P-MS est établie en France : le RGPD protège tous ses utilisateurs, où qu'ils vivent, en plus de la loi de
          leur pays.{" "}
          {autorite ? (
            <>
              {autorite.pays} : <b>{autorite.regime}</b>. Autorité à saisir en cas de désaccord : <b>{autorite.nom}</b>.
            </>
          ) : (
            <>
              En cas de désaccord, vous pouvez saisir la <b>CNIL</b> (France) ou l'autorité de votre pays.
            </>
          )}
        </p>
        <details className="card p-5">
          <summary className="cursor-pointer font-semibold text-slate-800">Lois et autorités, pays par pays</summary>
          <ul className="mt-3 space-y-1">
            {Object.values(AUTORITES).map((a) => (
              <li key={a.pays}><b>{a.pays} :</b> {a.nom}, {a.regime}.</li>
            ))}
          </ul>
        </details>
      </Section>

      <Section id="suppression" titre="Supprimer votre compte et vos données">
        <p>
          Dans l'application ou sur le site : <b>Compte → Paramètres → Supprimer mon compte</b>. Sans accès à votre
          compte, utilisez la page{" "}
          <Link to="/suppression-compte" className="font-semibold text-blue-700 underline">Supprimer mon compte</Link>, sans
          installation ni connexion.
        </p>
        {reglages ? (
          <>
            <p>Sont gardés, et seulement pour ces raisons :</p>
            <ul className="list-disc space-y-1 pl-5">
              {reglages.conserve.map((c) => (
                <li key={c.element}><b>{c.element}.</b> {c.raison}</li>
              ))}
            </ul>
          </>
        ) : null}
      </Section>

      <Section id="securite" titre="Sécurité et mineurs">
        <p>
          Les échanges avec le site sont chiffrés (HTTPS). Les mots de passe sont transformés de façon irréversible :
          personne ne peut les lire. Un compte suspendu ou supprimé perd l'accès aussitôt.
        </p>
        <p>La plateforme est réservée aux personnes majeures.</p>
      </Section>

      <Section id="responsable" titre="Responsable du traitement">
        {legal ? (
          <div className="card grid gap-2 p-5 md:grid-cols-2">
            <p><b>Société :</b> {legal.raisonSociale}, {legal.forme}</p>
            <p><b>Directeur de publication :</b> {legal.directeur}</p>
            <p><b>Siège :</b> {legal.siege}</p>
            <p><b>SIREN :</b> {legal.siren}</p>
            <p className="break-words"><b>E-mail :</b> {legal.email}</p>
            <p><b>Téléphone :</b> {legal.telephone}</p>
          </div>
        ) : null}
      </Section>
    </div>
  );
}
