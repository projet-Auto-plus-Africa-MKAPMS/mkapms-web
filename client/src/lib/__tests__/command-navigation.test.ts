import test from "node:test";
import assert from "node:assert/strict";
import { commandDestinations,commandActiveDestination,isCommandInternalContinuation } from "../commandNavigation.js";

test("COMMAND links require an actual authorized session, never native identity or review status",()=>{
 for(const role of ["user","pro","garage","society","supplier","carrier",undefined,null])assert.deepEqual(commandDestinations(role,true,false),[]);
 for(const role of ["super_admin","admin","employee"]){
  assert.deepEqual(commandDestinations(role,false,false),[]);
  assert.deepEqual(commandDestinations(role,true,true),[]);
 }
});
test("existing roles retain only their existing COMMAND sections",()=>{
 assert.deepEqual(commandDestinations("employee",true).map(d=>d.id),["home","directory","files","settings"]);
 assert.deepEqual(commandDestinations("admin",true).map(d=>d.id),["home","directory","files","direction","settings"]);
 assert.deepEqual(commandDestinations("super_admin",true).map(d=>d.id),["home","directory","files","direction","smart","settings"]);
 assert.ok(commandDestinations("super_admin",true).every(d=>d.to.startsWith("/")));
});
test("active dock selects only the actual route or designated section, never the public marketplace",()=>{
 assert.equal(commandActiveDestination("/admin",""),"home");
 assert.equal(commandActiveDestination("/admin","#admin-documents-a-verifier-siret-kbis-rib-identite"),"files");
 assert.equal(commandActiveDestination("/admin","#admin-centre-de-commandement-pdg"),"direction");
 assert.equal(commandActiveDestination("/superadmin/smart-engine",""),"smart");
 assert.equal(commandActiveDestination("/superadmin/admin-pieces",""),"directory");
 assert.equal(commandActiveDestination("/parametres",""),"settings");
 assert.equal(commandActiveDestination("/admin/intelligences",""),null);
 assert.equal(commandActiveDestination("/",""),null);
});
test("continuations preserve exact existing private routes, not public ordering or login",()=>{
 for(const p of ["/mk-global-engine","/vehicule-sur-commande/depot","/vehicule-sur-commande/mes-vehicules","/vehicule-sur-commande/mes-vehicules/12","/aide/dossier/123","/aide/dossier/REF-1"])assert.equal(isCommandInternalContinuation(p),true,p);
 for(const p of ["/","/acheter","/pieces","/mk-direction","/vehicule-sur-commande","/vehicule-sur-commande/mes-commandes","/vehicule-sur-commande/mes-vehicules/not-an-id","/admin/intelligences","/aide","https://www.mkapms.fr"])assert.equal(isCommandInternalContinuation(p),false,p);
});
