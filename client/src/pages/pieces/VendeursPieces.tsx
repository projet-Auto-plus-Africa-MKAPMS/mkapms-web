import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { ShopDirectory } from "./ShopDirectory";
export default function VendeursPieces(){
 return <div className="container-page max-w-7xl bg-white py-4">
  <Link to="/pieces" className="inline-flex items-center gap-2 text-sm font-bold text-sky-800"><ArrowLeft size={17}/>Pièces</Link>
  <ShopDirectory/>
  <section className="mx-auto my-6 max-w-3xl rounded-2xl bg-slate-50 p-5 text-center">
   <h2 className="text-lg font-black">Trouver une pièce adaptée</h2>
   <p className="mt-2 text-sm text-slate-600">Comparez les références réellement publiées dans les catalogues des magasins.</p>
   <p className="mt-2 text-sm text-slate-600">Vérifiez la compatibilité avec votre véhicule avant de commander, puis les conditions propres à la livraison.</p>
   <Link to="/pieces" className="mt-3 inline-block font-bold text-sky-800 underline">Catalogue général des pièces</Link>
  </section>
 </div>;
}
