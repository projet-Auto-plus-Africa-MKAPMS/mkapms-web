/** Explicit disposable local PostgreSQL only. No provider credentials or network use. */
import assert from "node:assert/strict";
import test from "node:test";
const url=new URL(process.env.NATIVE_CANCELLATION_TEST_DB??"");
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/native_cancellation_fixture");
process.env.DATABASE_URL=url.href;process.env.STRIPE_SECRET_KEY="";process.env.STRIPE_WEBHOOK_SECRET="";
const {pool}=await import("../../db.js");
const {abonnementsRouter}=await import("../abonnements.js");
const testUser={uid:1,role:"user",email:"fixture@example.invalid"};
const ctx={req:{headers:{"user-agent":"Mozilla/5.0 MKAPMSApp/1.7.10 (grandpublic)"}} as never,res:{} as never,user:testUser};
const caller=abonnementsRouter.createCaller(ctx);
try{
 const count=await pool.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");assert.equal(count.rows[0].n,0,'must begin on empty disposable database');
 await pool.query(`CREATE TABLE users(id bigint PRIMARY KEY,stripe_customer_id varchar(128)); CREATE TABLE subscriptions(id bigint PRIMARY KEY,user_id bigint NOT NULL,stripe_subscription_id varchar(256),status text NOT NULL); INSERT INTO users VALUES (1,'cus_fixture'),(2,'cus_other'); INSERT INTO subscriptions VALUES (10,2,'sub_other','active'),(11,1,'sub_duplicate','active'),(12,2,'sub_duplicate','active'),(13,1,'sub_own','active'),(14,1,NULL,'active')`);
 const before=(await pool.query("SELECT * FROM subscriptions ORDER BY id")).rows;
 await test("actual tRPC/PG filters another owner and rejects duplicated provider ID before provider initialization",async()=>{
  const checks=async(id:number,code:string,message:RegExp)=>assert.rejects(caller.cancelRenewal({subscriptionId:id,confirmEndOfPeriod:true}),(e:any)=>e.code===code&&message.test(e.message));
  await checks(10,"NOT_FOUND",/de votre compte/);await checks(11,"PRECONDITION_FAILED",/rapprocher/);await checks(14,"NOT_FOUND",/de votre compte/);
  await checks(13,"PRECONDITION_FAILED",/Prestataire indisponible/);
  assert.deepEqual((await pool.query("SELECT * FROM subscriptions ORDER BY id")).rows,before);
 });
}finally{await pool.end();}
