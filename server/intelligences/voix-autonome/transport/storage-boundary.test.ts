import test from "node:test";
import assert from "node:assert/strict";
import type {Pool,PoolClient} from "pg";
import {acquireVoiceStorageClient,boundedVoiceStorageAuthority,VoiceStorageAuthorityTimeout} from "./storage-boundary.js";
test("abort a pending pool checkout returns promptly and releases late returned client",async()=>{
 let resolve!: (c:PoolClient)=>void,released=0;
 const pool={connect:()=>new Promise<PoolClient>(r=>{resolve=r;})} as unknown as Pool;
 const ctl=new AbortController(),pending=acquireVoiceStorageClient(pool,ctl.signal);await Promise.resolve();ctl.abort();
 assert.equal(await pending,null);
 resolve({release:()=>{released++;}} as unknown as PoolClient);await Promise.resolve();await Promise.resolve();
 assert.equal(released,1);
});
test("abort a defective authority callback promptly and signal it",async()=>{
 const ctl=new AbortController();let signal:AbortSignal|undefined;
 const pending=boundedVoiceStorageAuthority(ctl.signal,s=>{signal=s;return new Promise(()=>{});});await Promise.resolve();
 ctl.abort();await assert.rejects(pending,VoiceStorageAuthorityTimeout);assert.equal(signal?.aborted,true);
});
