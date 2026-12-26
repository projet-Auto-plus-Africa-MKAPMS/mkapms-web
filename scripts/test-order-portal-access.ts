import assert from "node:assert/strict";
import { mayAssignOrder, mayReadAssignedOrder, orderPortalCapabilities } from "../shared/order-portal-access.js";
for(const role of ["admin","super_admin"]){assert(mayReadAssignedOrder(3,2,role));assert(mayAssignOrder(3,2,4,role));}
assert(mayReadAssignedOrder(2,2,"employee"));assert(!mayReadAssignedOrder(null,2,"employee"));assert(!mayReadAssignedOrder(3,2,"employee"));
assert(mayAssignOrder(null,2,2,"employee"));assert(!mayAssignOrder(null,2,3,"employee"));assert(!mayAssignOrder(3,2,2,"employee"));
for(const role of ["user","pro","garage","society","supplier","carrier"]){assert(!mayReadAssignedOrder(2,2,role));assert(!mayAssignOrder(null,2,2,role));assert(!orderPortalCapabilities(role).internal)}
assert(orderPortalCapabilities("employee").internal&&!orderPortalCapabilities("employee").direction);
assert(orderPortalCapabilities("admin").direction);
assert(orderPortalCapabilities("supplier").supplier);
console.log("PASS owner/Direction, staff claim only vacant order, external denied.");
