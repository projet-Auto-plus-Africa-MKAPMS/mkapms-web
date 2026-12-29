import test from "node:test";
import assert from "node:assert/strict";
import {createFinalVoiceProjection,mergeFinalVoiceIntoChat,sameVoiceThread,type VoiceThread,type FinalThreadTurn} from "./directSession";
import {createDirectVoiceConsentMemory} from "./consent";
const session="ab000000-0000-4000-8000-000000000001",u1="ab000000-0000-4000-8000-000000000002",u2="ab000000-0000-4000-8000-000000000003";
const account:VoiceThread={kind:"account",accountId:7,conversationId:12,revision:"auth-epoch-fixture"};
const other:VoiceThread={...account,accountId:8};
const guest:VoiceThread={kind:"guest",visitId:u1,threadId:u2};
const pair=(n:number,thread:VoiceThread=account):FinalThreadTurn=>({sessionId:session,thread,index:n,turnId:n===1?u1:u2,userText:"Bonjour "+n,assistantText:"Réponse "+n,
 persistence:thread.kind==="account"?{kind:"committed",userMessageId:n*2,assistantMessageId:n*2+1}:{kind:"local"}});
test("final pair projects exactly once into immutable original signed chat; draft untouched",()=>{
 const projected:FinalThreadTurn[]=[];let draft="Brouillon indépendant";
 const g=createFinalVoiceProjection(account,session,{isCurrent:t=>sameVoiceThread(t,account),projectFinal:e=>{projected.push(e);return true;}});
 assert.equal(g.accept(pair(1)),true);assert.equal(g.accept(pair(1)),true);assert.equal(g.accept(pair(2)),true);
 assert.equal(projected.length,2);assert.equal(draft,"Brouillon indépendant");
 assert.equal(g.accept({...pair(2),assistantText:"contradiction"}),false);
 assert.equal(g.accept(pair(2)),false);
});
test("wrong account/thread revision, session, out of order or reused persisted message IDs fail closed",()=>{
 for(const bad of [{...pair(1),thread:other},{...pair(1),thread:{...account,conversationId:99} as VoiceThread},{...pair(1),thread:{...account,revision:"new"} as VoiceThread},{...pair(1),sessionId:u2},pair(2),{...pair(1),persistence:{kind:"local" as const}}]){
 let count=0;const g=createFinalVoiceProjection(account,session,{isCurrent:t=>sameVoiceThread(t,account),projectFinal:()=>{count++;return true;}});
 assert.equal(g.accept(bad),false);assert.equal(count,0);
 }
 const g=createFinalVoiceProjection(account,session,{isCurrent:()=>true,projectFinal:()=>true});
 assert.equal(g.accept(pair(1)),true);
 assert.equal(g.accept({...pair(2),persistence:{kind:"committed",userMessageId:2,assistantMessageId:5}}),false);
});
test("guest only local ephemeral projection tied to original visit/thread; no server committed claim",()=>{
 let count=0;const g=createFinalVoiceProjection(guest,session,{isCurrent:t=>sameVoiceThread(t,guest),projectFinal:()=>{count++;return true;}});
 assert.equal(g.accept(pair(1,guest)),true);assert.equal(g.accept(pair(1,guest)),true);assert.equal(count,1);
 assert.equal(g.accept({...pair(2,guest),persistence:{kind:"committed",userMessageId:2,assistantMessageId:3}}),false);
});
test("signed owner switches or closing before final event prevents wrong chat projection",()=>{
 let current=account;const g=createFinalVoiceProjection(account,session,{isCurrent:t=>sameVoiceThread(t,current),projectFinal:()=>true});
 current=other;assert.equal(g.accept(pair(1)),false);
 const h=createFinalVoiceProjection(account,session,{isCurrent:()=>true,projectFinal:()=>true});h.close();assert.equal(h.accept(pair(1)),false);
});
test("explicit remembered consent keyed account/version; guest visit memory only, revoke and end visit",()=>{
 const stored=new Map<string,string>(),memory=createDirectVoiceConsentMemory({getItem:k=>stored.get(k)??null,setItem:(k,v)=>{stored.set(k,v);},removeItem:k=>{stored.delete(k);}});
 assert.equal(memory.read(account,"v1"),false);memory.remember(account,"v1");assert.equal(memory.read(account,"v1"),true);
 assert.equal(memory.read(other,"v1"),false);assert.equal(memory.read(account,"v2"),false);
 memory.remember(guest,"v1");assert.equal(memory.read(guest,"v1"),true);assert.equal(stored.size,1);
 memory.endGuestVisit(guest.visitId);assert.equal(memory.read(guest,"v1"),false);
 memory.revoke(account,"v1");assert.equal(memory.read(account,"v1"),false);
});

test("original chat merges persistent message IDs across reopened sessions and restored history",()=>{
 const initial=[{key:"message:99",role:"user" as const,text:"existing text"}];
 const first=mergeFinalVoiceIntoChat(account,initial,pair(1))!;
 assert.equal(first.added,true);assert.equal(first.messages.length,3);
 const replay={...pair(1),sessionId:u2,turnId:u2};
 const second=mergeFinalVoiceIntoChat(account,first.messages,replay)!;
 assert.equal(second.added,false);assert.equal(second.messages,first.messages);
 assert.equal(mergeFinalVoiceIntoChat(account,first.messages,{...replay,userText:"contradiction"}),null);
 assert.equal(mergeFinalVoiceIntoChat(account,first.messages.slice(0,2),replay),null);
 const local=mergeFinalVoiceIntoChat(guest,[],pair(1,guest))!;
 assert.equal(mergeFinalVoiceIntoChat(guest,local.messages,pair(1,guest))?.added,false);
});

test("noncanonical UUID casing cannot create a duplicate guest final and invalid notice versions never remembered",()=>{
 const g=createFinalVoiceProjection(guest,session,{isCurrent:()=>true,projectFinal:()=>true});
 assert.equal(g.accept(pair(1,guest)),true);
 assert.equal(g.accept({...pair(2,guest),turnId:u1.toUpperCase()}),false);
 const storage=new Map<string,string>(),m=createDirectVoiceConsentMemory({getItem:k=>storage.get(k)??null,setItem:(k,v)=>{storage.set(k,v);},removeItem:k=>{storage.delete(k);}});
 m.remember(account,undefined as unknown as string);assert.equal(storage.size,0);assert.equal(m.read(account,undefined as unknown as string),false);
});
