import {test,after} from "node:test";
import assert from "node:assert/strict";
import {createHash,randomUUID} from "node:crypto";
import pg from "pg";
import {PgPersonalVoiceTranscriptStore,type VerifiedChatBinding,type VerifiedFinalVoiceTurn} from "./pg-transcript.js";
const url=new URL(process.env.VOICE_TRANSCRIPT_TEST_DB||"http://invalid");
assert.equal(url.protocol,"postgresql:");
assert(["127.0.0.1","localhost"].includes(url.hostname)&&url.pathname==="/voice_transcript_fixture","Disposable local fixture required");
const pool=new pg.Pool({connectionString:url.toString(),max:20});
after(()=>pool.end());
const actor=(n:number)=>createHash("sha256").update(`mkapms:voice-account:${n}`).digest("hex");
async function setup(initialObserved=0){
 const owner=(await pool.query<{id:number}>("INSERT INTO users(email,name) VALUES($1,'Voice fixture owner') RETURNING id",[`voice-${randomUUID()}@example.invalid`])).rows[0].id;
 const other=(await pool.query<{id:number}>("INSERT INTO users(email,name) VALUES($1,'Other fixture') RETURNING id",[`voice-${randomUUID()}@example.invalid`])).rows[0].id;
 const pdg=(await pool.query<{id:number}>("INSERT INTO users(email,name,role) VALUES($1,'PDG fixture','super_admin') RETURNING id",[`voice-${randomUUID()}@example.invalid`])).rows[0].id;
 const session=async(id:number,cote="direction")=>(await pool.query<{id:number}>("INSERT INTO in_sessions(cote,user_id,domaine) VALUES($1,$2,'automobile') RETURNING id",[cote,id])).rows[0].id;
 const conversationId=await session(owner),ownOther=await session(owner),otherThread=await session(other),pdgThread=await session(pdg),publicThread=await session(owner,"public");
 const reservationId=randomUUID(),originLease=randomUUID(),grantId="fixture-grant";
 await pool.query(`INSERT INTO in_voice_reservations(id,actor,request_id,profile,scope,provider,model,tariff_version,state,grant_id,period_start_at,
   reserved_duration_ms,provider_attempted_at,reserved_micros,charged_micros,provider_ref,lease,origin_lease,max_responses,max_input_tokens,max_output_tokens,max_extra_micros,
   observed_responses,observed_input_tokens,observed_output_tokens,deadline_at)
   VALUES($1,$2,$3,'customer','general','fixture','fixture','tariff-fixture','active',$4,clock_timestamp(),
   100000,clock_timestamp(),1000000,1000000,$5,$6,$6,5,500,500,1000,$7,0,0,clock_timestamp()+interval '10 minutes')`,
 [reservationId,actor(owner),randomUUID(),grantId,`fixture-${reservationId}`,originLease,initialObserved]);
 const binding:VerifiedChatBinding={accountId:owner,conversationId,authSessionVersion:0,reservationId,originLease,grantId,noticeVersion:"fixture-v1",scope:"general",surface:"standalone-personal-chat",retainFinalTurns:true};
 let allow=true;
 const repository=new PgPersonalVoiceTranscriptStore(pool,async(_c,b)=>allow&&b.accountId===owner&&b.conversationId===conversationId,async(_c,p,id)=>p.accountId===owner&&id===conversationId);
 return {owner,other,pdg,conversationId,ownOther,otherThread,pdgThread,publicThread,binding,repository,read:{accountId:owner,authSessionVersion:0},deny:()=>{allow=false;}};
}
const signal=()=>new AbortController().signal;
const turn=(ordinal:number,generation=ordinal):VerifiedFinalVoiceTurn=>({turnId:randomUUID(),ordinal,generation,userText:"Bonjour "+ordinal,assistantText:"Réponse "+ordinal,finalProofRef:`fixture-final-${randomUUID()}`});
async function advance(f:Awaited<ReturnType<typeof setup>>,g:number){
 assert.equal(await f.repository.admitGeneration(f.binding,g,signal()),true);
 // Verified completion/usage fixture, not a provider receipt. Admission is
 // real and committed before this simulated provider usage update.
 await pool.query("UPDATE in_voice_reservations SET observed_responses=$2 WHERE id=$1",[f.binding.reservationId,g]);
}
async function bound(f:Awaited<ReturnType<typeof setup>>){
 assert.equal(await f.repository.bind(f.binding,signal()),"bound");
 assert.equal(await f.repository.claimDuplexAttachment(f.binding,signal()),true);
 await advance(f,1);
}
async function count(reservationId:string){return Number((await pool.query("SELECT count(*) FROM in_voice_chat_turns WHERE reservation_id=$1",[reservationId])).rows[0].count);}
test("default authority denies binding and history even with real owner/reservation rows",async()=>{
 const f=await setup(),s=new PgPersonalVoiceTranscriptStore(pool);
 assert.equal(await s.bind(f.binding,signal()),"denied");
 assert.deepEqual(await s.history(f.read,f.conversationId,signal()),{kind:"denied"});
});
test("real transaction and 10 concurrent duplicate finals return one durable pair/stable ID; no legacy message writes",async()=>{
 const f=await setup();await bound(f);assert.equal(await f.repository.bind(f.binding,signal()),"existing");
 const t=turn(1),answers=await Promise.all(Array.from({length:10},()=>f.repository.appendFinalTurn(f.binding,t,signal())));
 assert.equal(answers.filter(x=>x.kind==="inserted").length,1);assert.equal(answers.filter(x=>x.kind==="existing").length,9);
 assert.equal(new Set(answers.flatMap(a=>a.kind==="inserted"||a.kind==="existing"?[a.turn.id]:[])).size,1);
 assert.equal(await count(f.binding.reservationId),1);
 const h=await f.repository.history(f.read,f.conversationId,signal());assert.equal(h.kind,"ok");if(h.kind==="ok"){assert.equal(h.turns.length,1);assert.equal(h.turns[0].userText,t.userText);assert(!JSON.stringify(h).includes("fixture-final-"));}
 assert.equal(Number((await pool.query("SELECT count(*) FROM in_messages WHERE session_id=$1",[f.conversationId])).rows[0].count),0);
 assert.deepEqual(await f.repository.history({accountId:f.other,authSessionVersion:0},f.conversationId,signal()),{kind:"denied"});
});
test("owner, PDG, scope, other own chat, wrong lease and false route authority cannot bind",async()=>{
 const f=await setup();
 for(const bad of [{...f.binding,accountId:f.other,conversationId:f.otherThread},{...f.binding,accountId:f.pdg,conversationId:f.pdgThread},
 {...f.binding,conversationId:f.publicThread},{...f.binding,conversationId:f.ownOther},{...f.binding,originLease:randomUUID()},{...f.binding,scope:"automotive" as "general"},{...f.binding,retainFinalTurns:false as true}]){
  assert.equal(await f.repository.bind(bad,signal()),"denied");
 }
 await bound(f);
 assert.equal(await f.repository.appendFinalTurn({...f.binding,conversationId:f.ownOther},turn(1),signal()).then(x=>x.kind),"denied");
 f.deny();assert.equal(await f.repository.appendFinalTurn(f.binding,turn(1),signal()).then(x=>x.kind),"denied");
});
test("same turn changed text, reused proof or ordinal/generation conflict; cancelled generation may skip but observed usage required",async()=>{
 const f=await setup();await bound(f);
 const a=turn(1,1);assert.equal((await f.repository.appendFinalTurn(f.binding,a,signal())).kind,"inserted");
 for(const item of [{...a,userText:"contradiction"},turn(2,1)])assert.equal((await f.repository.appendFinalTurn(f.binding,item,signal())).kind,"conflict");
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(2,4),signal())).kind,"denied");
 await advance(f,2);await advance(f,3); // canceled generation 2 has usage but no final
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(2,2),signal())).kind,"denied");
 for(const item of [turn(3,3),{...turn(2,3),finalProofRef:a.finalProofRef}])assert.equal((await f.repository.appendFinalTurn(f.binding,item,signal())).kind,"conflict");
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(2,3),signal())).kind,"inserted");
 assert.equal(await count(f.binding.reservationId),2);
});
test("revoked consent blocks new final writes, existing owner history remains; auth version change stops old binding",async()=>{
 const f=await setup();await bound(f);
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(1),signal())).kind,"inserted");
 assert.equal(await f.repository.revoke(f.binding,signal()),true);
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(2),signal())).kind,"denied");
 assert.equal((await f.repository.history(f.read,f.conversationId,signal())).kind,"ok");
 const g=await setup();await bound(g);assert.equal((await g.repository.appendFinalTurn(g.binding,turn(1),signal())).kind,"inserted");
 await pool.query("UPDATE users SET auth_session_version=1 WHERE id=$1",[g.owner]);
 assert.equal((await g.repository.appendFinalTurn(g.binding,turn(2),signal())).kind,"denied");
 assert.equal((await g.repository.history(g.read,g.conversationId,signal())).kind,"denied");
 const current=await g.repository.history({accountId:g.owner,authSessionVersion:1},g.conversationId,signal());
 assert.equal(current.kind,"ok");
});
test("closing/expired reservation cannot write next pair; identical retry after closing returns its existing history only",async()=>{
 const f=await setup();await bound(f);const t=turn(1);
 assert.equal((await f.repository.appendFinalTurn(f.binding,t,signal())).kind,"inserted");
 await pool.query("UPDATE in_voice_reservations SET state='closing' WHERE id=$1",[f.binding.reservationId]);
 assert.equal((await f.repository.appendFinalTurn(f.binding,t,signal())).kind,"existing");
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(2),signal())).kind,"denied");
 const g=await setup();await bound(g);
 await pool.query("UPDATE in_voice_reservations SET deadline_at=clock_timestamp()-interval '1 second' WHERE id=$1",[g.binding.reservationId]);
 assert.equal((await g.repository.appendFinalTurn(g.binding,turn(1),signal())).kind,"denied");
});
test("account/session deletion cascades only isolated transcript tables, never billing liability",async()=>{
 const f=await setup();await bound(f);assert.equal((await f.repository.appendFinalTurn(f.binding,turn(1),signal())).kind,"inserted");
 await pool.query("DELETE FROM in_sessions WHERE id=$1",[f.conversationId]);
 assert.equal(await count(f.binding.reservationId),0);
 assert.equal((await pool.query("SELECT 1 FROM in_voice_chat_bindings WHERE reservation_id=$1",[f.binding.reservationId])).rowCount,0);
 assert.equal((await pool.query("SELECT 1 FROM in_voice_reservations WHERE id=$1",[f.binding.reservationId])).rowCount,1);
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(2),signal())).kind,"denied");
 const g=await setup();await bound(g);assert.equal((await g.repository.appendFinalTurn(g.binding,turn(1),signal())).kind,"inserted");
 await pool.query("DELETE FROM users WHERE id=$1",[g.owner]);assert.equal(await count(g.binding.reservationId),0);
 assert.equal((await pool.query("SELECT 1 FROM in_voice_reservations WHERE id=$1",[g.binding.reservationId])).rowCount,1);
});
test("concurrent session deletion waits on transactional final write then cascades, no orphan or resurrected chat",async()=>{
 const f=await setup();await bound(f);
 let ready!:()=>void,release!:()=>void;
 const reached=new Promise<void>(r=>{ready=r;}),held=new Promise<void>(r=>{release=r;});
 const s=new PgPersonalVoiceTranscriptStore(pool,async(_c,_b,phase)=>{if(phase==="append"){ready();await held;}return true;},async()=>true);
 const pending=s.appendFinalTurn(f.binding,turn(1),signal());await reached;
 let deleted=false;const deletion=pool.query("DELETE FROM in_sessions WHERE id=$1",[f.conversationId]).then(()=>{deleted=true;});
 await new Promise(r=>setTimeout(r,50));assert.equal(deleted,false);release();
 assert.equal((await pending).kind,"inserted");await deletion;
 assert.equal(await count(f.binding.reservationId),0);
 assert.equal((await s.history(f.read,f.conversationId,signal())).kind,"denied");
});
test("aborted final during transaction never inserts, history pagination stable at same timestamp",async()=>{
 const f=await setup();await bound(f);
 let ready!:()=>void,release!:()=>void;
 const reached=new Promise<void>(r=>{ready=r;}),held=new Promise<void>(r=>{release=r;});
 const s=new PgPersonalVoiceTranscriptStore(pool,async(_c,_b,phase)=>{if(phase==="append"){ready();await held;}return true;},async()=>true);
 const abortion=new AbortController(),pending=s.appendFinalTurn(f.binding,turn(1),abortion.signal);
 await reached;abortion.abort();release();assert.equal((await pending).kind,"unavailable");assert.equal(await count(f.binding.reservationId),0);
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(1),signal())).kind,"inserted");await advance(f,2);assert.equal((await f.repository.appendFinalTurn(f.binding,turn(2),signal())).kind,"inserted");
 await pool.query("UPDATE in_voice_chat_turns SET created_at='2026-01-01T10:00:00.123Z' WHERE reservation_id=$1",[f.binding.reservationId]);
 const page=await f.repository.history(f.read,f.conversationId,signal(),undefined,1);assert.equal(page.kind,"ok");
 if(page.kind==="ok"){
  assert.equal(page.turns.length,1);const first=page.turns[0];
  const next=await f.repository.history(f.read,f.conversationId,signal(),{createdAt:first.createdAt,id:first.id},1);
  assert.equal(next.kind,"ok");if(next.kind==="ok"){assert.equal(next.turns.length,1);assert.notEqual(first.id,next.turns[0].id);}
 }
});

