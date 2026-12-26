import Acheter from "./Acheter";
import MetaSEO from "../components/MetaSEO";

export default function VoitureOccasion() {
  return <><MetaSEO title="Voiture occasion" description="Consultez les annonces d’occasion réellement disponibles." url="https://www.mkapms.site/voiture-occasion" /><Acheter scope={{title:'Voitures d’occasion',intro:'Découvrez les voitures réellement publiées.',photo:'/categories/cover_particulier.jpg',group:'voiture',etat:'occasion'}} /></>;
}
