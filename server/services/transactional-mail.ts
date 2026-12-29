import {createHash,randomUUID} from "node:crypto";
import nodemailer from "nodemailer";
import {singleEmail,officialSender,resendKey,sendResend} from "./resend-transport.js";

import {transactionalMailConfig as configFor} from "../../shared/email-transport-config.js";
export const transactionalMailConfig=(vars:NodeJS.ProcessEnv=process.env)=>configFor(vars);
export function transactionalMail(vars:NodeJS.ProcessEnv=process.env,fetchImpl:typeof fetch=fetch){
  const config=transactionalMailConfig(vars);
  const smtpFrom=vars.SMTP_FROM||vars.SMTP_USER||"noreply@mkapms.site";
  const port=Number(vars.SMTP_PORT)||587;
  const transporter=config.available&&config.transport==="smtp"?nodemailer.createTransport({
    host:vars.SMTP_HOST||"smtp.gmail.com",port,secure:false,
    auth:{user:vars.SMTP_USER||"",pass:vars.SMTP_PASS||""},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:30000,
  }):null;
  return {available:config.available,async send(to:string,subject:string,html:string,options?:{requestReceipt?:true}):Promise<boolean>{
    if(!config.available||!singleEmail.test(to)||/[\r\n]/.test(subject))return false;
    try{
      if(transporter){
        const result=await transporter.sendMail({from:{name:"MKA.P-MS",address:smtpFrom},to,subject,html,...(options?.requestReceipt?{headers:{"Auto-Submitted":"auto-generated","X-Auto-Response-Suppress":"All"}}:{})});
        return result.accepted.length===1;
      }
      if(config.transport!=="resend")return false;
      // Unique request identifier, not email/message content or any reset secret.
      // No automatic retry after uncertain provider acceptance.
      const attemptKey="mkapms-main-transactional/"+createHash("sha256").update(randomUUID()).digest("hex");
      return await sendResend({apiKey:vars.TRANSACTIONAL_RESEND_API_KEY!.trim(),fromName:"MKA.P-MS",from:vars.TRANSACTIONAL_RESEND_FROM!.trim(),to,subject,html,attemptKey,...(options?.requestReceipt?{headers:{"Auto-Submitted":"auto-generated","X-Auto-Response-Suppress":"All"}}:{})},fetchImpl)==="accepted";
    }catch{return false;}
  }};
}
