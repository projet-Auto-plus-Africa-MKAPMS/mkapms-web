import { useState } from "react";
import { Eye, Monitor, ShieldCheck } from "lucide-react";
import { trpc } from "../lib/trpc";
import { HOME_AD_PLACEMENTS, matchesHomeAdPlacement, safeBannerUrl, type HomeAdKey } from "@shared/home-ad-placements";

import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { sameAdTargets, validAdTargets } from "@shared/home-ad-territories";

type TerritoryDraft = {mode:"unknown"|"world"|"countries";codes:string[]};
function territoryDraft(targets:string[]|null):TerritoryDraft {
  return targets===null ? {mode:"unknown",codes:[]} : targets.length===0 ? {mode:"world",codes:[]} : {mode:"countries",codes:targets};
}
function targetValue(draft:TerritoryDraft): string[]|null|undefined {
  return draft.mode==="unknown" ? null : draft.mode==="world" ? [] : draft.codes.length && validAdTargets(draft.codes) ? [...draft.codes].sort() : undefined;
}
function territoryLabel(targets:string[]|null) {
  return targets===null ? "Non classé · accueil sans destination uniquement" : targets.length===0 ? "Monde déclaré" : targets.map(countryName).join(", ");
}
function TerritoryEditor({draft,onChange}:{draft:TerritoryDraft;onChange:(draft:TerritoryDraft)=>void}) {
  const [search,setSearch]=useState("");
  const q=search.trim().toLocaleLowerCase();
  return <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3">
    <legend className="text-sm font-bold">Destinations publicitaires</legend>
    <label className="grid gap-1 text-sm font-semibold">Diffusion géographique
      <select className="input w-full min-w-0" value={draft.mode} onChange={e=>onChange({...draft,mode:e.target.value as TerritoryDraft["mode"]})}>
        <option value="unknown">Non classé · brouillon</option><option value="world">Monde entier déclaré</option><option value="countries">Pays / territoires sélectionnés</option>
      </select>
    </label>
    {draft.mode==="countries" && <>
      <label className="grid gap-1 text-sm">Rechercher un pays
        <input className="input w-full min-w-0" value={search} onChange={e=>setSearch(e.target.value)}/>
      </label>
      <p className="text-xs">{draft.codes.length} sélectionné(s)</p>
      <div className="max-h-56 overflow-y-auto rounded-lg border p-1">
        {WORLD_COUNTRIES.filter(c=>!q||c.name.toLocaleLowerCase().includes(q)||c.code.toLowerCase().includes(q)).map(c=><label key={c.code} className="flex min-h-11 items-center gap-2 px-2 text-sm"><input type="checkbox" checked={draft.codes.includes(c.code)} onChange={e=>onChange({...draft,codes:e.target.checked?[...draft.codes,c.code]:draft.codes.filter(code=>code!==c.code)})}/>{c.name} ({c.code})</label>)}
      </div>
    </>}
    <p className="text-xs text-slate-600">Déclarez les destinations de diffusion, indépendamment de la langue. Ce ciblage ne garantit pas la livraison. Un nouveau visuel non classé ne peut être activé.</p>
  </fieldset>;
}

function Preview({ titre, imageUrl, targetUrl, compact }: { titre: string | null; imageUrl: string | null; targetUrl: string | null; compact: boolean }) {
  const image = safeBannerUrl(imageUrl);
  const target = safeBannerUrl(targetUrl);
  const [failed, setFailed] = useState(false);
  return <div className="mt-2 overflow-hidden rounded-xl border border-slate-300 bg-slate-900 text-white">
    <div className="flex items-center gap-2 px-3 py-2 text-xs"><Eye size={14} /> Aperçu privé — aucun clic public</div>
    {image && !failed ? <img src={image} alt={titre ?? "Aperçu du visuel"} onError={() => setFailed(true)} referrerPolicy="no-referrer" className={`w-full object-contain ${compact ? "max-h-36" : "max-h-56"}`} /> : <p className="p-3 text-xs">Visuel non disponible.</p>}
    <div className="px-3 py-2 text-sm font-bold break-words">{titre || "Titre manquant"}</div>
    <p className="px-3 pb-3 text-xs break-all text-slate-300">Destination : {target ?? "Lien invalide"}</p>
  </div>;
}

