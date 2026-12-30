/** Real migrated, disposable PostgreSQL. All rows synthetic; no customer/payment. */
import assert from "node:assert/strict";
import test from "node:test";
import type {Context} from "../../trpc.js";
const target=new URL(process.env.DATABASE_URL??"postgresql://invalid/none");
assert.ok(["localhost","127.0.0.1"].includes(target.hostname)&&target.pathname==="/test_parts_favorites_fixture","Requires disposable loopback database");
const {db,pool}=await import("../../db.js");
const {users,partsShops,partsCatalog,partsFavorites,annonces,favoris}=await import("../../schema.js");
const {favorisRouter}=await import("../favoris.js");
const {piecesRouter}=await import("../pieces.js");
const {transactionalMail}=await import("../../services/transactional-mail.js");
const {executerSuppression}=await import("../../account-deletion/service.js");
const {and,eq}=await import("drizzle-orm");
assert.equal(transactionalMail().available,false,"Test must not configure real email transport");
const context=(uid:number|null,reviewScope?: "command"|"blocked")=>({user:uid?{uid,role:"user",email:"fixture@example.invalid",reviewScope}:null}) as Context;
const caller=(uid:number|null,reviewScope?: "command"|"blocked")=>favorisRouter.createCaller(context(uid,reviewScope));
const parts=piecesRouter.createCaller(context(null));

