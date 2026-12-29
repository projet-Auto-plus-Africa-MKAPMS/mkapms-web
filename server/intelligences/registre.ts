/**
 * MKA.P-MS AI — lecture du registre de conversation.
 *
 * Avant de répondre, le moteur lit *comment* le visiteur lui parle : est-ce un
 * remerciement, une salutation, un au revoir ? Est-il courtois, familier,
 * pressé, agacé ? Vouvoie-t-il ? Cette lecture produit une consigne de ton que
 * le moteur ajoute à sa consigne fixe, et permet de rendre l'honneur d'un
 * remerciement sans passer par le fournisseur (une réponse de politesse ne
 * consomme pas le plafond journalier et arrive même si le fournisseur est
 * indisponible).
 *
 * Tout est déterministe et lisible : aucune supposition sur l'identité du
 * visiteur, seulement sur la forme de son message.
 */

export type Intention =
  | "remerciement"
  | "salutation"
  | "au_revoir"
  | "compliment"
  | "excuse"
  | "question";

export type Registre = "soutenu" | "courtois" | "familier" | "pressé" | "agacé";

export interface LectureRegistre {
  intention: Intention;
  registre: Registre;
  vouvoiement: boolean | null;
  /** Salutation religieuse ou culturelle détectée (salam, etc.). */
  salut: "salam" | null;
  /** Le message ne contient que la politesse : réponse locale possible. */
  pureCourtoisie: boolean;
  /** Consigne de ton à joindre à la consigne système. */
  consigneTon: string;
}

const normaliser = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s'!?.]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const MERCI =
  /\b(merci|mercii+|je (vous|te) remercie|thanks?|thank you|thx|gracias|obrigad[oa]|danke|grazie|choukran|shukran|chokran|jerejef|barka|nagode|akpe|medaase|asante|murakoze)\b/;
const SALAM = /\b(salam|salaam|assalam|assalamu|salamou|alaykoum|alaikum|aleykoum|aleikoum)\b/;
const BONJOUR =
  /\b(bonjour|bonsoir|salut|coucou|hello|hi|hey|good (morning|evening|afternoon)|buenos dias|buenas|hola|ola|guten tag|ciao|nanga def|bawo ni|sannu|akwaaba)\b/;
const AU_REVOIR =
  /\b(au revoir|a bientot|a plus|bonne journee|bonne soiree|bonne nuit|bye|goodbye|see you|adios|hasta luego|tchau|ciao|a la prochaine|bon courage)\b/;
const COMPLIMENT =
  /\b(bravo|felicitations|felicitation|excellent|super|genial|parfait|top|tres bien|bien joue|impressionnant|well done|great job|awesome|perfect)\b/;
const EXCUSE = /\b(desole|desolee|pardon|excuse|excusez|sorry|my bad)\b/;
const AGACEMENT =
  /\b(nul|null|ca marche pas|marche pas|fonctionne pas|encore|toujours pas|j'en ai marre|inadmissible|honteux|arnaque|c'est quoi ce|serieux|useless|broken|wtf)\b|!{2,}/;
const PRESSE = /\b(vite|rapidement|urgent|urgence|tout de suite|maintenant|asap|quick|now)\b/;
const FAMILIER = /\b(wesh|frer|frere|bro|mec|ouais|ok|okay|stp|svp|tkt|jsp|mdr|lol|yo)\b/;
const SOUTENU =
  /\b(je vous prie|veuillez|auriez[- ]vous|pourriez[- ]vous|serait[- ]il possible|cordialement|madame|monsieur|je vous remercie)\b/;
