import { useId, useMemo, useState, useEffect, useRef } from "react";
import { Link,useSearchParams,useNavigate } from "react-router-dom";
import { BellPlus, Search, MapPin, Car, Bike, Truck, Bus, HardHat, Caravan, ChevronDown, ChevronRight, ShieldCheck, FileSearch, Calculator, HelpCircle, ArrowRight } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth } from "../lib/auth";
import { useCurrency } from "../lib/currency";
import { CatalogueVehicleCard } from "../components/VehicleCard";
import { CURRENCIES } from "@shared/currency";
import { WORLD_COUNTRIES, countryName } from "@shared/countries";
import { ACHAT_CATEGORIES,achatGroupCategories,isAchatGroup,isAchatCategory,type AchatGroup } from "@shared/achat-catalogue";

const VENDEURS=[{value:"",label:"Tous les vendeurs"},{value:"officielle",label:"Officiel MKA.P-MS"},{value:"professionnelle",label:"Professionnel"},{value:"particulier",label:"Particulier"}] as const;
const GROUPS=[
 {id:"voiture",label:"Voitures",photo:"/categories/cover_particulier.jpg",icon:Car},
 {id:"moto",label:"Motos et scooters",photo:"/categories/cover_moto.jpg",icon:Bike},
 {id:"utilitaires",label:"Utilitaires et pick-up",photo:"/categories/cover_utilitaires.jpg",icon:Truck},
 {id:"camions",label:"Camions",photo:"/categories/cover_camions.jpg",icon:Truck},
 {id:"minibus",label:"Minibus",photo:"/categories/loc_cover_minibus.jpg",icon:Bus},
 {id:"engins",label:"Engins et machines",photo:"/categories/engin_pelleteuse.jpg",icon:HardHat},
 {id:"loisirs",label:"Camping-cars",photo:"/categories/cover_utilitaires.jpg",icon:Caravan},
] as const;
const CATEGORY_PHOTOS:Record<string,string>={
 citadine:"citadine.jpg",berline:"berline.jpg",break:"break.jpg",cabriolet:"cabriolet.jpg",suv:"suv.jpg","suv / crossover":"suv.jpg",moto:"cover_moto.jpg",scooter:"cover_moto.jpg","scooter 125":"cover_moto.jpg","roadster / naked":"moto_roadster.jpg",sportive:"moto_sportive.jpg","trail / adventure":"moto_trail.jpg","custom / cruiser":"moto_custom.jpg","touring / gt":"moto_touring.jpg",quad:"cover_moto.jpg",utilitaire:"util_petit_fourgon.jpg",fourgon:"util_grand_fourgon.jpg","pick-up":"util_pickup.jpg",camion:"cover_camions.jpg",minibus:"loc_cover_minibus.jpg",engin:"engin_pelleteuse.jpg",machine:"engin_pelleteuse.jpg",tracteur:"engin_tracteur.jpg",pelleteuse:"engin_pelleteuse.jpg",grue:"engin_grue.jpg",chariot:"engin_chariot.jpg",nacelle:"engin_nacelle.jpg"
};
const SELLER_SHORTCUTS = [
  {label:"Citadines",category:"citadine",photo:"citadine.jpg"},
  {label:"Berlines",category:"berline",photo:"berline.jpg"},
  {label:"SUV",category:"suv",photo:"suv.jpg"},
  {label:"Crossovers",category:"suv / crossover",photo:"suv.jpg"},
  {label:"4x4",category:"4x4",photo:"suv.jpg"},
  {label:"Breaks",category:"break",photo:"break.jpg"},
  {label:"Cabriolets",category:"cabriolet",photo:"cabriolet.jpg"},
  {label:"Coupés",category:"coupé",photo:"cover_particulier.jpg"},
  {label:"Utilitaires",category:"utilitaire",photo:"util_petit_fourgon.jpg"},
  {label:"Monospaces",category:"monospace",photo:"cover_particulier.jpg"},
  {label:"Pick-up",category:"pick-up",photo:"util_pickup.jpg"},
  {label:"Hybrides",energy:["hybride","hybride_rechargeable"],photo:"cat_hybride.jpg"},
  {label:"Électriques",energy:["electrique"],photo:"cat_electrique.jpg"},
  {label:"7 places",places:7,photo:"loc_cover_minibus.jpg"},
] as const;
const FIELD="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2.5 text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700";
const PAGE=24;
type Seller=typeof VENDEURS[number]["value"];
export type AchatScope={title?:string;group?:AchatGroup;seller?:Seller;promotions?:boolean;intro?:string;photo?:string;etat?:string};
const labelCat=(v:string)=>v.charAt(0).toUpperCase()+v.slice(1);
const validSeller=(s:string|null|undefined):Seller=>s==="professionnel"||s==="concession"?"professionnelle":VENDEURS.some(x=>x.value===s)?s as Seller:"";
const validCountry=(s:string|null|undefined)=>WORLD_COUNTRIES.some(x=>x.code===s)?s!:"";
const validNumber=(s:string|null)=>s!==null&&s!==""&&Number.isFinite(Number(s))&&Number(s)>=0?Number(s):undefined;
export function AchatGuide({group}:{group?:AchatGroup}={}){
 const conseils=group==="engins"?"Contrôlez le numéro de série, les heures de service déclarées, l’entretien et les équipements nécessaires.":group==="camions"||group==="utilitaires"||group==="minibus"?"Vérifiez dimensions, charge utile, nombre de places, documents et adéquation à votre activité.":group==="moto"?"Vérifiez l’état, l’entretien, le kilométrage et les documents associés à la moto.":"Vérifiez les documents, le kilométrage, l’entretien, les équipements et l’état réel du véhicule.";
 return <section className="mt-5 space-y-3" aria-labelledby="achat-guide-title"><div className="grid gap-3 md:grid-cols-[1fr_1.7fr] rounded-xl border border-slate-200 bg-white p-3 md:p-4"><img src="/seller/book.webp" loading="lazy" alt="Documents et inspection d’un véhicule, illustration" className="h-32 w-full rounded-lg object-cover md:h-full"/><div><h2 id="achat-guide-title" className="text-lg font-bold text-slate-900">Préparer votre achat</h2><p className="mt-1 text-sm leading-6 text-slate-600">{conseils} L’acheteur choisit un vendeur et consulte sa fiche avant toute transaction.</p><div className="mt-3 grid gap-2 md:grid-cols-2">{[
 {label:"Historique du véhicule",desc:"Sources et couverture selon le pays",to:"/acheter/historique-vehicule",icon:FileSearch},
 {label:"Estimation automobile",desc:"Fourchette indicative avant décision",to:"/acheter/estimation",icon:Calculator},
 {label:"Inspection et entretien",desc:"Trouver un professionnel",to:"/garages",icon:ShieldCheck},
 {label:"Centre d’aide",desc:"Accompagnement et questions",to:"/aide",icon:HelpCircle},
 ...(group==="engins"||group==="camions"?[{label:"Transport",desc:"Conditions selon véhicule et destination",to:"/vente/transport",icon:Truck},{label:"Diagnostic",desc:"Préparer une expertise professionnelle",to:"/vente/diagnostic",icon:ShieldCheck}]:[]),
 {label:"Finance+",desc:"Simulations et conditions disponibles",to:"/finance",icon:Calculator},
 {label:"Garantie",desc:"Consulter les couvertures et conditions",to:"/confiance",icon:ShieldCheck}
 ].map(x=><Link className="flex items-start gap-2 rounded-lg border border-slate-200 p-2 text-sm" key={x.to} to={x.to}><x.icon size={16} className="mt-0.5 shrink-0 text-blue-800"/><span><strong className="block text-slate-900">{x.label}</strong><span className="block text-xs text-slate-600">{x.desc}</span></span></Link>)}</div></div></div>
 <div className="grid gap-3 md:grid-cols-2">
 <details className="rounded-xl border border-slate-200 bg-white p-3"><summary className="cursor-pointer text-sm font-bold">Quel vendeur choisir ?</summary><p className="mt-2 text-xs leading-5 text-slate-600">Les obligations diffèrent selon le vendeur et le pays. Consultez les informations, la garantie réellement proposée, les conditions de vente et les recours disponibles avant de vous engager.</p></details>
 <details className="rounded-xl border border-slate-200 bg-white p-3"><summary className="cursor-pointer text-sm font-bold">Acheter dans un autre pays</summary><p className="mt-2 text-xs leading-5 text-slate-600">Vérifiez immatriculation, conformité, documents d’importation, frais et livraison avec les interlocuteurs compétents avant la transaction.</p><Link to="/livraison-vehicule" className="mt-2 inline-flex text-xs font-bold text-blue-800">Consulter le transport de véhicule <ArrowRight size={12}/></Link></details>
 </div>
 <div className="flex flex-wrap justify-between items-center gap-3 rounded-xl bg-[#142639] p-4 text-white"><div><h2 className="text-base font-bold">Vous proposez un véhicule ?</h2><p className="mt-1 text-xs text-slate-200">Déposez une annonce selon votre profil ou découvrez les services professionnels.</p></div><div className="flex flex-wrap gap-2"><Link to="/vendre" className="rounded-lg bg-amber-300 px-3 py-2 text-xs font-bold text-slate-900">Déposer une annonce</Link><Link to="/acheter/espace-pro" className="rounded-lg border border-white/40 px-3 py-2 text-xs font-bold">Espace Pro</Link></div></div></section>;
}
const LIBELLE_CRITERE: Record<string, string> = {
  villeExacte: "Ville exacte",
  marque: "Marque",
  modele: "Modèle",
  prixMin: "Prix min",
  anneeMin: "Année min",
  anneeMax: "Année max",
  kmMax: "Km max",
  puissanceMin: "Puissance min",
  portes: "Portes",
  places: "Places",
  carburant: "Carburant",
  boite: "Boîte",
  etat: "État",
  couleur: "Couleur",
  codePostal: "Code postal",
  puissanceMax: "Puissance max",
  kmMin: "Km min",
  cylindreeMin: "Cylindrée min",
  cylindreeMax: "Cylindrée max",
  carburants: "Carburants",
  equipements: "Équipements",
  avecPhotos: "Avec photos",
  avecVideo: "Avec vidéo",
  publieDepuisHeures: "Publiées depuis (h)",
};


