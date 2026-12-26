import { test } from "node:test";
import assert from "node:assert/strict";
import { PgDialect } from "drizzle-orm/pg-core";
import { and, eq, ilike } from "drizzle-orm";
import { annoncesRouter } from "../annonces.js";
import { db, pool } from "../../db.js";
import { annonces } from "../../schema.js";
import { comparableExactSql } from "../../modules/comparable-exact.js";
import { normaliserComparable } from "@shared/comparable-exact.js";

test("accented exact marque/model predicates are parameterized before LIMIT and preserve market scope",()=>{
 const q = db.select({id:annonces.id}).from(annonces).where(and(eq(annonces.status,"publiee"),eq(annonces.type,"vente"),eq(annonces.pays,"FR"),eq(annonces.devise,"EUR"),comparableExactSql(annonces.marque,"citroen"),comparableExactSql(annonces.modele," C3 "),comparableExactSql(annonces.ville,"Saint Étienne"))).limit(50).toSQL();
 assert.match(q.sql, /normalize\("annonces"\."marque", NFD\)/i);
 assert.match(q.sql, /normalize\("annonces"\."modele", NFD\)/i);
 assert.match(q.sql, /normalize\("annonces"\."ville", NFD\)/i);
 assert.match(q.sql,/where.*pays.*devise.*normalize.*limit/i);
 assert.ok(q.params.includes("citroen")&&q.params.includes("c3")&&q.params.includes("saint etienne"));
 assert.ok(q.params.includes("FR")&&q.params.includes("EUR"));
 assert.equal(q.params.at(-1),50);
 assert.equal(normaliserComparable("  CITROËN  "),"citroen");
 assert.equal(normaliserComparable("Citroe\u0308n"),"citroen");
 assert.notEqual(normaliserComparable("C3"),normaliserComparable("C3 Aircross"));
 assert.notEqual(normaliserComparable("C-HR"),normaliserComparable("CHR"));
 const weird="X' OR 1=1 --";
 const param = new PgDialect().sqlToQuery(comparableExactSql(annonces.marque,weird));
 assert.ok(!param.sql.includes("1=1"));
 assert.ok(param.params.includes(normaliserComparable(weird)));
 assert.match(new PgDialect().sqlToQuery(ilike(annonces.marque,"%Citroen%")).sql,/ilike/i);
});


test("actual list endpoint uses exact SQL before paging and leaves ordinary search unchanged",async()=>{
 const caller=annoncesRouter.createCaller({req:{} as never,res:{} as never,user:null});
 const objet=pool as unknown as {query:(...args:unknown[])=>Promise<unknown>}; const original=objet.query;
 const requetes:{sql:string;params:unknown[]}[]=[];
 objet.query=async (...args:unknown[])=>{
   const sql=typeof args[0]==="string"?args[0]:String((args[0] as {text?:string})?.text);
   const params=(Array.isArray(args[1])?args[1]:[]) as unknown[];
   if(sql.includes('from "annonces"')){
    requetes.push({sql,params});
    return {rows:sql.includes("count(*)")?[[0]]:[]};
   }
   // Ignore only analytics fixture; no real DB or writes.
   if(sql.includes('insert into'))return {rows:[]};
   throw new Error("Unexpected SQL fixture");
 };
 try{
  await caller.list({type:"vente",marque:"Citroen",modele:"C3",ville:"Saint Étienne",pays:"FR",devise:"EUR",comparablesExacts:true,limit:50});
  assert.equal(requetes.length,2);
  for(const r of requetes){
   assert.match(r.sql,/normalize\("annonces"\."marque", NFD\)/i);
   assert.match(r.sql,/normalize\("annonces"\."modele", NFD\)/i);
   assert.match(r.sql,/normalize\("annonces"\."ville", NFD\)/i);
   assert.ok(r.params.includes("citroen")&&r.params.includes("c3")&&r.params.includes("saint etienne"));
  }
  assert.match(requetes[0].sql,/where.*normalize.*limit/i);
  requetes.length=0;
  await caller.list({type:"vente",marque:"Citroen",modele:"C3"});
  assert.match(requetes[0].sql,/ilike/i);assert.doesNotMatch(requetes[0].sql,/normalize/i);
  assert.ok(requetes[0].params.includes("%Citroen%"));
 }finally{objet.query=original;}
});

// CI PostgreSQL 16 isolated service: only CTE literal fixture, no real data,
// no inserts, no provider, no permanent database changes.
test("PostgreSQL actual accent matching occurs before LIMIT", {skip: process.env.MARKET_COMPARABLE_SQL_TEST !== "1"}, async()=>{
 const { sql } = await import("drizzle-orm");
 const predMarque=comparableExactSql(sql`fixture.marque`,"Citroen");
 const predModele=comparableExactSql(sql`fixture.modele`,"C3");
 const req=new PgDialect().sqlToQuery(sql`
   with fixture(id,marque,modele,pays,devise) as (values
     (10,'Citroën','C3 Aircross','FR','EUR'),
     (9,'Citroën','C3','GN','EUR'),
     (8,'Citroën','C3','FR','GNF'),
     (7,'CITROËN','C3','FR','EUR'),
     (6,'Citroen','C3','FR','EUR'))
   select id from fixture where ${predMarque} and ${predModele}
   and pays='FR' and devise='EUR' order by id desc limit 1
 `);
 const result=await pool.query(req.sql,req.params);
 assert.deepEqual(result.rows,[{id:7}]);
 await pool.end();
});
