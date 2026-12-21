import "./SearchGuide.css";

const categories = {
  personal: [
    ["Achat et mobilité", "Pour acheter, vendre, louer ou organiser une livraison."],
    ["Entretien et assistance", "Pour trouver un garage, chercher des pièces ou demander un dépannage."],
    ["Services et démarches", "Pour estimer un véhicule, consulter son historique ou préparer vos démarches."],
  ],
  business: [
    ["Vente et location pro", "Pour retrouver vos annonces, les véhicules de votre parc et vos réservations."],
    ["Atelier et pièces", "Pour accéder aux devis, aux ordres de réparation, aux pièces et aux fournisseurs."],
    ["Flottes et transport", "Pour retrouver vos conducteurs, vos livraisons et vos contrats."],
  ],
};

function Illustration({ name, width, height }: { name: string; width: number; height: number }) {
  return <img alt="" loading="lazy" decoding="async" width={width} height={height}
    src={`/search-guide/${name}.webp`} />;
}

export default function SearchGuide({ pro }: { pro: boolean }) {
  return (
    <article className="ms-guide" aria-labelledby="ms-guide-title">
      <h2 id="ms-guide-title">Guide de recherche</h2>
      <section>
        <h3>Par où commencer ?</h3>
        <div className="guide-pair">
          <div>
            <h4>Choisissez votre espace</h4>
            <p>En haut de la page, deux profils vous donnent accès à des raccourcis différents.</p>
          </div>
          <Illustration name="profiles" width={451} height={280}/>
        </div>
        <dl className="guide-profiles">
          <div><dt>Particuliers</dt><dd>Pour acheter, louer, vendre ou entretenir votre véhicule.</dd></div>
          <div><dt>Accès pro</dt><dd>Pour gérer vos annonces, votre atelier ou votre flotte.</dd></div>
        </dl>
        <div className="guide-pair guide-left">
          <Illustration name="search" width={498} height={346}/>
          <div>
            <h4>Vous savez déjà où aller ?</h4>
            <p>Saisissez le nom du service dans la barre de recherche.</p>
          </div>
        </div>
        <p>Vous pouvez aussi faire glisser les catégories sous la barre et choisir directement votre rubrique.</p>
      </section>
      <section>
        <h3>Explorez les raccourcis</h3>
        <div className="guide-pair">
          <div>
            <h4>Trois lignes indépendantes</h4>
            <p>Faites glisser une ligne vers la gauche ou la droite. Les deux autres restent en place.</p>
          </div>
          <Illustration name="rows" width={517} height={340}/>
        </div>
        <dl className="guide-categories">
          {categories[pro ? "business" : "personal"].map(([label, detail]) =>
            <div key={label}><dt>{label}</dt><dd>{detail}</dd></div>
          )}
        </dl>
        <div className="guide-pair guide-left">
          <Illustration name="catalogue" width={590} height={236}/>
          <h4>Un accès vous échappe ?</h4>
        </div>
        <p>Touchez <strong>« Tous les services »</strong> à côté d’Accès rapide. Les trois lignes se déplient. Touchez « Réduire » pour revenir à la vue initiale.</p>
      </section>
      <section>
        <h3>Affinez votre recherche</h3>
        <div className="guide-pair">
          <div>
            <h4>Trop de résultats ?</h4>
            <p>Après avoir saisi un mot, choisissez une catégorie sous la barre pour filtrer les résultats.</p>
          </div>
          <Illustration name="filters" width={546} height={341}/>
        </div>
        <p>Touchez <strong>« Tout »</strong> pour retrouver toutes les catégories sans effacer votre recherche.</p>
        <div className="guide-pair guide-left">
          <Illustration name="assistant" width={401} height={308}/>
          <div>
            <h4>Vous ne connaissez pas le nom du service ?</h4>
            <p>Ouvrez l’Assistant MKA.P-MS sous les raccourcis et décrivez votre besoin.</p>
          </div>
        </div>
        <aside>
          <blockquote>« Je veux savoir combien vaut ma voiture. »</blockquote>
          <p>Dans cet exemple, l’assistant vous oriente vers l’estimation.</p>
        </aside>
      </section>
    </article>
  );
}
