import { Link } from "react-router-dom";
import { ChevronLeft, Copy } from "lucide-react";
import DemarcheFormulaire from "../../components/demarches/DemarcheFormulaire";
import DemarcheTrustSection from "../../components/editorial/DemarcheTrustSection";
export default function DuplicataDemarche() {
  return (
    <div className="min-h-screen bg-[#F5F3EF] pb-24">
      <div className="bg-orange-600 px-4 pt-6 pb-5"><Link to="/demarches" className="flex items-center gap-1 text-sm text-white/60 mb-2"><ChevronLeft size={14} /> Démarches</Link><h1 className="text-xl font-black text-white flex items-center gap-2"><Copy size={20} /> Duplicata</h1></div>
      <DemarcheFormulaire code="duplicata-demarche" accent="bg-orange-600" />
      <DemarcheTrustSection type="duplicata-demarche" />
    </div>
  );
}
