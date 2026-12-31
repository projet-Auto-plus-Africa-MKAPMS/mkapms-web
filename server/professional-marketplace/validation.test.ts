import test from "node:test";
import assert from "node:assert/strict";
import { missionInput, pricingInput, money, eligibleMission, hasValidSchedule, canShareProfile } from "./validation.js";
const base = {sectorCode:"garage",professionCodes:["mechanic"],title:"Entretien professionnel",description:"Un besoin réel décrit par un garage partenaire.",countryCode:"GN",city:"Kankan",currency:"GNF",slots:[{start:"2027-01-03T08:00:00Z",end:"2027-01-03T17:00:00Z"}]};
test("three pricing modes, explicit rates, historic employment and legacy missions",()=>{
 assert.ok(missionInput.safeParse({...base,rateUnit:"day",pricing:{mode:"renfort",unit:"day",quantity:2,services:["vidange","diagnostic"]}}).success);
 assert.ok(missionInput.safeParse({...base,rateUnit:"fixed",pricing:{mode:"lot",items:[{service:"vidange",quantity:20,unitPrice:25},{service:"moteur",quantity:10}]}}).success);
 assert.ok(missionInput.safeParse({...base,rateUnit:"fixed",pricing:{mode:"devis",detail:"Remplacement moteur à étudier",vehicle:{marque:"Renault",modele:"Clio",year:2013,motorisation:"diesel"}}}).success);
 assert.ok(missionInput.safeParse({...base,missionType:"emploi"}).success);
 assert.ok(missionInput.safeParse(base).success);
 assert.equal(missionInput.parse(base).pricing,undefined);
});
test("reject undefined scope, inconsistent rate, invalid currencies and country",()=>{
 assert.ok(!missionInput.safeParse({...base,countryCode:"ZZ"}).success);
 assert.ok(!missionInput.safeParse({...base,currency:"€€€"}).success);
 assert.ok(!missionInput.safeParse({...base,rateMin:100,rateMax:90}).success);
 assert.ok(!missionInput.safeParse({...base,rateUnit:"day",pricing:{mode:"renfort",unit:"hour",quantity:2,services:["entretien"]}}).success);
 assert.ok(!missionInput.safeParse({...base,missionType:"emploi",pricing:{mode:"renfort",unit:"day",quantity:2,services:["entretien"]}}).success);
 assert.ok(!pricingInput.safeParse({mode:"renfort",unit:"day",quantity:Infinity,services:["entretien"]}).success);
 assert.ok(!pricingInput.safeParse({mode:"renfort",unit:"day",quantity:1,services:[]}).success);
 assert.ok(!pricingInput.safeParse({mode:"lot",items:[{service:"vidange",quantity:0}]}).success);
 assert.ok(!pricingInput.safeParse({mode:"lot",items:[{service:"vidange",quantity:2.5}]}).success);
 assert.ok(!pricingInput.safeParse({mode:"devis",detail:"   "}).success);
 assert.ok(!money.safeParse(NaN).success); assert.ok(!money.safeParse(Infinity).success); assert.ok(!money.safeParse(1.001).success);
});
test("explicit calendar and correct order",()=>{
 assert.ok(!missionInput.safeParse({...base,slots:[{start:"demain",end:"plus tard"}]}).success);
 assert.ok(!missionInput.safeParse({...base,slots:[{start:"2027-01-03T17:00:00Z",end:"2027-01-03T08:00:00Z"}]}).success);
 assert.ok(!missionInput.safeParse({...base,startDate:"2027-01-04T08:00:00Z",endDate:"2027-01-05T08:00:00Z"}).success);
 assert.ok(hasValidSchedule({slots:base.slots,startDate:null,endDate:null}));
 assert.ok(!hasValidSchedule({slots:[],startDate:null,endDate:null}));
 assert.ok(!hasValidSchedule({slots:[{start:"x",end:"y"}],startDate:null,endDate:null}));
});
test("eligibility matches listing and application; private or incompatible IDs are rejected",()=>{
 const m={companyUserId:2,status:"published",visibility:"public",countryCode:"GN",remoteAllowed:false,professionCodes:["mechanic"],experienceMinYears:3,requiredSkills:["Diagnostic"]};
 const p={userId:1,status:"approved",countryCode:"GN",professionCode:"mechanic",yearsExperience:4,skills:["diagnostic"]};
 assert.ok(eligibleMission(m,p));
 assert.ok(!eligibleMission({...m,status:"draft"},p));
 assert.ok(!eligibleMission({...m,visibility:"private"},p));
 assert.ok(!eligibleMission({...m,companyUserId:1},p));
 assert.ok(!eligibleMission({...m,countryCode:"FR"},p));
 assert.ok(eligibleMission({...m,countryCode:"FR",remoteAllowed:true},p));
 assert.ok(!eligibleMission(m,{...p,skills:[]}));
 assert.ok(!eligibleMission(m,{...p,professionCode:"developer"}));
 assert.ok(!eligibleMission(m,{...p,yearsExperience:2}));
 assert.ok(!eligibleMission(m,{...p,status:"submitted"}));
});
test("reviewed dossier is read only after an actual share, never when updated afterward",()=>{
 const reviewedAt=new Date("2027-01-01T10:00:00Z"), sharedAt=new Date("2027-01-01T11:00:00Z");
 const p={status:"approved",reviewedAt,updatedAt:reviewedAt};
 assert.ok(canShareProfile(p,sharedAt));
 assert.ok(!canShareProfile(p,null));
 assert.ok(!canShareProfile({...p,status:"draft"},sharedAt));
 assert.ok(!canShareProfile({...p,updatedAt:new Date("2027-01-01T12:00:00Z")},sharedAt));
});
