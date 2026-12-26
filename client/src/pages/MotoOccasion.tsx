import Acheter from "./Acheter";
import MetaSEO from "../components/MetaSEO";

export default function MotoOccasion() {
  return <><MetaSEO title="Moto occasion" description="Consultez les annonces d’occasion réellement disponibles." url="https://www.mkapms.site/moto-occasion" /><Acheter scope={{title:'Motos d’occasion',intro:'Découvrez les deux-roues réellement publiés.',photo:'/categories/cover_moto.jpg',group:'moto',etat:'occasion'}} /></>;
}
