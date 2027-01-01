import test from "node:test";
import assert from "node:assert/strict";
import { indicationService } from "./etat-service-intelligence";
const now=1_000_000, degraded={etat:"degraded",preuveRecente:false}, native={native:true,compte:false}, web={native:false,compte:false}, pdg={native:false,compte:true};
test("uncertain configured private service is not an actionable outage",()=>{
 assert.equal(indicationService(degraded,false,null,pdg,now),null);
 assert.equal(indicationService(degraded,false,null,web,now),"inconnu");
 assert.equal(indicationService(degraded,false,null,native,now),"inconnu");
 assert.equal(indicationService(undefined,false,null,native,now),"verification");
});
test("observed reply supersedes stale aggregate uncertainty in every variant",()=>{
 for(const option of [native,web,pdg]){
  assert.equal(indicationService(degraded,false,{ok:true,at:now-100},option,now),null);
  assert.equal(indicationService({...degraded,preuveRecente:true},false,null,option,now),null);
  assert.equal(indicationService({etat:"unavailable"},false,{ok:true,at:now-100},option,now),"indisponible");
  assert.equal(indicationService({...degraded,preuveRecente:true},false,{ok:false,at:now-100},option,now),"echec");
 }
});
test("stale or future response never attests current service; errors stay honest",()=>{
 assert.equal(indicationService(degraded,false,{ok:true,at:now-600000},web,now),"inconnu");
 assert.equal(indicationService(degraded,false,{ok:true,at:now+1},web,now),"inconnu");
 assert.equal(indicationService(undefined,true,null,pdg,now),"non-verifie");
 assert.equal(indicationService({etat:"maintenance"},false,null,pdg,now),"indisponible");
});