export default function Acheter({scope={},embedded=false,guide=true}:{scope?:AchatScope;embedded?:boolean;guide?:boolean}={}) {
 const [params,setParams]=useSearchParams();
 const navigate=useNavigate();
 const {user}=useAuth();
 const {selectedCountry}=useCurrency();
 const scopeGroup=scope.group;
 const groupParam=params.get("groupe");
 const legacyGroup=params.get("categorie");
 const group=isAchatGroup(groupParam)?groupParam:groupParam===""?undefined:(!isAchatCategory(legacyGroup)&&isAchatGroup(legacyGroup)?legacyGroup:scopeGroup);
 const seller=validSeller(params.has("categorieAnnonce")?params.get("categorieAnnonce"):params.get("vendeurType")??scope.seller);
 const categorie=isAchatCategory(params.get("categorie"))?params.get("categorie") as typeof ACHAT_CATEGORIES[number]:undefined;
 const pays=params.get("pays")==="monde"?"":validCountry(params.get("pays")||selectedCountry||user?.country);
 const ville=params.get("ville")||"";
 const villeExacte=!!ville&&params.get("villeExacte")==="1";
 const postal=params.get("codePostal")||params.get("zone")||"";
 const prixMax=validNumber(params.get("prixMax"));
 const deviseBudget=CURRENCIES[params.get("devise")||""]?params.get("devise")!:"EUR";
 const q=params.get("q")||"";
 const boost=params.get("boost")==="true",premium=params.get("premium")==="true";
 const familleRaw=params.get("famille");
 const famille=familleRaw==="moto"||familleRaw==="auto"||familleRaw==="engin"?familleRaw:undefined;
 const typeURL=params.get("type")==="location"?"location" as const:(boost||premium)&&!params.has("type")?undefined:"vente" as const;
 const page=Math.min(100000, Math.max(1, Math.floor(validNumber(params.get("page"))||1)));
 const [draft,setDraft]=useState({q,seller,categorie:categorie||"",group:group||"",pays,ville,villeExacte:villeExacte?"1":"",postal,devise:deviseBudget,prixMax:prixMax==null?"":String(prixMax)});
 useEffect(()=>setDraft({q,seller,categorie:categorie||"",group:group||"",pays,ville,villeExacte:villeExacte?"1":"",postal,devise:deviseBudget,prixMax:prixMax==null?"":String(prixMax)}),[q,seller,categorie,group,pays,ville,villeExacte,postal,prixMax,deviseBudget]);
 const [advanced,setAdvanced]=useState(false);
 const [searchOpen,setSearchOpen]=useState(false);
 const searchId=useId();
 const scrollResultsOnClick=useRef(false);
 const [savedKey,setSavedKey]=useState<string|null>(null);
 const saveSearch=trpc.searches.create.useMutation();
  const texteURL = params.toString();
  useEffect(()=>{
    // Seulement un raccourci explicitement activé : pas de scroll au chargement,
    // au retour, au changement de zone ou pendant une simple frappe.
    if(!scrollResultsOnClick.current)return;
    scrollResultsOnClick.current=false;
    const frame=requestAnimationFrame(()=>document.getElementById("achat-results")?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"}));
    return()=>cancelAnimationFrame(frame);
  },[texteURL]);
  const criteresURL = useMemo(() => {
    const p = new URLSearchParams(texteURL);
    const nombre = (cle: string) => (validNumber(p.get(cle)));
    const texte = (cle: string) => p.get(cle) || undefined;
    const liste = (cle: string) =>
      p.get(cle) ? p.get(cle)!.split(",").filter(Boolean) : undefined;
    const drapeau = (cle: string) => (p.get(cle) ? true : undefined);
    return {
      marque: texte("marque"),
      modele: texte("modele"),
      prixMin: nombre("prixMin"),
      anneeMin: nombre("anneeMin") ?? nombre("annee"),
      anneeMax: nombre("anneeMax"),
      kmMax: nombre("kmMax"),
      puissanceMin: nombre("puissanceMin"),
      portes: nombre("portes"),
      places: nombre("places"),
      carburant: texte("carburant") ?? ((texte("energie")||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase() || undefined),
      boite: texte("boite"),
      etat: texte("etat") ?? scope.etat,
      couleur: texte("couleur"),
      codePostal: texte("codePostal"),
      villeExacte: p.get("villeExacte")==="1" ? true : undefined,
      puissanceMax: nombre("puissanceMax"),
      kmMin: nombre("kmMin"),
      cylindreeMin: nombre("cylindreeMin"),
      cylindreeMax: nombre("cylindreeMax"),
      carburants: liste("carburants"),
      equipements: liste("equipements"),
      avecPhotos: drapeau("avecPhotos"),
      avecVideo: drapeau("avecVideo"),
      publieDepuisHeures: nombre("publieDepuisHeures"),
    };
  }, [texteURL,scope.etat]);

 const categories=achatGroupCategories(group);
 const advancedKeys=["marque","modele","anneeMin","kmMax","prixMin","cylindreeMax","carburant","boite","etat"] as const;
 const [advancedDraft,setAdvancedDraft]=useState<Record<string,string>>(()=>Object.fromEntries(advancedKeys.map(k=>[k,params.get(k)||""])));
 useEffect(()=>setAdvancedDraft(Object.fromEntries(advancedKeys.map(k=>[k,params.get(k)||""]))),[texteURL]);
 const input={...criteresURL,devise:prixMax!==undefined||criteresURL.prixMin!==undefined?deviseBudget:undefined,type:typeURL,q:q||undefined,categorieAnnonce:seller||undefined,categorie,categories,prixMax,ville:ville||undefined,villeExacte:villeExacte||undefined,pays:pays||undefined,codePostal:postal||undefined,famille: famille as "auto"|"moto"|"engin"|undefined,boosted:boost||undefined,selectionMka:premium||undefined,limit:PAGE,offset:(page-1)*PAGE};
 const list=trpc.annonces.list.useQuery(input,{enabled:!scope.promotions});

 const items=list.data?.items??[];
 const total=list.data?.total??0;
 const titre=scope.title||(typeURL==="location"?"Résultats de location":!embedded&&params.get("resultats")==="1"?"Résultats de recherche":"Catalogue des véhicules");
 const optionsCategorie=achatGroupCategories(draft.group)||[...ACHAT_CATEGORIES];
 const activeAdvanced=Object.entries(criteresURL).filter(([k,v])=>v!==undefined&&v!==""&&k!=="villeExacte"&&k!=="codePostal"&&!(k==="etat"&&scope.etat&&!params.has("etat")));
 const appliedDraft={q,seller,categorie:categorie||"",group:group||"",pays,ville,villeExacte:villeExacte?"1":"",postal,devise:deviseBudget,prixMax:prixMax==null?"":String(prixMax)};
 const dirty=Object.keys(appliedDraft).some(k=>draft[k as keyof typeof draft]!==appliedDraft[k as keyof typeof appliedDraft])||advancedKeys.some(k=>(advancedDraft[k]||"")!==(params.get(k)||""));
 // Summary shows applied criteria, never presents an unsaved draft as a result.
 const appliedSummary=[
   [ville,postal,pays?countryName(pays):"Toutes destinations"].filter(Boolean).join(" · "),
   q, seller?VENDEURS.find(v=>v.value===seller)?.label:null,
   categorie?labelCat(categorie):group?GROUPS.find(g=>g.id===group)?.label:null,
   prixMax!==undefined?`Budget max. ${prixMax.toLocaleString("fr-FR")} ${deviseBudget}`:null,
   activeAdvanced.length?`${activeAdvanced.length} critère(s) complémentaire(s)`:null,
 ].filter(Boolean).join(" · ");
 const searchSummary=dirty?"Critères non appliqués · reprenez votre recherche":appliedSummary;
 const alertKey=JSON.stringify({...input,limit:undefined,offset:undefined});
 const saved=savedKey===alertKey;
 const unsupportedAlert=activeAdvanced.some(([k])=>k!=="marque"&&k!=="modele"&&k!=="etat")||boost||premium||typeURL===undefined;
 function modifier(key:keyof typeof draft, value:string){setDraft(d=>({...d,[key]:value,...(key==="group"?{categorie:""}:{}),...(key==="pays"?{ville:"",villeExacte:"",postal:""}:{}),...(key==="ville"?{villeExacte:""}:{})}));}
 function apply(groupOverride?:string,categoryOverride?:string){
   const next=new URLSearchParams(params);
   const fields={q:draft.q.trim(),categorieAnnonce:draft.seller,groupe:groupOverride!==undefined?groupOverride:draft.group,categorie:categoryOverride!==undefined?categoryOverride:groupOverride!==undefined?"":draft.categorie,pays:draft.pays||"monde",ville:draft.ville.trim(),villeExacte:draft.ville.trim()&&draft.villeExacte==="1"?"1":"",codePostal:draft.postal.trim(),prixMax:draft.prixMax,devise:draft.devise};
   Object.entries(fields).forEach(([k,v])=>{if(v||((k==="groupe"&&scope.group)||(k==="categorieAnnonce"&&scope.seller)))next.set(k,v);else next.delete(k);});
   advancedKeys.forEach(k=>{if(advancedDraft[k])next.set(k,advancedDraft[k]);else next.delete(k);});
   if(advancedDraft.carburant){next.delete("carburants");next.delete("energie");}
   next.delete("zone");next.delete("vendeurType");next.delete("page");if(groupOverride!==undefined||draft.group)next.delete("famille");next.set("resultats","1");setSavedKey(null);if((scope.group&&fields.groupe!==scope.group)||(scope.seller&&fields.categorieAnnonce!==scope.seller)){if(scope.etat&&!next.has("etat"))next.set("etat",scope.etat);navigate(`/acheter?${next.toString()}`);}else setParams(next);
 }
 function sellerShortcut(shortcut:typeof SELLER_SHORTCUTS[number]){
   const next=new URLSearchParams(params);
   next.set("resultats","1");next.delete("page");
   if("category" in shortcut){
     next.delete("groupe");next.delete("famille");
     // Le clic sur une tuile active retire uniquement ce critère.
     if(categorie===shortcut.category)next.delete("categorie");
     else next.set("categorie",shortcut.category);
   }else if("energy" in shortcut){
     const active=shortcutActive(shortcut);
     next.delete("energie");next.delete("carburant");next.delete("carburants");
     if(!active){
       if(shortcut.energy.length===1)next.set("carburant",shortcut.energy[0]);
       else next.set("carburants",shortcut.energy.join(","));
     }
   }else if("places" in shortcut){
     if(criteresURL.places===shortcut.places)next.delete("places");
     else next.set("places",String(shortcut.places));
   }
   scrollResultsOnClick.current=true;
   setSavedKey(null);setParams(next);
 }
 function shortcutActive(shortcut:typeof SELLER_SHORTCUTS[number]){
   if("category" in shortcut)return categorie===shortcut.category;
   if("energy" in shortcut){const actual=criteresURL.carburants?.length?criteresURL.carburants:(criteresURL.carburant?[criteresURL.carburant]:[]);return actual.length===shortcut.energy.length&&shortcut.energy.every(e=>actual.includes(e));}
   return criteresURL.places===shortcut.places;
 }
 function reset(){const next=new URLSearchParams({resultats:"1",pays:pays||"monde"});if(scope.group)next.set("groupe",scope.group);if(scope.seller)next.set("categorieAnnonce",scope.seller);if(typeURL==="location")next.set("type","location");setSavedKey(null);setParams(next);}
 function remove(key:string){const next=new URLSearchParams(params);next.delete(key);next.delete("page");setParams(next);setSavedKey(null);}
 function goPage(n:number){const next=new URLSearchParams(params);next.set("resultats","1");next.set("page",String(n));setParams(next);document.getElementById("achat-results")?.scrollIntoView({block:"start"});}
 function save(){if(!user||unsupportedAlert||dirty||saveSearch.isPending)return;saveSearch.mutate({label:[q,group,seller,ville,pays].filter(Boolean).join(" · ").slice(0,128)||"Catalogue véhicules",univers:typeURL||"vente",filters:{q:q||undefined,marque:criteresURL.marque,modele:criteresURL.modele,etat:criteresURL.etat,categorie,categories,famille,categorieAnnonce:seller||undefined,pays:pays||undefined,ville:ville||undefined,villeExacte:villeExacte||undefined,codePostal:postal||undefined,prixMax,devise:prixMax!==undefined?deviseBudget:undefined},alertEnabled:true},{onSuccess:()=>setSavedKey(alertKey)});}
 return <div className={embedded?"mx-4 mt-4":"mx-auto max-w-6xl min-h-screen px-3 py-4 md:px-6 pb-24"}>
   {!embedded&&<Link to="/acheter" className="mb-3 inline-flex items-center gap-1 text-xs font-bold text-slate-600">← Univers Achat</Link>}
   <section className={embedded?"rounded-xl border border-slate-200 bg-white p-3 md:p-4":"relative overflow-hidden rounded-xl bg-[#142639] p-4 md:p-6 text-white"} aria-label="Catalogue achat">
     {!embedded&&scope.photo&&<img src={scope.photo} alt="" className="absolute inset-0 w-full h-full object-cover opacity-20"/>}
     <div className="relative min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-amber-600">MKA.P-MS · Achat</p>{embedded?<h2 className="mt-1 text-xl font-black text-slate-900 md:text-2xl">{titre}</h2>:<h1 className="mt-1 text-2xl font-black md:text-4xl">{titre}</h1>}<p className={embedded?"mt-2 text-sm leading-5 text-slate-600":"mt-2 max-w-2xl text-sm leading-5 text-slate-100"}>{scope.intro||"Consultez les annonces publiées, comparez les caractéristiques et choisissez votre destination et votre type de vendeur."}</p></div>
   </section>
   {!scope.promotions&&<>
   <section className="mt-3" aria-label="Familles de véhicules">
     <h2 className="mb-2 text-sm font-bold text-slate-900">Types de véhicules</h2><div className="grid grid-cols-2 gap-2 md:grid-cols-4">
     {GROUPS.map(g=><button type="button" aria-pressed={group===g.id} key={g.id} onClick={()=>apply(g.id)} className={`min-w-0 flex items-center gap-2 rounded-lg border p-2 bg-white text-left ${group===g.id?"border-blue-700 ring-1 ring-blue-700":"border-slate-200"}`}><img src={g.photo} alt="" className="w-12 h-10 shrink-0 rounded-md object-cover"/><span className="text-xs font-bold leading-4 text-slate-800 break-words">{g.label}</span></button>)}
     <button type="button" onClick={()=>apply("")} aria-pressed={!group} className="min-w-0 flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-xs font-bold">Tous les types</button></div>
   </section>
   {group && (achatGroupCategories(group)?.length??0)>1 && <section className="mt-3" aria-label="Catégories de cette famille"><h2 className="mb-2 text-sm font-bold text-slate-900">Explorer les catégories</h2><div className="flex gap-2 overflow-x-auto pb-2 snap-x">{(achatGroupCategories(group)??[]).map(c=><button type="button" aria-pressed={categorie===c} onClick={()=>apply(group,c)} key={c} className={`w-[116px] shrink-0 snap-start overflow-hidden rounded-lg border bg-white text-left ${categorie===c?"border-blue-700 ring-1 ring-blue-700":"border-slate-200"}`}>{CATEGORY_PHOTOS[c]?<img loading="lazy" src={"/categories/"+CATEGORY_PHOTOS[c]} alt="" className="h-14 w-full object-cover"/>:<div className="grid h-14 place-items-center bg-slate-100"><Car size={23} className="text-slate-600"/></div>}<span className="block p-2 text-xs font-bold leading-4 text-slate-800">{labelCat(c)}</span></button>)}</div></section>}
   {!!scope.seller && <section className="mt-3" aria-label="Raccourcis catégories et énergies" data-testid="seller-quick-filters">
      <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-slate-900">Catégories et énergies</h2><span className="text-[11px] text-slate-600">Choisir un filtre</span></div>
      <div className="relative flex gap-2 overflow-x-auto pb-2 snap-x" aria-label="Raccourcis de recherche">
       {SELLER_SHORTCUTS.map(shortcut=><button type="button" aria-pressed={shortcutActive(shortcut)} onClick={()=>sellerShortcut(shortcut)} key={shortcut.label} className={`w-[104px] md:w-[116px] shrink-0 snap-start overflow-hidden rounded-lg border bg-white text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700 ${shortcutActive(shortcut)?"border-blue-700 ring-1 ring-blue-700":"border-slate-200"}`}>
         <img src={"/categories/"+shortcut.photo} alt="" className="h-12 w-full object-cover md:h-14" loading="lazy"/><span className="block p-2 text-xs font-bold leading-4 text-slate-800">{shortcut.label}</span>
       </button>)}
      </div>
   </section>}
   <form onSubmit={e=>{e.preventDefault();if(searchOpen)apply();}} className="mt-3 min-w-0 rounded-xl border border-slate-200 bg-white p-3 md:p-4" data-testid="achat-search" data-expanded={searchOpen}>
     <h2><button type="button" onClick={()=>setSearchOpen(open=>!open)} aria-expanded={searchOpen} aria-controls={searchId} className="flex min-h-[44px] w-full min-w-0 items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700">
       <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-amber-400/60 bg-slate-900 text-amber-300"><Search size={18} aria-hidden="true"/></span>
       <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-bold leading-tight text-slate-900">Rechercher un véhicule</span><span className="block truncate text-xs font-medium leading-tight text-slate-600" title={searchSummary}>{searchSummary}</span></span>
       <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-amber-700 transition-transform motion-reduce:transition-none ${searchOpen?"rotate-180":""}`}/>
     </button></h2>
     <div id={searchId} hidden={!searchOpen}>
     {searchOpen&&<>
     <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-3">
      <label className="text-xs font-semibold text-slate-700">Marque, modèle ou référence<input aria-label="Marque, modèle ou référence" value={draft.q} onChange={e=>modifier("q",e.target.value)} placeholder="Marque, modèle…" className={FIELD}/></label>
      <label className="text-xs font-semibold text-slate-700">Vendeur<select aria-label="Vendeur" value={draft.seller} onChange={e=>modifier("seller",e.target.value)} className={FIELD}>{VENDEURS.map(v=><option key={v.value} value={v.value}>{v.label}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-700">Famille<select aria-label="Famille" value={draft.group} onChange={e=>modifier("group",e.target.value)} className={FIELD}><option value="">Tous</option>{GROUPS.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}<option value="vtc">Véhicules pour VTC / Taxi</option></select></label>
      <label className="text-xs font-semibold text-slate-700">Catégorie<select aria-label="Catégorie" value={draft.categorie} onChange={e=>modifier("categorie",e.target.value)} className={FIELD}><option value="">Toutes</option>{optionsCategorie.map(c=><option key={c} value={c}>{labelCat(c)}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-700">Pays<select aria-label="Pays" value={draft.pays} onChange={e=>modifier("pays",e.target.value)} className={FIELD}><option value="">Toutes les destinations</option>{WORLD_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
      <div><label className="text-xs font-semibold text-slate-700">Ville<input aria-label="Ville" value={draft.ville} onChange={e=>modifier("ville",e.target.value)} placeholder="Ville ou début du nom" maxLength={120} className={FIELD}/></label><label className="mt-1 flex items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" checked={draft.villeExacte==="1"&&!!draft.ville.trim()} disabled={!draft.ville.trim()} onChange={e=>modifier("villeExacte",e.target.checked?"1":"")} className="h-4 w-4 accent-blue-800"/> Ville exacte uniquement</label></div>
      <label className="text-xs font-semibold text-slate-700">Code postal ou secteur<input aria-label="Code postal ou secteur" value={draft.postal} onChange={e=>modifier("postal",e.target.value)} placeholder="Code postal" maxLength={16} className={FIELD}/></label>
      <label className="text-xs font-semibold text-slate-700">Budget maximum<input type="number" min="0" value={draft.prixMax} onChange={e=>modifier("prixMax",e.target.value)} placeholder="Tous budgets" className={FIELD}/></label>
      <label className="text-xs font-semibold text-slate-700">Devise du budget<select value={draft.devise} onChange={e=>modifier("devise",e.target.value)} className={FIELD}>{Object.keys(CURRENCIES).map(c=><option key={c} value={c}>{c}</option>)}</select></label>
      <div className="flex items-end"><button type="button" onClick={()=>setAdvanced(!advanced)} aria-expanded={advanced} className="h-10 text-xs font-bold text-blue-800 underline">Critères complémentaires {advanced?"−":"+"}</button></div>
     </div>
     {advanced&&<div className="mt-3 grid gap-2 md:grid-cols-3">
       {[["marque","Marque"],["modele","Modèle"],["anneeMin","Année minimum"],["kmMax","Kilométrage maximum"],["prixMin","Prix minimum"],["cylindreeMax","Cylindrée maximum (cm³)"]].map(([key,label])=><label key={key} className="text-xs font-semibold text-slate-700">{label}<input className={FIELD} type={["marque","modele"].includes(key)?"text":"number"} min={0} value={advancedDraft[key]||""} onChange={e=>setAdvancedDraft(d=>({...d,[key]:e.target.value}))}/></label>)}
       {[["carburant","Énergie",["essence","diesel","electrique","hybride","hybride_rechargeable","gpl","hydrogene","ethanol","autre"]],["boite","Transmission",["manuelle","automatique","semi_automatique"]],["etat","État",["neuf","occasion","demonstration","accidente"]]].map(([key,label,values])=><label key={key as string} className="text-xs font-semibold text-slate-700">{label as string}<select className={FIELD} value={advancedDraft[key as string]||""} onChange={e=>setAdvancedDraft(d=>({...d,[key as string]:e.target.value}))}><option value="">Tous</option>{(values as string[]).map(c=><option key={c} value={c}>{labelCat(c)}</option>)}</select></label>)}
     </div>}
     <div className="mt-3 flex flex-wrap items-center gap-2"><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#183B56] px-4 py-2.5 text-sm font-bold text-white"><Search size={16}/> Rechercher</button><button type="button" onClick={reset} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-bold">Réinitialiser</button>
       {user?(dirty?<span role="status" className="text-xs font-semibold text-slate-600">Appliquez les critères pour créer une alerte.</span>:!unsupportedAlert?(!saved?<button type="button" disabled={saveSearch.isPending} onClick={save} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-bold text-blue-800"><BellPlus size={14}/> {saveSearch.isPending?"En cours…":"Créer une alerte"}</button>:<span role="status" className="text-xs font-bold text-emerald-700">Alerte activée</span>):<span className="text-xs text-slate-600">Alerte disponible pour les critères principaux.</span>):<Link to="/connexion" className="text-xs font-bold text-blue-800"><BellPlus size={14} className="inline"/> Connectez-vous pour créer une alerte</Link>}
     </div>{saveSearch.isError&&<p role="alert" className="mt-2 text-xs text-red-700">{saveSearch.error.message}</p>}
     </>}
     </div>
     {activeAdvanced.length>0&&<div role="group" aria-label="Critères complémentaires appliqués" className={`mt-2 flex min-w-0 gap-2 ${searchOpen?"flex-wrap":"overflow-x-auto pb-1"}`}>{activeAdvanced.map(([key,v])=><button type="button" onClick={()=>remove(key)} key={key} className="min-h-8 max-w-full shrink-0 break-words rounded-full bg-slate-100 px-2.5 py-1 text-left text-xs font-bold">{LIBELLE_CRITERE[key]||key} : {Array.isArray(v)?v.join(", "):v===true?"oui":v} ×</button>)}</div>}
   </form>
   <section id="achat-results" className="mt-4 scroll-mt-24" aria-labelledby="achat-results-heading">
     <div className="flex flex-wrap items-baseline justify-between gap-2"><div><h2 id="achat-results-heading" className="text-lg font-black text-slate-900">{list.isLoading?"Recherche en cours…":list.isError?"Recherche indisponible":`${total} véhicule(s) trouvé(s)`}</h2><p className="mt-1 flex items-center gap-1 text-xs text-slate-600"><MapPin size={12}/> {[ville,postal,pays?countryName(pays):"Toutes destinations"].filter(Boolean).join(" · ")}</p></div><span className="text-xs text-slate-600">Annonces réellement publiées</span></div>
     {list.isLoading?<div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3"><div className="col-span-full rounded-xl bg-white p-5 text-sm" role="status">Chargement du catalogue…</div></div>:list.isError?<div role="alert" className="mt-3 rounded-xl border bg-white p-4"><h3 className="font-bold">Les annonces n’ont pas pu être chargées.</h3><button type="button" onClick={()=>void list.refetch()} className="mt-2 rounded-lg bg-blue-900 px-3 py-2 text-xs font-bold text-white">Réessayer</button></div>:items.length>0?<><div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4">{items.map(v=><CatalogueVehicleCard key={v.id} v={{...v,createdAt:v.createdAt?new Date(v.createdAt).toISOString():null}}/>)}</div>
     {total>PAGE&&<nav aria-label="Pagination du catalogue" className="mt-4 flex items-center justify-center gap-3"><button type="button" disabled={page<=1} onClick={()=>goPage(page-1)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold disabled:opacity-40">Précédent</button><span className="text-xs">{page} / {Math.ceil(total/PAGE)}</span><button type="button" disabled={page*PAGE>=total} onClick={()=>goPage(page+1)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold disabled:opacity-40">Suivant</button></nav>}</>:<div role="status" className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_2fr]"><img src="/seller/capture.webp" alt="Illustration de préparation d'une annonce, aucun véhicule à vendre représenté" className="h-28 w-full rounded-lg object-cover"/><div><h3 className="font-bold text-slate-900">Aucun véhicule ne correspond à votre recherche.</h3><p className="mt-1 text-xs leading-5 text-slate-600">Modifiez vos critères ou choisissez une autre destination. Aucun véhicule d'exemple n’est ajouté aux résultats.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={reset} className="rounded-lg bg-[#183B56] px-3 py-2 text-xs font-bold text-white">Élargir ma recherche</button><Link to="/vendre" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold">Déposer une annonce</Link></div></div></div>}
   </section></>}
   {scope.promotions&&<section className="mt-3 rounded-xl border border-slate-200 bg-white p-4"><h2 className="text-base font-bold">Offres promotionnelles vérifiées</h2><p className="mt-2 text-sm leading-5 text-slate-600">Aucune offre promotionnelle automobile vérifiée n’est proposée ici actuellement. Consultez le catalogue publié pour voir les prix déclarés sans remise inventée.</p><Link to="/acheter?resultats=1" className="mt-3 inline-flex rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-bold text-white">Consulter le catalogue <ChevronRight size={16}/></Link></section>}
   {group==="engins"&&<div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600">Vous ne trouvez pas votre catégorie de matériel ? <Link to="/aide?topic=achat&motif=question#contact" className="font-bold text-blue-800 underline">Signaler une catégorie au centre d’aide</Link>.</div>}
   {guide&&<AchatGuide group={group}/>}
 </div>;
}
