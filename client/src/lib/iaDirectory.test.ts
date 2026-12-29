import test from "node:test";
import assert from "node:assert/strict";
import {IA_DIRECTORY_ITEMS,IA_DIRECTORY_GROUPS} from "./iaDirectory";
import {sectionParPrefixe} from "../../../shared/sections";
import {CLIENT_ROUTES} from "../../../server/data/client-routes";

test("the public IA directory preserves all six pre-existing routes and the new distinct automotive catalogue",()=>{
 // This is now a dedicated index, intentionally absent from the generic directory register.
 assert.equal(sectionParPrefixe("/ia"),null);
 assert(CLIENT_ROUTES.includes("/ia"));
 assert.equal(IA_DIRECTORY_ITEMS.length,7);
 assert.deepEqual(IA_DIRECTORY_ITEMS.map(i=>i.path).sort(),CLIENT_ROUTES.filter(path=>path.startsWith("/ia/")).sort());
 assert.equal(new Set(IA_DIRECTORY_ITEMS.map(i=>i.path)).size,7);
 for(const item of IA_DIRECTORY_ITEMS){
  assert(IA_DIRECTORY_GROUPS.includes(item.category));
  assert(item.title&&item.description&&item.detail);
  assert(!item.path.startsWith("/admin")&&!item.path.startsWith("/superadmin")&&!item.path.startsWith("/intelligence"));
 }
});
