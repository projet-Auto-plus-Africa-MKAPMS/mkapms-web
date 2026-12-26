import { Navigate } from "react-router-dom";

// Un seul dépôt opérationnel : les anciennes pages ne transmettaient pas leurs données.
export default function TableauBordAnnonceur() {
  return <Navigate to="/acheter/mes-annonces" replace />;
}