export default function HomeAdAdministration() {
  const utils = trpc.useUtils();
  const banners = trpc.marketing.homeBannerList.useQuery();
  const refresh = () => { void utils.marketing.homeBannerList.invalidate(); void utils.marketing.banners.invalidate(); void utils.marketing.homeBannerActiveList.invalidate(); };
  const create = trpc.marketing.createHomeBanner.useMutation({ onSuccess: () => { refresh(); setTitre(""); setImage(""); setTarget(""); setOrdre(0); setPreview(false); setTerritory({mode:"unknown",codes:[]}); } });
  const switchState = trpc.marketing.setHomeBannerActive.useMutation({ onSuccess: refresh, onError: refresh });
  const [territory,setTerritory]=useState<TerritoryDraft>({mode:"unknown",codes:[]});
  const [editing,setEditing]=useState<{id:number;expectedTargets:string[]|null;expectedActive:boolean;draft:TerritoryDraft}|null>(null);
  const classify=trpc.marketing.setHomeBannerTerritories.useMutation({onSuccess:()=>{refresh();setEditing(null);},onError:refresh});
  const countryTargets=targetValue(territory);
  const [titre, setTitre] = useState("");
  const [image, setImage] = useState("");
  const [target, setTarget] = useState("");
  const [ordre, setOrdre] = useState(0);
  const [placement, setPlacement] = useState<HomeAdKey>("ad_accueil_haut");
  const [preview, setPreview] = useState(false);
  const [details, setDetails] = useState<number | null>(null);
  const [confirmation, setConfirmation] = useState<{id:number; active:boolean; titre:string|null} | null>(null);
  const valid = countryTargets!==undefined && !!titre.trim() && titre.trim().length <= 160 && !!safeBannerUrl(image) && !!safeBannerUrl(target) && Number.isInteger(ordre) && ordre >= 0 && ordre <= 999;
  const busy = create.isPending || switchState.isPending || classify.isPending;
  return <section aria-label="Gestion de la diffusion publicitaire" className="mt-5 rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 space-y-4">
    <div>
      <h3 className="flex items-center gap-2 font-bold text-slate-900"><ShieldCheck size={18} className="text-[#94701a]" /> Contrôle des écrans d'accueil — PDG</h3>
      <p className="mt-1 text-xs text-slate-600">Créez un brouillon, vérifiez le visuel puis choisissez séparément sa diffusion. Aucun règlement, prix ou engagement automatique.</p>
    </div>
    <form className="grid gap-3" onSubmit={e=>{ e.preventDefault(); if(valid&&!busy&&countryTargets!==undefined) create.mutate({titre,imageUrl:image,targetUrl:target,emplacement:placement,ordre,countryTargets}); }}>
      <label className="grid gap-1 text-sm font-semibold">Emplacement
        <select className="input w-full min-w-0" value={placement} onChange={e=>{setPlacement(e.target.value as HomeAdKey);setPreview(false);}}>
          {HOME_AD_PLACEMENTS.map(p=><option value={p.key} key={p.key}>{p.label}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">Titre
        <input required maxLength={160} className="input w-full min-w-0" value={titre} onChange={e=>{setTitre(e.target.value);setPreview(false);}} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">URL du visuel
        <input required maxLength={2000} className="input w-full min-w-0" placeholder="https://… ou /uploads/…" value={image} onChange={e=>{setImage(e.target.value);setPreview(false);}} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Destination du clic
        <input required maxLength={2000} className="input w-full min-w-0" placeholder="https://… ou /acheter" value={target} onChange={e=>{setTarget(e.target.value);setPreview(false);}} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Ordre de diffusion
        <input required type="number" min={0} max={999} className="input w-24" value={ordre} onChange={e=>setOrdre(Number(e.target.value))} />
      </label>
      <TerritoryEditor draft={territory} onChange={setTerritory}/>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-outline" disabled={!valid||busy} onClick={()=>setPreview(true)}>Aperçu</button>
        <button type="submit" className="btn-primary" disabled={!valid||busy}>Enregistrer le brouillon</button>
      </div>
      {preview && <Preview key={image} titre={titre} imageUrl={image} targetUrl={target} compact={placement==="ad_accueil_milieu"} />}
      {create.isError && <p role="alert" className="text-sm text-red-700">{create.error.message}</p>}
      {create.isSuccess && <p role="status" className="text-sm text-green-700">Brouillon enregistré. Il reste invisible au public.</p>}
    </form>
    <div className="border-t border-slate-200 pt-4 space-y-2">
      <h4 className="font-bold">Visuels enregistrés</h4>
      {banners.isLoading ? <p className="text-sm">Chargement…</p> : banners.isError ? <p role="alert" className="text-sm text-red-700">Impossible de charger les visuels.</p> : !banners.data?.length ? <p className="text-sm text-slate-600">Aucun visuel enregistré.</p> : banners.data.map(banner=>{
        const position=HOME_AD_PLACEMENTS.find(p=>matchesHomeAdPlacement(p,banner.emplacement));
        const canPublish=validAdTargets(banner.countryTargets) && !!banner.titre?.trim() && !!safeBannerUrl(banner.imageUrl) && !!safeBannerUrl(banner.targetUrl) && !!position;
        return <article key={banner.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><p className="font-semibold break-words">{banner.titre ?? "Sans titre"}</p><p className="text-xs text-slate-600">{position?.label} · ordre {banner.ordre}</p></div>
            <span className={`rounded-full px-2 py-1 text-xs font-bold ${banner.active?"bg-green-100 text-green-800":"bg-slate-100 text-slate-700"}`}>{banner.active?"En diffusion":"Hors diffusion"}</span>
          </div>
          <p className="text-xs text-slate-600 break-words">{territoryLabel(banner.countryTargets)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline !text-xs" disabled={busy} onClick={()=>setEditing({id:banner.id,expectedActive:banner.active,expectedTargets:banner.countryTargets,draft:territoryDraft(banner.countryTargets)})}>Définir les destinations</button>
            <button type="button" className="btn-outline !text-xs" onClick={()=>setDetails(details===banner.id?null:banner.id)}>{details===banner.id?"Fermer aperçu":"Voir aperçu"}</button>
            <button type="button" className="btn-outline !text-xs" disabled={busy||(!banner.active&&!canPublish)} onClick={()=>setConfirmation({id:banner.id,active:!banner.active,titre:banner.titre})}>{banner.active?"Désactiver":"Activer la diffusion"}</button>
          </div>
          {editing?.id===banner.id && <div className="space-y-2">
            <TerritoryEditor draft={editing.draft} onChange={draft=>setEditing({...editing,draft})}/>
            <div className="flex flex-wrap gap-2"><button type="button" className="btn-outline" onClick={()=>setEditing(null)}>Annuler</button>
            <button type="button" className="btn-primary" disabled={busy||targetValue(editing.draft)===undefined||sameAdTargets(targetValue(editing.draft),editing.expectedTargets)} onClick={()=>{const targets=targetValue(editing.draft);if(targets!==undefined)classify.mutate({id:editing.id,expectedActive:editing.expectedActive,expectedTargets:editing.expectedTargets,countryTargets:targets});}}>Enregistrer le ciblage</button></div>
          </div>}
          {details===banner.id && <Preview key={banner.imageUrl} titre={banner.titre} imageUrl={banner.imageUrl} targetUrl={banner.targetUrl} compact={position?.key==="ad_accueil_milieu"}/>}
        </article>;
      })}
    </div>
    {confirmation && <div role="region" aria-label="Confirmation du changement de diffusion" className="rounded-xl border border-[#d6b966] bg-[#fffcf1] p-3 space-y-2">
      <p className="flex items-center gap-2 text-sm font-bold"><Monitor size={16}/> {confirmation.active?"Activer ce visuel dans les écrans publics ?":"Arrêter la diffusion de ce visuel ?"}</p>
      <p className="text-sm text-slate-700 break-words">{confirmation.titre}. Aucun paiement ne sera déclenché.</p>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn-outline" onClick={()=>setConfirmation(null)}>Annuler</button><button type="button" className="btn-primary" disabled={busy} onClick={()=>{switchState.mutate({id:confirmation.id,active:confirmation.active,expectedActive:!confirmation.active});setConfirmation(null);}}>Confirmer</button></div>
    </div>}
    {classify.isError && <p role="alert" className="text-sm text-red-700">{classify.error.message}</p>}
    {classify.isSuccess && <p role="status" className="text-sm text-green-700">Ciblage enregistré. État de diffusion inchangé.</p>}
    {switchState.isError && <p role="alert" className="text-sm text-red-700">{switchState.error.message}</p>}
    {switchState.isSuccess && <p role="status" className="text-sm text-green-700">État de diffusion enregistré.</p>}
  </section>;
}
