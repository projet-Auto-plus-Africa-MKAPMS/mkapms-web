/** Real PostgreSQL fixture only. Run after migrations; no external provider or payment. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db,pool } from "../../db.js";
import { users } from "../../schema.js";
import { notifyPersonalReminderInApp,setUserPrefs } from "../../notification-os/index.js";
import { schedulerOsRouter,processPersonalReminder,listTasks,tick,schedulerTasks,PERSONAL_REMINDER_TYPE } from "../index.js";
import type { Context } from "../../trpc.js";

const url=new URL(process.env.DATABASE_URL||"http://invalid");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname==="/test_ia_reminders"&&(url.port==="55432"||(url.port==="5432"&&url.username==="univers_test"&&url.password==="disposable_ci_fixture")),"Test requires isolated fixture");
const a=902511,b=902512;
const caller=(uid:number,role:string)=>schedulerOsRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role,email:"reminder-fixture@example.test"}} as Context);
const A=caller(a,"user"),B=caller(b,"user");
const date=new Date(Date.now()+180_000),future=new Date(date.getTime()+1000);
const input=(uid:number,title:string)=>({sessionUserId:uid,requestId:randomUUID(),title,runAt:date.toISOString()});
const count=async(uid:number)=>Number((await pool.query("SELECT count(*)::int AS n FROM notifications WHERE user_id=$1 AND title='Rappel AL-HUDHUD·M'",[uid])).rows[0].n);
try{
  await db.insert(users).values([{id:a,email:"reminder-a@example.test",name:"Rappel A",role:"user"},{id:b,email:"reminder-b@example.test",name:"Rappel B",role:"user"}]);
  const request=input(a,"Dossier privé A");
  const [first,retry]=await Promise.all([A.createPersonalReminder(request),A.createPersonalReminder(request)]);
  assert.equal(first.id,retry.id,"Concurrent identical request is idempotent");
  await assert.rejects(A.createPersonalReminder({...request,requestId:randomUUID()}),"Equivalent pending reminder does not create duplicate");
  await assert.rejects(A.createPersonalReminder({...request,title:"Different"}));
  await assert.rejects(B.personalReminders({sessionUserId:a}));
  await assert.rejects(B.createPersonalReminder(request));
  await assert.rejects(B.cancelPersonalReminder({sessionUserId:b,id:first.id}));
  assert.equal((await B.personalReminders({sessionUserId:b})).length,0);
  assert.equal((await listTasks()).some(row=>row.taskType===PERSONAL_REMINDER_TYPE),false,"No private titles in global admin list");
  await assert.rejects(B.schedule({taskType:PERSONAL_REMINDER_TYPE,runAt:date.toISOString(),payload:{event:"paiement"}}));
  await assert.rejects(B.schedule({taskType:"rappel",runAt:date.toISOString(),payload:{event:PERSONAL_REMINDER_TYPE}}));
  await assert.rejects(A.createPersonalReminder({...input(a,"Event interdit"),event:"paiement"} as never));
  await assert.rejects(A.createPersonalReminder({...input(a,"X"),runAt:new Date().toISOString()}));
  await assert.rejects(A.createPersonalReminder(input(a,"x".repeat(121))));
  await assert.rejects(A.createPersonalReminder({...input(a,"X"),runAt:new Date(Date.now()+367*86400_000).toISOString()}));
  const canceled=await A.createPersonalReminder(input(a,"Annuler"));
  assert.equal((await A.cancelPersonalReminder({sessionUserId:a,id:canceled.id})).status,"cancelled");
  assert.equal((await A.cancelPersonalReminder({sessionUserId:a,id:canceled.id})).status,"cancelled");
  assert.equal(await processPersonalReminder(canceled.id,future),false);
  assert.equal(await processPersonalReminder(first.id,new Date()),false,"No early notification");
  assert.equal(await count(a),0);
  // Failure rolls back notification insert, permitting a safe retry.
  await assert.rejects(db.transaction(async tx=>{await notifyPersonalReminderInApp(tx,{userId:a,title:"Échec simulé"});throw Error("rollback fixture");}));
  assert.equal(await count(a),0);
  const completed=await Promise.all([processPersonalReminder(first.id,future),processPersonalReminder(first.id,future)]);
  assert.equal(completed.filter(Boolean).length,1,"Only one concurrent scheduler tick delivers");
  assert.equal(await count(a),1);
  assert.equal((await A.personalReminders({sessionUserId:a})).find(row=>row.id===first.id)?.delivery,"created");
  assert.equal(await processPersonalReminder(first.id,future),false);
  assert.equal(await count(a),1);
  await setUserPrefs(b,{inappEnabled:false});
  const muted=await B.createPersonalReminder(input(b,"Rappel B désactivé"));
  assert.equal(await processPersonalReminder(muted.id,future),true);
  assert.equal(await count(b),0);
  assert.equal((await B.personalReminders({sessionUserId:b})).find(row=>row.id===muted.id)?.delivery,"muted");
  assert.equal((await B.personalReminders({sessionUserId:b})).some(row=>row.title.includes("Dossier privé A")),false);
  // Active reminders must remain visible even after >100 older closed records.
  const active=await A.createPersonalReminder(input(a,"Rappel actif ancien"));
  await db.insert(schedulerTasks).values(Array.from({length:105},(_,i)=>({taskType:PERSONAL_REMINDER_TYPE,userId:a,runAt:date,status:"done",payload:{title:`Historique fixture ${i}`,requestId:randomUUID()}})));
  const visible=await A.personalReminders({sessionUserId:a});
  assert.equal(visible.length,100);assert(visible.some(r=>r.id===active.id&&r.status==="pending"));
  assert.equal(visible[0]?.id,active.id);
  const ticks=await Promise.all([tick(future),tick(future)]);
  assert.equal(ticks.reduce((n,r)=>n+r.processed,0),1,"Le tick réel traite le rappel une fois.");
  assert.equal(await count(a),2);
  console.log("PASS : rappel, échéance, annulation, isolation compte, validation stricte, rollback, idempotence et préférence notification.");
}finally{await pool.end();}
