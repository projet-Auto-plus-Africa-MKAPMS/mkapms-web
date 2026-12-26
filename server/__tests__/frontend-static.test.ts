import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import express from "express";
import {frontendCacheControl,installFrontendStatic} from "../frontend-static.js";
import {isChunkLoadFailure,reserveChunkReload} from "../../client/src/lib/chunkRecovery.js";

async function run(){
 const temp=await mkdtemp(join(tmpdir(),"mkapms-static-fixture-"));const client=join(temp,"client"),publicDir=join(temp,"public");
 await mkdir(join(client,"assets"),{recursive:true});await mkdir(publicDir);await writeFile(join(client,"index.html"),"<!doctype html><h1>fixture shell</h1>");await writeFile(join(client,"assets","index-AbCd1234.js"),"console.log('fixture');");await writeFile(join(client,"assets","regular.js"),"console.log('regular');");await writeFile(join(publicDir,"fixture.txt"),"root fixture");
 const app=express();installFrontendStatic(app,client,publicDir);app.get("*",(_req,res)=>res.set("Cache-Control","no-cache, must-revalidate").type("html").send("<!doctype html><h1>fixture shell</h1>"));
 const server=app.listen(0,"127.0.0.1");
 try{
  await new Promise<void>(resolve=>server.once("listening",resolve));const addr=server.address();assert(addr&&typeof addr!=="string");const base=`http://127.0.0.1:${addr.port}`;
  const missing=await fetch(base+"/assets/old-ABCD1234.js");assert.equal(missing.status,404);assert.match(missing.headers.get("content-type")??"",/^text\/plain/);assert.equal(missing.headers.get("cache-control"),"no-store");assert(!((await missing.text()).includes("fixture shell")));
  const head=await fetch(base+"/assets/old-ABCD1234.js",{method:"HEAD"});assert.equal(head.status,404);
  const hashed=await fetch(base+"/assets/index-AbCd1234.js");assert.equal(hashed.status,200);assert.match(hashed.headers.get("content-type")??"",/javascript/);assert.match(hashed.headers.get("cache-control")??"",/immutable/);
  const regular=await fetch(base+"/assets/regular.js");assert.equal(regular.status,200);assert(!((regular.headers.get("cache-control")??"").includes("immutable")));
  const html=await fetch(base+"/intelligences");assert.equal(html.status,200);assert.match(html.headers.get("cache-control")??"",/no-cache/);const direct=await fetch(base+"/index.html");assert.match(direct.headers.get("cache-control")??"",/no-cache/);
  assert.equal(await (await fetch(base+"/fixture.txt")).text(),"root fixture");assert.equal(frontendCacheControl(join(client,"assets","plain.js"),client),undefined);
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));await rm(temp,{recursive:true,force:true});}
 const values=new Map<string,string>(),storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};
 for(const message of ["Failed to fetch dynamically imported module: /assets/a.js","error loading dynamically imported module","Importing a module script failed.","Loading chunk a failed","Unable to preload CSS"]){assert(isChunkLoadFailure(new Error(message)));}
 assert(!isChunkLoadFailure(new TypeError("Cannot read properties of undefined")));assert(!isChunkLoadFailure(new Error("Load failed")));
 assert(reserveChunkReload("/intelligences",storage));assert(!reserveChunkReload("/intelligences",storage));assert(reserveChunkReload("/acheter",storage));assert(!reserveChunkReload("/x",{getItem(){throw Error("blocked")},setItem(){throw Error("blocked")}}));
 console.log("PASS real HTTP static middleware 404/MIME/cache, normal fallback, and bounded classified recovery.");
}
void run();
