import test from "node:test";
import assert from "node:assert/strict";
import {pool} from "../../db.js";
import {supportRouter} from "../support.js";
test("installed contact cache identity cannot select another account, legacy caller retained",async()=>{
 const p=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>};
 const previous=p.query;
 const args:unknown[][]=[];
 p.query=async (...a:unknown[])=>{args.push(a);return {rows:[]};};
 const caller=(uid:number|null)=>supportRouter.createCaller({req:{} as never,res:{} as never,user:uid?{uid,role:"user",email:"fixture@example.invalid"}:null});
 try{
  await assert.rejects(caller(null).myTickets({sessionUserId:42}),{code:"UNAUTHORIZED"});
  await assert.rejects(caller(42).myTickets({sessionUserId:43}),{code:"FORBIDDEN"});
  assert.equal(args.length,0);
  assert.deepEqual(await caller(42).myTickets({sessionUserId:42}),[]);
  assert.deepEqual(await caller(42).myTickets(),[]);
  assert.equal(args.length,2);
  for(const a of args){
   const q=a[0] as {text:string};assert.match(q.text,/"support_tickets"\."user_id"/);assert.deepEqual(a[1],[42]);
  }
 }finally{p.query=previous;}
});
