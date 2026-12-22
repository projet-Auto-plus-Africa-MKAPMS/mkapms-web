/**
 * Position de l'appareil, avec sa marge d'erreur.
 *
 * Une position n'est pas toujours exacte : les applications Android MKA.P-MS ne
 * demandent que la position approximative (environ 2 km), un iPhone peut refuser la
 * position exacte, et un ordinateur est situé par sa connexion, parfois à 50 km près.
 * Pour envoyer un dépanneur, la page doit alors demander l'endroit exact.
 */

/** Au-delà, les seules coordonnées ne permettent pas de retrouver un véhicule arrêté. */
const MARGE_SUFFISANTE_METRES = 100;

export interface PositionAppareil {
  lat: number;
  lng: number;
  margeMetres: number;
}

export function positionExacte(position: PositionAppareil): boolean {
  return position.margeMetres <= MARGE_SUFFISANTE_METRES;
}

/** « à 15 m près », « à 2 km près ». */
export function margePosition(position: PositionAppareil): string {
  const m = position.margeMetres;
  if (m < 1000) return `à ${Math.max(1, Math.round(m))} m près`;
  return `à ${(m / 1000).toLocaleString("fr-FR", { maximumFractionDigits: m < 10_000 ? 1 : 0 })} km près`;
}

/** Rejette quand l'appareil ne sait pas se situer, quand l'accès est refusé ou trop long. */
export function lirePosition(): Promise<PositionAppareil> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Position non prise en charge par cet appareil"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, margeMetres: coords.accuracy }),
      () => reject(new Error("Position refusée ou indisponible")),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}
