/**
 * Système éditorial de fin de page — catalogue de blocs réutilisables par
 * n'importe quel service public ou fiche individuelle (cahier des charges
 * Direction du 20/12 : enrichissement éditorial de confiance, modèle de
 * référence /devis + fiche garage, §5 "système modulaire centralisé et
 * typé").
 *
 * Règles non négociables appliquées par construction, jamais laissées à
 * l'appelant :
 *  - Aucun bloc ne rend de bouton d'action, de formulaire ni de bannière
 *    publicitaire — uniquement du contenu informatif, des liens textuels
 *    optionnels, et les boutons/CTA déjà existants restent seuls maîtres du
 *    parcours transactionnel.
 *  - Aucune donnée chiffrée n'est inventée ici : chaque bloc reçoit ses
 *    données réelles en props (ou aucune donnée s'il n'y en a pas), jamais
 *    une valeur par défaut qui ressemblerait à un vrai chiffre.
 *  - Toujours positionné par l'appelant après le dernier élément du service
 *    existant et avant le footer — jamais une bannière héro ni un header.
 *
 * Thème : chaque famille de service garde sa propre identité visuelle (un
 * atelier ne doit pas ressembler à un dossier administratif). `theme` est
 * optionnel partout et vaut par défaut THEME_ATELIER — le rendu des pages
 * déjà livrées (Garage, Location, Pièces, Enchères…) ne change donc pas.
 * Nouveau thème : passer un objet `EditorialTheme` (voir THEME_ADMINISTRATIF
 * plus bas) à chaque bloc d'une même page pour obtenir une identité
 * cohérente, jamais un thème différent bloc par bloc sur un même écran.
 */
import type { ElementType, ReactNode } from "react";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

export interface EditorialTheme {
  key: string;
  /** Classe de police pour les titres ("" = police par défaut du site). */
  headingFont: string;
  titleColor: string;
  eyebrowColor: string;
  bodyColor: string;
  /** Ton plus discret (sous-titres, FAQ, notes) — distinct du corps de texte principal. */
  bodyColorMuted: string;
  cardBg: string;
  cardBorder: string;
  cardRadius: string;
  /** Liseré décoratif en haut des cartes "document" (vide = aucun). */
  cardTopBar: string;
  badgeBg: string;
  badgeText: string;
  badgeRadius: string;
  iconBg: string;
  iconText: string;
  iconShape: string;
  dividerColor: string;
  proofIconBg: string;
  proofIconText: string;
  noteBg: string;
  noteBorder: string;
  /** FAQ numérotée "Art. 1 —" (dossier administratif) plutôt qu'une simple liste. */
  faqArticleStyle: boolean;
}

/** Thème par défaut — atelier/mécanique, identique au rendu déjà livré (Garage, Location, Pièces, Enchères). */
export const THEME_ATELIER: EditorialTheme = {
  key: "atelier",
  headingFont: "",
  titleColor: "text-[#102A43]",
  eyebrowColor: "text-[#0B6B8F]",
  bodyColor: "text-[#475569]",
  bodyColorMuted: "text-[#64748B]",
  cardBg: "bg-white",
  cardBorder: "border-[#DCE6EE]",
  cardRadius: "rounded-2xl",
  cardTopBar: "",
  badgeBg: "bg-[#FEF3C7]",
  badgeText: "text-[#92400E]",
  badgeRadius: "rounded-full",
  iconBg: "",
  iconText: "text-[#0B6B8F]",
  iconShape: "",
  dividerColor: "divide-[#F1F5F9]",
  proofIconBg: "bg-[#E7F6F1]",
  proofIconText: "text-[#16806A]",
  noteBg: "bg-[#F8FAFC]",
  noteBorder: "border-[#DCE6EE]",
  faqArticleStyle: false,
};

/**
 * Thème administratif — démarches officielles (carte grise, titulaire,
 * cession, succession…) : allure de dossier/formulaire, jamais un sceau ou
 * un logo d'État imité — uniquement un vocabulaire visuel de document
 * (papier, liseré, numérotation d'articles), générique et original.
 */
