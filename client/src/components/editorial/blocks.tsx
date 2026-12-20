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
 */
import type { ElementType, ReactNode } from "react";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

export interface EditorialPhoto {
  src: string;
  alt: string;
}

/** Titre + paragraphe + une photo réelle (illustrative, pas celle d'un véhicule/garage précis) — module 1 "Pourquoi ce service est important". */
export function EditorialIntro({
  eyebrow, title, paragraphs, photo, reverse = false,
}: {
  eyebrow?: string;
  title: string;
  paragraphs: string[];
  photo: EditorialPhoto;
  reverse?: boolean;
}) {
  return (
    <section className="grid items-center gap-6 md:grid-cols-2">
      <div className={reverse ? "md:order-2" : ""}>
        <img src={photo.src} alt={photo.alt} className="aspect-[4/3] w-full rounded-2xl object-cover shadow-sm" loading="lazy" decoding="async" />
      </div>
      <div className={reverse ? "md:order-1" : ""}>
        {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0B6B8F]">{eyebrow}</p>}
        <h2 className="text-xl font-black leading-tight text-[#102A43] md:text-2xl">{title}</h2>
        {paragraphs.map((p) => (
          <p key={p.slice(0, 40)} className="mt-3 text-sm leading-relaxed text-[#475569]">{p}</p>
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
  title, subtitle, lines, badge = "Exemple pédagogique",
}: {
  title: string;
  subtitle?: string;
  lines: DocumentLine[];
  badge?: string;
}) {
  return (
    <section>
      <div className="mx-auto max-w-xl overflow-hidden rounded-2xl border border-[#DCE6EE] bg-white shadow-sm">
        <div className="flex items-center justify-between bg-[#F8FAFC] px-5 py-3">
          <div>
            <p className="text-sm font-black text-[#102A43]">{title}</p>
            {subtitle && <p className="text-xs text-[#64748B]">{subtitle}</p>}
          </div>
          <span className="rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#92400E]">{badge}</span>
        </div>
        <ul className="divide-y divide-[#F1F5F9]">
          {lines.map((l) => (
            <li key={l.label} className="flex items-start gap-3 px-5 py-3">
              <l.icon size={16} className="mt-0.5 shrink-0 text-[#0B6B8F]" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A43]">{l.label}</p>
                <p className="text-xs leading-relaxed text-[#64748B]">{l.detail}</p>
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
export function SpecialtyShowcase({ title, intro, items }: { title: string; intro?: string; items: SpecialtyItem[] }) {
  return (
    <section>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-xl font-black leading-tight text-[#102A43] md:text-2xl">{title}</h2>
        {intro && <p className="mt-3 text-sm leading-relaxed text-[#64748B]">{intro}</p>}
      </div>
      <div className="mt-6 space-y-6">
        {items.map((item, i) => (
          <div key={item.title} className={`grid items-center gap-4 md:grid-cols-2 ${i % 2 === 1 ? "md:[&>*:first-child]:order-2" : ""}`}>
            <img src={item.photo.src} alt={item.photo.alt} className="aspect-[16/10] w-full rounded-xl object-cover" loading="lazy" decoding="async" />
            <div>
              <h3 className="text-base font-black text-[#102A43]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">{item.description}</p>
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
export function TrustProofTimeline({ title, intro, steps }: { title: string; intro?: string; steps: ProofStep[] }) {
  return (
    <section>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-xl font-black leading-tight text-[#102A43] md:text-2xl">{title}</h2>
        {intro && <p className="mt-3 text-sm leading-relaxed text-[#64748B]">{intro}</p>}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {steps.map((s) => (
          <div key={s.phase} className="rounded-2xl border border-[#DCE6EE] bg-white p-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7F6F1] text-[#16806A]">
              <s.icon size={18} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#0B6B8F]">{s.phase}</p>
            <p className="mt-1 text-sm font-black text-[#102A43]">{s.title}</p>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B]">{s.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Module 8 "dimension locale et internationale" — un paragraphe honnête, jamais une liste de pays inventée. */
export function LocalReachNote({ title, paragraph }: { title: string; paragraph: string }) {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-[#DCE6EE] bg-[#F8FAFC] p-6 text-center">
      <h2 className="text-base font-black text-[#102A43] md:text-lg">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{paragraph}</p>
    </section>
  );
}

export interface FaqItem {
  question: string;
  answer: string;
}

/** Module 9 "questions fréquentes" — jamais dupliqué d'une FAQ déjà présente sur la page. */
export function EditorialFaq({ title, items }: { title: string; items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="mx-auto max-w-2xl">
      <h2 className="text-center text-xl font-black leading-tight text-[#102A43] md:text-2xl">{title}</h2>
      <div className="mt-5 divide-y divide-[#E5E7EB] overflow-hidden rounded-2xl border border-[#DCE6EE] bg-white">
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
                <span className="text-sm font-bold text-[#102A43]">{item.question}</span>
                <ChevronDown size={16} className={`shrink-0 text-[#64748B] transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>
              {expanded && <p className="px-5 pb-4 text-sm leading-relaxed text-[#64748B]">{item.answer}</p>}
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
