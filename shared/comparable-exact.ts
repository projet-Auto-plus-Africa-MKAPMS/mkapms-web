// Même forme que le filtre PostgreSQL, et aucun élargissement de modèle.
export const normaliserComparable = (s: string) =>
  s.normalize("NFD").toLowerCase().replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ");
