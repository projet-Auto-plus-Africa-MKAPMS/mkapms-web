import OwnerPage from "../components/OwnerPage";
import { useOwnerResource } from "../lib/useOwnerResource";
import { getMarketplaceAnnonceUrl } from "../lib/annonceUrl";
import { Link, useLocation } from "react-router-dom";
import { useState } from "react";
import { Heart, ChevronLeft, Trash2, Star, MapPin, Car, Package } from "lucide-react";
import { useAuth, getToken } from "../lib/auth";
import { trpc } from "../lib/trpc";

/* ══════════════════════════════════════════════════════════════════════════
   MES FAVORIS (/favoris)
   Données réelles : trpc.favoris.mine / toggle (server/routers/favoris.ts,
   table favoris). Les pièces utilisent le même routeur mais une table
   distincte (catalogId), vérifiée par le catalogue réel. Les deux identifiants
   ne sont jamais interchangeables. Aucun contenu fictif.
   ══════════════════════════════════════════════════════════════════════════ */

export default function Favoris() { return <OwnerPage><FavorisContent/></OwnerPage>; }
function FavorisContent() {
  // The shared vehicle-only screen is also used by rental and sales routes.
  // Show the new catalogue feature only on the personal/general favourites routes.
  const path=useLocation().pathname;
  const showParts=path==="/favoris"||path==="/utilisateurs/centre-favoris-utilisateur";
  const client = trpc.useUtils().client;
  const mesFavoris=useOwnerResource(signal=>client.favoris.mine.query(undefined,{signal}));
  const toggle = trpc.favoris.set.useMutation({ onSuccess: () => mesFavoris.refetch() });
  const liste = mesFavoris.data ?? [];

  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-[#111] px-4 pt-6 pb-5">
        <Link to="/compte" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Mon compte</Link>
        <h1 className="text-xl font-black text-white flex items-center gap-2"><Heart size={20} className="text-red-400" fill="currentColor" /> Mes favoris</h1>
        <p className="mt-1 text-sm text-white/60">{liste.length} véhicule{liste.length > 1 ? "s" : ""} sauvegardé{liste.length > 1 ? "s" : ""}</p>
      </div>

      {mesFavoris.isError && <p role="alert" className="p-4 text-sm text-red-700">{mesFavoris.error} <button className="underline" onClick={mesFavoris.refetch}>Réessayer</button></p>}
      {mesFavoris.isLoading && <p className="px-4 mt-6 text-sm text-[#6B7280] text-center">Chargement…</p>}

      {toggle.isError && <p role="alert" className="p-4 text-red-700">Action non enregistrée. Réessayez.</p>}
      <div className="px-4 mt-4 grid grid-cols-2 gap-2">
        {liste.map(({ annonce }) => annonce.status!=="publiee" ? <div key={annonce.id} className="rounded-xl bg-white p-3"><p>Annonce indisponible</p><button disabled={toggle.isPending} onClick={()=>toggle.mutate({annonceId:annonce.id,favori:false})}>Retirer des favoris</button></div> : (
          <div key={annonce.id} className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
            <div className="relative h-[100px]">
              {annonce.photoPrincipale ? (
                <img src={annonce.photoPrincipale} alt="" className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-slate-100"><Car size={24} className="text-slate-400" /></div>
              )}
              <button onClick={() => toggle.mutate({ annonceId: annonce.id, favori: false })} disabled={toggle.isPending} className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/80 backdrop-blur disabled:opacity-50">
                <Heart size={12} className="text-red-500 fill-red-500" />
              </button>
            </div>
            <div className="p-2">
              <h3 className="text-[11px] font-bold text-[#111] truncate">{[annonce.marque, annonce.modele].filter(Boolean).join(" ") || "Véhicule"}</h3>
              <div className="mt-0.5 flex items-center gap-1 text-[9px] text-[#6B7280]">
                {annonce.ville && <span className="flex items-center gap-0.5"><MapPin size={8} /> {annonce.ville}</span>}
                {annonce.annee && <span className="ml-auto">{annonce.annee}</span>}
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-xs font-black text-[#D4AF37]">{annonce.prix ? `${Number(annonce.prix).toLocaleString("fr-FR")} ${annonce.devise??""}` : ""}</span>
              </div>
              <Link to={getMarketplaceAnnonceUrl(annonce)} className="mt-1.5 block w-full rounded-lg bg-[#D4AF37] py-1.5 text-center text-[9px] font-bold text-white active:scale-[0.98]">Voir</Link>
              <button onClick={() => toggle.mutate({ annonceId: annonce.id, favori: false })} disabled={toggle.isPending} className="mt-1 w-full text-center text-[9px] text-red-400 flex items-center justify-center gap-0.5 disabled:opacity-50"><Trash2 size={9} /> Retirer</button>
            </div>
          </div>
        ))}
      </div>

      {!mesFavoris.isLoading && !mesFavoris.isError && liste.length === 0 && (
        <div className="px-4 mt-8 text-center">
          <Heart size={32} className="mx-auto text-[#D4AF37]" />
          <p className="mt-2 text-sm font-semibold text-[#6B7280]">{showParts?"Aucun véhicule en favori pour le moment":"Aucun favori pour le moment"}</p>
          <p className="text-xs text-[#9CA3AF] mt-1">Parcourez les annonces et ajoutez vos véhicules préférés en favori</p>
          <Link to="/" className="mt-4 inline-flex rounded-xl bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-white">Explorer MKA.P-MS</Link>
        </div>
      )}
      {showParts?<PartFavorites />:null}
    </div>
  );
}

function PartFavorites(){
  const {token}=useAuth();
  const client=trpc.useUtils().client;
  const items=useOwnerResource(signal=>client.favoris.minePieces.query(undefined,{signal}));
  const [pending,setPending]=useState(false),[error,setError]=useState("");
  async function retirer(catalogId:number){
    if(pending||!token||getToken()!==token)return;
    setPending(true);setError("");
    try{
      await client.favoris.setPiece.mutate({catalogId,favori:false});
      if(getToken()===token)items.refetch();
    }catch{
      if(getToken()===token)setError("Action non enregistrée. Réessayez.");
    }finally{
      if(getToken()===token)setPending(false);
    }
  }
  return <section aria-label="Pièces détachées en favoris" className="mx-4 mt-6 rounded-xl border border-slate-200 bg-white p-3">
    <h2 className="font-bold text-slate-900">Pièces détachées en favoris</h2>
    {items.isLoading?<p role="status" className="mt-2 text-sm text-slate-500">Chargement…</p>:null}
    {error?<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>:null}
    {items.isError?<p role="alert" className="mt-2 text-sm text-red-700">{items.error} <button type="button" className="underline" onClick={items.refetch}>Réessayer</button></p>:null}
    {items.data?.length===0?<p className="mt-2 text-sm text-slate-500">Aucune pièce sauvegardée. <Link className="underline" to="/pieces">Explorer les pièces</Link></p>:null}
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      {items.data?.map(item=><article key={item.catalogId} className="flex min-w-0 items-center gap-3 rounded-lg border p-3">
        {item.available&&item.photoUrl?<img src={item.photoUrl} alt="" className="h-14 w-14 shrink-0 rounded object-contain"/>:<Package className="shrink-0 text-slate-400" size={28}/>}
        <div className="min-w-0 flex-1">
          {item.available?<><Link className="block break-words font-semibold text-slate-900" to={"/pieces/produit/"+item.catalogId}>{item.nom}</Link><p className="break-all text-xs text-slate-500">{item.reference}</p></>:<p className="text-sm text-slate-500">Pièce indisponible</p>}
          <button type="button" className="mt-2 text-sm text-red-700 underline disabled:opacity-50" disabled={pending} onClick={()=>void retirer(item.catalogId)}>Retirer des favoris</button>
        </div>
      </article>)}
    </div>
  </section>;
}
