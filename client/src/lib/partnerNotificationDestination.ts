/** Compatibility for previously stored partner notification URLs, never a generic redirect. */
export function partnerNotificationDestination(notification:{url:string|null;type:string;title:string}) {
 const {url,type,title}=notification;
 if(type!=="systeme") return url;
 if(url==="/superadmin/partenaires"&&title.startsWith("Nouvelle candidature partenaire — ")) return "/superadmin/partenaires?tab=candidatures";
 if(url==="/pro/devenir-partenaire"&&(title==="Candidature partenaire reçue"||title.startsWith("Candidature partenaire — "))) return "/partenaires/mes-candidatures";
 return url;
}
