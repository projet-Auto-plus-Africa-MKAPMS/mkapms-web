/**
 * Automotive Knowledge Engine — écriture et lecture du graphe (points 60, 63, 83).
 *
 * Toute écriture passe par `upsertNode` / `linkNodes`, jamais par un insert
 * direct : c'est ce qui garantit qu'un même fait appris par deux moteurs
 * différents devienne **une seule** connaissance, avec ses provenances
 * accumulées, au lieu de deux vérités concurrentes.
 */
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "../db.js";
import { akeEdges, akeNodes, akeProvenance, akeSources } from "./schema.js";
import {hasEstablishedLicense as knownLicense,independentProofCount,canCorroborateGlobalMakeName} from "./graph-observations.js";

/** Domaines couverts par le point 60. */
export const AKE_DOMAINS: Record<string, string> = {
  vehicule: "Véhicules",
  constructeur: "Constructeurs",
  modele: "Modèles",
  moteur: "Moteurs",
  motorisation: "Motorisations",
  mecanique: "Mécanique",
  diagnostic: "Diagnostic",
  electronique: "Électronique automobile",
  calculateur: "Calculateurs",
  piece: "Pièces",
  compatibilite: "Compatibilités",
  entretien: "Entretien",
  reparation: "Réparation",
  carrosserie: "Carrosserie",
  pneumatique: "Pneumatiques",
  batterie: "Batteries",
  electrique: "Électrique",
  hybride: "Hybride",
  thermique: "Thermique",
  recharge: "Recharge",
  adas: "ADAS",
  telematique: "Télématique",
  logiciel: "Logiciels automobiles",
  mobilite: "Mobilité",
  reglementation: "Réglementation",
  norme: "Normes",
  securite: "Sécurité",
  technologie: "Technologies émergentes",
};

/** Classes de propriété des données (point 82). */
export const AKE_DATA_CLASSES: Record<string, string> = {
  publique: "Connaissance publique",
  licence: "Documentation sous licence",
  mkapms: "Propriété MKA.P-MS",
  fournisseur: "Données fournisseur",
  confidentielle: "Donnée confidentielle",
};

/** Licences reconnues (point 83). `inconnue` interdit toute publication. */
export const AKE_LICENSES: Record<string, string> = {
  publique: "Donnée publique",
  licence: "Sous licence",
  propriete_mkapms: "Propriété MKA.P-MS",
  fournisseur: "Fournie par un fournisseur",
  inconnue: "Licence inconnue — publication interdite",
};

function norm(v: string): string {
  return v.trim().toLowerCase().replace(/\s+/g, " ");
}

export function signatureOf(domain: string, kind: string, label: string): string {
  return `${norm(domain)}|${norm(kind)}|${norm(label)}`.slice(0, 400);
}

export interface ProvenanceInput {
  sourceCode: string;
  sourceRef?: string;
  license?: string;
  licenseRef?: string;
  countryCode?: string | null;
  reliability?: number;
  learnedByEngine?: string;
}

export interface UpsertNodeInput {
  domain: string;
  kind: string;
  label: string;
  summary?: string;
  attributes?: Record<string, unknown>;
  countryCode?: string | null;
  dataClass?: string;
  learnedByEngine?: string;
  provenance?: ProvenanceInput;
}

/**
 * Vérifie qu'une source autorise réellement l'absorption. Une source absente du
 * registre, interdite ou encore à vérifier bloque toute écriture explicitement
 * sourcée ; les propositions internes sans source du Lab restent séparées.
 */
function sourceAuthorization(code:string,row:{authorization:string;status:string}|undefined):{ok:boolean;reason:string}{
 if(!row)return {ok:false,reason:`Source « ${code} » absente du registre.`};
 if(!["publique","api_officielle","licence","propriete_mkapms"].includes(row.authorization))
   return {ok:false,reason:`Autorisation de la source « ${code} » non établie : absorption refusée.`};
 if(["suspendu","interdit"].includes(row.status))return {ok:false,reason:`Source « ${code} » suspendue ou interdite.`};
 return {ok:true,reason:""};
}
async function sourceAllows(code:string):Promise<{ok:boolean;reason:string}>{
 const [row]=await db.select({authorization:akeSources.authorization,status:akeSources.status}).from(akeSources).where(eq(akeSources.code,code)).limit(1);
 return sourceAuthorization(code,row);
}

