import { Navigate } from "react-router-dom";

// Un seul dépôt opérationnel : les anciennes pages ne transmettaient pas leurs données.
export default function IdentificationVehicule() {
  return <Navigate to="/vendre?depot=1" replace />;
}
