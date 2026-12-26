import nodemailer from "nodemailer";
import {emailCampagne} from "./email.js";

export type MarketingMail = {
  available:boolean;
  base:string|null;
  legalName:string|null;
  postalAddress:string|null;
  send(to:string,subject:string,html:string,unsubscribe?:string):Promise<"accepted"|"failed"|"uncertain">;
};
const official=/^https:\/\/(?:www\.)?mkapms\.(?:fr|site|pro)$/;
const email=/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/;
const escape=(s:string)=>s.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
export function marketingMail(vars:NodeJS.ProcessEnv=process.env):MarketingMail {
  const base=(vars.MARKETING_PUBLIC_URL??"").trim().replace(/\/$/,"");
  const legalName=(vars.MARKETING_LEGAL_NAME??"").trim();
  const postalAddress=(vars.MARKETING_POSTAL_ADDRESS??"").trim();
  const identityValid=legalName.length>=2&&legalName.length<=160&&!/[\x00-\x1f\x7f]/.test(legalName)&&postalAddress.length>=8&&postalAddress.length<=512&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(postalAddress);
  const host=vars.MARKETING_SMTP_HOST?.trim()??"", user=vars.MARKETING_SMTP_USER?.trim()??"", pass=vars.MARKETING_SMTP_PASS??"", from=vars.MARKETING_SMTP_FROM?.trim()??"";
  const port=Number(vars.MARKETING_SMTP_PORT??587);
  const available=vars.MARKETING_EMAIL_ENABLED==="true"&&official.test(base)&&identityValid&&/^[a-zA-Z0-9.-]+$/.test(host)&&!!user&&!!pass&&email.test(from)&&(port===465||port===587);
  // Aucun accès réseau à la construction du transport; jamais de fallback SMTP transactionnel.
  const transporter=available?nodemailer.createTransport({host,port,secure:port===465,requireTLS:port===587,auth:{user,pass},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:30000}):null;
  return {available,base:available?base:null,legalName:available?legalName:null,postalAddress:available?postalAddress:null,async send(to,subject,html,unsubscribe){
    if(!transporter||!email.test(to)||/[\r\n]/.test(subject))return "failed";
    try{
      const info=await transporter.sendMail({from:{name:legalName,address:from},to,subject,html,
        ...(unsubscribe?{headers:{"List-Unsubscribe":"<"+unsubscribe+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}}:{})});
      return info.accepted.length===1?"accepted":"failed";
    }catch{ return "uncertain"; } // réponse perdue après soumission possible : jamais retry automatique
  }};
}
function senderIdentity(legalName:string,postalAddress:string){return '<p style="font-size:11px;color:#555">Expéditeur : '+escape(legalName)+'<br/>'+escape(postalAddress).replace(/\r?\n/g,"<br/>")+'</p>';}
export function confirmationHtml(base:string,token:string,legalName:string,postalAddress:string){
  const href=escape(base+"/desabonnement#confirmer="+encodeURIComponent(token));
  return '<p>Vous avez demandé la lettre d’information MKA.P-MS MAIN (offres et actualités). Confirmez uniquement si vous êtes à l’origine de cette demande.</p><p><a href="'+href+'">Confirmer mon inscription</a></p><p>Le lien expire dans 24 heures. Sans confirmation, aucun abonnement marketing n’est activé.</p>'+senderIdentity(legalName,postalAddress);
}
export function campaignHtml(message:string,base:string,token:string,legalName:string,postalAddress:string){
  return emailCampagne(message,base+"/desabonnement#desabonner="+encodeURIComponent(token))+senderIdentity(legalName,postalAddress);
}
