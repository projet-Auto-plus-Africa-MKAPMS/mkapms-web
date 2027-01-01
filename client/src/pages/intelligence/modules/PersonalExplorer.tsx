import {iaScopedAuthLink} from "../../../lib/appVariant";
import { useState } from "react";
import { Brain, CalendarClock, Code2, FileText, FolderKanban, Globe2, Image, Plug, Search, Settings, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

export function PersonalExplorer({onChooseModule,travailAutorise, guest=false,onGuestImages}:{onChooseModule:(module:string)=>void;travailAutorise:boolean;guest?:boolean;onGuestImages?:()=>void}) {
  const [query,setQuery]=useState("");
  const norm=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const cards=[
    {label:"Espace",detail:"Fichiers et documents",Icon:FileText,tone:"gold",module:"documents"},
    {label:"Projets",detail:"Vos dossiers personnels",Icon:FolderKanban,tone:"blue",module:"projets"},
    {label:"Images",detail:"Déposer des fichiers image (métadonnées)",Icon:Image,tone:"blue",module:"documents"},
    {label:"Planifié",detail:"Rappels personnels ponctuels",Icon:CalendarClock,tone:"gold",module:"rappels-personnels"},
    {label:"Développement",detail:travailAutorise?"Atelier préparatoire":"Abonnement développeur requis",Icon:Code2,tone:"blue",module:travailAutorise?"developpeur":undefined,href:travailAutorise?undefined:"/ia/abonnements?audience=developpeur"},
    {label:"Plugins",detail:"Connecteurs et autorisations personnels",Icon:Plug,tone:"green",module:"plugins"},
    {label:"Personnaliser",detail:"Mémoire et préférences",Icon:Brain,tone:"violet",module:"personnaliser"},
    {label:"Sites",detail:"Autorisations de lecture disponibles ; pas de publication de site",Icon:Globe2,tone:"green",module:"plugins"},
  ];
  const results=cards.filter(card=>norm(card.label+" "+card.detail).includes(norm(query.trim())));
  return <section className="alhud-personal-settings" aria-label="Explorer AL-HUDHUD·M">
    <header className="alhud-personal-heading"><h2>Explorer</h2>{guest?<Link aria-label="Paramètres" to={iaScopedAuthLink("/connexion?next=%2Fintelligence%3Foutils%3D1")}><Settings/></Link>:<button type="button" aria-label="Paramètres" onClick={()=>onChooseModule("parametres")}><Settings/></button>}</header>
    <label className="alhud-personal-search"><Search aria-hidden="true"/><input type="search" aria-label="Filtrer les outils" placeholder="Filtrer les outils…" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    <div className="alhud-personal-explore-grid">{results.map(({label,detail,Icon,tone,module,href})=>{
      const content=<><span className={"alhud-personal-tile-icon "+tone}><Icon aria-hidden="true"/></span><strong>{label}</strong><small>{detail}</small>{(module||href)&&<ChevronRight className="alhud-personal-tile-arrow" aria-hidden="true"/>}</>;
      if(guest){
        if(label==="Images"&&!onGuestImages)return <article key={label} className="alhud-personal-tile alhud-personal-tile-unavailable"><span className={"alhud-personal-tile-icon "+tone}><Icon aria-hidden="true"/></span><strong>{label}</strong><small>Joindre une photo : indisponible actuellement</small></article>;
        if(label==="Images"&&onGuestImages)return <button type="button" className="alhud-personal-tile" key={label} onClick={onGuestImages}><span className={"alhud-personal-tile-icon "+tone}><Icon aria-hidden="true"/></span><strong>{label}</strong><small>Joindre une photo à la conversation</small><ChevronRight className="alhud-personal-tile-arrow" aria-hidden="true"/></button>;
        return <Link key={label} className="alhud-personal-tile" to={iaScopedAuthLink("/connexion?next=%2Fintelligence%3Foutils%3D1")}><span className={"alhud-personal-tile-icon "+tone}><Icon aria-hidden="true"/></span><strong>{label}</strong><small>Connexion requise</small><ChevronRight className="alhud-personal-tile-arrow" aria-hidden="true"/></Link>;
      }
      return module?<button type="button" className="alhud-personal-tile" key={label} onClick={()=>onChooseModule(module)}>{content}</button>:href?<Link key={label} className="alhud-personal-tile" to={href}>{content}</Link>:<article key={label} className="alhud-personal-tile alhud-personal-tile-unavailable">{content}</article>;
    })}</div>
    {!results.length&&<p role="status">Aucun outil correspondant.</p>}
    {guest?<Link className="alhud-personal-row alhud-personal-group" to={iaScopedAuthLink("/connexion?next=%2Fintelligence%3Foutils%3D1")}><Search aria-hidden="true"/><span><strong>Recherche dans mes données</strong><small>Connexion requise</small></span><ChevronRight aria-hidden="true"/></Link>:<button className="alhud-personal-row alhud-personal-group" type="button" onClick={()=>onChooseModule("recherche")}><Search aria-hidden="true"/><span><strong>Recherche dans mes données</strong><small>Rechercher dans les conversations et fichiers accessibles à votre compte</small></span><ChevronRight aria-hidden="true"/></button>}
    <p className="alhud-personal-note">Les fonctions non ouvertes sont signalées sans accès aux outils internes de la Direction.</p>
  </section>;
}
