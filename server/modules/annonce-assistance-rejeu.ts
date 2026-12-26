import { createHash } from "node:crypto";
import { CHAMPS_OPTIONNELS, appliquerStyleIA, type DonneesAnnonceAssistee, type TypeAnnonceAssistee } from "@shared/annonce-assistance-preview.js";

export type RequeteAnnonceIA={
  sessionUserId:number; requete:string; type:TypeAnnonceAssistee; faits:DonneesAnnonceAssistee; unitesConfirmees:number;
};
export function empreinteAnnonceIA(input:RequeteAnnonceIA):string{
  // Ordre stable, uniquement les champs du schéma validé. Le UUID et l'identité
  // bornent l'empreinte à cette demande; aucune caractéristique n'est stockée.
  const valeurs=[input.faits.marque,input.faits.modele,...CHAMPS_OPTIONNELS.map(([c])=>input.faits[c]??null)];
  return createHash("sha256").update(JSON.stringify([1,input.sessionUserId,input.requete,input.type,input.unitesConfirmees,valeurs])).digest("hex");
}
export function rejouerAnnonceIA(input:RequeteAnnonceIA,ligne:{userId:number;unites:string;metadata:unknown}){
  if(ligne.userId!==input.sessionUserId||!ligne.metadata||typeof ligne.metadata!=="object")return null;
  const meta=ligne.metadata as Record<string,unknown>,unites=-Number(ligne.unites);
  if(meta.requeteAnnonce!==input.requete||meta.empreinteAnnonce!==empreinteAnnonceIA(input)||meta.versionAnnonce!==1||
    !Number.isFinite(unites)||unites!==input.unitesConfirmees||unites<=0)return null;
  const proposition=appliquerStyleIA(input.type,input.faits,meta.styleAnnonce);
  return proposition?{proposition,unitesConsommees:unites}:null;
}
