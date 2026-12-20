/**
 * Véhicules de démonstration — section "Véhicules disponibles" de
 * LocationParticulier.tsx. Partagé avec ProduitParticulier.tsx (fiche)
 * pour que chaque carte de démonstration ouvre bien SA PROPRE fiche
 * (titre/prix/photo cohérents), jamais un générique sans rapport.
 *
 * Ids réservés à l'espace "démonstration" (>=8000, même convention que
 * Vehicule.tsx::isDemo) — ne doivent jamais entrer en collision avec un
 * vrai id d'annonce (ticket de confiance signalé par la Direction,
 * cahier des charges §7.2 : la carte « Renault Clio V » ouvrait la fiche
 * d'un véhicule réel sans rapport, un Peugeot 3008).
 */
export interface DemoVehiculeLocation {
  id: number;
  titre: string;
  annee: number;
  boite: string;
  carburant: string;
  places: number;
  prixJour: number;
  prixSemaine: number;
  prixMois: number;
  photo: string;
  categorie: string;
}

export const DEMO_VEHICULES_LOCATION_PARTICULIER: DemoVehiculeLocation[] = [
  { id: 8001, titre: "Renault Clio V", annee: 2024, boite: "Manuelle", carburant: "Essence", places: 5, prixJour: 28, prixSemaine: 168, prixMois: 580, photo: "/categories/loc_citadine.jpg", categorie: "Citadine" },
  { id: 8002, titre: "Peugeot 208 GT", annee: 2024, boite: "Automatique", carburant: "Essence", places: 5, prixJour: 32, prixSemaine: 192, prixMois: 650, photo: "/categories/loc_citadine.jpg", categorie: "Citadine" },
  { id: 8003, titre: "BMW Série 3 320d", annee: 2023, boite: "Automatique", carburant: "Diesel", places: 5, prixJour: 55, prixSemaine: 330, prixMois: 1100, photo: "/categories/loc_berline.jpg", categorie: "Berline" },
  { id: 8004, titre: "Peugeot 3008 GT", annee: 2024, boite: "Automatique", carburant: "Hybride", places: 5, prixJour: 52, prixSemaine: 312, prixMois: 1050, photo: "/categories/loc_suv.jpg", categorie: "SUV" },
  { id: 8005, titre: "Volkswagen Tiguan", annee: 2023, boite: "Automatique", carburant: "Diesel", places: 5, prixJour: 58, prixSemaine: 348, prixMois: 1150, photo: "/categories/loc_suv.jpg", categorie: "SUV" },
  { id: 8006, titre: "Peugeot 508 SW", annee: 2024, boite: "Automatique", carburant: "Hybride", places: 5, prixJour: 48, prixSemaine: 288, prixMois: 950, photo: "/categories/loc_break.jpg", categorie: "Familiale" },
  { id: 8007, titre: "Renault Scenic E-Tech", annee: 2024, boite: "Automatique", carburant: "Électrique", places: 5, prixJour: 55, prixSemaine: 330, prixMois: 1100, photo: "/categories/loc_monospace.jpg", categorie: "Monospace" },
  { id: 8008, titre: "Mercedes Classe C 200", annee: 2023, boite: "Automatique", carburant: "Essence", places: 5, prixJour: 65, prixSemaine: 390, prixMois: 1300, photo: "/categories/vtc_berline_premium.jpg", categorie: "Premium" },
  { id: 8009, titre: "Audi A4 Avant", annee: 2024, boite: "Automatique", carburant: "Diesel", places: 5, prixJour: 62, prixSemaine: 372, prixMois: 1250, photo: "/categories/pro_premium.jpg", categorie: "Premium" },
  { id: 8010, titre: "Toyota Yaris Hybride", annee: 2024, boite: "Automatique", carburant: "Hybride", places: 5, prixJour: 30, prixSemaine: 180, prixMois: 620, photo: "/categories/loc_citadine.jpg", categorie: "Citadine" },
  { id: 8011, titre: "Audi A3 Cabriolet", annee: 2023, boite: "Automatique", carburant: "Essence", places: 4, prixJour: 65, prixSemaine: 390, prixMois: 1300, photo: "/categories/loc_cabriolet.jpg", categorie: "Cabriolet" },
  { id: 8012, titre: "Mini Cabriolet Cooper", annee: 2024, boite: "Manuelle", carburant: "Essence", places: 4, prixJour: 58, prixSemaine: 348, prixMois: 1150, photo: "/categories/loc_cabriolet.jpg", categorie: "Cabriolet" },
  { id: 8013, titre: "Tesla Model 3 Standard", annee: 2024, boite: "Automatique", carburant: "Électrique", places: 5, prixJour: 70, prixSemaine: 420, prixMois: 1400, photo: "/categories/electrique.jpg", categorie: "Électrique" },
  { id: 8014, titre: "Peugeot e-208", annee: 2024, boite: "Automatique", carburant: "Électrique", places: 5, prixJour: 42, prixSemaine: 252, prixMois: 880, photo: "/categories/electrique.jpg", categorie: "Électrique" },
  { id: 8015, titre: "Toyota Yaris Cross Hybride", annee: 2024, boite: "Automatique", carburant: "Hybride", places: 5, prixJour: 38, prixSemaine: 228, prixMois: 800, photo: "/categories/hybride.jpg", categorie: "Hybride" },
  { id: 8016, titre: "Lexus UX 250h", annee: 2023, boite: "Automatique", carburant: "Hybride", places: 5, prixJour: 72, prixSemaine: 432, prixMois: 1450, photo: "/categories/hybride.jpg", categorie: "Hybride" },
];
