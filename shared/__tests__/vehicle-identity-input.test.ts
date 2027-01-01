import {test} from 'node:test';
import assert from 'node:assert/strict';
import {strictVehicleLookup} from '../vehicle-identity-input.js';
test('strict lookup never assumes registration country or sends unsupported plate',()=>{
 assert.deepEqual(strictVehicleLookup('plaque','AA-123-BB'),{ok:false,reason:'country'});
 assert.deepEqual(strictVehicleLookup('plaque','AA-123-BB','GN'),{ok:false,reason:'country'});
 assert.deepEqual(strictVehicleLookup('plaque','AA-123-BB','FR'),{ok:true});
 assert.deepEqual(strictVehicleLookup('plaque','%','FR'),{ok:false,reason:'format'});
});
test('VIN lookup independent of country, ISO-format guard',()=>{
 assert.equal(strictVehicleLookup('vin','VF1RFB00X12345678').ok,true);
 assert.equal(strictVehicleLookup('vin','VF1RFB00I12345678').ok,false);
 assert.equal(strictVehicleLookup('vin','VF1').ok,false);
});