test("owner preparation status projects only durable personal dossier/plan, never PDG/other owner/execution",async()=>{
 const {listPersonalPreparationStatus}=await import("./personal-work-status.js");
 const {planInitialProjetPersonnel,TYPES_PROJETS_PERSONNELS}=await import("../../../../shared/projets-personnels.js");
 const f=await setup(),type=TYPES_PROJETS_PERSONNELS[0],initial=planInitialProjetPersonnel(type);
 const create=async(owner:number,kind:string,plan:string,status="cree",path="dossier-personnel:fixture")=>(await pool.query<{id:number}>(`INSERT INTO in_projets(owner_id,actor_id,nom,description,type_projet,workspace_path,statut,dernier_plan)
    VALUES($1,$1,'secret fixture title','secret fixture desc',$2,$3,$4,$5) RETURNING id`,[owner,kind,path,status,plan])).rows[0].id;
 const initialId=await create(f.owner,"personnel_"+type,initial),editedId=await create(f.owner,"personnel_"+type,"secret plan fixture");
 await create(f.other,"personnel_"+type,initial);await create(f.owner,"site_vitrine","PDG secret","cree","/private/workspace");await create(f.owner,"personnel_"+type,"not execution proof","en_cours");
 assert.deepEqual(await listPersonalPreparationStatus(pool,f.read,signal()),{kind:"denied"});
 const result=await listPersonalPreparationStatus(pool,f.read,signal(),async(_c,p)=>p.accountId===f.owner);
 assert.equal(result.kind,"ok");
 if(result.kind==="ok"){
  assert.equal(result.dossiers.length,2);
  assert(result.dossiers.some(d=>d.id===initialId&&d.preparation==="dossier-initial"));
  assert(result.dossiers.some(d=>d.id===editedId&&d.preparation==="plan-enregistre"));
  assert(result.dossiers.every(d=>d.execution==="non-disponible"));
  assert(!JSON.stringify(result).includes("secret"));
 }
 assert.deepEqual(await listPersonalPreparationStatus(pool,{accountId:f.other,authSessionVersion:0},signal(),async(_c,p)=>p.accountId===f.owner),{kind:"denied"});
 assert.deepEqual(await listPersonalPreparationStatus(pool,{accountId:f.pdg,authSessionVersion:0},signal(),async()=>true),{kind:"denied"});
});

