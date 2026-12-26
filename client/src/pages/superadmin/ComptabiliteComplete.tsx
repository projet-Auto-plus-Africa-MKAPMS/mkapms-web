import { Link } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { canAccessModule } from "@shared/permissions";

/** The historical route remains valid; reuse the protected real accounting journal. */
export default function ComptabiliteComplete() {
  const {user}=useAuth();
  const allowed=canAccessModule(user?.role,"comptabilite");
  return <main className="mx-auto max-w-xl space-y-4 p-5"><Link to="/superadmin" className="text-sm font-bold text-slate-600">Retour au Super Admin</Link><h1 className="text-2xl font-black">Comptabilité interne</h1>{allowed?<><p className="text-sm text-slate-600">Consultez les écritures, pièces justificatives, rapports et rapprochements enregistrés dans le journal comptable.</p><div className="grid gap-2"><Link to="/comptabilite" className="card p-4 font-bold">Ouvrir le journal comptable →</Link><Link to="/comptabilite?tab=rapports" className="card p-4 font-bold">Consulter les rapports →</Link><Link to="/comptabilite?tab=rapprochements" className="card p-4 font-bold">Contrôler les rapprochements →</Link></div></>:<p role="status" className="rounded-xl bg-slate-100 p-4 text-sm">Accès réservé à la direction et aux comptes autorisés par les règles existantes.</p>}</main>;
}
