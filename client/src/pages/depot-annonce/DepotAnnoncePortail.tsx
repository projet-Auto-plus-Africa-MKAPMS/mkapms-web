import { Link, useSearchParams } from "react-router-dom";
import { Car, Bike, Truck, Bus, Package, Key, ChevronRight, Plus, Calculator, ShieldCheck } from "lucide-react";
import { useAuth } from "../../lib/auth";

const saleTypes = [
  { label: "Voiture", icon: Car, category: "berline", family: "auto", image: "/seller/profile.webp" },
  { label: "Moto et scooter", icon: Bike, category: "scooter", family: "moto", image: null },
  { label: "Utilitaire", icon: Truck, category: "utilitaire", family: "auto", image: null },
  { label: "Camion", icon: Bus, category: "camion", family: "auto", image: null },
];
export default function DepotAnnoncePortail() {
  const { user,isSessionLoading } = useAuth();
  const [params]=useSearchParams();
  const requestedPro=params.get("audience")==="professionnel";
  const staff = ["admin","super_admin","employee"].includes(user?.role || "");
  const depositHref = (href:string) => user ? href : `/connexion?next=${encodeURIComponent(href)}`;
  const pro = staff || ["pro","garage","society"].includes(user?.role || "");
  if(requestedPro&&!pro){
    return <main className="min-h-screen bg-[#F5F3EF] p-4 pb-24"><section className="mx-auto max-w-xl rounded-2xl border bg-white p-5"><h1 className="text-xl font-black text-[#102A43]">Déposer une annonce professionnelle</h1><p className="mt-2 text-sm text-slate-600">{isSessionLoading?"Vérification de votre profil…":"Ce parcours est destiné aux vendeurs professionnels autorisés. Votre compte et vos justificatifs restent soumis aux vérifications existantes."}</p>{!isSessionLoading&&<div className="mt-4 grid gap-2">{!user&&<Link className="rounded-xl bg-[#102A43] p-3 text-center font-bold text-white" to="/connexion?next=%2Fdepot-annonce%3Faudience%3Dprofessionnel">Connexion professionnelle</Link>}<Link className="rounded-xl border p-3 text-center font-bold text-[#102A43]" to="/acheter/inscription-pro">Devenir vendeur professionnel</Link><Link className="p-3 text-center text-sm underline" to="/recherche-universelle?profil=pro">Retour aux services pro</Link></div>}</section></main>;
  }
  return (
    <main className="min-h-screen bg-[#F5F3EF] pb-24">
      <section className="bg-[#111827] text-white">
        <div className="mx-auto max-w-4xl grid gap-3 px-4 py-5 md:grid-cols-2 md:items-center md:py-7">
          <div><p className="flex items-center gap-1.5 text-xs font-bold text-amber-300"><Plus size={16}/> Publication automobile</p><h1 className="mt-2 text-2xl font-black md:text-4xl">{requestedPro?"Déposer une annonce professionnelle":"Déposer une annonce"}</h1><p className="mt-2 text-sm leading-5 text-slate-200">Présentez un véhicule à des acheteurs ou locataires, selon votre profil et votre marché. Un seul parcours de publication, quatre étapes guidées.</p>
            <Link to={depositHref("/vendre?depot=1")} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-300 px-3 py-2.5 text-sm font-bold text-slate-900">Commencer mon annonce <ChevronRight size={16}/></Link>
          </div><img src="/seller/capture.webp" alt="Préparation des photos d’un véhicule" className="h-32 w-full rounded-xl object-cover md:h-48"/>
        </div>
      </section>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-4">
        <section><h2 className="text-sm font-bold text-slate-900">Vente · {staff ? "Accès autorisé MKA.P-MS" : pro ? "Professionnel" : "Particulier ou professionnel après identification"}</h2><div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
          {saleTypes.map(({label,icon:Icon,category,family})=><Link key={category} to={depositHref(`/vendre?depot=1&famille=${family}&categorie=${category}&type=vente`)} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"><Icon size={22} className="text-blue-800"/><span className="mt-1 block text-sm font-bold break-words">{label}</span><span className="mt-1 flex items-center gap-1 text-xs text-slate-600">Déposer <ChevronRight size={12}/></span></Link>)}
        </div></section>
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-3"><h2 className="flex items-center gap-2 text-sm font-bold text-blue-900"><Key size={18}/> Location professionnelle</h2>{pro ? <div className="mt-2 grid gap-2 md:grid-cols-2"><Link to="/vendre?depot=1&famille=auto&type=location" className="rounded-lg bg-white p-3 text-sm font-bold text-blue-900">Publier une offre de location <ChevronRight className="inline" size={14}/></Link><Link to="/vendre?depot=1&famille=auto&type=location&segment=vtc_taxi" className="rounded-lg bg-white p-3 text-sm font-bold text-blue-900">Location VTC / Taxi <ChevronRight className="inline" size={14}/></Link></div> : <p className="mt-2 text-xs leading-5 text-slate-700">Le dépôt d’une offre de location est réservé aux profils professionnels autorisés. <Link className="font-bold underline" to="/partenaires/inscription-partenaire">Présenter votre activité</Link>.</p>}</section>
        {staff && <Link to="/vehicule-sur-commande/depot" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold">Véhicule sur commande · Fournisseurs autorisés <ChevronRight size={15}/></Link>}
        <div className="grid gap-2 md:grid-cols-2"><Link to="/acheter/estimation" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold"><Calculator className="shrink-0 text-blue-900" size={21}/> Estimer un véhicule <ChevronRight className="ml-auto" size={14}/></Link><Link to="/partenaires/inscription-partenaire" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold"><Package size={21} className="shrink-0 text-blue-900"/> Présenter une activité de pièces détachées <ChevronRight className="ml-auto" size={14}/></Link></div>
        <aside className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3"><ShieldCheck size={22} className="shrink-0 text-emerald-700"/><div><h2 className="text-sm font-bold">Avant de commencer</h2><p className="mt-1 text-xs leading-5 text-slate-600">Préparez vos documents, les caractéristiques et photos du véhicule, sa localisation et son prix. Vous gardez la main sur les informations avant publication.</p><Link to="/aide" className="mt-2 inline-block text-xs font-bold text-blue-900 underline">Centre d’aide et accompagnement</Link></div></aside>
      </div>
    </main>
  );
}
