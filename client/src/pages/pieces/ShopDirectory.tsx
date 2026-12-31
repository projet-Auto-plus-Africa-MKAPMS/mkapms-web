import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@server/router.js";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, MapPin, Search, Store, Package, Plus, MessageSquare, Truck, ShieldCheck } from "lucide-react";
import { trpc } from "../../lib/trpc";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { PARTS_SHOP_TYPES, partsShopHref, partsShopId, partsShopContactHref, partsShopTypeLabel, safePublicPartImage, type PartsShopKind } from "@shared/parts-shop-public";
import { estNavigateurAccueilOrdinaire } from "../../lib/native";
import BlocAvis from "../../components/avis/BlocAvis";

const gold="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#edca70] px-4 py-2 text-center text-sm font-bold text-slate-950 hover:bg-[#ffdc83]";
const outline="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-sm font-bold text-slate-800 hover:bg-slate-50";
const field="mt-1 min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-slate-900";
const card="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const PAGE=24;
type RouterOutputs=inferRouterOutputs<AppRouter>;
type PublicShop=NonNullable<RouterOutputs["pieces"]["shop"]>;
type ListedPart=RouterOutputs["pieces"]["catalog"]["items"][number];

function LogoShop({shop}:{shop:PublicShop}){
 const logo=safePublicPartImage(shop.logoUrl);
 return <div className="mx-auto grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 text-[#977020] sm:h-24 sm:w-24">{logo?<img src={logo} className="h-full w-full object-contain" alt={"Logo "+shop.nom}/>:<Store size={32} aria-hidden="true"/>}</div>
}
function Location({shop,street=false}:{shop:PublicShop;street?:boolean}){
 const location=[street?shop.adresse:null,street?shop.codePostal:null,shop.ville,countryName(shop.countryCode)].filter(Boolean);
 return <p className="flex items-start justify-center gap-1.5 break-words text-sm text-slate-600"><MapPin size={16} className="mt-0.5 shrink-0"/><span>{location.length?location.join(" · "):"Localisation non renseignée"}</span></p>
}
export function ShopCard({shop}:{shop:PublicShop}){
 return <article className={card+" flex flex-col gap-3 text-center"}><LogoShop shop={shop}/><h3 className="break-words text-xl font-black text-slate-900">{shop.nom}</h3><p className="text-sm font-bold text-[#86621a]">{partsShopTypeLabel(shop.type)}</p><Location shop={shop}/>{shop.description&&<p className="line-clamp-3 break-words text-sm leading-6 text-slate-600">{shop.description}</p>}<Link className={outline+" mt-auto w-full"} to={partsShopHref(shop.id)}>Voir le magasin<ArrowRight size={17}/></Link></article>
}
export function ShopDirectory({initialType,fournisseursOnly=false}:{initialType?:PartsShopKind;fournisseursOnly?:boolean}){
 const compact=!estNavigateurAccueilOrdinaire();
 const [q,setQ]=useState(""),[country,setCountry]=useState(""),[city,setCity]=useState(""),[type,setType]=useState<PartsShopKind|"">(initialType??"");
 const [applied,setApplied]=useState({q:"",country:"",city:"",type:initialType??"" as PartsShopKind|""}),[offset,setOffset]=useState(0);
 const types=applied.type?[applied.type]:fournisseursOnly?["grossiste","distributeur"] as PartsShopKind[]:undefined;
 const shops=trpc.pieces.shops.useQuery({q:applied.q||undefined,country:applied.country||undefined,city:applied.city||undefined,types,limit:PAGE,offset},{retry:false});
 const title=fournisseursOnly?"Fournisseurs de pièces":"Magasins de pièces";
 return <section className="mx-auto my-5 max-w-6xl space-y-4" data-testid="main-parts-shops">
  <header className={"rounded-2xl bg-gradient-to-br from-slate-950 to-[#143f46] px-4 text-center text-white "+(compact?"py-6":"py-9 md:py-12")}><Store className="mx-auto text-[#edca70]" size={compact?29:40}/><h1 className="mt-3 break-words text-2xl font-black sm:text-4xl">{title}</h1><p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-200">Explorez les professionnels réellement référencés : magasins, distributeurs, centres automobiles et pièces d’occasion, dans le pays et la ville de votre choix.</p></header>
  <form className={card+" grid gap-3 sm:grid-cols-2 lg:grid-cols-4"} onSubmit={e=>{e.preventDefault();setOffset(0);setApplied({q:q.trim(),country,city:city.trim(),type})}}>
   <label className="text-sm font-bold">Nom du magasin<input aria-label="Nom du magasin" maxLength={120} className={field} value={q} onChange={e=>setQ(e.target.value)}/></label>
   <label className="text-sm font-bold">Pays<select aria-label="Pays" value={country} onChange={e=>{setCountry(e.target.value);setCity("")}} className={field}><option value="">Tous les pays</option>{WORLD_COUNTRIES.map(c=><option value={c.code} key={c.code}>{c.name}</option>)}</select></label>
   <label className="text-sm font-bold">Ville<input aria-label="Ville" maxLength={120} value={city} onChange={e=>setCity(e.target.value)} className={field}/></label>
   <label className="text-sm font-bold">Type<select aria-label="Type" value={type} onChange={e=>setType(e.target.value as PartsShopKind|"")} className={field}><option value="">Tous les professionnels</option>{Object.entries(PARTS_SHOP_TYPES).filter(([code])=>!fournisseursOnly||["grossiste","distributeur"].includes(code)).map(([code,label])=><option value={code} key={code}>{label}</option>)}</select></label>
   <button className={gold+" sm:col-span-2 lg:col-span-4"} type="submit"><Search size={17}/>Rechercher</button>
  </form>
  <section className="space-y-3" aria-label="Magasins référencés"><h2 className="text-center text-xl font-black">Magasins référencés</h2>{shops.isLoading?<p role="status" className="text-center">Chargement…</p>:shops.isError?<div role="alert" className={card+" text-center"}>Impossible de charger l’annuaire. <button className="font-bold underline" type="button" onClick={()=>void shops.refetch()}>Réessayer</button></div>:shops.data?.items.length?<><p className="text-center text-sm text-slate-600">{shops.data.total} résultat(s)</p><div className={"grid gap-3 sm:grid-cols-2 "+(compact?"lg:grid-cols-2":"lg:grid-cols-3")}>{shops.data.items.map(s=><ShopCard key={s.id} shop={s}/>)}</div><div className="flex flex-wrap justify-center gap-2">{offset>0&&<button type="button" className={outline} onClick={()=>setOffset(n=>Math.max(0,n-PAGE))}>Précédent</button>}{offset+PAGE<shops.data.total&&<button type="button" className={outline} onClick={()=>setOffset(n=>n+PAGE)}>Suivant</button>}</div></>:<p className={card+" text-center text-sm text-slate-600"}>Aucun magasin référencé pour cette recherche. Élargissez vos critères ou recherchez un autre pays.</p>}</section>
  <section className={card+" text-center"}><h2 className="text-lg font-black">Vous vendez des pièces ?</h2><p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">Présentez votre activité, votre catalogue et vos conditions de vente depuis l’espace professionnel.</p><div className="mt-4 flex flex-wrap justify-center gap-2"><Link className={gold} to="/pro/demarrer"><Plus size={17}/>Ajouter ma boutique</Link><Link className={outline} to="/partenaires/inscription-partenaire?profil=pieces-automobiles">Devenir partenaire</Link><Link className={outline} to="/espace-fournisseur">Espace fournisseur</Link></div></section>
  <Link className="block text-center text-sm font-bold text-sky-800 underline" to="/pieces?proximite=1">Rechercher un magasin près de moi</Link>
 </section>;
}
function ProductCard({part}:{part:ListedPart}){
 const photo=safePublicPartImage(part.photoUrl);
 const price=part.prixTtc??part.prixHt;
 const numeric=price==null?NaN:Number(price);
 return <article className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 text-center">
  <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">{photo?<img src={photo} alt={part.nom} className="h-full w-full object-contain" loading="lazy"/>:<Package size={31} aria-label="Photo non fournie"/>}</div>
  <h3 className="break-words text-sm font-black text-slate-900">{part.nom}</h3><p className="break-words text-xs text-slate-600">{part.referenceInterne}</p>
  {Number.isFinite(numeric)&&<p className="text-sm font-bold">{numeric.toLocaleString("fr-FR")} {part.currency} {part.prixTtc!=null?"TTC":"HT"}</p>}
  <Link className={outline+" mt-auto w-full"} to={"/pieces/produit/"+part.id}>Voir la pièce<ArrowRight size={15}/></Link>
 </article>
}
export function ShopDetail({id}:{id:number}){
 const shop=trpc.pieces.shop.useQuery({id},{enabled:id>0,retry:false});
 if(shop.isLoading)return <p role="status" className="p-6 text-center">Chargement du magasin…</p>;
 if(shop.isError)return <div role="alert" className={card+" my-4 text-center"}>Le magasin n’a pas pu être chargé. <button type="button" className="font-bold underline" onClick={()=>void shop.refetch()}>Réessayer</button><Link className="mt-3 block underline" to="/pieces?onglet=boutique">Retour aux magasins</Link></div>;
 if(!shop.data)return <div className={card+" my-4 text-center"}><h1 className="text-xl font-black">Magasin indisponible</h1><p className="mt-2 text-sm text-slate-600">Cette fiche n’existe pas ou n’est plus publique.</p><Link className={outline+" mt-4"} to="/pieces?onglet=boutique">Tous les magasins</Link></div>;
 return <ShopDisplay key={id} shop={shop.data}/>;
}
function ShopDisplay({shop}:{shop:PublicShop}){
 const compact=!estNavigateurAccueilOrdinaire();
 const [q,setQ]=useState(""),[applied,setApplied]=useState(""),[offset,setOffset]=useState(0);
 const catalog=trpc.pieces.catalog.useQuery({shopId:shop.id,q:applied||undefined,limit:PAGE,offset},{retry:false});
 const contact=partsShopContactHref(shop.id,shop.nom);
 return <section className="mx-auto my-4 max-w-6xl space-y-4" data-testid="main-shop-detail">
  <Link className="inline-flex items-center gap-2 text-sm font-bold text-sky-800" to="/pieces?onglet=boutique"><ArrowLeft size={17}/>Tous les magasins</Link>
  <header className={"rounded-2xl bg-gradient-to-br from-slate-950 to-[#143f46] px-4 text-center text-white "+(compact?"py-5":"py-10")}><LogoShop shop={shop}/><p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#edca70]">{partsShopTypeLabel(shop.type)}</p><h1 className="mx-auto mt-2 max-w-4xl break-words text-2xl font-black sm:text-4xl">{shop.nom}</h1><div className="mt-3 [&_p]:text-slate-200"><Location shop={shop}/></div><div className="mt-4 flex flex-wrap justify-center gap-2"><a className={gold} href="#catalogue-magasin"><Package size={17}/>Voir le catalogue</a><Link className={outline} to={contact}><MessageSquare size={17}/>Contacter via MKA.P-MS</Link></div></header>
  <div className={"grid gap-4 "+(compact?"":"lg:grid-cols-[minmax(0,1.3fr)_minmax(0,.7fr)]")}>
   <section className={card}><h2 className="text-center text-xl font-black">Présentation du magasin</h2><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">{shop.description||"Le professionnel n’a pas encore renseigné sa présentation."}</p></section>
   <section className={card+" text-center"}><h2 className="text-xl font-black">Localisation</h2><div className="mt-3"><Location shop={shop} street/></div><p className="mt-3 text-sm text-slate-600">Horaires et modalités de retrait à confirmer via la plateforme avant tout déplacement.</p></section>
  </div>
  <section className={card+" scroll-mt-24"} id="catalogue-magasin"><h2 className="text-center text-xl font-black">Catalogue de ce magasin</h2><p className="mt-2 text-center text-sm text-slate-600">Les pièces publiées par ce professionnel apparaissent ici. Disponibilité et conditions de livraison sont à vérifier sur la fiche produit.</p><form className="mx-auto mt-4 flex max-w-xl flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setApplied(q.trim());setOffset(0)}}><label className="min-w-0 flex-1 text-sm font-bold">Référence ou nom de la pièce<input className={field} value={q} maxLength={120} onChange={e=>setQ(e.target.value)}/></label><button className={gold+" self-end"} type="submit"><Search size={17}/>Rechercher</button></form>
  {catalog.isLoading?<p role="status" className="mt-4 text-center">Chargement des pièces…</p>:catalog.isError?<div role="alert" className="mt-4 text-center">Catalogue indisponible. <button type="button" className="font-bold underline" onClick={()=>void catalog.refetch()}>Réessayer</button></div>:catalog.data?.items.length?<><p className="mt-4 text-center text-sm text-slate-600">{catalog.data.total} pièce(s) publiée(s)</p><div className="mt-3 grid gap-3 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">{catalog.data.items.map(p=><ProductCard key={p.id} part={p}/>)}</div><div className="mt-4 flex flex-wrap justify-center gap-2">{offset>0&&<button type="button" className={outline} onClick={()=>setOffset(n=>Math.max(0,n-PAGE))}>Précédent</button>}{offset+PAGE<catalog.data.total&&<button type="button" className={outline} onClick={()=>setOffset(n=>n+PAGE)}>Suivant</button>}</div></>:<p className="mt-4 rounded-lg bg-slate-50 p-4 text-center text-sm">Aucune pièce publiée correspondant à cette recherche.</p>}
  </section>
  <div className="[&_h2]:justify-center [&_h2]:text-center"><BlocAvis targetType="boutique_pieces" targetId={shop.id} univers="pieces" nomCible={shop.nom}/></div>
  <section className={card+" text-center"}><h2 className="text-xl font-black">Services et assistance</h2><p className="mt-2 text-sm text-slate-600">Vérifiez la compatibilité, les délais de livraison et les conditions propres à votre achat.</p><div className="mt-4 flex flex-wrap justify-center gap-2"><Link to={contact} className={gold}><MessageSquare size={17}/>Demander une information</Link><Link to="/livraison" className={outline}><Truck size={17}/>Livraison</Link><Link to="/pieces/retours-pieces" className={outline}><ShieldCheck size={17}/>Retours et garanties</Link><Link to="/pieces" className={outline}>Catalogue général</Link></div></section>
 </section>;
}
export function ShopDirectoryView({rawId}:{rawId:string|null}){
 if(rawId===null)return <ShopDirectory/>;
 const id=partsShopId(rawId);
 return id?<ShopDetail id={id}/>:<div className={card+" my-4 text-center"}><h1 className="text-xl font-black">Magasin indisponible</h1><Link className={outline+" mt-4"} to="/pieces?onglet=boutique">Tous les magasins</Link></div>;
}
