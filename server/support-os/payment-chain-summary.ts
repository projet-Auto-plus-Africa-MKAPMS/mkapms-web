import type {ChainLink,LinkState} from "../payment-engine/chain-audit.js";

export interface PaymentChainSummary {
  etat:LinkState;
  constat:string;
  manques:string[];
  counts:Record<LinkState,number>;
}

/** Pure projection: absence of evidence and partial evidence are not defects.
 * A local audit never proves this particular customer caused the issue. */
export function summarizePaymentChain(links:readonly ChainLink[]):PaymentChainSummary {
  const counts:Record<LinkState,number>={conforme:0,defaillant:0,partiel:0,non_verifiable:0};
  for(const l of links)counts[l.state]++;
  const etat:LinkState=counts.defaillant>0?"defaillant":counts.partiel>0?"partiel":counts.non_verifiable>0||links.length===0?"non_verifiable":"conforme";
  const details=(state:LinkState)=>links.filter(l=>l.state===state).map(l=>l.label+" — "+l.evidence).join(" · ");
  if(!links.length)return {etat,counts,constat:"Aucun maillon disponible : état de la chaîne non établi.",manques:["Aucun élément de la chaîne de paiement n'est disponible pour établir le diagnostic."]};
  const blocks=[
    counts.defaillant?counts.defaillant+" maillon(s) en défaut constaté : "+details("defaillant"):"Aucun défaut constaté dans les éléments lus.",
    counts.partiel?counts.partiel+" maillon(s) partiellement vérifié(s) : "+details("partiel"):null,
    counts.non_verifiable?counts.non_verifiable+" maillon(s) non vérifiable(s) : "+details("non_verifiable"):null,
    counts.conforme?counts.conforme+" maillon(s) avec observation locale conforme.":null,
    "Le lien avec la réclamation de ce client reste à établir.",
  ].filter(Boolean);
  return {etat,counts,constat:blocks.join(" "),manques:links.filter(l=>l.state==="partiel"||l.state==="non_verifiable").map(l=>"Vérification complémentaire — "+l.label+" : "+l.evidence)};
}
