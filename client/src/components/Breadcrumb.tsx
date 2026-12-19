import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { generateBreadcrumbSchema } from "./MetaSEO";

export interface BreadcrumbItem {
  name: string;
  url: string;
}

/**
 * Fil d'ariane réutilisable (demande Fondateur du 19/12/2026 : ne jamais perdre
 * l'utilisateur vu le volume de contenu). Même rendu que celui déjà en place sur
 * les fiches véhicules et les pages SEO programmatiques — centralisé ici pour que
 * chaque nouvelle page l'utilise à l'identique plutôt que de le réécrire.
 */
export default function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  if (!items.length) return null;
  const last = items.length - 1;
  return (
    <nav className="flex items-center gap-1 text-sm text-gray-500 mb-6 flex-wrap" aria-label="Fil d'ariane">
      {items.map((item, i) => (
        <span key={item.url + i} className="flex items-center gap-1">
          {i === last ? (
            <span className="text-gray-800 font-medium truncate">{item.name}</span>
          ) : (
            <>
              <Link to={item.url} className="hover:text-blue-600">{item.name}</Link>
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </span>
      ))}
    </nav>
  );
}

export { generateBreadcrumbSchema };
