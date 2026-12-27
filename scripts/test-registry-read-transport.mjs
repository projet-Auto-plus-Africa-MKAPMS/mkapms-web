/** Real tRPC transport regression on a local disposable HTTP server.
 * Execute only the transport declarations from client/src/main.tsx (no React,
 * auth storage, DB or production network). A held diagnostic reproduces the
 * head-of-line issue observed in production Railway HTTP logs.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initTRPC, TRPCError } from "@trpc/server";
import { createHTTPServer } from "@trpc/server/adapters/standalone";
import { createTRPCUntypedClient, httpBatchLink, httpLink, splitLink } from "@trpc/client";
import superjson from "superjson";

let release=()=>{};
let held=new Promise(r=>{release=r;});
let observed=[];
let mutations=0, failListOnce=false;
const t=initTRPC.context().create({transformer:superjson});
const direction=t.procedure.use(({ctx,next})=>{if(ctx.authorization!=="Bearer fixture-direction")throw new TRPCError({code:"FORBIDDEN"});return next();});
const registry=t.router({
 list:direction.query(()=>{if(failListOnce){failListOnce=false;throw new TRPCError({code:"INTERNAL_SERVER_ERROR",message:"fixture failure"});}return {total:99,active:91,stamp:new Date(0)};}),
 inventaire:direction.query(()=>({total:99})),
 stats:direction.query(()=>({total:99,active:91})),
 overview:direction.query(async()=>{await held;return {total:99};}),
 setState:direction.mutation(()=>{mutations++;return {fixture:true};})
});
const router=t.router({engineRegistry:registry,centralEngines:t.router({intelligence:direction.query(async()=>{await held;return {ok:true};})}),other:t.router({ping:t.procedure.query(()=>({ok:true}))})});
const server=createHTTPServer({router,createContext:({req})=>{observed.push({path:(req.url||"").split("?")[0],batch:new URL(req.url||"/","http://localhost").searchParams.get("batch")==="1",method:req.method});return {authorization:req.headers.authorization};}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url=`http://127.0.0.1:${server.address().port}`;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const original=createTRPCUntypedClient({links:[httpBatchLink({url,transformer:superjson,headers:()=>({authorization:"Bearer fixture-direction"})})]});
 let completed=false;
 const old=original.query("engineRegistry.list").then(x=>{completed=true;return x;});
 const slow=original.query("centralEngines.intelligence");
 await wait(120);
 assert.equal(completed,false,"original batch stalls the fast registry read");
 assert.ok(observed.some(p=>p.path==="/engineRegistry.list,centralEngines.intelligence"&&p.batch),"same actual HTTP batch");
 release();const oldList=await old;await slow;assert.equal(oldList.total,99);assert.equal(oldList.stamp.getTime(),0);

 // Instantiate the exact committed candidate declarations against only localhost.
 const source=readFileSync(new URL("../client/src/main.tsx",import.meta.url),"utf8");
 const start=source.indexOf("const immediateRegistryReads = new Set(");
 const finish=source.indexOf("ReactDOM.createRoot",start);
 assert.ok(start>=0&&finish>start,"transport block must exist");
 const declarations=source.slice(start,finish).replace('url: "/api/trpc"','url');
 assert.ok(declarations.includes("immediateRegistryReads")&&declarations.includes("splitLink")&&declarations.includes("httpLink")&&declarations.includes("httpBatchLink"));
 const factory=new Function("url","superjson","getToken","httpBatchLink","httpLink","splitLink","trpc",declarations+"\nreturn {trpcClient,immediateRegistryReads};");
 let token="fixture-direction";
 const {trpcClient:split,immediateRegistryReads}=factory(url,superjson,()=>token,httpBatchLink,httpLink,splitLink,{createClient:createTRPCUntypedClient});
 assert.deepEqual([...immediateRegistryReads].sort(),["engineRegistry.inventaire","engineRegistry.list","engineRegistry.stats"].sort());
 held=new Promise(r=>{release=r;});observed=[];
 const other=split.query("centralEngines.intelligence");let siblingDone=false;void other.then(()=>{siblingDone=true;});
 const [list,inv,stats]=await Promise.all([split.query("engineRegistry.list"),split.query("engineRegistry.inventaire"),split.query("engineRegistry.stats")]);
 assert.equal(list.active,91);assert.equal(inv.total,99);assert.equal(stats.active,91);assert.equal(list.stamp.getTime(),0);
 assert.equal(siblingDone,false,"fast isolated reads complete before held sibling");
 for(const path of ["engineRegistry.list","engineRegistry.inventaire","engineRegistry.stats"])assert.ok(observed.some(p=>p.path==="/"+path&&!p.batch),path);
 release();await other;
 // Error must be exposed, and a real retry must recover; no fake zero.
 failListOnce=true;
 await assert.rejects(split.query("engineRegistry.list"),/fixture failure/);
 assert.equal((await split.query("engineRegistry.list")).total,99);
 assert.deepEqual(await split.mutation("engineRegistry.setState"),{fixture:true});assert.equal(mutations,1);
 assert.ok(observed.some(p=>p.path==="/engineRegistry.setState"&&p.batch&&p.method==="POST"),"fixture mutation stays batch link");
 token=null;
 await assert.rejects(split.query("engineRegistry.list"),/FORBIDDEN/i);
 token="fixture-direction";
 assert.equal((await split.query("engineRegistry.list")).total,99);
 assert.deepEqual(await split.query("other.ping"),{ok:true});
 assert.ok(observed.some(p=>p.path==="/other.ping"&&p.batch),"other reading unchanged");
 console.log("PASS actual tRPC HTTP fixture: original head-of-line, 3 separate critical reads, auth header and SuperJSON, error + retry, mutation and other route unchanged.");
} finally {release();server.closeAllConnections();await new Promise(r=>server.close(()=>r()));}
