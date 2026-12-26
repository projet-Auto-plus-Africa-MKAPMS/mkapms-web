import { strict as assert } from "node:assert";
import { projectFavoriteAnnonce } from "../favoris-projection.js";

// No DB, account or real listing. Every hidden status must omit all details,
// including photos, and must not invoke the public projection callback.
let publishedCalls = 0;
const publish = (row: {id:number; titre:string; contactEmail:string}) => {
  publishedCalls++;
  return {id:row.id,titre:row.titre,contactEmail:null,photoPrincipale:"https://example.invalid/fixture.jpg"};
};
for(const status of ["brouillon","en_validation","vendue","louee","expiree","refusee","archivee"] as const){
  const row={id:123,status,titre:"Fixture privée",contactEmail:"fixture@example.invalid"};
  const result=projectFavoriteAnnonce(row,publish);
  assert.deepEqual(result,{id:123,status});
  assert.equal(publishedCalls,0);
}
const result=projectFavoriteAnnonce({id:42,status:"publiee",titre:"Fixture publique",contactEmail:"fixture@example.invalid"},publish);
assert.deepEqual(result,{id:42,status:"publiee",titre:"Fixture publique",contactEmail:null,photoPrincipale:"https://example.invalid/fixture.jpg"});
assert.equal(publishedCalls,1);
console.log("PASS 7 non-public statuses only id/status; published listing retains public projection.");
