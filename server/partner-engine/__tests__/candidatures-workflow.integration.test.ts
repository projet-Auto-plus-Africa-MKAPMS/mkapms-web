/** Runs only on a fresh isolated local PostgreSQL database. No external delivery. */
import assert from "node:assert/strict";
import {test} from "node:test";
import {partnerNotificationDestination} from "../../../client/src/lib/partnerNotificationDestination.js";
const raw=process.env.TEST_PARTNER_CANDIDATURE_DB;
test("compatibilité ciblée des anciennes notifications",()=>{
 assert.equal(partnerNotificationDestination({type:"systeme",title:"Nouvelle candidature partenaire — garage",url:"/superadmin/partenaires"}),"/superadmin/partenaires?tab=candidatures");
 assert.equal(partnerNotificationDestination({type:"message",title:"Nouvelle candidature partenaire — garage",url:"/superadmin/partenaires"}),"/superadmin/partenaires");
 assert.equal(partnerNotificationDestination({type:"systeme",title:"Réseau",url:"/superadmin/partenaires"}),"/superadmin/partenaires");
 assert.equal(partnerNotificationDestination({type:"systeme",title:"Candidature partenaire — acceptée",url:"/pro/devenir-partenaire"}),"/partenaires/mes-candidatures");
});
test("candidatures réelles : dépôt, notification ciblée, séparation des comptes et décision atomique",{skip:!raw},async()=>{
 const url=new URL(raw!);
 assert(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname==="/test_partner_candidatures"&&!url.search&&!url.hash,"Base locale jetable uniquement");
 process.env.DATABASE_URL=url.href;
 const {pool}=await import("../../db.js");
 const {partnerEngineRouter}=await import("../index.js");
 type Context=import("../../trpc.js").Context;
 const ctx=(role:string|null,uid=1):Context=>({user:role?{uid,role,email:"fixture@example.test"}:null,req:{} as Context["req"],res:{} as Context["res"]});
 try {
    await pool.query(`CREATE TABLE partner_applications (
      id serial PRIMARY KEY,reference varchar(24) NOT NULL UNIQUE,user_id integer,company_name varchar(180) NOT NULL,
      profession varchar(48) NOT NULL,country_code varchar(4) NOT NULL DEFAULT 'FR',city varchar(120),zone_radius_km integer,
      services jsonb NOT NULL DEFAULT '[]',contact_name varchar(160),contact_email varchar(255),contact_phone varchar(32),
      message text,details jsonb,status varchar(16) NOT NULL DEFAULT 'recue',opportunity_id integer,reviewed_by integer,
      reviewed_at timestamp,review_note text,partner_id integer,created_at timestamp NOT NULL DEFAULT now(),updated_at timestamp DEFAULT now()
    )`);

 await pool.query(`
 CREATE TABLE users(id serial PRIMARY KEY,role text);
 INSERT INTO users(id,role) VALUES(1,'user'),(2,'user'),(3,'super_admin'),(4,'employee');
 CREATE TABLE notifications(id serial PRIMARY KEY,user_id int NOT NULL,type varchar(48) NOT NULL,title varchar(160) NOT NULL,body text,url varchar(255),read boolean NOT NULL DEFAULT false,created_at timestamp NOT NULL DEFAULT now());
 CREATE TABLE country_countries(code varchar(2) PRIMARY KEY,code3 varchar(3),name_fr varchar(120) NOT NULL,name_en varchar(120),default_language varchar(8) NOT NULL DEFAULT 'fr',available_languages jsonb NOT NULL DEFAULT '["fr"]',default_currency varchar(4) NOT NULL,tva_rate numeric NOT NULL DEFAULT 0,phone_prefix varchar(6),timezone varchar(48) NOT NULL DEFAULT 'UTC',address_format jsonb DEFAULT '{}',payment_methods jsonb NOT NULL DEFAULT '[]',required_docs jsonb NOT NULL DEFAULT '[]',universes_enabled jsonb NOT NULL DEFAULT '["auto"]',regulations jsonb DEFAULT '{}',active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
 INSERT INTO country_countries(code,name_fr,default_currency) VALUES('DE','Allemagne','EUR');
 CREATE TABLE partners(id serial PRIMARY KEY,name varchar(160) NOT NULL,type text NOT NULL DEFAULT 'autre',country varchar(4),contact_email varchar(255),contact_phone varchar(32),rating numeric DEFAULT 0,active boolean NOT NULL DEFAULT true,notes text,created_at timestamp NOT NULL DEFAULT now(),updated_at timestamp NOT NULL DEFAULT now());
 CREATE TABLE partner_coverage(id serial PRIMARY KEY,partner_id int NOT NULL,service varchar(48) NOT NULL,country_code varchar(4) NOT NULL DEFAULT 'FR',city varchar(120),radius_km int,status varchar(16) NOT NULL DEFAULT 'active',created_at timestamp NOT NULL DEFAULT now());
 INSERT INTO partners(name,type,active) VALUES('Existing fixture','garage',true);
 `);
 const owner=partnerEngineRouter.createCaller(ctx("user",1));
 const other=partnerEngineRouter.createCaller(ctx("user",2));
 const anon=partnerEngineRouter.createCaller(ctx(null));
 const direction=partnerEngineRouter.createCaller(ctx("super_admin",3));
 const employee=partnerEngineRouter.createCaller(ctx("employee",4));
 const input={companyName:"Fixture Garage Berlin",profession:"garage",countryCode:"DE",city:"Berlin",zoneRadiusKm:30,services:["garage"]};
 const a=await owner.candidater(input), b=await other.candidater({...input,companyName:"Fixture B"}), c=await anon.candidater({...input,companyName:"Fixture anon"});
 assert.equal(a.status,"recue");
 assert.deepEqual((await owner.mineApplications()).map(x=>x.reference),[a.reference]);
 assert.deepEqual(await other.mineApplications({reference:a.reference}),[]);
 assert.deepEqual(await owner.mineApplications({reference:c.reference}),[]);
 await assert.rejects(anon.mineApplications(),{code:"UNAUTHORIZED"});
 await assert.rejects(owner.applications(),{code:"FORBIDDEN"});
 await assert.rejects(employee.review({id:a.id,decision:"acceptee"}),{code:"FORBIDDEN"});
 const list=await direction.applications({reference:a.reference});assert.equal(list.length,1);assert.equal(list[0].id,a.id);
 const notify=await pool.query("SELECT user_id,url FROM notifications ORDER BY id");
 assert(notify.rows.some(r=>r.user_id===3&&r.url==="/superadmin/partenaires?tab=candidatures&reference="+a.reference));
 assert(notify.rows.some(r=>r.user_id===1&&r.url==="/partenaires/mes-candidatures?reference="+a.reference));
 await direction.review({id:a.id,decision:"en_examen"});
 assert.equal((await owner.mineApplications())[0].status,"en_examen");
 const [x,y]=await Promise.all([direction.review({id:a.id,decision:"acceptee"}),direction.review({id:a.id,decision:"acceptee"})]);
 assert.equal(x.partnerId,y.partnerId);
 assert.equal((await owner.mineApplications())[0].status,"acceptee");
 assert.deepEqual(await other.mineApplications({reference:a.reference}),[]);
 assert.equal((await pool.query("SELECT count(*)::int AS n FROM partners")).rows[0].n,2);
 assert.equal((await pool.query("SELECT active FROM partners WHERE id=$1",[x.partnerId])).rows[0].active,false);
 assert.equal((await pool.query("SELECT active FROM partners WHERE name='Existing fixture'")).rows[0].active,true);
 assert.equal((await pool.query("SELECT count(*)::int AS n FROM partner_coverage WHERE partner_id=$1",[x.partnerId])).rows[0].n,1);
 await assert.rejects(direction.review({id:a.id,decision:"refusee"}),/décision définitive/);
 await direction.review({id:b.id,decision:"refusee"});
 assert.equal((await other.mineApplications())[0].status,"refusee");
 assert.equal((await pool.query("SELECT count(*)::int AS n FROM notifications WHERE user_id=1 AND title LIKE '%acceptée%'")).rows[0].n,1);
 assert.deepEqual(Object.keys((await owner.mineApplications())[0]).sort(),["reference","companyName","profession","countryCode","city","status","createdAt","reviewedAt"].sort());
 } finally {await pool.end();}
});
