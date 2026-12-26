import { Navigate, useSearchParams } from "react-router-dom";
import { planCategory, planHref } from "@shared/plan-navigation";
/** Legacy catalogue entry: one live catalogue, never a competing static tariff table. */
export default function AbonnementsDefinitifs(){
 const [params]=useSearchParams();
 const category=planCategory(params.get("categorie"));
 return <Navigate replace to={category?planHref(category):"/abonnements"}/>;
}
