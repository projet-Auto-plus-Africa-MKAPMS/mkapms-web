import { Link, Navigate, useLocation } from "react-router-dom";

/** L'accueil historique /garage conserve son accès et ouvre désormais le réseau
 * complet : recherche, annuaire, devis, rendez-vous et services individuels.
 * Les sous-routes /garage/* restent indépendantes et inchangées. */
export default function GarageGenerale() {
  const { search, hash } = useLocation();
  const destination = { pathname: "/garages", search, hash };
  return <>
    <Navigate to={destination} replace />
    <main className="mx-auto max-w-xl p-6 text-center">
      <h1 className="text-2xl font-bold">Réseau de garages MKA.P-MS</h1>
      <p className="mt-2">Accédez aux établissements référencés, à la réparation, à l’entretien et à tous les services du réseau.</p>
      <p className="mt-2">Retrouvez vos demandes de devis et les rendez-vous disponibles.</p>
      <p className="mt-2">Si l’ouverture automatique ne se fait pas, utilisez ce lien.</p>
      <Link to={destination} className="mt-4 inline-block rounded-xl bg-[#102A43] p-3 font-bold text-white">Ouvrir l’accueil du réseau de garages</Link>
    </main>
  </>;
}
