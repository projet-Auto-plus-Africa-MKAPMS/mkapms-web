import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, Check, Info, Trash2 } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";

/**
 * Page publique de suppression de compte.
 *
 * Exigée par Google Play et l'App Store : l'adresse doit être accessible sans
 * installer l'application ni se connecter, parce qu'une personne qui veut
 * partir a souvent déjà perdu l'accès à son compte.
 *
 * Elle ne promet rien qu'elle ne fasse : ce qui est supprimé et ce qui est
 * conservé viennent du serveur, qui applique la même liste.
 */
export default function SuppressionCompte() {
  const { user } = useAuth();
  const [parametres] = useSearchParams();
  const jeton = parametres.get("jeton");
  const conditions = trpc.suppressionCompte.conditions.useQuery();
  const legal = trpc.meta.legal.useQuery();
  const demande = trpc.suppressionCompte.demanderPublique.useMutation();
  const confirmation = trpc.suppressionCompte.confirmerPublique.useMutation();

  const [email, setEmail] = useState(user?.email ?? "");
  const [motif, setMotif] = useState("");

  if (confirmation.isSuccess) {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto flex max-w-xl items-start gap-3 border-emerald-200 bg-emerald-50 p-6">
          <Check size={22} className="mt-0.5 shrink-0 text-emerald-600" />
          <div>
            <h1 className="text-xl font-extrabold text-emerald-900">Votre compte est supprimé</h1>
            <p className="mt-2 text-sm text-emerald-800">
              Vos données personnelles sont effacées et vos abonnements résiliés. Un dernier message le confirme à votre
              adresse, qui n'est plus enregistrée chez nous.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-extrabold text-slate-900">Supprimer mon compte et mes données</h1>
      <p className="mt-2 text-sm text-slate-600">
        Applicable à la plateforme MKA.P-MS et à ses applications MKA.P-MS, MKA.P-MS PRO, MKA.P-MS AI, MKA.P-MS
        Investisseur et MKA.P-MS COMMAND. Un seul compte sert partout : sa suppression vaut pour toutes. Aucune
        installation ni connexion n'est nécessaire pour faire cette demande.
      </p>

      {jeton ? (
        <section className="card mt-6 border-red-200 bg-red-50 p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-red-800">
            <AlertTriangle size={18} className="shrink-0" /> Dernière étape : confirmez la suppression
          </h2>
          <p className="mt-2 text-sm text-red-800">
            Votre adresse e-mail est vérifiée. En confirmant, votre compte est supprimé tout de suite et définitivement.
          </p>
          {confirmation.error ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{confirmation.error.message}</p>
          ) : null}
          <button
            type="button"
            disabled={confirmation.isPending}
            onClick={() => confirmation.mutate({ jeton })}
            className="mt-4 w-full rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-40 sm:w-auto"
          >
            {confirmation.isPending ? "Suppression…" : "Supprimer définitivement mon compte"}
          </button>
        </section>
      ) : null}

      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <Trash2 size={18} className="shrink-0 text-red-500" /> Ce qui est supprimé
          </h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            {(conditions.data?.supprime ?? []).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>

        <div className="card p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <AlertTriangle size={18} className="shrink-0 text-amber-500" /> Ce qui est conservé, et pourquoi
          </h2>
          <div className="mt-3 space-y-3">
            {(conditions.data?.conserve ?? []).map((c) => (
              <div key={c.element}>
                <p className="text-sm font-semibold text-slate-800">{c.element}</p>
                <p className="text-sm text-slate-600">{c.raison}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {conditions.data ? (
        <section className="card mt-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <Info size={18} className="shrink-0 text-blue-500" /> À savoir avant de confirmer
          </h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li><b>Délai.</b> {conditions.data.delai}</li>
            {conditions.data.aSavoir.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="text-xl font-bold text-slate-800">Depuis votre compte (immédiat)</h2>
        <p className="mt-2 text-sm text-slate-600">
          Application ou site : <b>Compte → Paramètres → Supprimer mon compte</b>. La suppression est
          exécutée sur place, après confirmation et saisie de votre mot de passe.{" "}
          <Link to="/parametres" className="font-semibold text-blue-700 underline">Ouvrir mes paramètres</Link>
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold text-slate-800">Sans accès à votre compte</h2>
        <p className="mt-2 text-sm text-slate-600">
          Indiquez l'adresse e-mail du compte : nous y envoyons un lien de confirmation, valable 7 jours.
          Rien n'est supprimé avant que vous cliquiez dessus. Sans cette vérification, n'importe qui
          pourrait faire supprimer le compte d'un autre.
        </p>

        {demande.isSuccess ? (
          <div className="card mt-4 flex items-start gap-3 border-emerald-200 bg-emerald-50 p-5">
            <Check size={18} className="mt-0.5 shrink-0 text-emerald-600" />
            <p className="text-sm text-emerald-800">{demande.data.message}</p>
          </div>
        ) : (
          <form
            className="card mt-4 space-y-3 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              demande.mutate({ email, motif: motif || undefined });
            }}
          >
            <label className="block text-sm font-semibold text-slate-700">
              Adresse e-mail du compte
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
                placeholder="vous@exemple.com"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Motif (facultatif)
              <textarea
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
              />
            </label>
            {demande.error ? <p className="text-sm text-red-600">{demande.error.message}</p> : null}
            <button
              type="submit"
              disabled={demande.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-40"
            >
              {demande.isPending ? "Envoi…" : "Demander la suppression"}
            </button>
          </form>
        )}

        {legal.data ? (
          <p className="mt-4 text-sm text-slate-600">
            Vous n'avez plus accès à cette adresse ? Écrivez à <b className="break-words">{legal.data.email}</b> ou appelez
            le {legal.data.telephone}. Responsable du traitement : {legal.data.raisonSociale}, {legal.data.siege}. Voir
            aussi la{" "}
            <Link to="/confidentialite" className="font-semibold text-blue-700 underline">politique de confidentialité</Link>.
          </p>
        ) : null}
      </section>
    </div>
  );
}
