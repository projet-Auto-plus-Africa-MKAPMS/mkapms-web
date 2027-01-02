/** Actual tRPC/order-engine service against in-memory records. No remote DB,
 * real assignment, supplier call, document generation or payment checkout. */
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require=createRequire(import.meta.url);
const fixture={name:"order-service-fixture",setup(b){
 b.onResolve({filter:/^@shared\//},a=>({path:resolve(process.cwd(),"shared",a.path.slice(8).replace(/\.js$/,".ts"))}));
 b.onResolve({filter:/^(\.\.\/modules\/supplier-public-boundary\.js|\.\.\/db\.js|\.\.\/schema\.js|\.\/schema\.js|\.\/auth\.js|\.\/vehicule-sur-commande-ia\.js|\.\/vehicle-search\.js|\.\/customer-transport\.js|\.\.\/payment-engine\/order-checkout-reminders\.js|\.\.\/event-bus\/service\.js|\.\.\/document-os\/index\.js|\.\.\/payment-engine\/checkout\.js|\.\.\/payout-engine\/service\.js|\.\.\/vehicle-engine\/service\.js|drizzle-orm)$/},a=>({path:a.path,namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},a=>{
  if(a.path==="drizzle-orm")return{contents:'export const eq=(col,val)=>row=>row[col]===val,and=(...fn)=>row=>fn.filter(Boolean).every(f=>f(row)),desc=()=>null,isNull=col=>row=>row[col]===null,notInArray=(col,val)=>row=>!val.includes(row[col]),sql=()=>()=>true;'};
  if(a.path.endsWith("supplier-public-boundary.js"))return{contents:"export const supplierMasks=async()=>new Map(),redactSupplierText=value=>value;"};
  if(a.path.endsWith("auth.js"))return{contents:'export const sessionActive=async()=>null; export const inspectSession=async()=>({user:null,reviewBlocked:false});'};
  if(a.path.endsWith("customer-transport.js"))return{contents:'export const orderCarriers=[],orderTransportView=async()=>[],recordOrderTransport=async()=>{throw Error("no transport fixture")}'};
  if(a.path.endsWith("order-checkout-reminders.js"))return{contents:'export const notifyOrderPaymentPending=async()=>{throw Error("no reminder fixture")}'};
  if(a.path.endsWith("vehicle-search.js"))return{contents:'export const submitVehicleSearch=async()=>{throw Error("no search fixture")},listVehicleSearches=async()=>[];'};
  if(a.path.endsWith("vehicule-sur-commande-ia.js"))return{contents:'export const lancerAssistantDepot=async()=>{},preparerPublicationAssistee=async()=>{},publierEtLierVehiculeSurCommande=async()=>{throw Error("no publishing fixture")};'};
  if(a.path.endsWith("event-bus/service.js"))return{contents:'export const emitSafe=async()=>{};'};
  if(a.path.endsWith("document-os/index.js"))return{contents:'export const createDocument=async()=>{throw Error("no document fixture")}, resolveLegalEntity=async()=>null; export const docDocuments=new Proxy({table:"docDocuments"},{get:(target,key)=>target[key]??key});'};
  if(a.path.endsWith("payment-engine/checkout.js"))return{contents:'export const createPaymentCheckout=async()=>{throw Error("NO PAYMENT IN FIXTURE")};'};
  if(a.path.endsWith("payout-engine/service.js"))return{contents:'export const openPayoutSchedule=async()=>{throw Error("NO PAYOUT IN FIXTURE")};'};
  if(a.path.endsWith("vehicle-engine/service.js"))return{contents:'export const libererReservation=async()=>{}, marquerVendu=async()=>{},reserverVehicule=async()=>{};'};
  if(a.path==="../schema.js")return{contents:'export const users={table:"users",id:"id",role:"role",status:"status"},annonces={table:"annonces"};'};
  if(a.path==="./schema.js")return{contents:`
 const table=name=>new Proxy({table:name},{get:(target,key)=>target[key]??key});
 export const orderItems=table("orderItems"),orderDecisions=table("orderDecisions"),orderDocuments=table("orderDocuments"),orderEngineAuditLog=table("orderEngineAuditLog"),orderListings=table("orderListings"),orderStatusHistory=table("orderStatusHistory");
  `};
  return{contents:`
 const createdAt=new Date("2026-01-01T00:00:00Z");
 const make=(id,assignedEmployeeId,customerId,status)=>({id,reference:"FAKE-"+id,createdAt,updatedAt:createdAt,assignedEmployeeId,customerId,status,supplierProfileId:444,supplierPriceConfidential:"1000",marginConfidential:"4000",depositPaymentRef:null,balancePaymentRef:null,depositAmount:"100",balanceAmount:"900",totalAmount:"1000",currency:"EUR",annonceId:700+id});
 const rows=globalThis.orderRows={
 orderItems:[make(1,10,20,"documents_controles"),make(2,11,21,"vehicule_selectionne"),make(3,null,20,"vehicule_selectionne"),make(4,null,20,"annulee"),{...make(5,10,20,"vehicule_selectionne"),depositPaymentRef:123}],
 users:[{id:10,role:"employee",status:"active"},{id:11,role:"employee",status:"active"},{id:20,role:"user",status:"active"},{id:12,role:"employee",status:"suspended"}],
 orderDecisions:[],orderDocuments:[],orderEngineAuditLog:[],orderListings:[],orderStatusHistory:[],docDocuments:[]
 };
 globalThis.orderWrites=[];
 function projection(row,proj){return proj?Object.fromEntries(Object.entries(proj).map(([k,col])=>[k,row[col]])):{...row}}
 const db= {
 select(proj){let table,condition=()=>true,max=Infinity;const q={from(t){table=t.table;return q},where(c){condition=c??(()=>true);return q},innerJoin(){return q},orderBy(){return q},limit(n){max=n;return q},then(ok,err){return Promise.resolve(rows[table].filter(condition).slice(0,max).map(r=>projection(r,proj))).then(ok,err)}};return q},
 update(t){let patch,condition;return {set(v){patch=v;return this},where(c){condition=c;return this},returning(proj){const a=rows[t.table].filter(condition);a.forEach(r=>Object.assign(r,patch));globalThis.orderWrites.push([t.table,"update"]);return Promise.resolve(a.map(r=>projection(r,proj)))}}},
 insert(t){let data;return {values(v){data=v;return this},then(ok,err){rows[t.table].push(data);globalThis.orderWrites.push([t.table,"insert"]);return Promise.resolve().then(ok,err)}}},
 transaction:async fn=>fn(db)
 };
 export {db};
  `};
 });
}};
const compiled=await build({stdin:{contents:'export {orderEngineRouter} from "./server/order-engine/index";',resolveDir:process.cwd()},bundle:true,format:"cjs",platform:"node",packages:"external",write:false,plugins:[fixture]});
const exp={exports:{}};
new Function("require","module","exports",compiled.outputFiles[0].text)(require,exp,exp.exports);
const {orderEngineRouter}=exp.exports;
const caller=(uid,role)=>orderEngineRouter.createCaller({req:{headers:{}},res:{},user:role?{uid,role,email:"fixture@example.invalid"}:null});
const guest=caller(0,null),customer=caller(20,"user"),employee=caller(10,"employee"),colleague=caller(11,"employee"),direction=caller(99,"super_admin"),pro=caller(33,"pro");
for(const c of [guest,customer,pro]){
 await assert.rejects(()=>c.fileAttributions(),e=>e.code==="FORBIDDEN");
 await assert.rejects(()=>c.attribuerEmploye({orderItemId:3,employeeId:10}),e=>e.code==="FORBIDDEN");
}
assert.deepEqual((await employee.mesVehiculesAttribues()).map(r=>r.id),[1,5]);
assert.deepEqual((await employee.fileAttributions()).map(r=>r.id),[3]);
assert.equal((await direction.fileAttributions()).length,5);
const list=await customer.mesCommandes();
assert.equal(list.length,4);assert(!list.some(row=>"supplierProfileId"in row||"supplierPriceConfidential"in row||"marginConfidential"in row||"customerId"in row||"assignedEmployeeId"in row));
assert.equal(list.find(x=>x.id===1).statutClient,"vehicule_reserve"); // no confirmed deposit, no fictitious payment
await assert.rejects(()=>customer.detailCommandeClient({orderItemId:2}),/Accès refusé/);
await assert.rejects(()=>employee.detailCommandeEmploye({orderItemId:2}),/non autorisé/);
await assert.rejects(()=>employee.detailCommandeEmploye({orderItemId:3}),/non autorisé/);
await assert.rejects(()=>employee.avancerStatut({orderItemId:2,to:"disponibilite_confirmee",actorType:"employe"}),/non autorisé/);
await assert.rejects(()=>employee.journalAudit({orderItemId:2}),/non autorisé/);
await assert.rejects(()=>employee.attribuerEmploye({orderItemId:2,employeeId:10}),/non autorisée/);
await assert.rejects(()=>employee.attribuerEmploye({orderItemId:3,employeeId:11}),/non autorisée/);
await assert.rejects(()=>direction.attribuerEmploye({orderItemId:3,employeeId:12}),/actif requis/);
await assert.rejects(()=>customer.creerCheckoutAcompte({orderItemId:4,successPath:"/x",cancelPath:"/x"}),/ne permet plus/);
await assert.rejects(()=>customer.creerCheckoutAcompte({orderItemId:5,successPath:"/x",cancelPath:"/x"}),/déjà confirmé/);
await assert.rejects(()=>customer.creerCheckoutSolde({orderItemId:1,successPath:"/x",cancelPath:"/x"}),/Acompte non confirmé/);
assert.equal(globalThis.orderWrites.length,0);
const before=globalThis.orderRows.orderItems[2];
const created=before.createdAt;
assert.equal((await employee.attribuerEmploye({orderItemId:3,employeeId:10})).ok,true);
assert.equal(before.assignedEmployeeId,10);assert.equal(before.status,"vehicule_selectionne");assert.equal(before.createdAt,created);assert(before.assignedAt instanceof Date);
assert.equal(globalThis.orderRows.orderEngineAuditLog.length,1);
await assert.rejects(()=>colleague.attribuerEmploye({orderItemId:3,employeeId:11}),/non autorisée/);
await assert.rejects(()=>colleague.detailCommandeEmploye({orderItemId:3}),/non autorisé/);
assert.equal((await employee.detailCommandeEmploye({orderItemId:3})).commande.id,3);
assert.equal((await direction.attribuerEmploye({orderItemId:3,employeeId:11})).ok,true);
assert.equal(before.assignedEmployeeId,11);assert.equal(globalThis.orderRows.orderEngineAuditLog.length,2);
assert.equal((await colleague.detailCommandeEmploye({orderItemId:3})).commande.id,3);
console.log("PASS actual service/router: ownership, role gates, confidential fields removed, payment claims blocked, explicit assignment with audit and initial date/status unchanged. No real data/payment.");
