import {and,eq,desc,sql} from 'drizzle-orm';
import {db} from '../db.js';
import {logisticsShipments,logisticsLegs,logisticsTrackingEvents} from '../logistics-engine/schema.js';
import {creerExpedition,mettreAJourStatutLeg,obtenirSuiviExpedition} from '../logistics-engine/service.js';
import {findCarrier,CARRIER_CATALOG,TRACKING_PROGRESSION,type TrackingStatus} from '../logistics-engine/contract.js';
import {orderItems} from './schema.js';
const publicLabels:Record<TrackingStatus,string>={CREATED:'Dossier transport enregistré',BOOKED:'Transport confirmé',PICKUP_SCHEDULED:'Enlèvement planifié',PICKED_UP:'Enlevé par le transporteur',IN_TRANSIT:'En transit',AT_HUB:'Arrivé au centre de transport',AT_PORT:'Arrivé au port',CUSTOMS_EXPORT:'En cours de formalités export',HANDED_OVER:'Transmis au transporteur suivant',ON_VESSEL:'Embarqué',ARRIVED_PORT:'Arrivé au port de destination',CUSTOMS_IMPORT:'Formalités import',LAST_MILE:'Dernière étape de transport',OUT_FOR_DELIVERY:'En cours de livraison',DELIVERED:'Livraison confirmée',FAILED:'Incident de livraison',RETURNED:'Retour enregistré',DISPUTED:'Litige enregistré'};
export const orderCarriers=CARRIER_CATALOG.filter(c=>c.categories.includes('vehicules')).map(({code,label})=>({code,label}));
function https(raw:string|null){try{const u=new URL(raw||'');return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&u.hostname.includes('.')&&!u.hostname.endsWith('.local')&&!/^\d+(?:\.\d+){3}$/.test(u.hostname)?u.href:null;}catch{return null;}}
/** Exact order source only. Never infer association from a reused vehicle identifier. */
async function ownerShipments(id:number){return db.select().from(logisticsShipments).where(and(eq(logisticsShipments.sourceType,'order_engine'),eq(logisticsShipments.sourceItemId,id))).orderBy(desc(logisticsShipments.createdAt));}
export async function orderTransportView(id:number){const shipments=await ownerShipments(id);return Promise.all(shipments.map(async shipment=>{const s=await obtenirSuiviExpedition(shipment.id);return {id:shipment.id,reference:shipment.reference,status:publicLabels[shipment.status as TrackingStatus]||'État à confirmer',updatedAt:shipment.updatedAt,legs:s.legs.map(l=>({id:l.id,carrier:findCarrier(l.carrierCode)?.label||'Transporteur non précisé',carrierCode:l.carrierCode,trackingNumber:l.numeroSuivi,trackingUrl:l.numeroSuivi?https(l.urlSuivi):null,status:publicLabels[l.status as TrackingStatus]||'État à confirmer',statusCode:l.status})),events:s.evenements.map(e=>({id:e.id,label:publicLabels[e.status as TrackingStatus]||'Mise à jour enregistrée',createdAt:e.occurredAt,source:e.source==='manuel'?'Équipe MKA.P-MS':e.source==='carrier_webhook'||e.source==='api_transporteur'?'Transporteur':'Système'}))};}));}
export async function recordOrderTransport(input:{orderItemId:number;actorId:number;legId?:number;carrierCode?:string;mode?:string;trackingNumber:string;trackingUrl?:string;status:TrackingStatus}){
 if(input.trackingUrl&&!https(input.trackingUrl))throw Error('Lien de suivi HTTPS invalide.');
 const [order]=await db.select().from(orderItems).where(eq(orderItems.id,input.orderItemId)).limit(1);if(!order||['annulee','remboursee','remise_en_stock'].includes(order.status))throw Error('Dossier indisponible pour le transport.');
 return db.transaction(async tx=>{await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`mkapms-order-transport:${input.orderItemId}`}))`);
  const shipments=await ownerShipments(input.orderItemId);let leg:typeof logisticsLegs.$inferSelect|undefined;
  if(input.legId){const [l]=await db.select().from(logisticsLegs).where(eq(logisticsLegs.id,input.legId)).limit(1);if(!l||!shipments.some(x=>x.id===l.shipmentId))throw Error('Transport hors dossier.');leg=l;}
  else{if(!input.carrierCode||!input.mode||!orderCarriers.some(c=>c.code===input.carrierCode))throw Error('Transporteur réel et mode requis.');for(const s of shipments){const rows=await db.select().from(logisticsLegs).where(eq(logisticsLegs.shipmentId,s.id));const same=rows.find(l=>l.carrierCode===input.carrierCode&&l.numeroSuivi===input.trackingNumber);if(same){leg=same;break;}}
   if(!leg){const created=await creerExpedition({sourceType:'order_engine',sourceItemId:input.orderItemId,categorie:'vehicules',originePays:null,destinationPays:null,devise:order.currency,legs:[{carrierCode:input.carrierCode,mode:input.mode}],actorId:input.actorId});leg=created.legs[0];}
  }
  if(!leg)throw Error('Transport indisponible.');
  const old=leg.status as TrackingStatus;if(old==='DELIVERED'&&input.status!=='DELIVERED')throw Error('Livraison déjà confirmée.');if(TRACKING_PROGRESSION[input.status]<TRACKING_PROGRESSION[old]&&!['FAILED','DISPUTED','RETURNED'].includes(input.status))throw Error('État antérieur au suivi actuel.');
  await db.update(logisticsLegs).set({numeroSuivi:input.trackingNumber,urlSuivi:input.trackingUrl?https(input.trackingUrl):leg.urlSuivi,updatedAt:new Date()}).where(eq(logisticsLegs.id,leg.id));
  if(old!==input.status)await mettreAJourStatutLeg({legId:leg.id,status:input.status,source:'manuel',actorId:input.actorId});
  return {ok:true};
 });
}
