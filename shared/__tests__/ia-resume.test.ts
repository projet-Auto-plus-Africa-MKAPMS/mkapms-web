import assert from "node:assert/strict";
import {resumeService} from "../serviceNavigation.js";
for(const next of ["/intelligence","/intelligences","/ia/abonnements","/ia/abonnements/automobile",...["particulier","professionnel","developpeur","automobile","marchand","equipe","specialise"].map(a=>`/ia/abonnements?audience=${a}`)]) assert.equal(resumeService(next),next);
for(const next of ["//evil.invalid/intelligence","https://evil.invalid/intelligence","/intelligence?next=https://evil.invalid","/intelligences#token","/ia/abonnements?audience=evil","/ia/abonnements?audience=professionnel&next=https://evil.invalid","/ia/abonnements?audience=professionnel&audience=particulier","/ia/abonnements?audience=professionnel%26return=https://evil.invalid","/ia/abonnements/../admin","/\\evil.invalid","/ia/abonnements?audience=professionnel#x"])assert.equal(resumeService(next),undefined);
console.log("PASS exact IA continuation destinations, arbitrary query and open redirects rejected");