/**
 * Crée ou enrichit un nœud. Un fait déjà connu n'est pas dupliqué : son compteur
 * d'observations augmente, et il passe `confirme` à partir de trois constats
 * indépendants — un fait vu une seule fois reste une proposition.
 */
export async function upsertNode(input:UpsertNodeInput):Promise<{id:number;created:boolean;provenanceRefusee:string|null}>{
 const signature=signatureOf(input.domain,input.kind,input.label);
 return db.transaction(async tx=>{
   // Check source under lock before any node/provenance write. An explicit
   // unlicensed/unauthorized input cannot enrich a known or a new node.
   const p=input.provenance;
   if(p){
     const [source]=await tx.select().from(akeSources).where(eq(akeSources.code,p.sourceCode)).for("share");
     const check=sourceAuthorization(p.sourceCode,source);
     if(!check.ok)throw Error(check.reason);
     if(p.countryCode&&input.countryCode&&p.countryCode!==input.countryCode)
       throw Error("Le pays de la preuve ne correspond pas au pays déclaré du nœud.");
     if(source.countryCode!==null&&source.countryCode!==(p.countryCode??input.countryCode??null))
       throw Error("Source non autorisée pour le pays de la connaissance.");
   }
   const now=new Date();
   const [inserted]=await tx.insert(akeNodes).values({
     domain:input.domain,kind:input.kind,label:input.label,signature,summary:input.summary??null,attributes:input.attributes??{},
     countryCode:input.countryCode??p?.countryCode??null,dataClass:input.dataClass??"publique",learnedByEngine:input.learnedByEngine??null,
   }).onConflictDoNothing({target:akeNodes.signature}).returning();
   const [node]=inserted?[inserted]:await tx.select().from(akeNodes).where(eq(akeNodes.signature,signature)).for("update");
   if(!node)throw Error("Connaissance indisponible.");
   // Keep the already-approved Lab no-provenance workflow as a proposal,
   // but never increment or overwrite a known fact from an unsourced replay.
   if(!p)return {id:node.id,created:!!inserted,provenanceRefusee:null};
   const earlier=await tx.select().from(akeProvenance).where(eq(akeProvenance.nodeId,node.id));
   const country=p.countryCode??input.countryCode??null,license=p.license??"inconnue";
   const known=knownLicense(license,p.licenseRef)&&!!p.sourceRef?.trim();
   const exact=earlier.find(e=>e.sourceCode===p.sourceCode&&e.sourceRef===(p.sourceRef??null)&&e.countryCode===country&&e.license===license&&e.licenseRef===(p.licenseRef??null));
   if(!exact){
     await tx.insert(akeProvenance).values({nodeId:node.id,sourceCode:p.sourceCode,sourceRef:p.sourceRef??null,license,
        licenseRef:p.licenseRef??null,countryCode:country,reliability:p.reliability??null,learnedByEngine:p.learnedByEngine??input.learnedByEngine??null,lastCheckedAt:known?now:null});
   }else if(known){
     await tx.update(akeProvenance).set({lastCheckedAt:now}).where(eq(akeProvenance.id,exact.id));
   }
   // Source may corroborate different references; it contributes only ONE
   // independent observation, with an established licence, to confirmation.
   const eligible=await tx.select({sourceCode:akeProvenance.sourceCode,sourceRef:akeProvenance.sourceRef,license:akeProvenance.license,licenseRef:akeProvenance.licenseRef,
      provenanceCountry:akeProvenance.countryCode,authorization:akeSources.authorization,sourceStatus:akeSources.status,sourceCountry:akeSources.countryCode})
      .from(akeProvenance).innerJoin(akeSources,eq(akeSources.code,akeProvenance.sourceCode)).where(eq(akeProvenance.nodeId,node.id));
   const independent=independentProofCount(eligible,node.countryCode);
   const firstKnownForSource=known&&!earlier.some(e=>e.sourceCode===p.sourceCode&&knownLicense(e.license,e.licenseRef)&&!!e.sourceRef?.trim()&&e.countryCode===node.countryCode);
   const mayEnrich=known&&(country===node.countryCode);
   // Historical counters and statuses are not silently rewritten/downgraded.
   // A historic inflated observations count can never independently promote a node.
   const observations=node.observations+(!inserted&&firstKnownForSource&&mayEnrich?1:0);
   const status=node.status==="propose"&&firstKnownForSource&&mayEnrich&&independent>=3?"confirme":node.status;
   await tx.update(akeNodes).set({
     observations,status,summary:mayEnrich?input.summary:undefined,attributes:mayEnrich?input.attributes:undefined,
     lastVerifiedAt:mayEnrich?now:undefined,updatedAt:now,
   }).where(eq(akeNodes.id,node.id));
   return {id:node.id,created:!!inserted,provenanceRefusee:null};
 });
}

