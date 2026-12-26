import {createHash} from "node:crypto";
import nodemailer from "nodemailer";
import {emailCampagne} from "./email.js";
import {singleEmail as email,officialSender,resendKey,sendResend} from "./resend-transport.js";

export type MarketingMail = {
  available:boolean;
  base:string|null;
  legalName:string|null;
  postalAddress:string|null;
  send(to:string,subject:string,html:string,unsubscribe?:string,attemptKey?:string):Promise<"accepted"|"failed"|"uncertain">;
};
const official=/^https:\/\/(?:www\.)?mkapms\.(?:fr|site|pro)$/;
const escape=(s:string)=>s.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
// Aucune clé personnelle ou issue de SHOP/du transport transactionnel.
const sendKey=/^mkapms-main-marketing\/[a-f0-9]{64}$/;
export function marketingAttemptKey(purpose:"confirmation"|"campaign",identity:string){
  return "mkapms-main-marketing/"+createHash("sha256").update(purpose+"\0"+identity).digest("hex");
}
export function marketingMail(vars:NodeJS.ProcessEnv=process.env,fetchImpl:typeof fetch=fetch):MarketingMail {
  const base=(vars.MARKETING_PUBLIC_URL??"").trim().replace(/\/$/,"");
  const legalName=(vars.MARKETING_LEGAL_NAME??"").trim();
  const postalAddress=(vars.MARKETING_POSTAL_ADDRESS??"").trim();
  const identityValid=legalName.length>=2&&legalName.length<=160&&!/[\x00-\x1f\x7f]/.test(legalName)&&postalAddress.length>=8&&postalAddress.length<=512&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(postalAddress);
  const transport=vars.MARKETING_EMAIL_TRANSPORT??"smtp";
  const host=vars.MARKETING_SMTP_HOST?.trim()??"", user=vars.MARKETING_SMTP_USER?.trim()??"", pass=vars.MARKETING_SMTP_PASS??"", smtpFrom=vars.MARKETING_SMTP_FROM?.trim()??"";
  const port=Number(vars.MARKETING_SMTP_PORT??587);
  const apiKey=vars.MARKETING_RESEND_API_KEY?.trim()??"", resendFrom=vars.MARKETING_RESEND_FROM?.trim()??"";
  const smtpConfigured=transport==="smtp"&&/^[a-zA-Z0-9.-]+$/.test(host)&&!!user&&!!pass&&email.test(smtpFrom)&&(port===465||port===587);
  // Attestation explicite de la Direction après vérification réelle du domaine dans
  // Resend. Ce n'est pas une preuve de disponibilité ni de remise; le fournisseur
  // doit encore accepter chaque message. Clé de portée « Sending access » dédiée.
  const resendConfigured=transport==="resend"&&vars.MARKETING_RESEND_DOMAIN_VERIFIED==="true"&&resendKey.test(apiKey)&&email.test(resendFrom)&&officialSender.test(resendFrom);
  const available=vars.MARKETING_EMAIL_ENABLED==="true"&&official.test(base)&&identityValid&&(smtpConfigured||resendConfigured);
  // Aucun accès réseau à la construction du transport; jamais de fallback.
  const transporter=available&&smtpConfigured?nodemailer.createTransport({host,port,secure:port===465,requireTLS:port===587,auth:{user,pass},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:30000}):null;
  return {available,base:available?base:null,legalName:available?legalName:null,postalAddress:available?postalAddress:null,async send(to,subject,html,unsubscribe,attemptKey){
    if(!available||!email.test(to)||/[\r\n]/.test(subject))return "failed";
    if(unsubscribe&&(!unsubscribe.startsWith(base+"/api/marketing/unsubscribe/")||!/^(?:[a-f0-9]{48}|[A-Za-z0-9_-]{43})$/.test(unsubscribe.slice((base+"/api/marketing/unsubscribe/").length))))return "failed";
    const headers=unsubscribe?{"List-Unsubscribe":"<"+unsubscribe+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}:undefined;
    try{
      if(transporter){
        const info=await transporter.sendMail({from:{name:legalName,address:smtpFrom},to,subject,html,...(headers?{headers}:{})});
        return info.accepted.length===1?"accepted":"failed";
      }
      if(!resendConfigured||!attemptKey||!sendKey.test(attemptKey))return "failed";
      return sendResend({apiKey,fromName:legalName,from:resendFrom,to,subject,html,attemptKey,headers},fetchImpl);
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
