/** Local migrated PostgreSQL fixture only. No provider, external notification or live data. */
import assert from "node:assert/strict";
import {db,pool} from "../db.js";
import {sql} from "drizzle-orm";
import {advisoryOverview,runAdvisoryMonitoring} from "./advisory.js";
import {monitoringOsRouter} from "./index.js";
import {notificationsRouter} from "../routers/notifications.js";
const connection=new URL(process.env.DATABASE_URL??"");
assert(["127.0.0.1","localhost"].includes(connection.hostname)&&connection.pathname.endsWith("test_advisory_monitoring"));
const now=new Date(),old=new Date(now.getTime()-3*3600_000);
try{
 const before=await advisoryOverview(now);const empty=before.signals.find(s=>s.code==="auth_failures");assert.deepEqual([empty?.readState,empty?.level,empty?.count,empty?.total],["no_records","unknown",0,0]);
 // A missing table in the disposable fixture is NOT reported as zero.
 await pool.query(`alter table identity_login_attempts rename to identity_login_attempts_fixture_hidden`);
 try {const unavailable=(await advisoryOverview(now)).signals.find(s=>s.code==="auth_failures");assert.deepEqual([unavailable?.readState,unavailable?.readFailure,unavailable?.count,unavailable?.level],["unavailable","schema",null,"unknown"]);}finally{await pool.query(`alter table identity_login_attempts_fixture_hidden rename to identity_login_attempts`);}
 const ids=await pool.query(`insert into users(name,email,password_hash,role) values ('Direction','advisory-owner@example.invalid','fixture','super_admin'),('Administration','advisory-admin@example.invalid','fixture','admin'),('Public','advisory-public@example.invalid','fixture','user') returning id,role`);
 const users=ids.rows;
 await pool.query(`insert into users(name,email,password_hash,role,status) values ('Ancienne Direction','advisory-suspended@example.invalid','fixture','admin','suspended')`);
 await pool.query(`insert into identity_login_attempts(email,success,reason,ip_address,user_agent,created_at) select 'PRIVATE_EMAIL',false,'PRIVATE_REASON','PRIVATE_IP','PRIVATE_AGENT',$1 from generate_series(1,25)`,[now]);
 await pool.query(`insert into eb_deliveries(event_id,event_type,engine,handler,statut,detail,erreur,created_at) select 1,'fixture','fixture','fixture','echec','PRIVATE_DETAIL','PRIVATE_ERROR',$1 from generate_series(1,3)`,[now]);
 // The dispatcher stops retrying after seven days: preserve old events without treating them as current work.
 const expired=new Date(now.getTime()-8*24*3600_000);
 await pool.query(`insert into engine_events(source,type,payload,status,created_at) select 'fixture','fixture','{"secret":"PRIVATE_EXPIRED"}','pending',$1 from generate_series(1,21)`,[expired]);
 await pool.query(`insert into engine_events(source,type,payload,status,created_at) values ('fixture','fixture','{"secret":"PRIVATE_EXPIRED"}','failed',$1)`,[expired]);
 const expiredOnly=(await advisoryOverview(now)).signals.find(s=>s.code==="event_pending");
 assert.deepEqual([expiredOnly?.count,expiredOnly?.historicalPending,expiredOnly?.historicalFailed,expiredOnly?.level,expiredOnly?.lastEvidenceId],[0,21,1,"normal",null]);
 assert.doesNotMatch(JSON.stringify(expiredOnly),/PRIVATE_/);
 await pool.query(`insert into engine_events(source,type,payload,status,created_at) select 'fixture','fixture','{"secret":"PRIVATE_PAYLOAD"}','pending',$1 from generate_series(1,2)`,[old]);
 await pool.query(`insert into engine_events(source,type,payload,status,created_at) values ('fixture','fixture','{"secret":"PRIVATE_CUTOFF"}','pending',$1),('fixture','fixture','{"secret":"PRIVATE_FRESH"}','pending',$2)`,[new Date(now.getTime()-7*24*3600_000),new Date(now.getTime()-15*60_000)]);

 await pool.query(`insert into engine_registry(name,label,state,health,last_heartbeat,created_at) values ('fixture-obs','fixture','active','down',$1,$1),('fixture-stage','fixture','staging','down',$1,$1)`,[old.toISOString()]);
 await pool.query(`insert into doc_documents(reference,type_code,status,metadata,created_at) values ('FIXTURE-OBS','fixture','signe','{"secret":"PRIVATE_DOCUMENT"}',$1)`,[old]);
 await pool.query(`insert into order_items(reference,annonce_id,supplier_profile_id,customer_id,status,updated_at,created_at) values ('FIXTURE-OBS',1,1,1,'vehicule_selectionne',$1,$1)`,[old]);
 await pool.query(`insert into payment_routing_decisions(country_code,currency,reason,created_at) select 'FR','EUR','PRIVATE_PAYMENT',$1 from generate_series(1,3)`,[now]);
 await pool.query(`insert into notif_dispatch_log(channel,status,error,payload,created_at) select 'email','failed','PRIVATE_NOTIFICATION','{"secret":"PRIVATE_CONTENT"}',$1 from generate_series(1,3)`,[now]);
 const snapshot=await advisoryOverview(now);const pendingSignal=snapshot.signals.find(s=>s.code==="event_pending");assert.deepEqual([pendingSignal?.count,pendingSignal?.historicalPending,pendingSignal?.historicalFailed,pendingSignal?.level],[3,21,1,"important"]);assert.equal(snapshot.observed,9,JSON.stringify(snapshot));assert.equal(snapshot.readable,9);assert.equal(snapshot.signals.filter(s=>s.level==="important").length,9,JSON.stringify(snapshot));assert.doesNotMatch(JSON.stringify(snapshot),/PRIVATE_/);
 const [first,second]=await Promise.all([runAdvisoryMonitoring(now),runAdvisoryMonitoring(now)]);
 assert.equal(first.created+second.created,9);assert.equal(first.notified+second.notified,1);assert.equal(first.directionRecipients,1);assert.equal(second.directionRecipients,1);
 const records=await pool.query(`select category,metadata,description from smart_alerts where category='supervision_consultative'`);assert.equal(records.rows.length,9);assert.doesNotMatch(JSON.stringify(records.rows),/PRIVATE_/);
 const notices=await pool.query(`select user_id,title,body,url from notifications where title like 'Supervision :%'`);assert.equal(notices.rows.length,1);assert.ok(notices.rows.every(r=>users.some(u=>u.id===r.user_id&&u.role==='super_admin')));assert.doesNotMatch(JSON.stringify(notices.rows),/PRIVATE_/);
 assert.equal((await runAdvisoryMonitoring(now)).created,0);
 const ownerId=users.find(u=>u.role==='super_admin').id;
 assert.equal((await notificationsRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:{uid:ownerId,role:"super_admin",email:"fixture@example.invalid"}}).list()).filter(x=>x.type==="supervision_consultative").length,1);
 const demoted=notificationsRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:{uid:ownerId,role:"admin",email:"fixture@example.invalid"}});
 assert.equal((await demoted.list()).filter(x=>x.type==="supervision_consultative").length,0);assert.equal(await demoted.unreadCount(),0);
 const caller=(role:string|null)=>monitoringOsRouter.createCaller({req:{ip:"fixture-ip"} as never,res:{} as never,user:role?{uid:1,role,email:"fixture@example.invalid"}:null});
 for(const role of [null,"user","pro","employee","supplier","carrier","admin"]){await assert.rejects(()=>caller(role).advisory(),(e:any)=>e.code==="FORBIDDEN");await assert.rejects(()=>caller(role).advisoryScan(),(e:any)=>e.code==="FORBIDDEN");}
 assert.equal((await caller("super_admin").advisory()).signals.length,9);await assert.rejects(()=>caller("admin").advisoryScan(),(e:any)=>e.code==="FORBIDDEN");assert.equal((await caller("super_admin").advisoryScan()).created,0);
 assert.deepEqual((await pool.query(`select status from doc_documents where reference='FIXTURE-OBS'`)).rows,[{status:"signe"}]);
 assert.deepEqual((await pool.query(`select status from order_items where reference='FIXTURE-OBS'`)).rows,[{status:"vehicule_selectionne"}]);
 assert.equal((await pool.query(`select role from users where email='advisory-public@example.invalid'`)).rows[0].role,"user");
 assert.equal((await pool.query(`select count(*)::int as n from engine_events where status='pending' and source='fixture'`)).rows[0].n,25);
 assert.equal((await pool.query(`select count(*)::int as n from engine_events where status='failed' and source='fixture'`)).rows[0].n,1);
 console.log("PASS: real migrated PG aggregates, 9 observations, atomic concurrent dedup, 1 bundled PDG-only in-app notices, access guards, no content or restrictive mutations.");
}finally{await pool.end();}

