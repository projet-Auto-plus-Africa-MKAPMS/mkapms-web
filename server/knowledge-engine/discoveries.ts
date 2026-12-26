/**
 * Point 61 — connaissance ≠ publication.
 *
 * Une découverte est enregistrée immédiatement (on ne perd pas l'information),
 * mais elle n'est jamais publiée par le système. Le PDG répond
 * OUI / NON / PLUS TARD / ANALYSER DAVANTAGE, et seul « oui » crée une action
 * réelle via le cycle de vie du point 69 — donc traçable, exécutée ou marquée
 * « intervention humaine », jamais silencieuse.
 */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db.js";
import { akeDiscoveries,akeSources,akeProvenance } from "./schema.js";
import {queueManualKnowledgeReview} from "../smart-engine/services/action-tasks.js";
import {discoveryEligibility} from "./discovery-eligibility.js";
import {DISCOVERY_RECORDING_KEY,archiveDiscoveryObservation,withDiscoveryRecording} from "./discovery-observation.js";
import {DISCOVERY_BATCH_MAX} from "../../shared/knowledge-discovery.js";

export const AKE_CLASSIFICATIONS: Record<string, string> = {
  critique: "Critique",
  important: "Important",
  opportunite: "Opportunité",
  information: "Information",
};

export const AKE_DECISIONS: Record<string, string> = {
  attente: "En attente de décision",
  oui: "Oui — intégrer",
  non: "Non",
  plus_tard: "Plus tard",
  analyser: "Analyser davantage",
};

export interface RecordDiscoveryInput {
  title: string;
  domain: string;
  detail?: string;
  interest?: string;
  relatedService?: string;
  countryCode?: string | null;
  sourceCode?: string;
  sourceRef?: string;
  classification?: string;
  evidence?: Record<string, unknown>;
  nodeId?: number;
}

/**
 * Enregistre une découverte. La signature empêche qu'une même observation
 * revienne polluer la file de décision à chaque analyse.
 */
export async function recordDiscovery(input: RecordDiscoveryInput) {
  const signature = [
    input.domain,
    input.title.trim().toLowerCase(),
    input.countryCode ?? "*",
  ]
    .join("|")
    .slice(0, 400);

  const [existing] = await db
    .select({ id: akeDiscoveries.id, decision: akeDiscoveries.decision,sourceCode:akeDiscoveries.sourceCode })
    .from(akeDiscoveries)
    .where(eq(akeDiscoveries.signature, signature))
    .limit(1);

  if (existing) {
    // Une découverte déjà tranchée n'est pas ressuscitée ; une découverte en
    // attente est simplement mise à jour avec les derniers éléments constatés.
    if (["attente","analyser","plus_tard"].includes(existing.decision) && existing.sourceCode===(input.sourceCode??null)) {
      const now=new Date();
      await db
        .update(akeDiscoveries)
        .set({
          detail: input.detail ?? undefined,
          interest: input.interest ?? undefined,
          evidence: input.evidence===undefined
            ? sql`jsonb_set(${akeDiscoveries.evidence}, ARRAY[${DISCOVERY_RECORDING_KEY}]::text[], to_jsonb(${now.toISOString()}::text))`
            : withDiscoveryRecording(input.evidence,now),
          sourceRef: input.sourceRef ?? undefined,
          classification: input.classification ?? undefined,
          updatedAt: now,
        })
        .where(and(eq(akeDiscoveries.id, existing.id),inArray(akeDiscoveries.decision,["attente","analyser","plus_tard"])));
    }
    return { id: existing.id, created: false };
  }

  const now=new Date();
  const [row] = await db
    .insert(akeDiscoveries)
    .values({
      title: input.title,
      domain: input.domain,
      detail: input.detail ?? null,
      interest: input.interest ?? null,
      relatedService: input.relatedService ?? null,
      countryCode: input.countryCode ?? null,
      sourceCode: input.sourceCode ?? null,
      sourceRef: input.sourceRef ?? null,
      classification: input.classification ?? "information",
      evidence: withDiscoveryRecording(input.evidence??{},now),
      createdAt:now,updatedAt:now,
      nodeId: input.nodeId ?? null,
      signature,
    })
    .returning({ id: akeDiscoveries.id });
  return { id: row.id, created: true };
}

