/** Passage unique et éphémère vers la conversation privée. Le brouillon ne
 * figure ni dans l'URL, ni dans l'historique, ni dans le stockage navigateur. */
export interface BrouillonMetier { id:string; ownerId:number; texte:string; expireAt:number }
let attente:BrouillonMetier|null=null;
let expiration:ReturnType<typeof setTimeout>|null=null;
export function preparerBrouillonMetier(ownerId:number,texte:string,now=Date.now()):string|null{
  const propre=texte.trim();
  if(!Number.isSafeInteger(ownerId)||ownerId<=0||propre.length<2||propre.length>4000)return null;
  const id=globalThis.crypto?.randomUUID?.()??`draft-${now}-${Math.random().toString(36).slice(2)}`;
  effacerBrouillonMetier();
  attente={id,ownerId,texte:propre,expireAt:now+60_000};
  if(typeof window!=="undefined")expiration=setTimeout(()=>{if(attente?.id===id)effacerBrouillonMetier();},60_000);
  return id;
}
export function retirerBrouillonMetier(id:unknown,ownerId:number,now=Date.now()):BrouillonMetier|null{
  if(!attente||attente.id!==id)return null;
  const draft=attente;effacerBrouillonMetier();
  return draft.ownerId===ownerId&&now<=draft.expireAt?draft:null;
}
export function effacerBrouillonMetier(){attente=null;if(expiration!==null){clearTimeout(expiration);expiration=null;}}