export const THEME_ADMINISTRATIF: EditorialTheme = {
  key: "administratif",
  headingFont: "font-serif",
  titleColor: "text-[#1B2432]",
  eyebrowColor: "text-[#7A2331]",
  bodyColor: "text-[#4A4F57]",
  bodyColorMuted: "text-[#6E6657]",
  cardBg: "bg-[#FBF8F1]",
  cardBorder: "border-[#D9D2C0]",
  cardRadius: "rounded-md",
  cardTopBar: "bg-[#1B2432]",
  badgeBg: "bg-[#1B2432]",
  badgeText: "text-[#F2EEE2]",
  badgeRadius: "rounded-sm",
  iconBg: "bg-[#7A2331]/10",
  iconText: "text-[#7A2331]",
  iconShape: "rounded-sm border border-[#7A2331]/25",
  dividerColor: "divide-[#E4DDC9]",
  proofIconBg: "bg-[#1B2432]/5",
  proofIconText: "text-[#1B2432]",
  noteBg: "bg-[#FBF8F1]",
  noteBorder: "border-[#D9D2C0]",
  faqArticleStyle: true,
};

/**
 * Thème finance — garanties, dépôts, paiement fractionné : allure de relevé/
 * coffre-fort (graphite + or), jamais un dossier administratif ni un atelier.
 * Reprend l'accent noir/or déjà utilisé par les pages Finance+ existantes
 * (ex. en-têtes GarantieSecurite.tsx, AcompteFinance.tsx).
 */
export const THEME_FINANCE: EditorialTheme = {
  key: "finance",
  headingFont: "",
  titleColor: "text-[#15181D]",
  eyebrowColor: "text-[#8A6D1A]",
  bodyColor: "text-[#374151]",
  bodyColorMuted: "text-[#6B7280]",
  cardBg: "bg-white",
  cardBorder: "border-[#E5E7EB]",
  cardRadius: "rounded-xl",
  cardTopBar: "bg-[#15181D]",
  badgeBg: "bg-[#15181D]",
  badgeText: "text-[#D4AF37]",
  badgeRadius: "rounded-full",
  iconBg: "bg-[#15181D]",
  iconText: "text-[#D4AF37]",
  iconShape: "rounded-full",
  dividerColor: "divide-[#F1F5F9]",
  proofIconBg: "bg-[#15181D]",
  proofIconText: "text-[#D4AF37]",
  noteBg: "bg-[#FFFBEB]",
  noteBorder: "border-[#FDE68A]",
  faqArticleStyle: false,
};

/**
 * Thème vitrine — achat/vente de véhicules : allure de showroom premium
 * (noir + or, cartes très arrondies, badge or plein), jamais un dossier
 * administratif ni un coffre-fort. Reprend l'accent or (#D4AF37) déjà
 * utilisé par les pages Vente/Acheter existantes.
 */
export const THEME_SHOWROOM: EditorialTheme = {
  key: "showroom",
  headingFont: "",
  titleColor: "text-[#171717]",
  eyebrowColor: "text-[#B8860B]",
  bodyColor: "text-[#3F3F46]",
  bodyColorMuted: "text-[#71717A]",
  cardBg: "bg-white",
  cardBorder: "border-[#E5E7EB]",
  cardRadius: "rounded-3xl",
  cardTopBar: "",
  badgeBg: "bg-[#D4AF37]",
  badgeText: "text-[#171717]",
  badgeRadius: "rounded-full",
  iconBg: "",
  iconText: "text-[#B8860B]",
  iconShape: "",
  dividerColor: "divide-[#F1F5F9]",
  proofIconBg: "bg-[#171717]",
  proofIconText: "text-[#D4AF37]",
  noteBg: "bg-[#FFFDF7]",
  noteBorder: "border-[#F0E6C8]",
  faqArticleStyle: false,
};

/**
 * Thème entrepôt — pièces détachées : allure logistique (acier + orange
 * sécurité, puces carrées façon étiquette d'entrepôt, liseré orange en haut
 * des cartes), jamais un atelier ni une vitrine. Distinct de tous les autres
 * thèmes par construction : chaque famille doit avoir sa propre identité.
 */
export const THEME_ENTREPOT: EditorialTheme = {
  key: "entrepot",
  headingFont: "",
  titleColor: "text-[#1C2B36]",
  eyebrowColor: "text-[#C2541C]",
  bodyColor: "text-[#3D4A54]",
  bodyColorMuted: "text-[#64748B]",
  cardBg: "bg-white",
  cardBorder: "border-[#DCE3E8]",
  cardRadius: "rounded-lg",
  cardTopBar: "bg-[#C2541C]",
  badgeBg: "bg-[#1C2B36]",
  badgeText: "text-[#F5A35C]",
  badgeRadius: "rounded-sm",
  iconBg: "bg-[#FFF4EC]",
  iconText: "text-[#C2541C]",
  iconShape: "rounded-md border border-[#C2541C]/25",
  dividerColor: "divide-[#EDF1F3]",
  proofIconBg: "bg-[#1C2B36]",
  proofIconText: "text-[#F5A35C]",
  noteBg: "bg-[#FFF8F3]",
  noteBorder: "border-[#F3D9C4]",
  faqArticleStyle: false,
};

