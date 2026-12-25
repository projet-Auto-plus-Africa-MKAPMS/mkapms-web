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
      <div className="container-page py-8 md:py-12">
        <div className="card mx-auto flex min-w-0 max-w-xl items-start gap-3 border-emerald-200 bg-emerald-50 p-4 md:p-6">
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
    <div className="min-h-screen bg-[#f7f8fa] pb-10 text-slate-900">
      <header className="bg-[#0b2037] text-white">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-7 md:py-10">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#f3d086]"><Trash2 size={21} aria-hidden="true" /></div>
          <h1 className="mt-3 max-w-3xl break-words text-[clamp(1.65rem,5vw,2.4rem)] font-black leading-tight tracking-tight">Supprimer mon compte et mes données</h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-200 md:text-base">
        Applicable à la plateforme MKA.P-MS et à ses applications MKA.P-MS, MKA.P-MS PRO, MKA.P-MS AI, MKA.P-MS
        Investisseur et MKA.P-MS COMMAND. Un seul compte sert partout : sa suppression vaut pour toutes. Aucune
        installation ni connexion n'est nécessaire pour faire cette demande.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 md:space-y-6 md:px-7 md:py-8">
      {jeton ? (
        <section className="min-w-0 rounded-2xl border border-red-200 bg-red-50 p-4 md:p-6">
          <h2 className="flex items-start gap-2 break-words text-lg font-bold leading-snug text-red-800">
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
            className="mt-4 w-full rounded-xl bg-red-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-800 disabled:opacity-40 md:w-auto"
          >
            {confirmation.isPending ? "Suppression…" : "Supprimer définitivement mon compte"}
          </button>
        </section>
      ) : null}

      {conditions.isLoading ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Chargement des informations relatives à la suppression…</p> : conditions.isError ? <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-slate-700">Les informations relatives à la suppression sont temporairement indisponibles. <button type="button" className="font-semibold underline" onClick={()=>conditions.refetch()}>Réessayer</button></div> : null}
      <section aria-label="Traitement des données" className="grid min-w-0 gap-3 md:grid-cols-2 md:gap-4">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
          <h2 className="flex items-start gap-2 break-words text-lg font-bold leading-snug text-slate-900">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50"><Trash2 size={18} className="text-red-600" /></span> Ce qui est supprimé
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 break-words pl-5 text-sm leading-relaxed text-slate-700">
            {(conditions.data?.supprime ?? []).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
          <h2 className="flex items-start gap-2 break-words text-lg font-bold leading-snug text-slate-900">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50"><AlertTriangle size={18} className="text-amber-700" /></span> Ce qui est conservé, et pourquoi
          </h2>
          <div className="mt-3 space-y-3 break-words">
            {(conditions.data?.conserve ?? []).map((c) => (
              <div key={c.element} className="rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-bold text-slate-900">{c.element}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{c.raison}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {conditions.data ? (
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-[#eef4f7] p-4 md:p-5">
          <h2 className="flex items-center gap-2 break-words text-lg font-bold text-slate-900">
            <Info size={20} className="shrink-0 text-[#25506b]" /> À savoir avant de confirmer
          </h2>
          <ul className="mt-3 list-disc space-y-2 break-words pl-5 text-sm leading-relaxed text-slate-700">
            <li><b>Délai.</b> {conditions.data.delai}</li>
            {conditions.data.aSavoir.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
        <h2 className="break-words text-lg font-black text-slate-900 md:text-xl">Depuis votre compte (immédiat)</h2>
        <p className="mt-2 break-words text-sm leading-relaxed text-slate-700">
          Application ou site : <b>Compte → Paramètres → Supprimer mon compte</b>. La suppression est
          exécutée sur place, après confirmation et saisie de votre mot de passe.
        </p>
        <Link to="/parametres" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#0b2037] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#244b63]">Ouvrir mes paramètres</Link>
      </section>

      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
        <h2 className="break-words text-lg font-black text-slate-900 md:text-xl">Sans accès à votre compte</h2>
        <p className="mt-2 break-words text-sm leading-relaxed text-slate-700">
          Indiquez l'adresse e-mail du compte : nous y envoyons un lien de confirmation, valable 7 jours.
          Rien n'est supprimé avant que vous cliquiez dessus. Sans cette vérification, n'importe qui
          pourrait faire supprimer le compte d'un autre.
        </p>

        {demande.isSuccess ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <Check size={18} className="mt-0.5 shrink-0 text-emerald-600" />
            <p className="text-sm text-emerald-800">{demande.data.message}</p>
          </div>
        ) : (
          <form
            className="mt-4 max-w-2xl space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 md:p-5"
            onSubmit={(e) => {
              e.preventDefault();
              demande.mutate({ email, motif: motif || undefined });
            }}
          >
            <label className="block min-w-0 text-sm font-semibold text-slate-700">
              Adresse e-mail du compte
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-red-400"
                placeholder="vous@exemple.com"
              />
            </label>
            <label className="block min-w-0 text-sm font-semibold text-slate-700">
              Motif (facultatif)
              <textarea
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                rows={3}
                className="mt-1.5 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-red-400"
              />
            </label>
            {demande.error ? <p className="text-sm text-red-600">{demande.error.message}</p> : null}
            <button
              type="submit"
              disabled={demande.isPending}
              className="w-full rounded-xl bg-red-700 px-3 py-3 text-sm font-bold text-white transition hover:bg-red-800 disabled:opacity-40"
            >
              {demande.isPending ? "Envoi…" : "Demander la suppression"}
            </button>
          </form>
        )}

        {legal.data ? (
          <p className="mt-4 break-words rounded-xl bg-[#eef4f7] p-4 text-sm leading-relaxed text-slate-700">
            Vous n'avez plus accès à cette adresse ? Écrivez à <b className="break-words">{legal.data.email}</b> ou appelez
            le {legal.data.telephone}. Responsable du traitement : {legal.data.raisonSociale}, {legal.data.siege}. Voir
            aussi la{" "}
            <Link to="/confidentialite" className="font-semibold text-blue-700 underline">politique de confidentialité</Link>.
          </p>
        ) : null}
      </section>
      </div>
    </div>
  );
}
