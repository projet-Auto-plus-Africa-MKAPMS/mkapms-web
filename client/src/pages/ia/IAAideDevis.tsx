import { useState } from "react";
import { FileText } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { useCurrency } from "../../lib/currency";
import { canAccessModule } from "@shared/permissions";
import { CURRENCIES } from "@shared/currency";
import { AssistantMetierLayout,ApercuLocal,PasserAIA,LienMetier,champMetier,carteMetier } from "../../components/AssistantMetierLayout";
import { devisPreparatoire,montantSaisi } from "../../lib/iaMetiers";
export default function IAAideDevis(){
 const {user}=useAuth();const {currency}=useCurrency();
 const [vehicule,setVehicule]=useState(""),[intervention,setIntervention]=useState(""),[pieces,setPieces]=useState(""),[main,setMain]=useState(""),[devise,setDevise]=useState(currency||"EUR");
 const [apercu,setApercu]=useState(false);
 const invalide=(pieces.trim()&&montantSaisi(pieces)===null)||(main.trim()&&montantSaisi(main)===null);
 const texte=devisPreparatoire({vehicule,intervention,pieces,main,devise});
 return <AssistantMetierLayout titre="Préparation de devis" icone={FileText} description="Structurez les prestations et les postes chiffrés par vos soins. Le tarif, la fiscalité et l’accord du client restent à confirmer par le professionnel compétent.">
 <section className={carteMetier}><h2 className="font-bold">Accéder au véritable service</h2><div className="mt-2 grid gap-2 md:grid-cols-2"><LienMetier to="/garage/demande-devis">Demander un devis à un garage</LienMetier>{user&&<LienMetier to="/compte?tab=devis">Suivre mes devis</LienMetier>}{canAccessModule(user?.role,"atelier")&&<LienMetier to="/atelier-pro">Ouvrir mon atelier professionnel</LienMetier>}</div></section>
 <section className={carteMetier}><h2 className="font-bold">Préparer les informations</h2><p className="mt-1 text-xs text-slate-600">Brouillon local, ni devis officiel ni réservation. Ne renseignez pas de plaque, VIN, nom du client ou coordonnées personnelles.</p><form onSubmit={e=>{e.preventDefault();setApercu(true);}} className="mt-3 space-y-3"><label className="block text-xs font-semibold">Véhicule (marque, modèle)<input className={champMetier} maxLength={100} value={vehicule} onChange={e=>{setVehicule(e.target.value);setApercu(false);}} placeholder="Ex. Renault Clio"/></label><label className="block text-xs font-semibold">Intervention souhaitée<textarea className={champMetier} rows={3} maxLength={600} required value={intervention} onChange={e=>{setIntervention(e.target.value);setApercu(false);}} placeholder="Ex. révision et contrôle des plaquettes"/></label><label className="block text-xs font-semibold">Devise<select value={devise} onChange={e=>{setDevise(e.target.value);setApercu(false);}} className={champMetier}>{Object.keys(CURRENCIES).map(c=><option key={c}>{c}</option>)}</select></label><div className="grid gap-2 md:grid-cols-2"><label className="text-xs font-semibold">Pièces (montant connu, facultatif)<input className={champMetier} inputMode="decimal" value={pieces} onChange={e=>{setPieces(e.target.value);setApercu(false);}} placeholder="À chiffrer"/></label><label className="text-xs font-semibold">Main-d’œuvre (montant connu, facultatif)<input className={champMetier} inputMode="decimal" value={main} onChange={e=>{setMain(e.target.value);setApercu(false);}} placeholder="À chiffrer"/></label></div>{invalide&&<p role="alert" className="text-xs text-red-700">Saisissez un montant positif avec deux décimales au maximum, ou laissez vide.</p>}<button type="submit" disabled={!intervention.trim()||!!invalide} className="min-h-11 rounded-xl bg-[#163d61] px-4 text-sm font-bold text-white disabled:opacity-45">Préparer le brouillon</button></form></section>
 {apercu&&<><ApercuLocal texte={texte}/><PasserAIA texte={"Aide-moi à organiser ce brouillon de devis non contractuel. N'invente aucun tarif, taxe, délai ou fait, ne crée aucun devis et n'envoie rien.\n\n"+texte}/></>}
 </AssistantMetierLayout>;
}