test("expiry during authority check denies actual INSERT for binding and final pair",async()=>{
 const f=await setup();
 await pool.query("UPDATE in_voice_reservations SET deadline_at=clock_timestamp()+interval '100 milliseconds' WHERE id=$1",[f.binding.reservationId]);
 const delayed=new PgPersonalVoiceTranscriptStore(pool,async()=>{await new Promise(r=>setTimeout(r,150));return true;},async()=>true);
 assert.equal(await delayed.bind(f.binding,signal()),"denied");
 const g=await setup();await bound(g);
 await pool.query("UPDATE in_voice_reservations SET deadline_at=clock_timestamp()+interval '100 milliseconds' WHERE id=$1",[g.binding.reservationId]);
 assert.equal((await delayed.appendFinalTurn(g.binding,turn(1),signal())).kind,"denied");assert.equal(await count(g.binding.reservationId),0);
});
test("personal dossier projection rechecks auth revision after authority delay",async()=>{
 const {listPersonalPreparationStatus}=await import("./personal-work-status.js");
 const f=await setup();let go!:()=>void,release!:()=>void;
 const started=new Promise<void>(r=>{go=r;}),held=new Promise<void>(r=>{release=r;});
 const pending=listPersonalPreparationStatus(pool,f.read,signal(),async()=>{go();await held;return true;});
 await started;await pool.query("UPDATE users SET auth_session_version=1 WHERE id=$1",[f.owner]);release();
 assert.deepEqual(await pending,{kind:"denied"});
});
test("actual account deletion registry removes origin transcript even if legacy session owner was reassigned",async()=>{
 const {REGLES_PERSONNE}=await import("../../../account-deletion/registre.js");
 const {drizzle}=await import("drizzle-orm/node-postgres"),{sql}=await import("drizzle-orm");
 const f=await setup();await bound(f);assert.equal((await f.repository.appendFinalTurn(f.binding,turn(1),signal())).kind,"inserted");
 await pool.query("UPDATE in_sessions SET user_id=$1 WHERE id=$2",[f.other,f.conversationId]);
 const rule=REGLES_PERSONNE.find(x=>x.table==="in_voice_chat_bindings");
 assert(rule&&rule.sort==="supprimer");
 const db=drizzle(pool);
 await db.transaction(async c=>{
  await c.execute(sql`DELETE FROM ${sql.identifier(rule.table)} WHERE ${rule.lignes({id:f.owner,email:"fixture@example.invalid"})}`);
  await c.execute(sql`UPDATE users SET status='deleted' WHERE id=${f.owner}`);
 });
 assert.equal(await count(f.binding.reservationId),0);
 assert.equal((await pool.query("SELECT id FROM in_sessions WHERE id=$1",[f.conversationId])).rowCount,1);
 assert.equal((await pool.query("SELECT id FROM in_voice_reservations WHERE id=$1",[f.binding.reservationId])).rowCount,1);
});

