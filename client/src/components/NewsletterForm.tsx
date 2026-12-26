import { useState } from "react";
import { Check } from "lucide-react";
import { trpc } from "../lib/trpc";

interface Props {
  /** Où le formulaire est affiché — utile pour savoir d'où viennent les inscrits. */
  source?: string;
  country?: string;
  inputClassName: string;
  buttonClassName: string;
  placeholder?: string;
}

/**
 * Formulaire d'inscription à la lettre d'information du pied de page.
 * Le bouton « S'abonner » n'enregistrait rien auparavant.
 */
export default function NewsletterForm({
  source = "footer",
  country,
  inputClassName,
  buttonClassName,
  placeholder = "Votre adresse email",
}: Props) {
  const [email, setEmail] = useState("");
  const [consent,setConsent]=useState(false);
  const [pays,setPays]=useState("");
  const [langue,setLangue]=useState("");
  const [audienceRole,setAudienceRole]=useState<""|"particulier"|"pro"|"fabricant"|"partenaire">("");
  const [erreur, setErreur] = useState<string | null>(null);

  const abonner = trpc.marketing.subscribeNewsletter.useMutation({
    onError: (e) => setErreur(e.message || "Inscription impossible pour le moment."),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    if (!email.trim()) {
      setErreur("Indiquez votre adresse email.");
      return;
    }
    if(!consent){setErreur("Confirmez votre choix de recevoir les offres et actualités.");return;}
    abonner.mutate({email:email.trim(),source,consent:true,pays:pays||undefined,langue:langue||undefined,audienceRole:audienceRole||undefined});
  }

  if (abonner.isSuccess) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
        <Check size={14} /> {abonner.data?.confirmationAvailable ? "Si votre demande est recevable, consultez votre boîte mail et confirmez votre inscription. Rien n’est activé sans cette confirmation." : "Confirmation temporairement indisponible. Aucune inscription n’est activée."}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex gap-1">
        <input
          type="email"
          required
          aria-label="Adresse e-mail pour la lettre MKA.P-MS"
          autoComplete="email"
          name="email"
          maxLength={190}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={placeholder}
          className={inputClassName}
        />
        <button type="submit" disabled={abonner.isPending||!consent} className={buttonClassName}>
          {abonner.isPending ? "…" : "S'abonner"}
        </button>
      </div>
      <details className="mt-2 text-[11px]"><summary className="cursor-pointer">Préférences facultatives (pays, langue, profil)</summary><div className="mt-2 grid grid-cols-2 gap-1"><label>Votre pays (facultatif)<input className={inputClassName} aria-label="Pays (code ISO)" maxLength={2} placeholder={country&&/^[A-Z]{2}$/.test(country)?country:"FR, GN…"} value={pays} onChange={e=>setPays(e.target.value.toUpperCase())}/></label><label>Langue (facultatif)<input className={inputClassName} maxLength={8} placeholder="fr, en…" value={langue} onChange={e=>setLangue(e.target.value.toLowerCase())}/></label><label className="col-span-2">Votre profil (facultatif)<select className={inputClassName} value={audienceRole} onChange={e=>setAudienceRole(e.target.value as typeof audienceRole)}><option value="">Tous profils / non précisé</option><option value="particulier">Particulier</option><option value="pro">Professionnel</option><option value="fabricant">Fabricant</option><option value="partenaire">Partenaire</option></select></label></div></details>
      <label className="mt-2 flex items-start gap-2 text-[11px]"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required/><span>Je choisis de recevoir les offres et actualités MKA.P-MS MAIN par e-mail. Désabonnement à tout moment. <a className="underline" href="/confidentialite">Confidentialité</a></span></label>
      {erreur && <p role="alert" className="mt-1 text-[11px] font-semibold text-red-400">{erreur}</p>}
    </form>
  );
}