/**
 * Thème salle des ventes — enchères : allure de maison de vente (bordeaux +
 * or, médaillon doré autour des icônes), jamais un atelier ni une vitrine.
 * Distinct des autres thèmes : chaque famille garde sa propre identité.
 */
export const THEME_ENCHERES: EditorialTheme = {
  key: "encheres",
  headingFont: "",
  titleColor: "text-[#1F1626]",
  eyebrowColor: "text-[#7C1F4A]",
  bodyColor: "text-[#453B4D]",
  bodyColorMuted: "text-[#6B5F73]",
  cardBg: "bg-white",
  cardBorder: "border-[#E8DCE3]",
  cardRadius: "rounded-2xl",
  cardTopBar: "bg-[#7C1F4A]",
  badgeBg: "bg-[#7C1F4A]",
  badgeText: "text-[#F0D78C]",
  badgeRadius: "rounded-full",
  iconBg: "bg-white",
  iconText: "text-[#7C1F4A]",
  iconShape: "rounded-full border-2 border-[#D4AF37]",
  dividerColor: "divide-[#F3E8EE]",
  proofIconBg: "bg-[#7C1F4A]",
  proofIconText: "text-[#F0D78C]",
  noteBg: "bg-[#FDF7FA]",
  noteBorder: "border-[#E8DCE3]",
  faqArticleStyle: false,
};

export interface EditorialPhoto {
  src: string;
  alt: string;
}

/**
 * Photos réelles par famille visuelle de démarche administrative (jamais la
 * même image recyclée pour tous les types) : signature de cession,
 * dossier de documents, plaque d'immatriculation, contexte d'import.
 * Partagées par DemarcheTrustSection.tsx et CarteGriseTrustSection.tsx.
 */
export const PHOTO_DEMARCHE_CESSION: EditorialPhoto = { src: "https://images.unsplash.com/photo-1763729805496-b5dbf7f00c79?w=800&h=600&fit=crop", alt: "Signature d'un contrat de cession de véhicule" };
export const PHOTO_DEMARCHE_DOSSIER: EditorialPhoto = { src: "https://images.unsplash.com/photo-1583521214690-73421a1829a9?w=800&h=600&fit=crop", alt: "Dossier de documents administratifs classés" };
export const PHOTO_DEMARCHE_PLAQUE: EditorialPhoto = { src: "https://images.unsplash.com/photo-1682038841141-3a2013f7938c?w=800&h=600&fit=crop", alt: "Plaque d'immatriculation de véhicule" };
export const PHOTO_DEMARCHE_IMPORT: EditorialPhoto = { src: "https://images.unsplash.com/photo-1774929104311-23cbc0d9c1ca?w=800&h=600&fit=crop", alt: "Véhicules au port, contexte d'importation" };

/** Photos réelles pour les familles Finance+ et Vente/Achat — une par sujet, jamais recyclées entre composants. */
export const PHOTO_FINANCE_GPS: EditorialPhoto = { src: "https://images.unsplash.com/photo-1634743556192-d19f0c69ff3a?w=800&h=600&fit=crop", alt: "Boîtier de géolocalisation sur le tableau de bord d'un véhicule" };
export const PHOTO_LOA_CLES: EditorialPhoto = { src: "https://images.unsplash.com/photo-1727893512947-8bdc773ceb02?w=800&h=600&fit=crop", alt: "Remise des clés d'un véhicule" };
export const PHOTO_VENTE_INSPECTION: EditorialPhoto = { src: "https://images.unsplash.com/photo-1727893467393-24bc37e8a117?w=800&h=600&fit=crop", alt: "Acheteur et vendeur inspectant un véhicule ensemble avant l'achat" };
export const PHOTO_HISTORIQUE_INSPECTION: EditorialPhoto = { src: "https://images.unsplash.com/photo-1625047509248-ec889cbff17f?w=800&h=600&fit=crop", alt: "Inspection mécanique d'un moteur de véhicule" };

/** Photo réelle pour Enchères — un marteau de commissaire-priseur, jamais une image de salle d'enchères d'une marque tierce. */
export const PHOTO_ENCHERES_GAVEL: EditorialPhoto = { src: "https://images.unsplash.com/photo-1769029265788-d7921a103403?w=800&h=600&fit=crop", alt: "Marteau de commissaire-priseur, symbole de l'adjudication" };

