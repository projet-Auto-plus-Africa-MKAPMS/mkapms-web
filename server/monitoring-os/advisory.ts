/** Existing Monitoring OS advisory extension; reads only the named aggregate columns. */
import { and, eq, gte, lt, or, inArray, isNull, sql, desc } from "drizzle-orm";
import { db } from "../db.js";
import { identityLoginAttempts } from "../identity-os/schema.js";
import { engineEvents,engineRegistry } from "../engine-registry/schema.js";
import { ebDeliveries } from "../event-bus/schema.js";
import { DISPATCH_WINDOW_MS } from "../event-bus/queue-diagnostics.js";
import { smartAlerts } from "../smart-engine/schema.js";
import { users } from "../schema.js";
import { docDocuments } from "../document-os/index.js";
import { orderItems,orderStatusHistory } from "../order-engine/schema.js";
import { paymentRoutingDecisions } from "../payment-orchestrator/schema.js";
import { notifDispatchLog,notifyDirectionAdvisoryInApp } from "../notification-os/index.js";
import { advisorySignal,advisoryReadFailure,mayRaiseAdvisory,ADVISORY_LIMITS,ADVISORY_SCAN_INTERVAL_MS,type AdvisorySignalCode,type AdvisoryMeasurement } from "./advisory-rules.js";
const CATEGORY="supervision_consultative";
const SOURCE="monitoring_advisory";
export async function advisoryOverview(now=new Date()){
 const since=new Date(now.getTime()-30*60_000),recent=new Date(now.getTime()-7*24*60*60_000), stale=new Date(now.getTime()-2*60*60_000),pending=new Date(now.getTime()-15*60_000);
 const dispatchCutoff=new Date(now.getTime()-DISPATCH_WINDOW_MS);
 const currentPending=and(eq(engineEvents.status,"pending"),gte(engineEvents.createdAt,dispatchCutoff),lt(engineEvents.createdAt,pending))!;
 const historicalPending=and(eq(engineEvents.status,"pending"),lt(engineEvents.createdAt,dispatchCutoff))!;
 const historicalFailed=and(eq(engineEvents.status,"failed"),lt(engineEvents.createdAt,dispatchCutoff))!;
 const fail=sql`${identityLoginAttempts.success} = false`,deliveryFail=sql`${ebDeliveries.statut} = 'echec'`;
 const docBad=sql`(${docDocuments.status}='emis' and ${docDocuments.issuedAt} is null) or (${docDocuments.status}='signe' and ${docDocuments.signedAt} is null) or (${docDocuments.status}='annule' and ${docDocuments.cancelledAt} is null)`;
 const orderBad=sql`${orderItems.status} is distinct from (select ${orderStatusHistory.status} from ${orderStatusHistory} where ${orderStatusHistory.orderItemId}=${orderItems.id} order by ${orderStatusHistory.id} desc limit 1)`;
 const routeBad=isNull(paymentRoutingDecisions.providerCode), notifBad=eq(notifDispatchLog.status,"failed");
 const healthBad=sql`${engineRegistry.health} in ('down','degraded')`;
 const heartbeatBad=or(lt(engineRegistry.lastHeartbeat,stale),and(isNull(engineRegistry.lastHeartbeat),lt(engineRegistry.createdAt,stale)))!;
 const read=async(code:AdvisorySignalCode,query:(tx:Pick<typeof db,"select">)=>PromiseLike<AdvisoryMeasurement[]>)=>{
  try {const [row]=await db.transaction(async tx=>{await tx.execute(sql`set local statement_timeout = '4s'`);return await query(tx);},{accessMode:"read only"});return advisorySignal(code,row??null);}catch(error){return advisorySignal(code,null,advisoryReadFailure(error));}
 };
 // Never select payload/error/reason/metadata, IP, email, user/identity IDs or records.
 const tasks=[
  ()=>read("auth_failures",tx=>tx.select({count:sql<number>`count(*) filter(where ${fail})::int`,total:sql<number>`count(*)::int`,lastEvidenceId:sql<string|null>`max(${identityLoginAttempts.id}) filter(where ${fail})::text`,lastEvidenceAt:sql<Date|null>`max(${identityLoginAttempts.createdAt}) filter(where ${fail})`}).from(identityLoginAttempts).where(gte(identityLoginAttempts.createdAt,since))),
  ()=>read("event_delivery_failures",tx=>tx.select({count:sql<number>`count(*) filter(where ${deliveryFail})::int`,total:sql<number>`count(*)::int`,lastEvidenceId:sql<string|null>`max(${ebDeliveries.id}) filter(where ${deliveryFail})::text`,lastEvidenceAt:sql<Date|null>`max(${ebDeliveries.createdAt}) filter(where ${deliveryFail})`}).from(ebDeliveries).where(gte(ebDeliveries.createdAt,since))),
  ()=>read("event_pending",tx=>tx.select({count:sql<number>`count(*) filter(where ${currentPending})::int`,total:sql<null>`null`,lastEvidenceId:sql<string|null>`max(${engineEvents.id}) filter(where ${currentPending})::text`,lastEvidenceAt:sql<Date|null>`max(${engineEvents.createdAt}) filter(where ${currentPending})`,historicalPending:sql<number>`count(*) filter(where ${historicalPending})::int`,historicalFailed:sql<number>`count(*) filter(where ${historicalFailed})::int`}).from(engineEvents).where(inArray(engineEvents.status,["pending","failed"]))),
  ()=>read("engine_health",tx=>tx.select({count:sql<number>`count(*) filter(where ${healthBad})::int`,total:sql<number>`count(*) filter(where ${engineRegistry.health} in ('ok','down','degraded'))::int`,lastEvidenceId:sql<string|null>`max(${engineRegistry.id}) filter(where ${healthBad})::text`,lastEvidenceAt:sql<Date|null>`max(${engineRegistry.lastHeartbeat}) filter(where ${healthBad})`}).from(engineRegistry).where(eq(engineRegistry.state,"active"))),
  ()=>read("document_state",tx=>tx.select({count:sql<number>`count(*) filter(where ${docBad})::int`,total:sql<number>`count(*)::int`,lastEvidenceId:sql<string|null>`max(${docDocuments.id}) filter(where ${docBad})::text`,lastEvidenceAt:sql<Date|null>`max(${docDocuments.createdAt}) filter(where ${docBad})`}).from(docDocuments).where(gte(docDocuments.createdAt,recent))),
  ()=>read("order_history",tx=>tx.select({count:sql<number>`count(*) filter(where ${orderBad})::int`,total:sql<number>`count(*)::int`,lastEvidenceId:sql<string|null>`max(${orderItems.id}) filter(where ${orderBad})::text`,lastEvidenceAt:sql<Date|null>`max(${orderItems.updatedAt}) filter(where ${orderBad})`}).from(orderItems).where(and(lt(orderItems.updatedAt,pending),gte(orderItems.updatedAt,recent)))),
  ()=>read("payment_routing",tx=>tx.select({count:sql<number>`count(*) filter(where ${routeBad})::int`,total:sql<number>`count(*)::int`,lastEvidenceId:sql<string|null>`max(${paymentRoutingDecisions.id}) filter(where ${routeBad})::text`,lastEvidenceAt:sql<Date|null>`max(${paymentRoutingDecisions.createdAt}) filter(where ${routeBad})`}).from(paymentRoutingDecisions).where(gte(paymentRoutingDecisions.createdAt,since))),
  ()=>read("notification_failures",tx=>tx.select({count:sql<number>`count(*) filter(where ${notifBad})::int`,total:sql<number>`count(*)::int`,lastEvidenceId:sql<string|null>`max(${notifDispatchLog.id}) filter(where ${notifBad})::text`,lastEvidenceAt:sql<Date|null>`max(${notifDispatchLog.createdAt}) filter(where ${notifBad})`}).from(notifDispatchLog).where(gte(notifDispatchLog.createdAt,since))),
  ()=>read("engine_heartbeat",tx=>tx.select({count:sql<number>`count(*) filter(where ${heartbeatBad})::int`,total:sql<number>`count(*)::int`,lastEvidenceId:sql<string|null>`max(${engineRegistry.id}) filter(where ${heartbeatBad})::text`,lastEvidenceAt:sql<Date|null>`max(coalesce(${engineRegistry.lastHeartbeat},${engineRegistry.createdAt})) filter(where ${heartbeatBad})`}).from(engineRegistry).where(eq(engineRegistry.state,"active"))),
 ];
 const signals=[];
 for(let i=0;i<tasks.length;i+=3)signals.push(...await Promise.all(tasks.slice(i,i+3).map(task=>task())));
 return {checkedAt:now.toISOString(),intervalMinutes:ADVISORY_SCAN_INTERVAL_MS/60_000,signals,limits:ADVISORY_LIMITS,observed:signals.filter(s=>s.observed).length,readable:signals.filter(s=>s.readState!=="unavailable").length,total:signals.length};
}
/** Only alerts + canonical in-app notifications can be written. One transaction
 * and lock across replicas avoids duplicate alerts and half-delivered notices. */
