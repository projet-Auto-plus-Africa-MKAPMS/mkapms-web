import { useState } from "react";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, Building2, Clock3, FileText, Factory, Globe2, MapPinned, ShieldCheck, Sparkles, UserRound, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import MetaSEO from "../components/MetaSEO";

const sectors = [
  ["automotive", "Automobile"],
  ["construction", "Construction & bâtiment"],
  ["transport", "Transport"],
  ["logistics", "Logistique"],
  ["industry", "Industrie"],
  ["sawmill", "Scierie & maintenance industrielle"],
  ["energy", "Énergie"],
  ["technology", "Informatique & technologie"],
  ["agriculture", "Agriculture"],
  ["retail", "Commerce & distribution"],
  ["other", "Autre secteur"],
] as const;

const statusLabels: Record<string, string> = {
  draft: "Inscription commencée",
  submitted: "Dossier reçu — vérification à venir",
  needs_info: "Informations complémentaires demandées",
  approved: "Profil validé",
  rejected: "Dossier à corriger",
  suspended: "Profil suspendu",
};

const statusSteps = [
  ["submitted", "Dossier reçu"],
  ["needs_info", "Contrôle documentaire"],
  ["approved", "Profil validé"],
];

export default function ProfessionalMarketplace() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"professional" | "company">("professional");
  const [profession, setProfession] = useState("mechanic");
  const [sector, setSector] = useState("automotive");
  const [country, setCountry] = useState("FR");
  const [city, setCity] = useState("");
  const [skills, setSkills] = useState("");
  const [summary, setSummary] = useState("");
  const [cvUrl, setCvUrl] = useState("");
  const [letter, setLetter] = useState("");
  const [diplomas, setDiplomas] = useState("");
  const [certifications, setCertifications] = useState("");
  const [documents, setDocuments] = useState("");
  const [experience, setExperience] = useState("0");
  const [radius, setRadius] = useState("50");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [rateMin, setRateMin] = useState("");
  const [rateMax, setRateMax] = useState("");
  const [kind, setKind] = useState<"mission" | "emploi">("mission");

  const utils = trpc.useUtils();
  const profile = trpc.professionalMarketplace.profileMine.useQuery(undefined, { enabled: !!user });
  const missions = trpc.professionalMarketplace.missionsAvailable.useQuery(undefined, {
    enabled: !!user && profile.data?.status === "approved",
  });
  const save = trpc.professionalMarketplace.profileSave.useMutation({
    onSuccess: () => utils.professionalMarketplace.profileMine.invalidate(),
  });
  const submit = trpc.professionalMarketplace.profileSubmit.useMutation({
    onSuccess: () => utils.professionalMarketplace.profileMine.invalidate(),
  });
  const create = trpc.professionalMarketplace.missionCreate.useMutation();
  const apply = trpc.professionalMarketplace.applyToMission.useMutation();
  const skillList = skills.split(",").map((x) => x.trim()).filter(Boolean);
  const urlList = (value: string) => value.split(",").map((x) => x.trim()).filter(Boolean);

  const saveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({
      profileKind: profession === "mechanic" || profession === "sawmill_mechanic" ? "mechanic" : "professional",
      professionCode: profession,
      sectorCodes: [sector],
      countryCode: country,
      city,
      yearsExperience: Number(experience),
      skills: skillList,
      summary,
      cvUrl,
      motivationLetterUrl: letter,
      diplomas: urlList(diplomas),
      certifications: urlList(certifications),
      supportingDocuments: urlList(documents),
      travelRadiusKm: Number(radius),
    });
  };

  const createMission = (event: React.FormEvent) => {
    event.preventDefault();
    create.mutate({
      sectorCode: sector,
      professionCodes: [profession],
      missionType: kind,
      title,
      description,
      countryCode: country,
      currency,
      city,
      remoteAllowed: false,
      slots: [{ start: new Date().toISOString(), end: new Date(Date.now() + 86400000).toISOString() }],
      headcount: 1,
      experienceMinYears: 0,
      requiredSkills: skillList,
      rateMin: rateMin ? Number(rateMin) : undefined,
      rateMax: rateMax ? Number(rateMax) : undefined,
      rateUnit: "day",
    });
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#f7f6f3] pb-24 text-[#111827]">
      <MetaSEO
        title="Portail professionnel international MKA.P-MS"
        description="Entreprises et professionnels vérifiés : missions, recrutement, compétences et prestations dans tous les secteurs et tous les pays."
        url="https://mkapms.pro/missions-professionnelles"
      />
      <header className="relative isolate overflow-hidden bg-[#07152b] px-5 py-14 text-white sm:py-20">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_80%_10%,rgba(214,183,91,.22),transparent_35%),linear-gradient(135deg,#07152b,#101827_60%,#1d1532)]" />
        <div className="mx-auto max-w-6xl">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[.18em] text-[#e1c66d]"><Globe2 size={17} /> MKA.P-MS · Portail professionnel mondial</p>
          <h1 className="mt-5 max-w-4xl text-4xl font-black leading-[.98] tracking-tight sm:text-6xl">Les compétences et les entreprises, sans frontières.</h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">Missions ponctuelles, prestations récurrentes et recrutements durables, avec une vérification centrale MKA.P-MS avant la mise en relation.</p>
          <div className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><ShieldCheck className="text-[#e1c66d]" size={22} /><p className="mt-3 text-sm font-bold">Dossiers contrôlés</p><p className="mt-1 text-xs text-white/55">CV, lettre, diplômes et justificatifs.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><Sparkles className="text-[#e1c66d]" size={22} /><p className="mt-3 text-sm font-bold">Aide intelligente</p><p className="mt-1 text-xs text-white/55">Préparation des missions et estimations à valider.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><Globe2 className="text-[#e1c66d]" size={22} /><p className="mt-3 text-sm font-bold">Tous les secteurs</p><p className="mt-1 text-xs text-white/55">Automobile, scierie, industrie et plus.</p></div>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => setTab("professional")} className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-bold transition ${tab === "professional" ? "bg-[#d6b75b] text-[#111]" : "bg-white/10 text-white hover:bg-white/15"}`}><UserRound size={17} /> Professionnel</button>
            <button type="button" onClick={() => setTab("company")} className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-bold transition ${tab === "company" ? "bg-[#d6b75b] text-[#111]" : "bg-white/10 text-white hover:bg-white/15"}`}><Building2 size={17} /> Entreprise</button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          {tab === "professional" ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><p className="text-xs font-black uppercase tracking-[.18em] text-[#a47b16]">Dossier professionnel</p><h2 className="mt-2 text-2xl font-black">Présenter mes compétences</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">Votre dossier est d’abord reçu et contrôlé par MKA.P-MS. Une entreprise ne voit que les informations autorisées après validation.</p></div>
                <Wrench className="text-[#b08b27]" size={32} />
              </div>
              {profile.data?.status && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-bold">{statusLabels[profile.data.status] ?? profile.data.status}</p><p className="mt-1 text-xs text-slate-600">{profile.data.reviewNote ?? "Le statut sera mis à jour par l’équipe MKA.P-MS."}</p><div className="mt-4 grid grid-cols-3 gap-2">{statusSteps.map(([key, label]) => <div key={key} className={`rounded-lg px-2 py-2 text-center text-[11px] font-bold ${profile.data?.status === key ? "bg-[#d6b75b] text-[#111]" : "bg-white text-slate-400"}`}>{label}</div>)}</div></div>}
              <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={saveProfile}>
                <label className="text-sm font-semibold">Métier<select value={profession} onChange={(e) => setProfession(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3"><option value="mechanic">Mécanicien automobile</option><option value="sawmill_mechanic">Mécanicien de scierie</option><option value="industrial_technician">Technicien industriel</option><option value="electrician">Électricien</option><option value="plumber">Plombier</option><option value="developer">Développeur / technicien IT</option><option value="other">Autre professionnel</option></select></label>
                <label className="text-sm font-semibold">Secteur<select value={sector} onChange={(e) => setSector(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3">{sectors.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <label className="text-sm font-semibold">Pays (ISO)<input required value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} maxLength={2} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Ville / zone<input required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Expérience (années)<input type="number" min="0" value={experience} onChange={(e) => setExperience(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Rayon d’intervention (km)<input type="number" min="0" value={radius} onChange={(e) => setRadius(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Compétences et spécialités<input required value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Ex. diagnostic, hydraulique, convoyeurs, moteurs" className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Présentation professionnelle<textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Expériences, types d’interventions, habilitations, mobilité..." className="mt-1 min-h-28 w-full rounded-xl border border-slate-300 p-3" /></label>
                <label className="text-sm font-semibold">Lien sécurisé du CV<input type="url" required value={cvUrl} onChange={(e) => setCvUrl(e.target.value)} placeholder="Lien vers le document transmis" className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Lettre de motivation<input type="url" required value={letter} onChange={(e) => setLetter(e.target.value)} placeholder="Lien vers la lettre" className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Diplômes (liens séparés par virgules)<input value={diplomas} onChange={(e) => setDiplomas(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Certifications / habilitations<input value={certifications} onChange={(e) => setCertifications(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Autres justificatifs (liens séparés par virgules)<input value={documents} onChange={(e) => setDocuments(e.target.value)} placeholder="Identité, assurance, immatriculation, autorisation métier..." className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 font-bold text-white transition hover:bg-[#24314a] sm:col-span-2">{save.isPending ? "Enregistrement..." : "Enregistrer mon dossier"} <ArrowRight size={16} /></button>
              </form>
              {profile.data?.status === "draft" && <button type="button" onClick={() => submit.mutate()} className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#d6b75b] px-5 font-bold text-[#111]">{submit.isPending ? "Transmission..." : "Soumettre à la vérification MKA.P-MS"} <ShieldCheck size={16} /></button>}
              {profile.data?.status === "approved" ? <><div className="mt-10 flex items-center justify-between gap-3"><h3 className="text-xl font-black">Missions compatibles</h3><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{missions.data?.length ?? 0} disponible(s)</span></div>{missions.data?.map((mission) => <article key={mission.id} className="mt-3 rounded-2xl border border-slate-200 p-4 transition hover:border-[#d6b75b]"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-[#a47b16]">{mission.missionType} · {mission.sectorCode}</p><h4 className="mt-1 break-words text-lg font-black">{mission.title}</h4><p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPinned size={14} /> {mission.city}, {mission.countryCode}</p></div><span className="flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold"><Clock3 size={13} /> {mission.rateMin ?? "Sur devis"} {mission.currency}/{mission.rateUnit}</span></div><p className="mt-3 text-sm leading-relaxed text-slate-600">{mission.description}</p><button type="button" onClick={() => apply.mutate({ missionId: mission.id })} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#111827] px-4 text-sm font-bold text-white">{apply.isPending ? "Candidature..." : "Candidater à cette mission"} <ArrowRight size={15} /></button></article>)}</> : <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">Les détails des missions réservées deviennent accessibles après validation humaine de votre profil.</div>}
              {save.error && <p className="mt-3 text-sm font-semibold text-red-600">{save.error.message}</p>}
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[.18em] text-[#a47b16]">Espace donneur d’ordre</p><h2 className="mt-2 text-2xl font-black">Publier une mission ou un recrutement</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">Décrivez le besoin. La fourchette tarifaire et la durée peuvent être préparées par les moteurs d’estimation, puis validées par un responsable avant publication.</p></div><BriefcaseBusiness className="text-[#b08b27]" size={32} /></div>
              <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={createMission}>
                <label className="text-sm font-semibold sm:col-span-2">Intitulé de la mission<input required minLength={4} value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Type<select value={kind} onChange={(e) => setKind(e.target.value as "mission" | "emploi")} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3"><option value="mission">Mission / prestation</option><option value="emploi">Emploi durable</option></select></label>
                <label className="text-sm font-semibold">Secteur<select value={sector} onChange={(e) => setSector(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3">{sectors.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <label className="text-sm font-semibold">Métier recherché<input required value={profession} onChange={(e) => setProfession(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Pays (ISO)<input required value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} maxLength={2} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Ville / zone<input required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Devise<input required value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} maxLength={3} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Tarif minimum<input type="number" min="0" value={rateMin} onChange={(e) => setRateMin(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold">Tarif maximum<input type="number" min="0" value={rateMax} onChange={(e) => setRateMax(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Compétences ou qualifications requises<input value={skills} onChange={(e) => setSkills(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 px-3" /></label>
                <label className="text-sm font-semibold sm:col-span-2">Description détaillée<textarea required minLength={20} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 min-h-32 w-full rounded-xl border border-slate-300 p-3" /></label>
                <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 font-bold text-white transition hover:bg-[#24314a] sm:col-span-2">{create.isPending ? "Création..." : "Enregistrer le besoin"} <ArrowRight size={16} /></button>
              </form>
              {create.error && <p className="mt-3 text-sm font-semibold text-red-600">{create.error.message}</p>}
            </>
          )}
        </section>

        <aside className="h-fit space-y-4">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><Factory className="text-[#b08b27]" size={30} /><h3 className="mt-3 text-lg font-black">Le parcours MKA.P-MS</h3><ol className="mt-4 space-y-3 text-sm text-slate-600"><li className="flex gap-2"><BadgeCheck className="shrink-0 text-emerald-600" size={17} />Inscription et dossier complet.</li><li className="flex gap-2"><ShieldCheck className="shrink-0 text-emerald-600" size={17} />Contrôle humain et aide IA.</li><li className="flex gap-2"><FileText className="shrink-0 text-emerald-600" size={17} />Transmission contrôlée à l’entreprise.</li><li className="flex gap-2"><BriefcaseBusiness className="shrink-0 text-emerald-600" size={17} />Mission, bon de mission et suivi.</li></ol></section>
          <section className="rounded-3xl border border-[#d6b75b]/40 bg-[#fffaf0] p-5"><h3 className="font-black">Mécanicien de scierie</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">Profil prévu pour la maintenance des machines de coupe, convoyeurs, moteurs, systèmes hydrauliques et installations industrielles des scieries.</p></section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5"><h3 className="font-black">Confidentialité</h3><p className="mt-2 text-sm leading-relaxed text-slate-500">Les justificatifs privés restent soumis au contrôle MKA.P-MS. L’entreprise reçoit uniquement le dossier autorisé après décision de partage.</p><p className="mt-4 text-sm"><Link className="font-bold text-[#8b6915] underline" to="/recrutement/offres-emploi">Consulter les offres d’emploi</Link></p></section>
        </aside>
      </div>
    </main>
  );
}
