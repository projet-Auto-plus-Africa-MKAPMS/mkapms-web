import {Link} from "react-router-dom";
import {AlertCircle,Home,HelpCircle,UserRound} from "lucide-react";

/** Historical URL remains navigable, but a URL alone never proves that a
 * payment, reservation, or support request was recorded. */
export default function PaiementSimulation() {
 return <main className="container-page py-12 md:py-20">
  <section className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-5 md:p-8 text-center">
   <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-800"><AlertCircle size={30}/></div>
   <h1 className="mt-4 text-xl font-black text-slate-900">Paiement non confirmé</h1>
   <p className="mt-3 text-sm text-slate-600">Cette page ne confirme aucun règlement ni enregistrement de demande. Retrouvez uniquement vos opérations enregistrées dans votre espace personnel ou contactez l’assistance en cas de doute.</p>
   <div className="mt-5 grid gap-2">
    <Link className="btn-primary flex items-center justify-center gap-2" to="/compte"><UserRound size={16}/>Mon espace personnel</Link>
    <Link className="rounded-xl border p-3 text-sm font-bold flex items-center justify-center gap-2" to="/aide?topic=paiement#contact"><HelpCircle size={16}/>Assistance paiement</Link>
    <Link className="text-sm underline flex items-center justify-center gap-1" to="/"><Home size={16}/>Accueil</Link>
   </div>
  </section>
 </main>
}