const VOUS = /\b(vous|votre|vos|pouvez|pourriez|auriez|veuillez|avez)\b/;
const TU = /\b(tu|toi|ton|ta|tes|peux|pourrais|t'es|stp)\b/;

// Une mention du sujet n'est pas une nouvelle demande. En particulier,
// « merci pour vos conseils sur la voiture » ne doit jamais déclencher le
// fournisseur. Les expressions interrogatives, verbes de demande et
// questions elliptiques en début de proposition restent des demandes.
const DEMANDE_EXPLICITE =
  /\?|\b(comment|pourquoi|quel|quelle|quels|quelles|combien|quand|est[- ]ce|peux[- ]tu|peut[- ]on|pouvez[- ]vous|pourriez[- ]vous|pourrais[- ]tu|je cherche|je voudrais|je veux|j'aimerais|je souhaite|j'ai besoin|aidez[- ]moi|aide[- ]moi|dites[- ]moi|dis[- ]moi|donnez[- ]moi|donne[- ]moi|expliquez|explique|montrez|montre|trouvez|trouve|veuillez)\b|\bmerci de (?:me |nous )?(?:dire|donner|trouver|expliquer|indiquer|preciser|confirmer|montrer|chercher)\b/;
const DEMANDE_ELLIPTIQUE =
  /^(?:prix|tarif|cout|panne|probleme|garage|voiture|vehicule|piece|location|louer|acheter|vendre|ou)\b/;

export function lireRegistre(question: string, autonome = false): LectureRegistre {
  const t = normaliser(question);
  const mots = t.split(" ").filter((m) => m.length > 0);
  const court = mots.length <= 8;

  const aMerci = MERCI.test(t);
  const aSalam = SALAM.test(t)||(autonome&&/^السلام عليكم(?: ورحمة الله(?: وبركاته)?)?[.!]?$/.test(t));
  const aBonjour = BONJOUR.test(t) || aSalam || (autonome&&/^(?:hallo|goedendag|goedenavond|buongiorno|buonasera|bom dia|boa noite|buenas tardes|buenas noches|guten abend|你好|您好|晚上好|مرحبا|صباح الخير|مساء الخير)[.!]?$/.test(t));
  const aAuRevoir = AU_REVOIR.test(t);
  const aCompliment = COMPLIMENT.test(t);
  const aExcuse = EXCUSE.test(t);
  // Une demande courte accompagnée d’une salutation reste une demande réelle.
  const reste = t.replace(MERCI, "").replace(BONJOUR, "").replace(SALAM, "").replace(/^[\s.!]+/, "").trim();
  const porteQuestion = DEMANDE_EXPLICITE.test(t) || DEMANDE_ELLIPTIQUE.test(reste);

  let intention: Intention = "question";
  if (!porteQuestion) {
    if (aMerci) intention = "remerciement";
    else if (aAuRevoir) intention = "au_revoir";
    else if (aCompliment) intention = "compliment";
    else if (aExcuse) intention = "excuse";
    else if (aBonjour) intention = "salutation";
  }

  let registre: Registre = "courtois";
  if (AGACEMENT.test(t)) registre = "agacé";
  else if (PRESSE.test(t)) registre = "pressé";
  else if (SOUTENU.test(t)) registre = "soutenu";
  else if (FAMILIER.test(t)) registre = "familier";

  const vous = VOUS.test(t);
  const tu = TU.test(t);
  const vouvoiement = vous && !tu ? true : tu && !vous ? false : null;

  const pureCourtoisie = intention !== "question" && court;

  const consigne: string[] = [];
  consigne.push(
    vouvoiement === false
      ? "Le visiteur te tutoie : tutoie-le en retour, naturellement."
      : "Le visiteur te vouvoie ou reste neutre : vouvoie-le.",
  );
  switch (registre) {
    case "soutenu":
      consigne.push("Registre soutenu : réponds avec la même tenue, formules complètes, sans familiarité.");
      break;
    case "familier":
      consigne.push("Registre familier et détendu : réponds simplement, chaleureusement, sans jargon ni raideur, en restant correct.");
      break;
    case "pressé":
      consigne.push("Le visiteur est pressé : va droit au but, l'essentiel en premier, pas de préambule.");
      break;
    case "agacé":
      consigne.push(
        autonome?"Le visiteur est agacé ou déçu : reconnais le désagrément en une phrase sincère, sans te justifier, puis donne une aide concrète adaptée à sa demande.":"Le visiteur est agacé ou déçu : commence par reconnaître le désagrément en une phrase sincère, sans te justifier, puis donne une aide concrète et une porte de sortie (garage, support, page d'aide).",
      );
      break;
    default:
      consigne.push("Registre courtois : réponds avec courtoisie et chaleur, sans excès.");
  }
  if (aSalam) {
    consigne.push("Le visiteur a salué avec « salam » : rends le salut (« Wa alaykoum salam ») avant de répondre.");
  } else if (aBonjour && intention === "question") {
    consigne.push("Le visiteur a salué : rends la salutation en un mot avant de répondre.");
  }
  if (aMerci && intention === "question") {
    consigne.push("Le visiteur te remercie en passant : accueille le remerciement brièvement, puis réponds.");
  }

  return {
    intention,
    registre,
    vouvoiement,
    salut: aSalam ? "salam" : null,
    pureCourtoisie,
    consigneTon: consigne.join("\n"),
  };
}

const choisir = <T,>(liste: readonly T[], graine: string): T => {
  let h = 0;
  for (const c of graine) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return liste[h % liste.length]!;
};

/**
 * Réponse de courtoisie rendue par le moteur lui-même quand le message ne
 * contient que de la politesse. `null` si une vraie question est présente.
 */
export function reponseCourtoisie(
  lecture: LectureRegistre,
  nomMoteur: string,
  question: string,
): string | null {
  if (!lecture.pureCourtoisie) return null;
  const tu = lecture.vouvoiement === false;
  const v = (formeVous: string, formeTu: string) => (tu ? formeTu : formeVous);
  const prefixeSalam = lecture.salut === "salam" ? "Wa alaykoum salam. " : "";

  switch (lecture.intention) {
    case "remerciement": {
      const honneurs = [
        `C'est moi qui ${v("vous", "te")} remercie : c'est un honneur d'avoir pu ${v("vous aider", "t'aider")}.`,
        `Avec plaisir, et merci à ${v("vous", "toi")} pour ${v("votre", "ta")} confiance — c'est ce qui donne du sens à mon travail.`,
        `Tout l'honneur est pour moi. Si une autre question ${v("vous", "te")} vient, je suis là.`,
        `Je ${v("vous", "te")} remercie en retour : ${v("votre", "ton")} mot fait plaisir. À ${v("votre", "ta")} disposition pour la suite.`,
      ];
      const suite = lecture.registre === "familier"
        ? " N'hésite pas si tu as besoin d'autre chose."
        : ` ${nomMoteur} reste à ${v("votre", "ta")} disposition.`;
      return prefixeSalam + choisir(honneurs, question) + suite;
    }
    case "salutation":
      return (
        prefixeSalam +
        (lecture.registre === "soutenu"
          ? `Bonjour, et bienvenue. Je suis ${nomMoteur}, l'assistant de MKA.P-MS. En quoi puis-je ${v("vous être utile", "t'être utile")} aujourd'hui — véhicule, entretien, pièces, location, dépannage, ou l'utilisation du site ?`
          : `Bonjour ! Je suis ${nomMoteur}, l'assistant de MKA.P-MS. ${v("Dites-moi", "Dis-moi")} ce qui ${v("vous amène", "t'amène")} : véhicule, entretien, pièces, location, dépannage, ou une question sur le site.`)
      );
    case "au_revoir":
      return (
        prefixeSalam +
        choisir(
          [
            `Au revoir, et bonne route. Merci de ${v("votre", "ta")} visite — je suis là quand ${v("vous voudrez", "tu voudras")}.`,
            `À bientôt ! ${v("Prenez", "Prends")} soin de ${v("vous", "toi")} et de ${v("votre", "ton")} véhicule.`,
          ],
          question,
        )
      );
    case "compliment":
      return (
        prefixeSalam +
        `Merci, ${v("votre", "ton")} mot me touche et je le prends comme un encouragement à faire mieux encore. ${v("Vous", "Tu")} ${v("avez", "as")} une autre question ?`
      );
    case "excuse":
      return (
        prefixeSalam +
        `Aucun souci, il n'y a rien à excuser. ${v("Dites-moi", "Dis-moi")} simplement comment je peux ${v("vous aider", "t'aider")}.`
      );
    default:
      return null;
  }
}


// Standalone public: deterministic, language-aware and deliberately conservative.
// A short request containing a greeting is not a greeting-only turn. No provider
// is called for the same courtesy-only path as before; no private data is read.
const SALUTATION_SEULE=/^(?:bonjour|bonsoir|salut|coucou|hello|hi|hey|good (?:morning|evening|afternoon)|buenos dias|buenas|hola|ola|guten tag|ciao|nanga def|bawo ni|sannu|akwaaba|salam(?:ou)?(?: alaykoum| alaikum| aleykoum| aleikoum)?|assalam(?:u|ou)?(?: alaykoum| alaikum| aleykoum| aleikoum)?|السلام عليكم(?: ورحمة الله(?: وبركاته)?)?|hallo|goedendag|goedenavond|buongiorno|buonasera|bom dia|boa noite|buenas tardes|buenas noches|guten abend|你好|您好|晚上好|مرحبا|صباح الخير|مساء الخير)(?: al hudhud m)?$/;
const SIMPLE_COURTESY={
 fr:["Bonjour","Bonsoir","Comment puis-je vous aider ?","Avec plaisir. Je reste à votre disposition.","À bientôt, prenez soin de vous.","Merci pour votre encouragement.","Aucun souci. Comment puis-je vous aider ?"],
 en:["Hello","Good evening","How can I help you?","You're welcome. I'm here if you need anything else.","See you soon, take care.","Thank you for the encouragement.","No worries. How can I help?"],
 es:["Hola","Buenas tardes","¿Cómo puedo ayudarte?","Con mucho gusto.","Hasta pronto, cuídate.","Gracias por el ánimo.","No hay problema. ¿Cómo puedo ayudarte?"],
 de:["Guten Tag","Guten Abend","Wie kann ich Ihnen helfen?","Gern geschehen.","Bis bald, alles Gute.","Danke für die Ermutigung.","Kein Problem. Wie kann ich helfen?"],
 it:["Buongiorno","Buonasera","Come posso aiutarti?","Con piacere.","A presto, stammi bene.","Grazie per l'incoraggiamento.","Nessun problema. Come posso aiutarti?"],
 pt:["Olá","Boa noite","Como posso ajudar?","Com todo o gosto.","Até breve, cuide-se.","Obrigado pelo incentivo.","Sem problema. Como posso ajudar?"],
 nl:["Goedendag","Goedenavond","Hoe kan ik u helpen?","Graag gedaan.","Tot ziens, zorg goed voor uzelf.","Bedankt voor de aanmoediging.","Geen probleem. Hoe kan ik helpen?"],
 ar:["مرحباً","مساء الخير","كيف يمكنني مساعدتك؟","على الرحب والسعة.","إلى اللقاء، اعتن بنفسك.","شكراً لتشجيعك.","لا بأس. كيف يمكنني مساعدتك؟"],
 zh:["您好","晚上好","有什么可以帮您？","不客气。","再见，保重。","谢谢您的鼓励。","没关系，有什么可以帮您？"]
} as const;
export function reponseCourtoisieAutonome(lecture:LectureRegistre,nom:string,question:string,langue?:string|null):string|null {
 if(!lecture.pureCourtoisie)return null;
 const words=normaliser(question).replace(/[.!?]+/g," ").replace(/\s+/g," ").trim();
 const l=Object.hasOwn(SIMPLE_COURTESY,langue??"")?langue as keyof typeof SIMPLE_COURTESY:"fr";
 const phrases=SIMPLE_COURTESY[l];
 const introductions={fr:"Je suis",en:"I’m",es:"Soy",de:"Ich bin",it:"Sono",pt:"Sou",nl:"Ik ben",ar:"أنا",zh:"我是"} as const;
 const identity=`${introductions[l]} ${nom}.`;
 if(lecture.intention==="salutation"){
   if(!SALUTATION_SEULE.test(words))return null;
   const greeting=lecture.salut==="salam"?"Wa alaykoum salam":/^(bonsoir|good evening|goedenavond|buonasera|boa noite|buenas noches|guten abend|晚上好|مساء الخير)$/.test(words)?phrases[1]:phrases[0];
   return `${greeting} ! ${identity} ${phrases[2]}`;
 }
 const courtesyWords=words.replace(/^(?:bonjour|bonsoir|salut|hello|hi|hey) +/,"");
 // Restrict all other courtesy paths to plain forms or explicit thematic
 // gratitude/compliments, never an abbreviated imperative bundled with them.
 if(lecture.intention==="remerciement"&&/^(?:merci(?: beaucoup| infiniment| bien| pour (?:votre|vos|ton|tes|le|la|les|ce|cette|ces) .+)?|thanks(?: a lot)?|thank you(?: very much)?|thx|gracias|obrigad[oa]|danke|grazie|choukran|shukran|chokran|jerejef|barka|nagode|akpe|medaase|asante|murakoze)$/.test(courtesyWords))return phrases[3];
 if(lecture.intention==="au_revoir"&&/^(?:au revoir|a bientot|a plus|bonne journee|bonne soiree|bonne nuit|bye|goodbye|see you|adios|hasta luego|tchau|ciao|a la prochaine|bon courage)$/.test(courtesyWords))return phrases[4];
 if(lecture.intention==="compliment"&&/^(?:bravo(?: pour (?:le|la|les|ce|cette|ces) .+)?|felicitations?|excellent|super|genial|parfait|top|tres bien|bien joue|impressionnant|well done|great job|awesome|perfect)$/.test(courtesyWords))return phrases[5];
 if(lecture.intention==="excuse"&&/^(?:desolee?|pardon|excuse|excusez|sorry|my bad)$/.test(courtesyWords))return phrases[6];
 return null;
}
