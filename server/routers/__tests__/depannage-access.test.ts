import {test} from "node:test";
import assert from "node:assert/strict";
import {depannageRouter} from "../depannage.js";
import type {Context} from "../../trpc.js";
const caller=(role?:string)=>depannageRouter.createCaller({req:{} as never,res:{} as never,user:role?{uid:1,role,email:"fixture@example.test"}:null} as Context);
test("dépannage : les devis privés et les dossiers direction ne sont pas publics",async()=>{
 await assert.rejects(caller().quotes({requestId:1}));
 await assert.rejects(caller("user").adminRequests({offset:0}));
 await assert.rejects(caller("employee").adminProviders());
 await assert.rejects(caller("user").sendQuote({requestId:1,providerId:1,montant:20,currency:"EUR",description:"Description test"}));
});
test("dépannage : pas de nouveau paiement non réconcilié ou dossier sans pays",async()=>{
 await assert.rejects(caller("user").payQuote({quoteId:1}),/temporairement indisponible/);
 await assert.rejects(caller("user").createRequest({countryCode:"ZZ",urgent:false}));
});