/** Photo réelle pour Carrosserie — pose d'un joint d'étanchéité sur un pare-brise, en lien direct avec le repère ADAS de la page. */
export const PHOTO_CARROSSERIE_PAREBRISE: EditorialPhoto = { src: "https://images.unsplash.com/photo-1795165316908-4b6b9d1d8893?w=800&h=600&fit=crop", alt: "Technicien posant un joint d'étanchéité sur un pare-brise de véhicule" };

/** Titre + paragraphe + une photo réelle (illustrative, pas celle d'un véhicule/garage précis) — module 1 "Pourquoi ce service est important". */
export function EditorialIntro({
  eyebrow, title, paragraphs, photo, reverse = false, theme = THEME_ATELIER,
}: {
  eyebrow?: string;
  title: string;
  paragraphs: string[];
  photo: EditorialPhoto;
  reverse?: boolean;
  theme?: EditorialTheme;
}) {
  return (
    <section className="grid items-center gap-6 md:grid-cols-2">
      <div className={reverse ? "md:order-2" : ""}>
        <img
          src={photo.src}
          alt={photo.alt}
          className={`aspect-[4/3] w-full object-cover shadow-sm ${theme.cardRadius} ${theme.key === "administratif" ? "border border-[#D9D2C0] p-1" : ""}`}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className={reverse ? "md:order-1" : ""}>
        {eyebrow && <p className={`mb-2 text-xs font-bold uppercase tracking-wider ${theme.eyebrowColor}`}>{eyebrow}</p>}
        <h2 className={`text-xl font-black leading-tight md:text-2xl ${theme.titleColor} ${theme.headingFont}`}>{title}</h2>
        {paragraphs.map((p) => (
          <p key={p.slice(0, 40)} className={`mt-3 text-sm leading-relaxed ${theme.bodyColor}`}>{p}</p>
        ))}
      </div>
    </section>
  );
}

export interface DocumentLine {
  icon: ElementType;
  label: string;
  detail: string;
}

/**
 * Exemple pédagogique de document (devis, facture…), clairement étiqueté
 * comme tel — jamais présenté comme un document réel ni comme une photo
 * (module 2 "ce que le client peut réellement comparer").
 */
