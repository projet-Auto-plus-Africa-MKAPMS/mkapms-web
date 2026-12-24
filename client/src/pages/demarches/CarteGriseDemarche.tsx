import type { ReactNode } from "react";
import { BoutonMoteur } from "../../lib/boutonMoteur";
import { trpc } from "../../lib/trpc";
import { useDemarcheCountry } from "../../components/demarches/country";
import DemarchePage from "../../components/demarches/DemarchePage";
import { ChevronRight } from "lucide-react";
const CLASSE_CARTE =
  "flex w-full items-center gap-3 rounded-xl bg-white border border-[#E5E7EB] p-4 text-left active:scale-[0.99]";

/** Chaque carte porte un code littéral déclaré au Moteur de boutons (une action par démarche du catalogue). */
function CarteDemarche({ code, children, pays }: { code: string; children: ReactNode; pays:string }) {
  switch (code) {
    case "changement-adresse":
      return <BoutonMoteur code="demarches_ouvrir_changement_adresse" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "changement-titulaire":
      return <BoutonMoteur code="demarches_ouvrir_changement_titulaire" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "declaration-cession":
      return <BoutonMoteur code="demarches_ouvrir_declaration_cession" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "duplicata-demarche":
      return <BoutonMoteur code="demarches_ouvrir_duplicata_demarche" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "immatriculation-provisoire":
      return <BoutonMoteur code="demarches_ouvrir_immatriculation_provisoire" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "importation-vehicule":
      return <BoutonMoteur code="demarches_ouvrir_importation_vehicule" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "succession-vehicule":
      return <BoutonMoteur code="demarches_ouvrir_succession_vehicule" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "ww-garage":
      return <BoutonMoteur code="demarches_ouvrir_ww_garage" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    case "plaques-immatriculation":
      return <BoutonMoteur code="demarches_ouvrir_plaques_immatriculation" className={CLASSE_CARTE} query={pays?{pays}:undefined}>{children}</BoutonMoteur>;
    default:
      return null;
  }
}


export default function CarteGriseDemarche(){
 const {countryCode}=useDemarcheCountry();
 const catalogue=trpc.carteGrise.catalogue.useQuery({countryCode:countryCode||undefined},{staleTime:300000});
 return <DemarchePage code="carte-grise-demarche"><section className="rounded-2xl bg-white border p-5 md:p-8">
 <h2 className="text-xl font-black text-[#102538]">Un certificat déjà existant ?</h2><p className="mt-2 text-sm text-slate-700">Une première immatriculation n’est pas une mise à jour. Sélectionnez le parcours exact ci-dessous pour votre situation.</p><p className="mt-2 text-sm text-slate-700">Les formalités dépendent de la juridiction compétente.</p>
 <div className="mt-4 space-y-2">{catalogue.data?.demarches.filter(d=>d.code!=="carte-grise-demarche").map(d=><CarteDemarche key={d.code} code={d.code} pays={countryCode}><div className="flex-1"><h3 className="font-bold text-sm">{d.titre}</h3><p className="text-xs text-slate-600 mt-1">{d.description}</p>{d.proUniquement&&<p className="text-xs font-bold mt-1">Professionnels</p>}</div><ChevronRight size={16}/></CarteDemarche>)}</div>
 <p className="mt-4 text-xs text-slate-600">Les dossiers transmis à MKA.P-MS sont suivis dans votre compte, indépendamment de la procédure officielle.</p>
 </section></DemarchePage>
}
