import assert from 'node:assert/strict';
import {test} from 'node:test';
import {subscriptionPortalReturn,subscriptionAccountDetails,isProfessionalSubscription,SUBSCRIPTION_CHECKOUT_RETURN} from '../subscription-account-navigation.js';
test('canonical return and explicit same-origin allowlist, no external redirect',()=>{
 const origin='https://www.mkapms.fr';
 assert.equal(subscriptionPortalReturn(origin),origin+'/compte?tab=abonnements');
 assert.equal(subscriptionPortalReturn(origin,origin+'/compte/abonnements'),origin+'/compte?tab=abonnements');
 assert.equal(subscriptionPortalReturn(origin,'/finance/paiements-professionnels'),origin+'/finance/paiements-professionnels');
 for(const invalid of ['https://evil.invalid','//evil.invalid','https://www.mkapms.fr.evil.invalid/compte?tab=abonnements','/admin','/compte?tab=abonnements&next=evil','/compte?tab=abonnements#fake','https://user@www.mkapms.fr/compte?tab=abonnements','/\\evil.invalid'])assert.equal(subscriptionPortalReturn(origin,invalid),null,invalid);
 assert.equal(SUBSCRIPTION_CHECKOUT_RETURN,'/compte?tab=abonnements&success=1');
});
test('separate IA, professional and boost records; no unsupported status or renewal promise',()=>{
 const row={category:'particulier_boost',planCode:'boost_7j',status:'active',currentPeriodEnd:new Date(1000)};
 const b=subscriptionAccountDetails(row,2000);assert.equal(b.portalEligible,false);assert.equal(b.endLabel,'Fin de période');assert.match(b.status,/dépassée/);
 const ia=subscriptionAccountDetails({...row,category:'ia_abonnement',planCode:'ia_pro_ancien'},0);assert.equal(ia.href,'/ia/abonnements');assert.equal(ia.portalEligible,false);
 const autoIa=subscriptionAccountDetails({...row,category:'ia_abonnement',planCode:'ia_auto_vitrine_mensuel'},0);assert.equal(autoIa.href,'/ia/abonnements/automobile');assert.equal(autoIa.portalEligible,false);
 assert.equal(isProfessionalSubscription({category:'pro_subscription'}),true);assert.equal(isProfessionalSubscription({category:'franchise_subscription'}),true);assert.equal(isProfessionalSubscription({category:'ia_abonnement'}),false);assert.equal(isProfessionalSubscription({category:'particulier_boost'}),false);
});
