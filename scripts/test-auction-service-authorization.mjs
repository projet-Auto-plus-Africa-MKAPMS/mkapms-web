/** Real auction service and router authorization against process-local fake rows.
 * There is no database connection, notification, payment, bid or live state change. */
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require=createRequire(import.meta.url);
const fixture={name:"auction-service-fixture",setup(b){
 b.onResolve({filter:/^@shared\//},a=>({path:resolve(process.cwd(),"shared",a.path.slice(8).replace(/\.js$/,".ts"))}));
 b.onResolve({filter:/^(\.\.\/db\.js|\.\.\/schema\.js|\.\/schema\.js|\.\/auth\.js|\.\.\/country-os\/index\.js|\.\.\/notification-os\/triggers\.js|\.\.\/visibility-os\/index\.js|drizzle-orm)$/},a=>({path:a.path,namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},a=>{
  if(a.path==="drizzle-orm")return{contents:'export const eq=(col,val)=>row=>row[col]===val,and=(...fn)=>row=>fn.every(f=>f(row)),desc=()=>null,gte=()=>()=>true,inArray=(col,val)=>row=>val.includes(row[col]),lte=()=>()=>true,sql=()=>()=>true;'};
  if(a.path.endsWith("auth.js"))return{contents:'export const sessionActive=async()=>null; export const inspectSession=async()=>({user:null,reviewBlocked:false});'};
  if(a.path.endsWith("country-os/index.js"))return{contents:'export const requireOpenCountry=async()=>({defaultCurrency:"EUR"});'};
  if(a.path.endsWith("visibility-os/index.js"))return{contents:'export const ingest=async()=>{};'};
  if(a.path.endsWith("notification-os/triggers.js"))return{contents:'export const notifyEvent=async()=>{};'};
  if(a.path==="../schema.js")return{contents:'export const users={table:"users",id:"id",accountType:"accountType",role:"role",status:"status",proCategory:"proCategory"},kycProfiles={table:"kycProfiles",id:"id",userId:"userId",status:"status",createdAt:"createdAt"};'};
  if(a.path==="./schema.js")return{contents:'export const auctions={table:"auctions",id:"id",sellerId:"sellerId",published:"published",audience:"audience"},auctionBids={table:"auctionBids",id:"id",auctionId:"auctionId",status:"status",amount:"amount"},auctionEvents={table:"auctionEvents",auctionId:"auctionId"};'};
  return{contents:`
    const now=Date.now();
    const makeLot=(id,published,audience="professionnel")=>({id,sellerId:10,published,audience,allowedProfiles:["marchand"],title:"Fictif",reference:"FAKE",countryCode:"FR",currency:"EUR",startPrice:"2000",increment:"100",startsAt:new Date(now-60000),endsAt:new Date(now+3600000),status:"en_cours"});
    const rows=globalThis.auctionRows={
     auctions:[makeLot(1,true),makeLot(2,false),makeLot(3,true,"particulier"),makeLot(4,false)],
     users:[{id:10,accountType:"professionnel",role:"pro",status:"active",proCategory:"marchand"},{id:11,accountType:"particulier",role:"user",status:"active",proCategory:null},{id:12,accountType:"professionnel",role:"pro",status:"active",proCategory:"marchand"},{id:13,accountType:"professionnel",role:"pro",status:"active",proCategory:"garage"}],
     kycProfiles:[{id:1,userId:10,status:"valide"},{id:2,userId:13,status:"valide"}],auctionBids:[],auctionEvents:[]
    }; globalThis.auctionWrites=[];
    export const db={
     select(proj){let table,condition=()=>true;const selector={from(t){table=t.table;return selector},where(c){condition=c;return selector},orderBy(){return selector},limit(){return selector},then(ok,err){const data=rows[table].filter(condition).map(r=>proj?Object.fromEntries(Object.entries(proj).map(([k,col])=>[k,r[col]])):{...r});return Promise.resolve(data).then(ok,err)}};return selector},
     insert(t){let data;return {values(v){data=v;return this},then(ok,err){rows[t.table].push(data);globalThis.auctionWrites.push([t.table,"insert"]);return Promise.resolve().then(ok,err)},returning(){return Promise.resolve([])}}},
     update(t){let patch,condition;return {set(v){patch=v;return this},where(c){condition=c;return this},returning(){const a=rows[t.table].filter(condition);a.forEach(r=>Object.assign(r,patch));globalThis.auctionWrites.push([t.table,"update"]);return Promise.resolve(a.map(r=>({...r})))}}}
    };
  `};
 });
}};
const compiled=await build({stdin:{contents:'export { auctionEngineRouter } from "./server/auction-engine/index";',resolveDir:process.cwd()},bundle:true,format:"cjs",platform:"node",packages:"external",write:false,plugins:[fixture]});
const exp={exports:{}};
new Function("require","module","exports",compiled.outputFiles[0].text)(require,exp,exp.exports);
const {auctionEngineRouter}=exp.exports;
const caller=(uid,role)=>auctionEngineRouter.createCaller({req:{headers:{}},res:{},user:role?{uid,role,email:"fixture@example.invalid"}:null});
const visitor=caller(0,null),part=caller(11,"user"),pending=caller(12,"pro"),wrong=caller(13,"pro"),owner=caller(10,"pro"),direction=caller(20,"admin"),staff=caller(21,"employee");
await assert.rejects(()=>visitor.bid({auctionId:1,amount:2100}),e=>e.code==="UNAUTHORIZED");
assert(!(await part.bid({auctionId:1,amount:2100})).accepted);
assert(!(await pending.bid({auctionId:1,amount:2100})).accepted);
assert(!(await wrong.bid({auctionId:1,amount:2100})).accepted);
assert.equal(globalThis.auctionWrites.length,0);
await assert.rejects(()=>part.publish({id:2}),/non autorisé/);
await assert.rejects(()=>staff.cancel({id:1,reason:"Tentative test"}),/non autorisé/);
assert.equal(globalThis.auctionWrites.length,0);
assert.equal(await visitor.detail({id:2}),null);
assert.equal((await owner.buyerAccess()).allowed,true);
assert.equal((await pending.buyerAccess()).allowed,false);
assert.equal((await owner.publish({id:2})).published,true);
assert.equal((await direction.cancel({id:4,reason:"Fixture uniquement"})).status,"annulee");
const legacy=await part.bid({auctionId:3,amount:1});assert.match(legacy.reason,/minimum requis/); // historical audience reaches original price validation
assert.equal(globalThis.auctionRows.auctionBids.filter(b=>b.status==="acceptee").length,0);
console.log("PASS actual router/service: non-professional/KYC missing/wrong profile refused with no writes, owner or Direction only publish/cancel, unpublished detail protected, legacy audience reaches prior price rule; no accepted bid and no real DB.");
