/** Tests synthétiques exclusivement sur le PostgreSQL jetable CI. */
import assert from "node:assert/strict";
import { test } from "node:test";

const uri=process.env.AI_REPORT_TEST_DB;
test("signalement IA ciblé (droits, nonce, quota, confidentialité et audit)",{skip:!uri},async()=>{
 const url=new URL(uri!);
 assert(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname==="/core_ai_test","Base de test jetable obligatoire");
 process.env.DATABASE_URL=uri;
 const {pool}=await import("../../db.js");
 const {recordResponseReport,readResponseReport,responseReportInput}=await import("../response-reports.js");
 const c=await pool.connect();
 try {
  await c.query("BEGIN");
  await c.query(`
   CREATE TEMP TABLE in_sessions(id integer PRIMARY KEY,user_id integer,cote text,visiteur text) ON COMMIT DROP;
   CREATE TEMP TABLE in_messages(id bigint PRIMARY KEY,session_id integer,role text,ok boolean,contenu text,trace_id text,cote text) ON COMMIT DROP;
   CREATE TEMP TABLE support_tickets(id serial PRIMARY KEY,user_id integer,contact_nom text,contact_email text,sujet text,message text,priority text,status text) ON COMMIT DROP;
   CREATE TEMP TABLE signalements(user_id integer,type text,ref_type text,description text,ticket_id integer,status text,created_at timestamptz NOT NULL DEFAULT now()) ON COMMIT DROP;
   CREATE TEMP TABLE audit_logs(actor_id integer,action text,entity_type text,entity_id integer) ON COMMIT DROP;
   INSERT INTO in_sessions VALUES(1,7,'public','u7'),(2,NULL,'public','visitor-a'),(3,8,'public','u8');
   INSERT INTO in_messages VALUES(100,1,'usager',true,'QUESTION_SECRETE','q','public'),(101,1,'moteur',true,'REPONSE_SECRETE'||repeat('x',2200),'a','public'),
   (102,1,'moteur',false,'failure','f','public'),(201,2,'moteur',true,'ANONYME_SECRET','8c98bb27-a82a-4fdb-a35e-37a719a84ed5','public'),
   (301,3,'moteur',true,'AUTRE_COMPTE','other','public');
   INSERT INTO in_messages SELECT i,1,'moteur',true,'test','t'||i,'public' FROM generate_series(103,108) i;
  `);
  const owner={userId:7,email:"fixture@example.test",visitor:"u7"};
  const guest={userId:null,email:null,visitor:"visitor-a"};
  const nonce="8c98bb27-a82a-4fdb-a35e-37a719a84ed5";
  const report={sessionId:1,responseId:101,reason:"dangereux"} as const;
  const code=(v:string)=>(e:unknown)=>typeof e==="object"&&e!==null&&"code" in e&&e.code===v;
  assert.equal(responseReportInput.safeParse({...report,content:"private"}).success,false);
  assert.equal(responseReportInput.safeParse({...report,reason:"free text"}).success,false);
  await assert.rejects(recordResponseReport(c,report,{...owner,userId:8}),code("NOT_FOUND"));
  await assert.rejects(recordResponseReport(c,{...report,responseId:100},owner),code("NOT_FOUND"));
  await assert.rejects(recordResponseReport(c,{...report,responseId:102},owner),code("NOT_FOUND"));
  await assert.rejects(recordResponseReport(c,{...report,sessionId:3,responseId:301},owner),code("NOT_FOUND"));
  await assert.rejects(recordResponseReport(c,{...report,sessionId:2,responseId:201},guest),code("NOT_FOUND"));
  const anonReport={sessionId:2,responseId:201,reportRef:nonce,reason:"confidentialite"} as const;
  await assert.rejects(recordResponseReport(c,{...anonReport,reportRef:"8c98bb27-a82a-4fdb-a35e-37a719a84ed6"},guest),code("NOT_FOUND"));
  await assert.rejects(recordResponseReport(c,anonReport,{...guest,visitor:"visitor-b"}),code("NOT_FOUND"));
  await assert.rejects(recordResponseReport(c,anonReport,owner),code("NOT_FOUND"));
  const first=await recordResponseReport(c,report,owner);
  assert.equal(first.alreadyReported,false);
  assert.deepEqual(await recordResponseReport(c,report,owner),{ticketId:first.ticketId,alreadyReported:true});
  const anonymous=await recordResponseReport(c,anonReport,guest);
  assert.notEqual(anonymous.ticketId,first.ticketId);
  const tickets=(await c.query("SELECT * FROM support_tickets ORDER BY id")).rows;
  assert.equal(tickets.length,2);
  assert.equal(tickets[1].user_id,null);assert.equal(tickets[1].contact_email,"");
  assert.doesNotMatch(JSON.stringify(tickets),/QUESTION_SECRETE|REPONSE_SECRETE|ANONYME_SECRET|AUTRE_COMPTE/);
  const read=await readResponseReport(c,first.ticketId,99);
  assert.equal(read.reference,"101");assert.equal(read.extrait?.length,2000);assert(read.extrait?.startsWith("REPONSE_SECRETE"));assert(read.tronque);
  assert.doesNotMatch(JSON.stringify(read),/QUESTION_SECRETE|ANONYME_SECRET|AUTRE_COMPTE/);
  for(let id=103;id<=106;id++)await recordResponseReport(c,{...report,responseId:id},owner);
  await assert.rejects(recordResponseReport(c,{...report,responseId:107},owner),code("TOO_MANY_REQUESTS"));
  assert.equal((await recordResponseReport(c,report,owner)).ticketId,first.ticketId);
  await assert.rejects(readResponseReport(c,9999,99),code("NOT_FOUND"));
  await c.query("DELETE FROM in_messages WHERE id=101");
  assert.equal((await readResponseReport(c,first.ticketId,99)).extrait,null);
  const audit=(await c.query("SELECT * FROM audit_logs")).rows;
  assert.equal(audit.filter(a=>a.action==="ia.response.report").length,6);
  assert.equal(audit.filter(a=>a.action==="ia.response.review"&&a.actor_id===99).length,2);
  assert.doesNotMatch(JSON.stringify(audit),/QUESTION_SECRETE|REPONSE_SECRETE|ANONYME_SECRET|AUTRE_COMPTE/);
 }finally{await c.query("ROLLBACK");c.release();await pool.end();}
});
