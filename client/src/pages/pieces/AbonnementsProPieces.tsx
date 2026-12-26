import { Navigate } from "react-router-dom";
import { planHref } from "@shared/plan-navigation";
export default function AbonnementsProPieces(){return <Navigate replace to={planHref("pieces")}/>;}