export interface NoeudEnMasse {
  domain: string;
  kind: string;
  label: string;
  summary?: string;
  attributes?: Record<string, unknown>;
  /** Référence de la source pour CE nœud (ex. identifiant chez le fournisseur). */
  sourceRef?: string;
}

/**
 * Écriture en masse (référentiels, synchronisations de sources). Même règle que `upsertNode`, appliquée par paquets :
 *  - un nœud nouveau est créé « propose » avec sa provenance ;
 *  - un nœud déjà connu reçoit UNE observation de plus seulement si cette source ne l'avait pas encore constaté
 *    (rejouer la même synchronisation ne fabrique donc jamais de fausse confirmation) ;
 *  - une source absente, interdite ou à vérifier bloque tout : rien n'est écrit.
 * Renvoie l'identifiant de chaque nœud, par signature.
 */
export async function upsertNodesEnMasse(
  noeuds: NoeudEnMasse[],
  provenance: Omit<ProvenanceInput, "sourceRef">,
  learnedByEngine: string,
): Promise<{ crees: number; confirmes: number; inchanges: number; refusee: string | null; ids: Map<string, number> }> {
  const ids = new Map<string, number>();
  const check = await sourceAllows(provenance.sourceCode);
  if (!check.ok) return { crees: 0, confirmes: 0, inchanges: 0, refusee: check.reason, ids };
  let crees = 0;
  let confirmes = 0;
  let inchanges = 0;
  const now = new Date();
  const vus = new Set<string>();
  const uniques = noeuds.filter((n) => {
    const sig = signatureOf(n.domain, n.kind, n.label);
    if (vus.has(sig)) return false;
    vus.add(sig);
    return true;
  });

  for (let i = 0; i < uniques.length; i += 400) {
    const paquet = uniques.slice(i, i + 400).map((n) => ({ n, signature: signatureOf(n.domain, n.kind, n.label) }));
    const existants = await db
      .select({ id: akeNodes.id, signature: akeNodes.signature, observations: akeNodes.observations, status: akeNodes.status })
      .from(akeNodes)
      .where(inArray(akeNodes.signature, paquet.map((p) => p.signature)));
    const parSignature = new Map(existants.map((e) => [e.signature, e]));

    const aCreer = paquet.filter((p) => !parSignature.has(p.signature));
    const creesIci = new Set<string>();
    if (aCreer.length > 0) {
      const inseres = await db
        .insert(akeNodes)
        .values(
          aCreer.map((p) => ({
            domain: p.n.domain,
            kind: p.n.kind,
            label: p.n.label.slice(0, 240),
            signature: p.signature,
            summary: p.n.summary ?? null,
            attributes: p.n.attributes ?? {},
            countryCode: null,
            dataClass: "publique",
            learnedByEngine,
            lastVerifiedAt: !provenance.countryCode&&knownLicense(provenance.license,provenance.licenseRef)&&p.n.sourceRef?.trim()?now:null,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: akeNodes.id, signature: akeNodes.signature });
      for (const r of inseres) {
        ids.set(r.signature, r.id);
        creesIci.add(r.signature);
        crees += 1;
      }
      const sansId = aCreer.filter((p) => !creesIci.has(p.signature));
      if (sansId.length > 0) {
        const relus = await db
          .select({ id: akeNodes.id, signature: akeNodes.signature, observations: akeNodes.observations, status: akeNodes.status })
          .from(akeNodes)
          .where(inArray(akeNodes.signature, sansId.map((p) => p.signature)));
        for (const r of relus) parSignature.set(r.signature, r);
      }
      const nouveaux = aCreer.filter((p) => creesIci.has(p.signature));
      if (nouveaux.length > 0) {
        await db.insert(akeProvenance).values(
          nouveaux.map((p) => ({
            nodeId: ids.get(p.signature)!,
            sourceCode: provenance.sourceCode,
            sourceRef: p.n.sourceRef ?? null,
            license: provenance.license ?? "inconnue",
            licenseRef: provenance.licenseRef ?? null,
            countryCode: provenance.countryCode ?? null,
            reliability: provenance.reliability ?? null,
            learnedByEngine: provenance.learnedByEngine ?? learnedByEngine,
            lastCheckedAt: knownLicense(provenance.license,provenance.licenseRef)&&p.n.sourceRef?.trim()?now:null,
          })),
        );
      }
    }

    for (const p of paquet) {
      const ex = parSignature.get(p.signature);
      if (!ex) continue;
      ids.set(p.signature, ex.id);
      if (!creesIci.has(p.signature)) {
        const result=await db.transaction(async tx=>{
          const [source]=await tx.select().from(akeSources).where(eq(akeSources.code,provenance.sourceCode)).for("share");
          const check=sourceAuthorization(provenance.sourceCode,source);
          if(!check.ok)throw Error(check.reason);
          const [locked]=await tx.select().from(akeNodes).where(eq(akeNodes.id,ex.id)).for("update");
          if(!locked)throw Error("Connaissance indisponible.");
          const [deja]=await tx.select({id:akeProvenance.id}).from(akeProvenance).where(and(eq(akeProvenance.nodeId,ex.id),eq(akeProvenance.sourceCode,provenance.sourceCode))).limit(1);
          if(deja)return false;
          const verified=knownLicense(provenance.license,provenance.licenseRef)&&!!p.n.sourceRef?.trim();
          await tx.insert(akeProvenance).values({
            nodeId:ex.id,sourceCode:provenance.sourceCode,sourceRef:p.n.sourceRef??null,license:provenance.license??"inconnue",
            licenseRef:provenance.licenseRef??null,countryCode:provenance.countryCode??null,reliability:provenance.reliability??null,
            learnedByEngine:provenance.learnedByEngine??learnedByEngine,lastCheckedAt:verified?now:null,
          });
          const country=provenance.countryCode??null;
          const nameOnly=canCorroborateGlobalMakeName(locked,source,{countryCode:country,sourceRef:p.n.sourceRef,license:provenance.license});
          if(!verified||country!==locked.countryCode||(source.countryCode!==null&&source.countryCode!==country&&!nameOnly))return false;
          if(nameOnly){
            // Preserve the exact US-source provenance and count its distinct
            // name observation without certifying the global record's details.
            await tx.update(akeNodes).set({observations:locked.observations+1,updatedAt:now}).where(eq(akeNodes.id,ex.id));
            return true;
          }
          const proofs=await tx.select({sourceCode:akeProvenance.sourceCode,sourceRef:akeProvenance.sourceRef,license:akeProvenance.license,licenseRef:akeProvenance.licenseRef,
            provenanceCountry:akeProvenance.countryCode,authorization:akeSources.authorization,sourceStatus:akeSources.status,sourceCountry:akeSources.countryCode})
            .from(akeProvenance).innerJoin(akeSources,eq(akeSources.code,akeProvenance.sourceCode)).where(eq(akeProvenance.nodeId,ex.id));
          const independent=independentProofCount(proofs,locked.countryCode);
          await tx.update(akeNodes).set({observations:locked.observations+1,status:locked.status==="propose"&&independent>=3?"confirme":locked.status,lastVerifiedAt:now,updatedAt:now}).where(eq(akeNodes.id,ex.id));
          return true;
        });
        if(result)confirmes+=1;else inchanges+=1;
      }
    }
  }
  return { crees, confirmes, inchanges, refusee: null, ids };
}

/** Relie des nœuds par paquets (liens déjà présents ignorés). */
export async function lierEnMasse(liens: { fromNodeId: number; toNodeId: number; relation: string; origin?: string }[]): Promise<number> {
  let crees = 0;
  for (let i = 0; i < liens.length; i += 500) {
    const paquet = liens
      .slice(i, i + 500)
      .filter((l) => l.fromNodeId !== l.toNodeId)
      .map((l) => ({
        fromNodeId: l.fromNodeId,
        toNodeId: l.toNodeId,
        relation: l.relation,
        signature: `${l.fromNodeId}|${norm(l.relation)}|${l.toNodeId}`.slice(0, 400),
        origin: l.origin ?? "manuel",
        attributes: {},
      }));
    if (paquet.length === 0) continue;
    const res = await db.insert(akeEdges).values(paquet).onConflictDoNothing().returning({ id: akeEdges.id });
    crees += res.length;
  }
  return crees;
}

export interface LinkInput {
  fromNodeId: number;
  toNodeId: number;
  relation: string;
  origin?: string;
  confidence?: number;
  attributes?: Record<string, unknown>;
}

/** Relie deux nœuds. Un lien déjà présent n'est pas dupliqué. */
export async function linkNodes(input: LinkInput): Promise<{ created: boolean }> {
  if (input.fromNodeId === input.toNodeId) return { created: false };
  const signature = `${input.fromNodeId}|${norm(input.relation)}|${input.toNodeId}`.slice(0, 400);
  const res = await db
    .insert(akeEdges)
    .values({
      fromNodeId: input.fromNodeId,
      toNodeId: input.toNodeId,
      relation: input.relation,
      signature,
      origin: input.origin ?? "manuel",
      confidence: input.confidence ?? null,
      attributes: input.attributes ?? {},
    })
    .onConflictDoNothing()
    .returning({ id: akeEdges.id });
  return { created: res.length > 0 };
}

export interface NodeNeighbour {
  relation: string;
  direction: "sortant" | "entrant";
  origin: string;
  node: {
    id: number;
    domain: string;
    kind: string;
    label: string;
    status: string;
    countryCode: string | null;
    dataClass: string;
  };
}

/**
 * Mémoire reliée d'un nœud : ce qu'on sait, d'où ça vient, et à quoi c'est
 * rattaché. Rien n'est déduit ici : seuls les liens réellement enregistrés
 * apparaissent.
 */
export async function nodeMemory(nodeId: number) {
  const [node] = await db.select().from(akeNodes).where(eq(akeNodes.id, nodeId)).limit(1);
  if (!node) return null;

  const edges = await db
    .select()
    .from(akeEdges)
    .where(or(eq(akeEdges.fromNodeId, nodeId), eq(akeEdges.toNodeId, nodeId)))
    .limit(500);

  const otherIds = [
    ...new Set(edges.map((e) => (e.fromNodeId === nodeId ? e.toNodeId : e.fromNodeId))),
  ];
  const others = otherIds.length
    ? await db
        .select({
          id: akeNodes.id,
          domain: akeNodes.domain,
          kind: akeNodes.kind,
          label: akeNodes.label,
          status: akeNodes.status,
          countryCode: akeNodes.countryCode,
          dataClass: akeNodes.dataClass,
        })
        .from(akeNodes)
        .where(inArray(akeNodes.id, otherIds))
    : [];
  const byId = new Map(others.map((o) => [o.id, o]));

  const neighbours: NodeNeighbour[] = [];
  for (const e of edges) {
    const otherId = e.fromNodeId === nodeId ? e.toNodeId : e.fromNodeId;
    const other = byId.get(otherId);
    if (!other) continue;
    neighbours.push({
      relation: e.relation,
      direction: e.fromNodeId === nodeId ? "sortant" : "entrant",
      origin: e.origin,
      node: other,
    });
  }

  const provenance = await db
    .select()
    .from(akeProvenance)
    .where(eq(akeProvenance.nodeId, nodeId))
    .orderBy(desc(akeProvenance.observedAt))
    .limit(50);

  const codes=[...new Set(provenance.map(p=>p.sourceCode))];
  const registered=codes.length?await db.select().from(akeSources).where(inArray(akeSources.code,codes)):[];
  const provenanceReutilisable=["publique","mkapms"].includes(node.dataClass)&&provenance.some(p=>
    !!p.sourceRef?.trim()&&["publique","propriete_mkapms"].includes(p.license)&&p.countryCode===node.countryCode&&
    sourceAuthorization(p.sourceCode,registered.find(s=>s.code===p.sourceCode)).ok);
  return {node,neighbours,provenance,provenanceReutilisable,publiable:false};
}

export interface SearchNodesInput {
  query?: string;
  domain?: string;
  countryCode?: string;
  status?: string;
  limit?: number;
}

export async function searchNodes(input: SearchNodesInput) {
  const conds = [];
  if (input.query && input.query.trim().length > 0) {
    conds.push(sql`${akeNodes.label} ILIKE ${`%${input.query.trim()}%`}`);
  }
  if (input.domain) conds.push(eq(akeNodes.domain, input.domain));
  if (input.countryCode) conds.push(eq(akeNodes.countryCode, input.countryCode));
  if (input.status) conds.push(eq(akeNodes.status, input.status));

  const rows = await db
    .select({
      id: akeNodes.id,
      domain: akeNodes.domain,
      kind: akeNodes.kind,
      label: akeNodes.label,
      summary: akeNodes.summary,
      countryCode: akeNodes.countryCode,
      dataClass: akeNodes.dataClass,
      status: akeNodes.status,
      observations: akeNodes.observations,
      learnedByEngine: akeNodes.learnedByEngine,
      lastVerifiedAt: akeNodes.lastVerifiedAt,
      updatedAt: akeNodes.updatedAt,
    })
    .from(akeNodes)
    .where(conds.length > 0 ? and(...conds) : undefined)
    .orderBy(desc(akeNodes.observations), desc(akeNodes.updatedAt))
    .limit(input.limit ?? 60);
  return rows;
}

/** Compteurs réels du moteur — aucun chiffre estimé. */
export async function knowledgeStats() {
  const [nodes] = await db
    .select({
      total: sql<number>`count(*)::int`,
      confirmes: sql<number>`count(*) filter (where ${akeNodes.status} = 'confirme')::int`,
      proposes: sql<number>`count(*) filter (where ${akeNodes.status} = 'propose')::int`,
      contestes: sql<number>`count(*) filter (where ${akeNodes.status} = 'conteste')::int`,
      sansProvenance: sql<number>`count(*) filter (where ${akeNodes.lastVerifiedAt} is null)::int`,
      territoriaux: sql<number>`count(*) filter (where ${akeNodes.countryCode} is not null)::int`,
    })
    .from(akeNodes);
  const [edges] = await db.select({ total: sql<number>`count(*)::int` }).from(akeEdges);
  const [prov] = await db
    .select({
      total: sql<number>`count(*)::int`,
      licenceInconnue: sql<number>`count(*) filter (where ${akeProvenance.license} = 'inconnue')::int`,
    })
    .from(akeProvenance);

  const parDomaine = await db
    .select({
      domain: akeNodes.domain,
      total: sql<number>`count(*)::int`,
    })
    .from(akeNodes)
    .groupBy(akeNodes.domain)
    .orderBy(desc(sql`count(*)`));

  return {
    noeuds: nodes?.total ?? 0,
    confirmes: nodes?.confirmes ?? 0,
    proposes: nodes?.proposes ?? 0,
    contestes: nodes?.contestes ?? 0,
    sansProvenance: nodes?.sansProvenance ?? 0,
    territoriaux: nodes?.territoriaux ?? 0,
    liens: edges?.total ?? 0,
    provenances: prov?.total ?? 0,
    licenceInconnue: prov?.licenceInconnue ?? 0,
    parDomaine: parDomaine.map((d) => ({
      domain: d.domain,
      label: AKE_DOMAINS[d.domain] ?? d.domain,
      total: d.total,
    })),
  };
}

/** Santé du moteur pour le registre central. */
export async function knowledgeEngineHealth() {
  const stats = await knowledgeStats();
  const [sources] = await db
    .select({
      total: sql<number>`count(*)::int`,
      actives: sql<number>`count(*) filter (where ${akeSources.status} = 'actif')::int`,
      erreurs: sql<number>`count(*) filter (where ${akeSources.status} = 'erreur')::int`,
    })
    .from(akeSources);

  const anomalies: string[] = [];
  if (stats.licenceInconnue > 0) {
    anomalies.push(
      `${stats.licenceInconnue} provenance(s) sans licence identifiée : publication interdite pour ces connaissances.`,
    );
  }
  if ((sources?.erreurs ?? 0) > 0) {
    anomalies.push(`${sources?.erreurs} source(s) en erreur de synchronisation.`);
  }

  return {
    health: anomalies.length > 0 ? "degraded" : "ok",
    stats,
    sources: {
      total: sources?.total ?? 0,
      actives: sources?.actives ?? 0,
      erreurs: sources?.erreurs ?? 0,
    },
    anomalies,
  };
}
