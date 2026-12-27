import {sql} from 'drizzle-orm';
import {TRPCError} from '@trpc/server';
import {db} from './db.js';
import {users} from './schema.js';

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Both public password registrations and Google creation use the same normalized email lock. */
export async function lockRegistrationEmail(tx:Tx,email:string){
 await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'google:email:'+email.toLowerCase()}))`);
}
export async function createPasswordAccount(values:typeof users.$inferInsert){
 const email=values.email.toLowerCase();
 return db.transaction(async(tx)=>{
  await lockRegistrationEmail(tx,email);
  const existing=await tx.select({id:users.id}).from(users).where(sql`lower(${users.email})=${email}`).limit(1).for('update');
  if(existing.length)throw new TRPCError({code:'CONFLICT',message:'Email déjà utilisé'});
  const [created]=await tx.insert(users).values({...values,email}).returning();
  return created;
 });
}
/** Historic duplicate emails remain untouched; never pick an arbitrary account for password sign-in. */
export async function findUniquePasswordAccount(email:string){
 const rows=await db.select().from(users).where(sql`lower(${users.email})=${email.toLowerCase()}`).limit(2);
 return rows.length===1?rows[0]:undefined;
}
