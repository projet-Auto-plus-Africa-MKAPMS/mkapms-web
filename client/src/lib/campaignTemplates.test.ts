import test from "node:test";
import assert from "node:assert/strict";
import {CAMPAIGN_TEMPLATES,applyCampaignTemplate} from "./campaignTemplates";

test("eight distinct MAIN campaign themes have complete editable French and English copy",()=>{
 assert.equal(CAMPAIGN_TEMPLATES.length,8);
 assert.equal(new Set(CAMPAIGN_TEMPLATES.map(t=>t.id)).size,8);
 for(const t of CAMPAIGN_TEMPLATES){
  assert(t.recommendedAudience&&t.label.fr&&t.label.en);
  assert.notEqual(t.copy.fr.subject,t.copy.en.subject);
  for(const language of ["fr","en"] as const){
   const {subject,message}=t.copy[language];
   assert(subject.trim()&&subject.length<=200&&!/[\r\n]/.test(subject));
   assert(message.trim()&&message.length<=20000);
   assert(!/\{\{.*?\}\}|\[nom\]|\[name\]/i.test(message),t.id);
   for(const link of message.match(/https:\/\/[^\s]+/g)||[])assert.equal(new URL(link).hostname,"www.mkapms.site");
  }
 }
 assert(CAMPAIGN_TEMPLATES.find(t=>t.id==="reengagement")?.copy.fr.message.includes("désabonnement"));
});

test("inserting an editable draft changes only subject/message, never the consent segment",()=>{
 const form={subject:"Original",message:"Original message",pays:"GN",langue:"en",audienceRole:"fabricant" as const};
 const template=CAMPAIGN_TEMPLATES.find(t=>t.id==="merchants")!;
 const next=applyCampaignTemplate(form,template,"fr");
 assert.deepEqual(next,{...form,...template.copy.fr});
 assert.equal(form.subject,"Original");
 assert.equal(next.pays,"GN");assert.equal(next.langue,"en");assert.equal(next.audienceRole,"fabricant");
});