export function PedagogicalDocument({
  title, subtitle, lines, badge = "Exemple pédagogique", theme = THEME_ATELIER,
}: {
  title: string;
  subtitle?: string;
  lines: DocumentLine[];
  badge?: string;
  theme?: EditorialTheme;
}) {
  return (
    <section>
      <div className={`mx-auto max-w-xl overflow-hidden border shadow-sm ${theme.cardBorder} ${theme.cardBg} ${theme.cardRadius}`}>
        {theme.cardTopBar && <div className={`h-1.5 w-full ${theme.cardTopBar}`} />}
        <div className={`flex items-center justify-between px-5 py-3 ${theme.key === "administratif" ? "bg-[#F2EEE2]" : "bg-[#F8FAFC]"}`}>
          <div>
            <p className={`text-sm font-black ${theme.titleColor} ${theme.headingFont}`}>{title}</p>
            {subtitle && <p className={`text-xs ${theme.bodyColorMuted}`}>{subtitle}</p>}
          </div>
          <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${theme.badgeBg} ${theme.badgeText} ${theme.badgeRadius}`}>{badge}</span>
        </div>
        <ul className={`divide-y ${theme.dividerColor}`}>
          {lines.map((l) => (
            <li key={l.label} className="flex items-start gap-3 px-5 py-3">
              {theme.iconShape ? (
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center ${theme.iconShape} ${theme.iconBg}`}>
                  <l.icon size={15} className={theme.iconText} />
                </span>
              ) : (
                <l.icon size={16} className={`mt-0.5 shrink-0 ${theme.iconText}`} />
              )}
              <div className="min-w-0">
                <p className={`text-sm font-bold ${theme.titleColor}`}>{l.label}</p>
                <p className={`text-xs leading-relaxed ${theme.bodyColorMuted}`}>{l.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export interface SpecialtyItem {
  photo: EditorialPhoto;
  title: string;
  description: string;
}

/** Alternance photo + texte — module 3 "panorama visuel des prestations". */
export function SpecialtyShowcase({ title, intro, items, theme = THEME_ATELIER }: { title: string; intro?: string; items: SpecialtyItem[]; theme?: EditorialTheme }) {
  return (
    <section>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className={`text-xl font-black leading-tight md:text-2xl ${theme.titleColor} ${theme.headingFont}`}>{title}</h2>
        {intro && <p className={`mt-3 text-sm leading-relaxed ${theme.bodyColorMuted}`}>{intro}</p>}
      </div>
      <div className="mt-6 space-y-6">
        {items.map((item, i) => (
          <div key={item.title} className={`grid items-center gap-4 md:grid-cols-2 ${i % 2 === 1 ? "md:[&>*:first-child]:order-2" : ""}`}>
            <img src={item.photo.src} alt={item.photo.alt} className={`aspect-[16/10] w-full object-cover ${theme.cardRadius}`} loading="lazy" decoding="async" />
            <div>
              <h3 className={`text-base font-black ${theme.titleColor} ${theme.headingFont}`}>{item.title}</h3>
              <p className={`mt-2 text-sm leading-relaxed ${theme.bodyColor}`}>{item.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export interface ProofStep {
  icon: ElementType;
  phase: string;
  title: string;
  description: string;
}

/** Avant / pendant / après — module 4+5 "parcours" et "éléments de confiance vérifiables", jamais une photo de dossier réel. */
export function TrustProofTimeline({ title, intro, steps, theme = THEME_ATELIER }: { title: string; intro?: string; steps: ProofStep[]; theme?: EditorialTheme }) {
  return (
    <section>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className={`text-xl font-black leading-tight md:text-2xl ${theme.titleColor} ${theme.headingFont}`}>{title}</h2>
        {intro && <p className={`mt-3 text-sm leading-relaxed ${theme.bodyColorMuted}`}>{intro}</p>}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {steps.map((s) => (
          <div key={s.phase} className={`border p-5 ${theme.cardBorder} ${theme.cardBg} ${theme.cardRadius}`}>
            <div className={`mb-3 flex h-10 w-10 items-center justify-center ${theme.iconShape || "rounded-xl"} ${theme.proofIconBg} ${theme.proofIconText}`}>
              <s.icon size={18} />
            </div>
            <p className={`text-[11px] font-bold uppercase tracking-wide ${theme.eyebrowColor}`}>{s.phase}</p>
            <p className={`mt-1 text-sm font-black ${theme.titleColor}`}>{s.title}</p>
            <p className={`mt-2 text-xs leading-relaxed ${theme.bodyColorMuted}`}>{s.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Module 8 "dimension locale et internationale" — un paragraphe honnête, jamais une liste de pays inventée. */
export function LocalReachNote({ title, paragraph, theme = THEME_ATELIER }: { title: string; paragraph: string; theme?: EditorialTheme }) {
  return (
    <section className={`mx-auto max-w-2xl border p-6 text-center ${theme.noteBorder} ${theme.noteBg} ${theme.cardRadius}`}>
      <h2 className={`text-base font-black md:text-lg ${theme.titleColor} ${theme.headingFont}`}>{title}</h2>
      <p className={`mt-2 text-sm leading-relaxed ${theme.bodyColorMuted}`}>{paragraph}</p>
    </section>
  );
}

export interface FaqItem {
  question: string;
  answer: string;
}

/** Module 9 "questions fréquentes" — jamais dupliqué d'une FAQ déjà présente sur la page. */
export function EditorialFaq({ title, items, theme = THEME_ATELIER }: { title: string; items: FaqItem[]; theme?: EditorialTheme }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="mx-auto max-w-2xl">
      <h2 className={`text-center text-xl font-black leading-tight md:text-2xl ${theme.titleColor} ${theme.headingFont}`}>{title}</h2>
      <div className={`mt-5 divide-y overflow-hidden border ${theme.dividerColor} ${theme.cardBorder} ${theme.cardBg} ${theme.cardRadius}`}>
        {items.map((item, i) => {
          const expanded = open === i;
          return (
            <div key={item.question}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : i)}
                aria-expanded={expanded}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
              >
                <span className={`text-sm font-bold ${theme.titleColor}`}>
                  {theme.faqArticleStyle && <span className={`mr-2 font-black ${theme.eyebrowColor}`}>Art. {i + 1} —</span>}
                  {item.question}
                </span>
                <ChevronDown size={16} className={`shrink-0 text-[#64748B] transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>
              {expanded && <p className={`px-5 pb-4 text-sm leading-relaxed ${theme.bodyColorMuted}`}>{item.answer}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Enveloppe commune : espacement constant entre modules, jamais de bouton/bannière ajouté ici. */
export function EditorialPageEnd({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-5xl space-y-14 px-4 py-16 md:px-8">{children}</div>;
}