export async function listDiscoveries(input: {
  decision?: string;
  offset?: number;
  classification?: string;
  domain?: string;
  limit?: number;
}) {
  const conds = [];
  if (input.decision==="a_traiter") conds.push(inArray(akeDiscoveries.decision,["attente","analyser","plus_tard"]));
  else if (input.decision) conds.push(eq(akeDiscoveries.decision, input.decision));
  if (input.classification) conds.push(eq(akeDiscoveries.classification, input.classification));
  if (input.domain) conds.push(eq(akeDiscoveries.domain, input.domain));

  const rows=await db
    .select()
    .from(akeDiscoveries)
    .where(conds.length > 0 ? and(...conds) : undefined)
    .orderBy(
      sql`case ${akeDiscoveries.classification}
            when 'critique' then 0 when 'important' then 1
            when 'opportunite' then 2 else 3 end`,
      desc(akeDiscoveries.updatedAt),desc(akeDiscoveries.id),
    )
    .limit(input.limit ?? 60).offset(input.offset??0);
  const codes=[...new Set(rows.flatMap(r=>r.sourceCode?[r.sourceCode]:[]))];
  const nodeIds=[...new Set(rows.flatMap(r=>r.nodeId!==null?[r.nodeId]:[]))];
  const sources=codes.length?await db.select().from(akeSources).where(inArray(akeSources.code,codes)):[];
  const provenances=nodeIds.length?await db.select().from(akeProvenance).where(inArray(akeProvenance.nodeId,nodeIds)):[];
  return rows.map(row=>{
    const {proof,...observation}=archiveDiscoveryObservation(row);
    return {...row,evidence:proof,observation,integration:discoveryEligibility(row,sources.find(s=>s.code===row.sourceCode),provenances.filter(p=>p.nodeId===row.nodeId))};
  });
}

/**
 * Décision du PDG. « Oui » ne se contente pas de changer un mot : il crée une
 * tâche d'action et la valide, donc la suite est visible dans le Centre
 * d'Actions avec son résultat ou son échec.
 */
type DecisionInput={id:number;decision:"oui"|"non"|"plus_tard"|"analyser";note?:string;actorId:number};
type DecisionResult={id:number;ok:true;actionTaskId:number|null;statutAction:string|null;alreadyDecided?:boolean}|{id:number;ok:false;raison:string};
type Transaction=Parameters<Parameters<typeof db.transaction>[0]>[0];
async function decideLocked(tx:Transaction,input:DecisionInput):Promise<DecisionResult>{
  const [row]=await tx.select().from(akeDiscoveries).where(eq(akeDiscoveries.id,input.id)).for("update");
  if(!row)return {id:input.id,ok:false,raison:"Découverte introuvable."};
  if(row.decision==="oui"&&input.decision==="oui"&&row.actionTaskId!==null)return {id:row.id,ok:true,actionTaskId:row.actionTaskId,statutAction:null,alreadyDecided:true};
  if(!["attente","analyser","plus_tard"].includes(row.decision)||row.actionTaskId!==null)return {id:row.id,ok:false,raison:"Décision déjà tranchée ou tâche existante."};
  let actionTaskId:number|null=null,statutAction:string|null=null;
  if(input.decision==="oui"){
    const [source]=row.sourceCode?await tx.select().from(akeSources).where(eq(akeSources.code,row.sourceCode)).for("share"):[];
    const provenance=row.nodeId!==null?await tx.select().from(akeProvenance).where(eq(akeProvenance.nodeId,row.nodeId)).for("share"):[];
    const eligibility=discoveryEligibility(row,source,provenance);
    if(!eligibility.eligible)return {id:row.id,ok:false,raison:eligibility.reason??"Source non admissible."};
    const observation=archiveDiscoveryObservation(row);
    const task=await queueManualKnowledgeReview(tx,{
      source:"connaissance",sourceId:row.id,actionType:`manuel:integration_connaissance_${row.domain}`.slice(0,48),
      title:`Intégrer : ${row.title}`.slice(0,240),description:row.interest??row.detail??undefined,
      params:{domaine:row.domain,service:row.relatedService,source:row.sourceCode,reference:row.sourceRef,
        preuve:observation.proof,autorisation:source.authorization,referenceAutorisation:source.authorizationRef,
        pays:row.countryCode,premierEnregistrementLe:observation.premierEnregistrementLe,
        dernierConstatEnregistreLe:observation.dernierConstatEnregistreLe,miseAJourRegistreAvantDecisionLe:observation.miseAJourRegistreLe,nodeId:row.nodeId,
        provenance:provenance.filter(p=>p.sourceCode===row.sourceCode).map(p=>({id:p.id,license:p.license,licenseRef:p.licenseRef,sourceRef:p.sourceRef,observedAt:p.observedAt.toISOString()}))},
      riskLevel:2,countryCode:row.countryCode,requestedBy:input.actorId,
    });
    actionTaskId=task.id;statutAction=task.status;
  }
  const now=new Date();
  await tx.update(akeDiscoveries).set({decision:input.decision,decisionNote:input.note??null,decidedBy:input.actorId,decidedAt:now,actionTaskId,updatedAt:now})
    .where(eq(akeDiscoveries.id,row.id));
  return {id:row.id,ok:true,actionTaskId,statutAction};
}
export async function decideDiscovery(input:DecisionInput){
  return db.transaction(tx=>decideLocked(tx,input));
}
/** Explicit bounded selection, each decision atomic with its own manual task.
 * Unexpected failure in one item does not erase the other confirmed decisions. */
