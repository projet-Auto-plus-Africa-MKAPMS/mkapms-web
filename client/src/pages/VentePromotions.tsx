import Acheter from "./Acheter";

export default function VentePromotions() {
  return <Acheter scope={{title:'Promotions et déstockage',intro:'Les réductions ne sont affichées qu’à partir d’offres vérifiées.',photo:'/categories/cover_promo.jpg',promotions:true}} />;
}
