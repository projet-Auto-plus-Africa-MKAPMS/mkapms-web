import assert from "node:assert/strict";
// Deliberately refuse to run unless caller explicitly points both vars at a disposable test DB.
if(!process.env.TEST_DATABASE_URL||process.env.DATABASE_URL!==process.env.TEST_DATABASE_URL)throw Error("Disposable TEST_DATABASE_URL and matching DATABASE_URL required.");
const target=new URL(process.env.TEST_DATABASE_URL);
assert(["postgres:","postgresql:"].includes(target.protocol)&&["localhost","127.0.0.1","[::1]"].includes(target.hostname)&&target.pathname==="/test_badges_mine","Unsafe badge fixture database target.");
const {db}=await import("../../db.js");const {badges,badgeAttributions,users}=await import("../../schema.js");const {badgesRouter}=await import("../badges.js");const {eq}=await import("drizzle-orm");
const key=`badge-fixture-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const [a]=await db.insert(users).values({email:`${key}-a@example.invalid`,name:"Fixture A"}).returning();const [b]=await db.insert(users).values({email:`${key}-b@example.invalid`,name:"Fixture B"}).returning();
const [badge]=await db.insert(badges).values({code:key,nom:"Fixture badge",description:"Fixture",criteres:"Internal fixture"}).returning();
try{
 await db.insert(badgeAttributions).values({badgeId:badge.id,userId:a.id,awardedBy:b.id});
 const aCaller=badgesRouter.createCaller({req:{} as never,res:{} as never,user:{uid:a.id,role:"pro",email:a.email}});const bCaller=badgesRouter.createCaller({req:{} as never,res:{} as never,user:{uid:b.id,role:"pro",email:b.email}});const guest=badgesRouter.createCaller({req:{} as never,res:{} as never,user:null});
 const own=await aCaller.mine();assert.equal(own.length,1);assert.equal(own[0].code,key);assert.deepEqual(Object.keys(own[0]).sort(),["awardedAt","code","description","id","nom"].sort());assert.equal((await bCaller.mine()).length,0);await assert.rejects(guest.mine());console.log("PASS owner badge projection, other owner empty and guest blocked");
}finally{await db.delete(badgeAttributions).where(eq(badgeAttributions.badgeId,badge.id));await db.delete(badges).where(eq(badges.id,badge.id));await db.delete(users).where(eq(users.id,a.id));await db.delete(users).where(eq(users.id,b.id));}
process.exit(0);