test("Owner-scoped parts favourites, visibility/withdrawal, separate vehicle IDs, deletion",async()=>{
 try{
  const [seller,a,b]=await db.insert(users).values([
    {email:"seller-parts-fixture@example.invalid",name:"Seller fixture",role:"pro"},
    {email:"owner-a-parts-fixture@example.invalid",name:"Owner A"},
    {email:"owner-b-parts-fixture@example.invalid",name:"Owner B"}
  ]).returning();
  const [shop,closedShop]=await db.insert(partsShops).values([
    {ownerId:seller.id,nom:"Fixture shop"},
    {ownerId:seller.id,nom:"Inactive fixture shop",active:false}
  ]).returning();
  const [piece,hidden,closed,orphan,cascade]=await db.insert(partsCatalog).values([
    {shopId:shop.id,nom:"Public part fixture",referenceInterne:"FIX-A",prixHt:"10"},
    {shopId:shop.id,nom:"HIDDEN PRIVATE",referenceInterne:"SECRET",prixHt:"10",active:false},
    {shopId:closedShop.id,nom:"HIDDEN SELLER",referenceInterne:"SECRET2",prixHt:"10"},
    {shopId:999999,nom:"HIDDEN ORPHAN",referenceInterne:"SECRET3",prixHt:"10"},
    {shopId:shop.id,nom:"Part to delete",referenceInterne:"FIX-DEL",prixHt:"10"}
  ]).returning();
  // Deliberate cross-table ID overlap proves vehicle and part identity domains are distinct.
  await db.insert(annonces).values({id:piece.id,ownerId:seller.id,titre:"Vehicle fixture",marque:"Fixture",modele:"Fixture",status:"publiee"});
  await assert.rejects(caller(null).minePieces(),/Connexion/);
  await assert.rejects(caller(null).pieceStatus({catalogId:piece.id}),/Connexion/);
  await assert.rejects(caller(null).setPiece({catalogId:piece.id,favori:true}),/Connexion/);
  await assert.rejects(caller(a.id,"command").setPiece({catalogId:piece.id,favori:true}),/démonstration/);
  for(const catalogId of [hidden.id,closed.id,orphan.id,999999]){
    await assert.rejects(caller(a.id).setPiece({catalogId,favori:true}),/disponible/);
  }
  await assert.rejects(caller(a.id).setPiece({catalogId:0,favori:true}));
  // A direct public detail URL and the unfiltered catalogue also enforce visibility.
  for(const id of [hidden.id,closed.id,orphan.id,999999])assert.equal(await parts.part({id}),null);
  assert.equal((await parts.part({id:piece.id}))?.nom,"Public part fixture");
  assert.deepEqual((await parts.catalog({})).items.map(r=>r.id).sort((a,b)=>a-b),[piece.id,cascade.id].sort((a,b)=>a-b));

  // Real concurrent retry reaches the unique database key; no duplicate.
  await Promise.all([caller(a.id).setPiece({catalogId:piece.id,favori:true}),caller(a.id).setPiece({catalogId:piece.id,favori:true})]);
  assert.equal((await db.select().from(partsFavorites)).length,1);
  assert.deepEqual(await caller(a.id).pieceStatus({catalogId:piece.id}),{favori:true});
  assert.deepEqual(await caller(b.id).pieceStatus({catalogId:piece.id}),{favori:false});
  assert.equal((await caller(b.id).minePieces()).length,0);
  assert.equal((await caller(a.id).mine()).length,0);
  await caller(a.id).set({annonceId:piece.id,favori:true});
  assert.equal((await caller(a.id).mine()).length,1);
  assert.equal((await caller(a.id).minePieces()).length,1);
  const row=(await caller(a.id).minePieces())[0];
  assert.deepEqual(row,{catalogId:piece.id,available:true,nom:"Public part fixture",reference:"FIX-A",photoUrl:null});
  await caller(b.id).setPiece({catalogId:piece.id,favori:false}); // not A's bookmark
  assert.equal((await caller(a.id).minePieces()).length,1);
  await caller(b.id).setPiece({catalogId:piece.id,favori:true});

  // Withdrawing a part or seller retains a REMOVE option without leaking names.
  await db.update(partsCatalog).set({active:false,nom:"PRIVATE AFTER WITHDRAWAL"}).where(eq(partsCatalog.id,piece.id));
  assert.deepEqual(await caller(a.id).minePieces(),[{catalogId:piece.id,available:false}]);
  await assert.rejects(caller(a.id).setPiece({catalogId:piece.id,favori:true}),/disponible/);
  await db.update(partsCatalog).set({active:true}).where(eq(partsCatalog.id,piece.id));
  await db.update(partsShops).set({active:false}).where(eq(partsShops.id,shop.id));
  assert.deepEqual(await caller(a.id).minePieces(),[{catalogId:piece.id,available:false}]);
  assert.equal(await parts.part({id:piece.id}),null);
  await caller(a.id).setPiece({catalogId:piece.id,favori:false});
  await caller(a.id).setPiece({catalogId:piece.id,favori:false});
  assert.equal((await caller(a.id).minePieces()).length,0);
  assert.equal((await caller(a.id).mine()).length,1);
  assert.equal((await caller(b.id).minePieces()).length,1);
  await db.update(partsShops).set({active:true}).where(eq(partsShops.id,shop.id));
  await caller(a.id).setPiece({catalogId:cascade.id,favori:true});
  await db.delete(partsCatalog).where(eq(partsCatalog.id,cascade.id));
  assert.equal((await caller(a.id).minePieces()).length,0);

  // The actual account-deletion engine removes personal preferences even though
  // its anonymized users row survives; the other account and product are intact.
  await caller(a.id).setPiece({catalogId:piece.id,favori:true});
  const eff=await executerSuppression(a.id,a.id,null);
  assert.equal(eff?.detail.parts_favorites,1);
  assert.equal((await db.select().from(partsFavorites).where(eq(partsFavorites.userId,a.id))).length,0);
  assert.equal((await db.select().from(favoris).where(eq(favoris.userId,a.id))).length,0);
  assert.equal((await db.select().from(partsFavorites).where(and(eq(partsFavorites.userId,b.id),eq(partsFavorites.catalogId,piece.id)))).length,1);
  await assert.rejects(caller(a.id).setPiece({catalogId:piece.id,favori:true}),/Connexion/);
  assert.equal((await parts.part({id:piece.id}))?.id,piece.id);
  // Physical account deletion has FK cascade too, independent of erasure registry.
  await db.delete(users).where(eq(users.id,b.id));
  assert.equal((await db.select().from(partsFavorites)).length,0);
 }finally{await pool.end();}
});
