import Acheter from "./Acheter";

export default function VenteCamions() {
  return <Acheter scope={{title:'Camions et poids lourds',intro:'Consultez les camions publiés. Vérifiez le poids, les dimensions et la configuration sur la fiche.',photo:'/categories/cover_camions.jpg',group:'camions'}} />;
}
