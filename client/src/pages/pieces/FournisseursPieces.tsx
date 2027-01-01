import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { ShopDirectory } from "./ShopDirectory";
export default function FournisseursPieces(){
 return <div className="container-page max-w-7xl bg-white py-4">
  <Link to="/pieces" className="inline-flex items-center gap-2 text-sm font-bold text-sky-800"><ArrowLeft size={17}/>Pièces</Link>
  <ShopDirectory fournisseursOnly/>
  <section className="mx-auto my-6 max-w-3xl rounded-2xl bg-slate-50 p-5 text-center">
   <h2 className="text-lg font-black">Préparer un approvisionnement professionnel</h2>
   <p className="mt-2 text-sm text-slate-600">Consultez les références effectivement publiées par les distributeurs et grossistes.</p>
   <p className="mt-2 text-sm text-slate-600">Les conditions de quantité, de disponibilité et de livraison doivent être confirmées pour chaque demande.</p>
   <Link to="/espace-fournisseur" className="mt-3 inline-block font-bold text-sky-800 underline">Espace professionnel fournisseur</Link>
  </section>
 </div>;
}
