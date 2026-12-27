/** Shared dashboard drilldown contracts, same aggregation windows as the server. */
export const ADMIN_KPI_LINKS={
  "users": "/superadmin/admin-utilisateurs",
  "annonces": "/admin?annonces=toutes#gestion-annonces",
  "garages": "/admin#admin-registre-garages",
  "subscriptions": "/comptabilite/abonnements?statut=tous",
  "payments": "/superadmin/admin-paiements",
  "devis": "/admin#admin-registre-devis",
  "paidDay": "/superadmin/admin-paiements?statut=paid&devise=EUR&periode=jour",
  "paidWeek": "/superadmin/admin-paiements?statut=paid&devise=EUR&periode=semaine",
  "paidMonth": "/superadmin/admin-paiements?statut=paid&devise=EUR&periode=mois",
  "paidYear": "/superadmin/admin-paiements?statut=paid&devise=EUR&periode=annee",
  "paidSubscriptions": "/superadmin/admin-paiements?statut=paid&devise=EUR&periode=mois&type=pro_subscription",
  "refunds": "/superadmin/admin-paiements?statut=refunded&devise=EUR&periode=mois",
  "activeSubscriptions": "/comptabilite/abonnements?statut=active",
  "newUsers": "/superadmin/admin-utilisateurs?periode=mois",
  "newByType": "/superadmin/admin-utilisateurs?periode=mois&profil=particulier-pro",
  "sold": "/admin?annonces=vendue#gestion-annonces",
  "reservations": "/admin#admin-registre-reservations",
  "pending": "/superadmin/admin-paiements?statut=pending",
  "failed": "/superadmin/admin-paiements?statut=failed",
  "disputes": "/admin?litiges=ouverts#admin-centre-de-litiges",
  "kyc": "/superadmin/validation-documents-complete",
  "pendingAds": "/superadmin/admin-moderation-annonces"
} as const;
export const KPI_PERIODS=["jour","semaine","mois","annee"] as const;
export type KpiPeriod=typeof KPI_PERIODS[number];
export function kpiPeriodStart(period:KpiPeriod,now=new Date()):Date{
 const d=new Date(now);
 if(period==="semaine"){d.setDate(d.getDate()-7);return d;}
 if(period==="mois")d.setDate(1);
 if(period==="annee")d.setMonth(0,1);
 d.setHours(0,0,0,0);return d;
}
export function parseKpiPeriod(value:string|null):KpiPeriod|undefined{return KPI_PERIODS.find(x=>x===value)}
export const KPI_PERIOD_LABELS:Record<KpiPeriod,string>={jour:"Aujourd’hui",semaine:"7 derniers jours",mois:"Ce mois",annee:"Cette année"};
