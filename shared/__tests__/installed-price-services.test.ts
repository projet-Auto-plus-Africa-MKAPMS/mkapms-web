import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INSTALLED_PRICE_SERVICES,INSTALLED_PRICE_SUBTYPES,GARAGE_SERVICE_OPTIONS,garageServiceLabel} from '../garage-services';
test('all installed non-manual service groups expose exact recognized tariff keys, without duplicates',()=>{
 for(const service of INSTALLED_PRICE_SERVICES){if((service as {manual?:boolean}).manual)continue;const options=INSTALLED_PRICE_SUBTYPES[service.id];assert.ok(options?.length,service.id);assert.equal(new Set(options).size,options.length);for(const label of options)assert.ok(garageServiceLabel(`${service.id}::${label}`));}
 assert.equal(new Set(GARAGE_SERVICE_OPTIONS.map(o=>o.key)).size,GARAGE_SERVICE_OPTIONS.length);
 assert.ok(INSTALLED_PRICE_SUBTYPES.embrayage.includes('Embrayage complet'));assert.ok(!INSTALLED_PRICE_SUBTYPES.embrayage.includes('Remplacement pare-brise'));assert.ok(INSTALLED_PRICE_SUBTYPES['lavage-interieur'].includes('Nettoyage intérieur complet'));
});
