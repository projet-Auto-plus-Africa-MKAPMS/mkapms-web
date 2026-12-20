/**
 * COMMAND — écran de démonstration pour une revue Google Play Console.
 *
 * Affiché UNIQUEMENT à un compte isReviewDemoAccount=true (voir
 * server/schema.ts, server/routers/admin.ts::creerCompteDemoCommand) — jamais
 * au PDG ni à un employé réel, qui continuent de voir client/src/pages/Admin.tsx
 * (sélection faite par CommandAdminOuDemo.tsx, le composant monté sur /admin/*).
 *
 * Contenu entièrement STATIQUE : aucune requête trpc.admin.* ici. Le compte
 * de démonstration garde de toute façon le rôle "user" (shared/permissions.ts
 * ne lui ouvre aucun module back-office, et chaque procédure admin, direction
 * ou pdg refuse ce rôle côté serveur) — mais cet écran ne tente
 * même pas l'appel : zéro risque qu'une vraie donnée (dossier, paiement,
 * utilisateur) transite ici, par construction plutôt que par un simple
 * contrôle d'accès.
 */
import { Gauge, Bell, Globe2, Wallet, Sparkles, ShieldCheck } from "lucide-react";

const MOTEURS_EXEMPLE = [
  "Moteur Annonces", "Moteur Garages", "Moteur Pièces", "Moteur Location",
  "Moteur Paiements", "Moteur SEO", "Moteur Notifications", "Moteur Livraison",
];

const ALERTES_EXEMPLE = [
  { libelle: "Exemple — annonce en attente de modération", niveau: "info" as const },
  { libelle: "Exemple — paiement de démonstration à confirmer", niveau: "attention" as const },
  { libelle: "Exemple — nouveau garage partenaire à valider", niveau: "info" as const },
];

const PAYS_EXEMPLE = [
  { pays: "France", devise: "EUR" },
  { pays: "Côte d'Ivoire", devise: "XOF" },
  { pays: "Guinée", devise: "GNF" },
  { pays: "Espagne", devise: "EUR" },
];

const NIVEAU_COULEUR: Record<"info" | "attention", string> = {
  info: "bg-blue-50 text-blue-700 border-blue-200",
  attention: "bg-amber-50 text-amber-700 border-amber-200",
};

function Carte({ icon: Icon, titre, children }: { icon: typeof Gauge; titre: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="flex items-center gap-2 text-sm font-black text-[#111]"><Icon size={16} className="text-[#D4AF37]" /> {titre}</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export default function CommandDemo() {
  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-black text-[#111]">MKA.P-MS COMMAND</h1>
        <p className="mt-1 text-sm text-slate-500">
          Compte de démonstration — aperçu des écrans de pilotage, avec des données d'exemple uniquement. Aucun dossier,
          paiement ou compte réel n'est accessible depuis cet accès.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Carte icon={Gauge} titre="Moteurs de la plateforme">
          <ul className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-600">
            {MOTEURS_EXEMPLE.map((m) => (
              <li key={m} className="rounded-lg bg-slate-50 px-2 py-1.5">{m}</li>
            ))}
          </ul>
        </Carte>

        <Carte icon={Bell} titre="Alertes (exemples)">
          <ul className="space-y-2">
            {ALERTES_EXEMPLE.map((a) => (
              <li key={a.libelle} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${NIVEAU_COULEUR[a.niveau]}`}>{a.libelle}</li>
            ))}
          </ul>
        </Carte>

        <Carte icon={Globe2} titre="Pays actifs (exemples)">
          <ul className="space-y-1 text-xs font-semibold text-slate-600">
            {PAYS_EXEMPLE.map((p) => (
              <li key={p.pays} className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1.5">
                <span>{p.pays}</span><span className="text-slate-400">{p.devise}</span>
              </li>
            ))}
          </ul>
        </Carte>

        <Carte icon={Wallet} titre="Paiements (exemple de démonstration)">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <p className="font-bold text-[#111]">49,00 € — exemple</p>
            <p className="mt-1">Statut : confirmé (donnée fictive, aucune transaction réelle)</p>
          </div>
        </Carte>
      </div>

      <Carte icon={Sparkles} titre="Système intelligent">
        <p className="text-xs text-slate-600">
          MKA.P-MS AI assiste la Direction sur l'ensemble des moteurs de la plateforme : suivi, alertes, recommandations.
          Cet aperçu de démonstration ne donne accès à aucune conversation, mémoire ou donnée d'un autre compte.
        </p>
      </Carte>

      <p className="flex items-center gap-2 text-[11px] text-slate-400">
        <ShieldCheck size={12} /> Accès de démonstration — compte sans droit d'administration réel.
      </p>
    </div>
  );
}
