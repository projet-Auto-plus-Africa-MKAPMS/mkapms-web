import { z } from "zod";
import { isPro } from "./roles.js";
/** Prévisualisation locale, sans modèle ni moteur de publication.
 * Une valeur préremplie dans le formulaire n'est pas une donnée confirmée. */
export type TypeAnnonceAssistee = "vente" | "location";
export const CHAMPS_OPTIONNELS = [
  ["version","Version"],["annee","Année"],["kilometrage","Kilométrage"],["carburant","Énergie"],
  ["boite","Transmission"],["couleur","Couleur"],["ville","Localisation"],
] as const;
export type ChampOptionnel = typeof CHAMPS_OPTIONNELS[number][0];
export type DonneesAnnonceAssistee = {marque:string; modele:string; titre?:string; description?:string} &
  Partial<Record<ChampOptionnel,string>>;
export interface PropositionAnnonce { titre:string; description:string }
const propre = (v?:string) => (v??"").trim().replace(/\s+/g," ").slice(0,160);
export function propositionFactuelle(type:TypeAnnonceAssistee,donnees:DonneesAnnonceAssistee,confirmees:readonly ChampOptionnel[]): PropositionAnnonce|null {
  const marque=propre(donnees.marque), modele=propre(donnees.modele);
  if(!marque||!modele) return null;
  const version=confirmees.includes("version")?propre(donnees.version):"";
  const vehicule=[marque,modele,version].filter(Boolean).join(" ");
  const lignes=CHAMPS_OPTIONNELS.filter(([cle])=>cle!=="version"&&confirmees.includes(cle)&&propre(donnees[cle]))
     .map(([cle,label])=>`${label} : ${propre(donnees[cle])}${cle==="kilometrage"?" km":""}`);
  const introduction=type==="location"?`${vehicule} proposé à la location.`:`${vehicule} proposé à la vente.`;
  return {titre:`${vehicule} · ${type==="location"?"Location":"Vente"}`,description:[introduction,...(lignes.length?["",...lignes]:[]),...(donnees.description?.trim()?["",donnees.description.trim()]:[])].join("\n")};
}

const styleSchema=z.object({ordre:z.array(z.enum(["version","annee","kilometrage","carburant","boite","couleur","ville"])).max(7),titre:z.enum(["vehicule","type","ville"]),intro:z.enum(["direct","presentation"])}).strict();
/** Le modèle organise les faits; il n'écrit AUCUNE caractéristique libre.
 * Les seules valeurs interpolées sont celles explicitement confirmées par le vendeur. */
export function appliquerStyleIA(type:TypeAnnonceAssistee,faits:DonneesAnnonceAssistee,sortie:unknown):PropositionAnnonce|null{
  const r=styleSchema.safeParse(sortie);
  if(!r.success||new Set(r.data.ordre).size!==r.data.ordre.length)return null;
  const ordre=r.data.ordre.filter(c=>c!=="version"&&!!faits[c]);
  const selection=CHAMPS_OPTIONNELS.map(([c])=>c).filter(c=>!!faits[c]);
  const prop=propositionFactuelle(type,faits,selection);
  if(!prop)return null;
  const lignes=prop.description.split("\n").slice(2);
  const cle=(c:string)=>CHAMPS_OPTIONNELS.find(([k])=>k===c)?.[1];
  const triees=ordre.flatMap(c=>lignes.filter(l=>l.startsWith(cle(c)+" : ")));
  const restantes=lignes.filter(l=>!triees.includes(l));
  const titre=r.data.titre==="type"?`${type==="vente"?"Vente":"Location"} · ${prop.titre.split(" · ")[0]}`:r.data.titre==="ville"&&faits.ville?`${prop.titre} · ${faits.ville}`:prop.titre;
  const intro=r.data.intro==="presentation"?`Présentation du véhicule proposé à la ${type==="vente"?"vente":"location"} : ${prop.titre.split(" · ")[0]}.`:prop.description.split("\n")[0];
  return {titre,description:[intro,...(triees.length||restantes.length?["",...triees,...restantes]:[])].join("\n")};
}

export function vendeurAutorise(role:string,type:TypeAnnonceAssistee){return type==="vente"?(role==="user"||isPro(role)):isPro(role);}
export function unitesApprouvees(meta:Record<string,unknown>|null):number|null{
  // Aucun prix nouveau codé en dur. Champ à renseigner explicitement dans le
  // registre commercial IA existant, après validation contractuelle Direction.
  const n=meta?.annonceAssisteeUnites;
  return meta?.annonceAssisteeActive===true&&typeof n==="number"&&Number.isFinite(n)&&n>0&&n<=100000&&Math.abs(Math.round(n*100)-n*100)<1e-7?n:null;
}