test("one physical attachment and one durable permit per response, no retry/reconnect or unfinished next generation",async()=>{
 const f=await setup(0);assert.equal(await f.repository.bind(f.binding,signal()),"bound");
 assert.equal(await f.repository.admitGeneration(f.binding,1,signal()),false);
 const attaches=await Promise.all(Array.from({length:8},()=>f.repository.claimDuplexAttachment(f.binding,signal())));
 assert.equal(attaches.filter(Boolean).length,1);assert.equal(await f.repository.claimDuplexAttachment(f.binding,signal()),false);
 const admits=await Promise.all(Array.from({length:8},()=>f.repository.admitGeneration(f.binding,1,signal())));
 assert.equal(admits.filter(Boolean).length,1);
 assert.equal(await f.repository.admitGeneration(f.binding,2,signal()),false);
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(1),signal())).kind,"denied");
 await pool.query("UPDATE in_voice_reservations SET observed_responses=1 WHERE id=$1",[f.binding.reservationId]);
 assert.equal((await f.repository.appendFinalTurn(f.binding,turn(1),signal())).kind,"inserted");
 assert.equal(await f.repository.admitGeneration(f.binding,2,signal()),true);
 assert.equal(await f.repository.admitGeneration(f.binding,2,signal()),false);
 await pool.query("UPDATE in_voice_reservations SET observed_responses=2 WHERE id=$1",[f.binding.reservationId]);
 assert.equal(await f.repository.revoke(f.binding,signal()),true);assert.equal(await f.repository.admitGeneration(f.binding,3,signal()),false);
 assert.equal(await f.repository.claimDuplexAttachment(f.binding,signal()),false);
});
test("attachment and generation require current auth and active reservation through authority delay",async()=>{
 const f=await setup(0);assert.equal(await f.repository.bind(f.binding,signal()),"bound");
 assert.equal(await f.repository.claimDuplexAttachment({...f.binding,accountId:f.other},signal()),false);
 assert.equal(await f.repository.claimDuplexAttachment(f.binding,signal()),true);
 await pool.query("UPDATE in_voice_reservations SET deadline_at=clock_timestamp()+interval '100 milliseconds' WHERE id=$1",[f.binding.reservationId]);
 const delayed=new PgPersonalVoiceTranscriptStore(pool,async()=>{await new Promise(r=>setTimeout(r,150));return true;});
 assert.equal(await delayed.admitGeneration(f.binding,1,signal()),false);
 assert.equal((await pool.query("SELECT admitted_generation FROM in_voice_chat_bindings WHERE reservation_id=$1",[f.binding.reservationId])).rows[0].admitted_generation,0);
});
