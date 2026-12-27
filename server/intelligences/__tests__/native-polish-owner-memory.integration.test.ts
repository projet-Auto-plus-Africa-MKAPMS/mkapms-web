/** Real PostgreSQL isolated native-polish owner-memory regression; no provider or live data. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("native IA personal memory and vocabulary remain isolated by authenticated owner", async()=>{
 const url=new URL(process.env.NATIVE_OWNER_MEMORY_TEST_DB||"");
 assert(["127.0.0.1","localhost"].includes(url.hostname)&&url.pathname==="/native_owner_memory_fixture","Dedicated local fixture DB required");
 process.env.DATABASE_URL=url.href;
 const realFetch=globalThis.fetch;
 let external=0;
 globalThis.fetch=(async()=>{external++;throw new Error("No external provider in owner memory fixture");}) as typeof fetch;
 const {pool}=await import("../../db.js");
 try{
  const ddl=readFileSync(new URL("../../../drizzle/0119_intelligences_memoire_fichiers_rag.sql",import.meta.url),"utf8").split("--> statement-breakpoint").slice(0,3);
  assert.equal(ddl.length,3);
  for(const sql of ddl)await pool.query(sql);
  const {intelligencesRouter}=await import("../index.js");
  const memoire=await import("../memoire-utilisateur.js");
  const caller=(uid:number,role="user",reviewScope:null|"intelligence"=null)=>intelligencesRouter.createCaller({req:{} as never,res:{} as never,user:{uid,role,email:`fixture-${uid}@example.invalid`,reviewScope}});
  const a=caller(1001),b=caller(1002),pdg=caller(1003,"super_admin"),review=caller(1004,"user","intelligence");
  const guest=intelligencesRouter.createCaller({req:{} as never,res:{} as never,user:null});
  const ea=await a.memoireUtilisateurEcrire({categorie:"preference",cle:"native-dictation",contenu:"ALPHA-FIXTURE"});
  const eb=await b.memoireUtilisateurEcrire({categorie:"preference",cle:"native-dictation",contenu:"BETA-FIXTURE"});
  const ep=await pdg.memoireUtilisateurEcrire({categorie:"preference",cle:"native-dictation",contenu:"PDG-FIXTURE"});
  assert(new Set([ea.id,eb.id,ep.id]).size===3);
  for(const [owner,id,expected] of [[a,1001,"ALPHA-FIXTURE"],[b,1002,"BETA-FIXTURE"],[pdg,1003,"PDG-FIXTURE"]] as const){
   const rows=await owner.memoireUtilisateurListe({categorie:"preference"});
   assert.equal(rows.length,1);assert.equal(rows[0].userId,id);assert.equal(rows[0].contenu,expected);
   assert.deepEqual(await memoire.vocabulaireDictee(id),[expected]);
   assert.deepEqual(await memoire.contexteInjectable(id),[`[preference] native-dictation : ${expected}`]);
  }
  await assert.rejects(a.memoireUtilisateurModifier({id:eb.id,contenu:"CROSS-OWNER"}));
  await assert.rejects(pdg.memoireUtilisateurSupprimer({id:ea.id}));
  await assert.rejects(b.memoireUtilisateurSupprimer({id:ep.id}));
  await assert.rejects(guest.memoireUtilisateurListe(undefined),{code:"UNAUTHORIZED"});
  await assert.rejects(review.memoireUtilisateurListe(undefined),{code:"FORBIDDEN"});
  await assert.rejects(review.memoireUtilisateurEcrire({categorie:"preference",cle:"bad",contenu:"NO"}),{code:"FORBIDDEN"});
  const updated=await a.memoireUtilisateurModifier({id:ea.id,contenu:"ALPHA-UPDATED"});
  assert.equal(updated.contenu,"ALPHA-UPDATED");
  assert.deepEqual(await memoire.vocabulaireDictee(1002),["BETA-FIXTURE"]);
  assert.deepEqual(await memoire.vocabulaireDictee(1003),["PDG-FIXTURE"]);
  await a.memoireUtilisateurSupprimer({id:ea.id});
  assert.deepEqual(await a.memoireUtilisateurListe(undefined),[]);
  assert.equal((await b.memoireUtilisateurListe(undefined))[0].id,eb.id);
  assert.equal(external,0);
 }finally{globalThis.fetch=realFetch;await pool.end();}
});
