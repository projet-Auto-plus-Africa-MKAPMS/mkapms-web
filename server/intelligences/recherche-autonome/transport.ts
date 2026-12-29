/** Testable bounded port for the existing provider layer. No fetch, URL,
 * credential, retry, or production instance. A future adapter implementing
 * this port must be owned by provider.ts, including stream byte enforcement. */
import type {BoundedWebTransport} from "./runtime-contract.js";
import {WEB_RESPONSES_PATH,type buildWebRequest} from "./provider-contract.js";
export const WEB_RESPONSE_MAX_BYTES=1_048_576;
export type ExistingResponsesPort=(request:Readonly<{path:typeof WEB_RESPONSES_PATH;body:ReturnType<typeof buildWebRequest>;signal:AbortSignal;maxResponseBytes:number;redirect:"error";retries:0}>)=>Promise<Readonly<{status:number;contentType:string;body:Uint8Array}>>;
export function boundedWebTransport(send:ExistingResponsesPort):BoundedWebTransport{return {once:async input=>{
  if(input.signal.aborted||input.path!==WEB_RESPONSES_PATH||input.body.max_tool_calls!==1||input.body.tools.length!==1||input.body.tools[0].type!=="web_search"||input.body.store!==false||input.body.background!==false)throw Error("web_request_unavailable");
  const r=await send({path:WEB_RESPONSES_PATH,body:input.body,signal:input.signal,maxResponseBytes:WEB_RESPONSE_MAX_BYTES,redirect:"error",retries:0});
  if(input.signal.aborted||!Number.isInteger(r.status)||r.status<200||r.status>=300||!/^application\/json(?:\s*;|$)/i.test(r.contentType)||!(r.body instanceof Uint8Array)||r.body.byteLength>WEB_RESPONSE_MAX_BYTES)throw Error("web_response_unavailable");
  try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(r.body));}catch{throw Error("web_response_unavailable");}
}};}