export async function runAdvisoryMonitoring(now=new Date()){
 const overview=await advisoryOverview(now);
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${SOURCE}))`);
  let created=0,notified=0;
  const recipients=await tx.select({id:users.id}).from(users).where(and(eq(users.role,"super_admin"),eq(users.status,"active")));
  for(const signal of overview.signals){
   if(!signal.observed||signal.level==="normal"||signal.level==="unknown")continue;
   const signature=`advisory:${signal.code}`;
   const [last]=await tx.select({status:smartAlerts.status,createdAt:smartAlerts.createdAt,resolvedAt:smartAlerts.resolvedAt,metadata:smartAlerts.metadata}).from(smartAlerts).where(and(eq(smartAlerts.category,CATEGORY),sql`${smartAlerts.metadata}->>'signature' = ${signature}`)).orderBy(desc(smartAlerts.id)).limit(1);
   if(!mayRaiseAdvisory(signal,last,now))continue;
   await tx.insert(smartAlerts).values({category:CATEGORY,title:signal.label,description:`${signal.reason} Source : ${signal.source} ; relevé #${signal.lastEvidenceId}${signal.lastEvidenceAt?` (${signal.lastEvidenceAt})`:""}. Constat consultatif pour la Direction.`,severity:signal.level,status:"open",targetType:"supervision",metadata:{source:SOURCE,signature,evidenceId:signal.lastEvidenceId,evidenceAt:signal.lastEvidenceAt,sourceTable:signal.source,count:signal.count,total:signal.total,advisoryOnly:true},createdAt:now});
   created++;
  }
  if(created>0)notified=await notifyDirectionAdvisoryInApp(tx,{now,alertCount:created});
  return {created,notified,directionRecipients:recipients.length};
 });
 return {...overview,...result};
}

