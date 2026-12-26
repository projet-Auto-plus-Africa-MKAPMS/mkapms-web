import {useState} from "react";
import {Camera, ChevronRight, ChevronDown, Lightbulb, Globe, Package, Users, Play, Search} from "lucide-react";
import {trpc} from "../lib/trpc";
import "./PartsGuide.css";
import PartsDecisionGuide from "./PartsDecisionGuide";

const frames = [[898,427,0],[323,151,433],[323,152,590],[323,151,748],[328,145,905],[328,147,1056],[328,141,1209],[832,294,1356],[257,135,1656],[257,135,1797],[897,305,1938],[845,258,2249],[390,185,2513],[410,188,2704],[410,188,2898],[289,265,3092],[265,139,3363],[265,139,3508],[265,139,3653],[265,139,3798],[265,139,3943],[265,139,4088],[265,139,4233],[265,139,4378],[265,139,4523]];
function Picture({n,alt=""}:{n:number;alt?:string}) {
  const [width,height,y]=frames[n];
  return <span className="pg-image" role={alt?"img":undefined} aria-label={alt||undefined} aria-hidden={!alt}
    style={{aspectRatio:width+"/"+height,backgroundSize:(90000/width)+"% auto",backgroundPosition:"0 "+(100*y/(4668-height))+"%"}}/>;
}
const logos=["bosch","valeo","brembo","skf","denso","ngk","gates","sachs","mahle"];
const faqs=[
  ["Où trouver la référence d’origine ?","Cherchez le code gravé ou imprimé sur la pièce. Sur la boîte, distinguez la référence constructeur du code-barres. En cas de doute, demandez la correspondance avec votre VIN."],
  ["Constructeur ou équipementier ?","La marque du véhicule commercialise la pièce constructeur. Un équipementier peut vendre sous sa propre marque. Vérifiez la correspondance entre les deux références et les spécifications du véhicule."],
  ["Que contient un kit ?","Lisez la liste des composants. Un kit de distribution peut inclure les galets sans la pompe à eau. Vérifiez aussi les joints et les fixations."],
  ["Comment fonctionne la consigne ?","Pour certaines pièces en échange standard, un dépôt s’ajoute au prix. Vérifiez le délai, les frais de retour et les critères de reprise. Gardez la preuve d’envoi de l’ancienne pièce. Le remboursement dépend de son acceptation par le vendeur."],
  ["Le stock peut-il changer ?","Une autre réservation peut réduire la quantité disponible. Vérifiez le stock, le prix et les frais de livraison pour votre destination avant de valider."],
  ["La pièce ne convient pas, que faire ?","Évitez de la monter. Gardez son emballage, photographiez les références et contactez le vendeur pour connaître les modalités de retour et de garantie."]
];
type Action = (category:string,brand?:string,used?:boolean)=>void;
function Brands({country,filter}:{country?:string;filter:Action}){
  const [query,setQuery]=useState("");
  const [all,setAll]=useState(false);
  const list=trpc.pieces.catalog.useQuery({country:country||undefined,brandsOnly:true},{staleTime:60000});
  const names:string[]=list.data && "brands" in list.data ? list.data.brands??[] : [];
  const matches=names.filter(name=>name.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <h3>Les marques du catalogue</h3>
    {names.length>0 ? <>
      <p>Sélectionnez une marque pour voir ses pièces neuves.</p>
      <label className="pg-search"><Search size={18}/><input type="search" aria-label="Rechercher une marque" placeholder="Rechercher une marque" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="pg-logos">{matches.slice(0,all?undefined:9).map(name=>{
        const i=logos.indexOf(name.toLowerCase());
        return <button key={name} aria-label={name} onClick={()=>filter("",name)}>{i<0?name:<Picture n={16+i}/>}</button>
      })}</div>
      {!matches.length && <p>Aucune marque ne correspond à cette recherche.</p>}
      {matches.length>9 && <button className="pg-more" onClick={()=>setAll(!all)} aria-expanded={all}>{all?"Réduire":"Toutes les marques A–Z"} <ChevronDown size={16}/></button>}
    </>:<p>{list.isError?"Liste des marques momentanément indisponible.":list.isLoading?"Chargement des marques…":"Aucune marque de pièce neuve référencée pour cette sélection. Explorez les familles ci-dessous."}</p>}
  </>;
}
function Clip({n,title}:{n:number;title:string}){
  const [visible,setVisible]=useState(false);
  return <div>{visible?<><video controls autoPlay muted playsInline src={"/guide-"+n+".mp4"} aria-label={title}/><b>{title}</b></>:<button onClick={()=>setVisible(true)}><Picture n={n}/><Play size={24}/>{title}</button>}</div>
}
export default function PartsGuide({country,filter,photo}:{country?:string;filter:Action;photo:()=>void}){
  return <div className="pg">
    <section>
      <div><h2>01　/　Guide des pièces</h2><h3>Bien choisir sa pièce neuve</h3>
      <p>Un même modèle peut avoir plusieurs montages.</p>
      <Picture n={0} alt="Disque de frein, étrier, filtre, bougie, amortisseur et phare"/></div>
      <div><ol>{[["Repérez la référence","Relevez le code sur la pièce ou son emballage."],["Identifiez le véhicule","Utilisez le VIN, le modèle ou la plaque selon le pays."],["Vérifiez le montage","Comparez les dimensions, les fixations et les connecteurs."]].map(([title,copy],i)=>
        <li key={title}><span>{i+1}</span><div><b>{title}</b>{copy}</div><Picture n={i+1}/></li>)}</ol>
      <button className="pg-tip" onClick={photo}><Camera/><span><b>Recherche par photo</b>Cadrez la pièce et son marquage. L’IA propose un nom ou une référence à vérifier.</span></button></div>
    </section>
    <section>
      <div><h2>02　/　Équipementiers</h2><Brands key={country} country={country} filter={filter}/></div>
      <div><h3>Par famille de pièces</h3>
      {[["Freinage","Disques, plaquettes et étriers"],["Filtration","Air, huile et habitacle"],["Éclairage","Phares, feux et ampoules"]].map(([name,label],i)=>
        <button key={name} className="pg-row" onClick={()=>filter(name)}><Picture n={4+i}/><span><b>{name}</b>{label}</span><ChevronRight/></button>)}
      <p className="pg-blue"><Globe size={18}/>Les références varient selon le pays sélectionné.</p></div>
    </section>
    <section>
      <div><h2>03　/　Compatibilité</h2><h3>Même modèle, deux montages</h3>
      <p>Ces deux disques se ressemblent. Lequel correspond à votre véhicule ?</p>
      <Picture n={7} alt="Disque plein et disque ventilé"/>
      <table><caption>Exemple de comparaison</caption><thead><tr><th>Critère</th><th>Disque A</th><th>Disque B</th></tr></thead>
      <tbody>{[["Diamètre","280 mm","300 mm"],["Épaisseur","12 mm","25 mm"],["Type","Plein","Ventilé"]].map(([label,a,b])=><tr key={label}><th scope="row">{label}</th><td>{a}</td><td className={a!==b?"pg-diff":""}>{b}</td></tr>)}</tbody></table></div>
      <div><div className="pg-tip"><Lightbulb/><span><b>Le bon réflexe</b>La ressemblance ne suffit pas. Comparez la référence d’origine et les dimensions indiquées par le constructeur.</span></div>
      <h3>D’autres détails à vérifier</h3>
      <div className="pg-row"><Picture n={8}/><span><b>Batterie</b>Position des bornes et dimensions du bac.</span></div>
      <div className="pg-row"><Picture n={9}/><span><b>Rétroviseur</b>Côté, prise et fonction de dégivrage.</span></div></div>
    </section>
    <section>
      <div><h2>04　/　Disponibilité</h2><h3>Combien de pièces restent disponibles ?</h3>
      <Picture n={10} alt="Illustration d’un entrepôt de pièces"/>
      <div className="pg-stock"><b>Exemple de stock</b><div><span><strong>10</strong>En stock</span>−<span><strong>3</strong>Réservées</span>=<span><strong>7</strong>Disponibles</span></div><i/></div></div>
      <div><h3>Et si vous avez besoin d’une paire ?</h3><p>Avec 7 amortisseurs identiques vendus à l’unité, on peut former 3 paires complètes. Il reste 1 amortisseur.</p>
      <Picture n={11}/><div className="pg-tip"><Package/><span><b>À l’unité ou en kit ?</b>Vérifiez le contenu de la boîte et la quantité nécessaire.</span></div>
      <div className="pg-row"><Picture n={12}/><span><b>Livraison selon la destination</b>Le poids, le volume et le pays influencent les délais et les frais.</span></div></div>
    </section>
    <section>
      <div><h2>05　/　Conseils et assistance</h2><h3>Les guides du catalogue</h3>
      <div className="pg-clips"><Clip n={13} title="Mesurer ses essuie-glaces"/><Clip n={14} title="Choisir son filtre à air"/></div>
      <button className="pg-row pg-mobile" onClick={photo}><span><b>Le catalogue sur mobile</b>Photographiez une référence et retrouvez les pièces à comparer.</span><Picture n={15}/></button>
      <div className="pg-social"><b>Nos réseaux</b><a href="https://youtube.com/@mkapms">YouTube</a><a href="https://www.instagram.com/groupe_mkapms/">Instagram</a></div></div>
      <div><h3>Questions fréquentes</h3>
      {faqs.map(([q,a],i)=><details key={q} open={i===0}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}
      <button className="pg-used" onClick={()=>filter("","",true)}><Users/><span>Espace particuliers<b>Pièces d’occasion</b></span><ChevronRight/></button></div>
    </section>
    <PartsDecisionGuide filter={filter}/>
  </div>
}
