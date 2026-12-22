import { Link } from "react-router-dom";
import { useServiceNavigation } from "../../lib/serviceNavigation";

export default function RetoursPieces() {
  const { follow } = useServiceNavigation("/pieces");
  return <section className="container-page mx-auto max-w-xl px-4 py-8">
    <Link to="/pieces" onClick={e => follow(e, "/pieces")}>← Pièces</Link>
    <h1 className="my-4 text-2xl font-bold">Retours et garanties</h1>
    <p>Retrouvez la référence de votre commande et le nom du vendeur avant de demander un retour.</p>
    <p className="my-4">Indiquez la pièce concernée et le motif de votre demande. Conservez les photos de la pièce et de son emballage.</p>
    <Link className="block rounded-xl bg-slate-950 p-4 text-center font-bold text-white" to="/pieces?onglet=commandes" onClick={e => follow(e, "/pieces?onglet=commandes")}>Mes commandes</Link>
    <Link className="block py-4 text-center underline" to="/aide#cgv" onClick={e => follow(e, "/aide#cgv")}>Conditions de vente</Link>
    <Link className="block py-3 text-center underline" to="/aide#mentions" onClick={e => follow(e, "/aide#mentions")}>Coordonnées de la plateforme</Link>
  </section>;
}
