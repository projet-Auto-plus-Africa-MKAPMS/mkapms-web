import test from "node:test";
import assert from "node:assert/strict";
import {deliveryStatus} from "../product-delivery.js";
test("no territorial or carrier evidence means quote, not worldwide availability",()=>{
 assert.equal(deliveryStatus("GN","vente",[]),"quote_required");
 assert.equal(deliveryStatus("FR","piece",[{allowedSaleCountries:["FR"]}]),"quote_required");
 assert.equal(deliveryStatus("GN","piece",[{allowedSaleCountries:[]}]),"quote_required");
});
test("explicit product and supplier exclusions or a positive whitelist",()=>{
 assert.equal(deliveryStatus("GN","vente",[{excludedSaleCountries:["GN"]}]),"not_available");
 assert.equal(deliveryStatus("GN","piece",[{allowedSaleCountries:["FR"]}]),"not_available");
 assert.equal(deliveryStatus("GN","piece",[{territoriesExcluded:["GN"]}]),"not_available");
 assert.equal(deliveryStatus("GN","vente",[{excludedSaleCountries:["GN"]},{}]),"quote_required");
 assert.equal(deliveryStatus("GN","vente",[{excludedSaleCountries:["GN"]},{allowedSaleCountries:["FR"]}]),"not_available");
});
test("rental remains local even when a foreign country is chosen",()=>{
 assert.equal(deliveryStatus("GN","location",[{excludedSaleCountries:["GN"]}]),"local_rental");
});