export async function decideDiscoveryBatch(ids:readonly number[],actorId:number){
  if(!ids.length||ids.length>DISCOVERY_BATCH_MAX||ids.some(id=>!Number.isSafeInteger(id)||id<1||id>2147483647))throw Error("Sélection invalide.");
  const results:DecisionResult[]=[];
  for(const id of [...new Set(ids)].sort((a,b)=>a-b)){
    try{results.push(await decideDiscovery({id,decision:"oui",actorId}));}
    catch{results.push({id,ok:false,raison:"Résultat serveur non confirmé ; vérifier la décision avant de réessayer."});}
  }
  return {results,requested:results.length};
}

/** Compteurs de la file de décision, par classification et par décision. */
export async function discoveryStats() {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      attente: sql<number>`count(*) filter (where ${akeDiscoveries.decision} = 'attente')::int`,
      analyser: sql<number>`count(*) filter (where ${akeDiscoveries.decision} = 'analyser')::int`,
      plusTard: sql<number>`count(*) filter (where ${akeDiscoveries.decision} = 'plus_tard')::int`,
      integrees: sql<number>`count(*) filter (where ${akeDiscoveries.decision} = 'oui')::int`,
      refusees: sql<number>`count(*) filter (where ${akeDiscoveries.decision} = 'non')::int`,
      critiques: sql<number>`count(*) filter (where ${akeDiscoveries.classification} = 'critique' and ${akeDiscoveries.decision} = 'attente')::int`,
      importantes: sql<number>`count(*) filter (where ${akeDiscoveries.classification} = 'important' and ${akeDiscoveries.decision} = 'attente')::int`,
      opportunites: sql<number>`count(*) filter (where ${akeDiscoveries.classification} = 'opportunite' and ${akeDiscoveries.decision} = 'attente')::int`,
    })
    .from(akeDiscoveries);
  return {
    total: row?.total ?? 0,
    attente: row?.attente ?? 0,
    analyser: row?.analyser ?? 0,
    plusTard: row?.plusTard ?? 0,
    integrees: row?.integrees ?? 0,
    refusees: row?.refusees ?? 0,
    critiques: row?.critiques ?? 0,
    importantes: row?.importantes ?? 0,
    opportunites: row?.opportunites ?? 0,
  };
}

/** Découvertes rattachées à des nœuds donnés (pour l'écran de mémoire). */
export async function discoveriesForNodes(nodeIds: number[]) {
  if (nodeIds.length === 0) return [];
  return db
    .select()
    .from(akeDiscoveries)
    .where(inArray(akeDiscoveries.nodeId, nodeIds))
    .limit(100);
}
