/** Review-only identities are never a privilege or normal customer account. */
export const REVIEW_SCOPES=["pro","intelligence","investor","command"] as const;
export type ReviewScope=typeof REVIEW_SCOPES[number];
export type ReviewMarker=ReviewScope|"blocked"|null;
export const REVIEW_START:Record<ReviewScope,string>={pro:"/espace-pro",intelligence:"/intelligence",investor:"/investissement",command:"/admin"};
export function reviewMarker(row:{reviewScope?:unknown;isReviewDemoAccount?:unknown;email?:unknown}|null|undefined):ReviewMarker{
 if(!row)return null;
 const raw=row.reviewScope, legacy=row.isReviewDemoAccount===true;
 if(raw!=null){if(!REVIEW_SCOPES.includes(raw as ReviewScope)||(legacy&&raw!=="command"))return "blocked";return raw as ReviewScope;}
 if(legacy)return "command";
 // Before 0194, revocation erased the flag. This exact reserved namespace
 // came from the former 4-byte COMMAND generator, never an actual mailbox.
 return typeof row.email==="string"&&/^revue-command-[a-f0-9]{8}@mkapms\.local$/.test(row.email)?"blocked":null;
}
/** An immutable server allowlist, not a URL/prefix or user-provided role grant. */
export function reviewTrpcAllowed(marker:ReviewMarker,path:string,type:string):boolean{
 if(!marker)return true;
 if(path==="auth.me"&&type==="query"||path==="auth.logout"&&type==="mutation")return true;
 return marker!=="blocked"&&(path==="review.overview"&&type==="query"||path==="review.preview"&&type==="mutation");
}
/** Only public metadata required by the app shell; all other token-bearing REST calls denied. */
export function reviewRestAllowed(marker:ReviewMarker,path:string,method:string):boolean{
 if(!marker)return true;
 return method==="GET"&&["/domain","/domains","/version","/health"].includes(path);
}
