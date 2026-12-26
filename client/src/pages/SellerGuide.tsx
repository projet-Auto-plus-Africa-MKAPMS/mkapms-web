import { useServiceNavigation } from "../lib/serviceNavigation";
import { Link } from "react-router-dom";
import { Car, ClipboardCheck, MapPin, Wrench, Gauge, MessageCircle, Calendar } from "lucide-react";
import "./SellerGuide.css";

const photos = [
  ["profile", "La silhouette", "Reculez pour cadrer le véhicule entier, de trois quarts, à la lumière du jour."],
  ["rear", "Le côté opposé", "Faites le tour pour montrer l’arrière et l’autre côté."],
  ["cabin", "L’intérieur", "Montrez les sièges et le tableau de bord. Pour un utilitaire, privilégiez le volume de chargement."],
  ["detail", "Un détail décisif", "Photographiez une option utile ou un défaut que vous signalez dans le texte."],
];

function Tip({ icon: Icon, title, text }: { icon: typeof Car; title?: string; text: string }) {
  return <div className="sg-tip"><Icon aria-hidden="true" size={30} strokeWidth={1.6} />
    <p>{title && <strong>{title}</strong>}{text}</p>
  </div>;
}

export default function SellerGuide({ onDeposit }: { onDeposit: () => void }) {
  const { go, follow } = useServiceNavigation("/vendre");
  return <div className="seller-guide">
    <section>
      <div>
        <h2>Déposer mon annonce</h2>
        <p>Présentez votre véhicule aux acheteurs de votre marché, en précisant sa localisation.</p>
        <img className="sg-wide" src="/seller/capture.webp" width="965" height="587" alt="Véhicule entier cadré à l’horizontale sur un téléphone" />
      </div>
      <div>
        <button type="button" className="sg-action" onClick={() => void go("/vendre?depot=1", onDeposit)}>Déposer mon annonce</button>
        <p className="sg-note">Parcours adapté à votre profil et au type d’annonce</p>
        <h3 className="sg-rule">Avant de commencer</h3>
        <Tip icon={Car} title="Caractéristiques" text="Version, année, kilométrage et équipements." />
        <Tip icon={ClipboardCheck} title="État du véhicule" text="Entretien récent et défauts à signaler." />
        <Tip icon={MapPin} title="Lieu de visite" text="Indiquez la ville où voir le véhicule." />
      </div>
    </section>
    <section>
      <div>
        <h2>Quel prix fixer pour votre véhicule ?</h2>
        <p>Commencez par les annonces proches de chez vous, dans votre devise.</p>
        <figure>
          <figcaption>Exemple de comparaison</figcaption>
          <ol>
            {([Wrench, ClipboardCheck, Gauge]).map((Icon, i) => (
              <li key={i}><Icon aria-hidden="true" size={24} />
                <span>{["Travaux à prévoir", "État comparable", "Moins de kilomètres"][i]}</span>
                <span aria-hidden="true"><i style={{width: [27, 55, 96][i] + "%"}} /></span>
              </li>
            ))}
          </ol>
          <p>Prix affichés, du plus bas au plus haut</p>
        </figure>
      </div>
      <div>
        <h3>Comment lire ces écarts ?</h3>
        <p>Comparez d’abord la même version et la même année. Vérifiez ensuite le kilométrage, les équipements et les frais à prévoir.</p>
        <p className="sg-aside">Le prix affiché peut différer du prix de vente final.</p>
        <Link className="sg-action" to="/acheter/estimation" onClick={event => follow(event, "/acheter/estimation")}>Estimer mon véhicule</Link>
        <p className="sg-note">Gratuit et sans engagement</p>
      </div>
    </section>
    <section>
      <div className="sg-span">
        <p className="sg-label">Préparer l’annonce</p>
        <h2>Que montrer en quatre photos ?</h2>
        <p>Chaque image doit apporter une information différente.</p>
      </div>
      <div className="sg-photos sg-span">
        {photos.map(([id, title, text], i) => (
          <div key={id}>
            <img loading="lazy" src={"/seller/" + id + ".webp"} alt="" />
            <div><h3><span>0{i + 1}</span> {title}</h3><p>{text}</p></div>
          </div>
        ))}
      </div>
      <p className="sg-span sg-rule">Pour un deux-roues, pensez au compteur, à la selle et aux deux profils.</p>
    </section>
    <section aria-labelledby="sg-choisir-plateforme">
      <div className="sg-span">
        <p className="sg-label">Guide de publication</p>
        <h2 id="sg-choisir-plateforme">Quel site choisir pour vendre sa voiture ?</h2>
        <p>Pour comparer les plateformes d’annonces automobiles, regardez le pays couvert, le type d’acheteur (particulier ou professionnel), les frais de publication, les moyens de contact et les services utiles après la vente.</p>
      </div>
      <div>
        <h3>Quelques références du marché</h3>
        <dl className="sg-market-references">
          <div><dt><a href="https://www.leboncoin.fr/">leboncoin</a></dt><dd>Site généraliste de petites annonces qui comprend une catégorie véhicules.</dd></div>
          <div><dt><a href="https://www.lacentrale.fr/vendre">La Centrale</a></dt><dd>Plateforme automobile avec parcours de vente entre particuliers.</dd></div>
          <div><dt><a href="https://www.autoscout24.fr/vendre-voiture/">AutoScout24</a></dt><dd>Site d’annonces automobiles permettant aux particuliers de proposer leur véhicule.</dd></div>
          <div><dt><a href="https://www.autotrader.com/sell-my-car">Autotrader (États-Unis)</a></dt><dd>Service de publication et de mise en relation destiné aux vendeurs sur son marché.</dd></div>
        </dl>
        <p className="sg-aside">Exemples indépendants, non affiliés. Les conditions et les pays éligibles dépendent de chaque service.</p>
      </div>
      <div>
        <h3>Vendre ou publier avec MKA.P-MS</h3>
        <p>Préparez une annonce de vente ou de location adaptée à votre profil et au lieu du véhicule. Vous pouvez aussi consulter séparément les services d’estimation, d’historique, de démarches et de transport lorsque votre besoin l’exige.</p>
        <button type="button" className="sg-action mt-4" onClick={() => void go("/vendre?depot=1", onDeposit)}>Créer mon annonce</button>
        <Link className="sg-action mt-3" to="/acheter" onClick={event => follow(event, "/acheter")}>Consulter les véhicules en vente</Link>
      </div>
    </section>
    <section>
      <div>
        <p className="sg-label">Du texte à la visite</p>
        <h2>Donnez des réponses avant le premier message</h2>
        <img className="sg-wide" loading="lazy" width="928" height="567" src="/seller/book.webp" alt="Carnet d’entretien, clés et détail d’une rayure sur la porte arrière" />
      </div>
      <div>
        <strong className="sg-muted">Trop vague</strong>
        <p>« Très bon état, rien à prévoir. »</p>
        <strong className="sg-useful">Plus utile pour l’acheteur</strong>
        <blockquote>« Révision faite à 60 000 km. Facture disponible. Deux clés fournies. Rayure sur la porte arrière visible sur la dernière photo. »</blockquote>
        <h3>Après la publication</h3>
        <Tip icon={MessageCircle} text="Répondez dans la messagerie. Précisez ce que l’acheteur pourra vérifier sur place." />
        <Tip icon={Calendar} text="Avant la visite, confirmez le lieu et l’heure. Préparez les justificatifs sans publier vos données personnelles." />
      </div>
    </section>
  </div>;
}
