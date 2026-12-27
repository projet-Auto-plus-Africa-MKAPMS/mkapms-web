/** Runs only on a fresh isolated local PostgreSQL database. No external delivery. */
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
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
 await pool.query(readFileSync(new URL("../../../drizzle/0198_partner_application_dossier.sql",import.meta.url),"utf8"));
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
 assert(notify.rows.some(r=>r.user_id===3&&r.url==="/superadmin/partenaires?tab=candidatures&reference="+a.reference+"&detail=1"));
 assert(notify.rows.some(r=>r.user_id===1&&r.url==="/partenaires/mes-candidatures?reference="+a.reference+"&detail=1"));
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

 // Dossier ouvert depuis une identité professionnelle. Aucun contact externe :
 // les nouveaux échanges sont des écritures locales dans le journal et notifications in-app.
 const garageOwner=partnerEngineRouter.createCaller(ctx("garage",1));
 const d=await garageOwner.candidater({...input,companyName:"Fixture dossier détaillé",contactEmail:"garage@example.invalid",contactPhone:"+4900000000",details:{parcours:"service-automobile",activitesDeclarees:["Réparation mécanique"],equipements:"Pont de test"}});
 const adminDetail=await direction.dossier({reference:d.reference});assert.equal(adminDetail.application.companyName,"Fixture dossier détaillé");assert.deepEqual(adminDetail.documents.received,[]);assert.ok(adminDetail.documents.expected.length);
 assert.equal((await employee.dossier({reference:d.reference})).application.city,"Berlin");
 await assert.rejects(anon.myDossier({reference:d.reference}),{code:"UNAUTHORIZED"});
 await assert.rejects(other.myDossier({reference:d.reference}),{code:"NOT_FOUND"});
 await assert.rejects(other.dossier({reference:d.reference}),{code:"FORBIDDEN"});
 await assert.rejects(employee.dossierEntry({ref:d.reference,kind:"internal_note",body:"interdit"}),{code:"FORBIDDEN"});
 await direction.dossierEntry({ref:d.reference,kind:"internal_note",body:"NOTE INTERNE STRICTE"});
 await direction.dossierEntry({ref:d.reference,kind:"operational",body:"Vérification du rayon",operational:{team:"Équipe fixture",city:"Potsdam",radiusKm:20,services:["garage"]}});
 assert.equal((await garageOwner.myDossier({reference:d.reference})).application.city,"Berlin");
 assert.equal((await direction.dossier({reference:d.reference})).operational?.city,"Potsdam");
 await direction.dossierEntry({ref:d.reference,kind:"response",body:"Merci, dossier à vérifier."});
 await assert.rejects(direction.dossierEntry({ref:c.reference,kind:"response",body:"Non lié"}),{code:"CONFLICT"});
 await direction.dossierEntry({ref:d.reference,kind:"request",body:"Précisez la ville et votre équipement.",fields:["city","detail:equipements"]});
 const pending=await garageOwner.myDossier({reference:d.reference});assert.equal(pending.application.status,"en_examen");assert.ok(pending.request);assert.equal(pending.operational,null);
 assert(!JSON.stringify(pending).includes("NOTE INTERNE STRICTE"));assert(!JSON.stringify(pending).includes("Équipe fixture"));
 assert(pending.entries.every(e=>!["internal_note","operational"].includes(e.kind)));assert(pending.entries.every(e=>!("actorId" in e)));
 await assert.rejects(direction.review({id:d.id,decision:"acceptee",inAppOnly:true}),{code:"CONFLICT"});
 await assert.rejects(other.correctDossier({ref:d.reference,requestId:pending.request!.id,values:{city:"Fausse", "detail:equipements":"Faux"},body:"Interdit"}),{code:"NOT_FOUND"});
 await assert.rejects(garageOwner.correctDossier({ref:d.reference,requestId:pending.request!.id,values:{city:"Potsdam","detail:equipements":"Test",contactEmail:"fraud@example.invalid"},body:"Trop de champs"}),{code:"BAD_REQUEST"});
 await garageOwner.correctDossier({ref:d.reference,requestId:pending.request!.id,values:{city:"Potsdam","detail:equipements":"Deux ponts de test"},body:"Compléments fournis"});
 const after=await direction.dossier({reference:d.reference});assert.equal(after.request,null);assert.equal(after.application.city,"Potsdam");assert.equal(after.application.details?.equipements,"Deux ponts de test");
 const change=after.entries.find(e=>e.kind==="correction");assert(change&&"before" in change&&"after" in change);
 assert(change.before&&typeof change.before==="object"&&"city" in change.before);assert.equal(change.before.city,"Berlin");
 assert(change.after&&typeof change.after==="object"&&"city" in change.after);assert.equal(change.after.city,"Potsdam");
 await assert.rejects(garageOwner.correctDossier({ref:d.reference,requestId:pending.request!.id,values:{city:"Autre","detail:equipements":"Autre"},body:"Rejeu"}),{code:"CONFLICT"});
 await garageOwner.messageDossier({ref:d.reference,body:"Je reste disponible."});
 const n=(await pool.query("SELECT user_id,url,title FROM notifications WHERE title LIKE 'Compléments%' OR title LIKE 'Réponse à votre candidature%'")).rows;
 assert(n.some(r=>r.user_id===1&&r.url.endsWith(d.reference+"&detail=1")));assert(n.some(r=>r.user_id===3&&r.url.endsWith(d.reference+"&detail=1")));
 const accepted=await direction.review({id:d.id,decision:"acceptee",inAppOnly:true,note:"Dossier accepté, à instruire"});assert.equal((await pool.query("SELECT active FROM partners WHERE id=$1",[accepted.partnerId])).rows[0].active,false);
 const acceptedView=await garageOwner.myDossier({reference:d.reference});assert.equal(acceptedView.application.status,"acceptee");assert(acceptedView.entries.some(e=>e.body.includes("Dossier accepté, à instruire")));
 await assert.rejects(direction.dossierEntry({ref:d.reference,kind:"request",body:"Après décision",fields:["city"]}),{code:"CONFLICT"});
  } finally {await pool.end();}
});
