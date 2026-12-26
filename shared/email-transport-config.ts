export const singleEmail=/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
export const officialSender=/@(?:[a-z0-9-]+\.)*mkapms\.(?:fr|site|pro)$/i;
export const resendKey=/^re_[A-Za-z0-9_-]+$/;

/** Only configuration readiness; no key values in the result. SMTP remains
 * default and historical. Unknown selectors must not activate any transport. */
export function transactionalMailConfig(vars:Readonly<Record<string,string|undefined>>){
  const transport=vars.TRANSACTIONAL_EMAIL_TRANSPORT??"smtp";
  const smtpMissing=["SMTP_USER","SMTP_PASS"].filter(k=>!vars[k]?.trim());
  const resendMissing=[
    ...(!resendKey.test(vars.TRANSACTIONAL_RESEND_API_KEY?.trim()??"")?["TRANSACTIONAL_RESEND_API_KEY"]:[]),
    ...(!singleEmail.test(vars.TRANSACTIONAL_RESEND_FROM?.trim()??"")||!officialSender.test(vars.TRANSACTIONAL_RESEND_FROM?.trim()??"")?["TRANSACTIONAL_RESEND_FROM"]:[]),
    ...(vars.TRANSACTIONAL_RESEND_DOMAIN_VERIFIED!=="true"?["TRANSACTIONAL_RESEND_DOMAIN_VERIFIED"]:[]),
    ...(vars.TRANSACTIONAL_RESEND_TRACKING_DISABLED!=="true"?["TRANSACTIONAL_RESEND_TRACKING_DISABLED"]:[]),
    ...(vars.TRANSACTIONAL_EMAIL_ENABLED!=="true"?["TRANSACTIONAL_EMAIL_ENABLED"]:[]),
  ];
  return {transport,available:transport==="smtp"?smtpMissing.length===0:transport==="resend"&&resendMissing.length===0,
    smtpMissing,resendMissing};
}
