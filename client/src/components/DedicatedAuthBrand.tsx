import {Link} from "react-router-dom";
import {ArrowLeft,Building2,ShieldCheck,Sparkles,TrendingUp} from "lucide-react";
import {Logo} from "./Logo";
import {DEDICATED_AUTH_PRESENTATION,dedicatedAuthVariant,isCommandPwaPresentation,COMMAND_PWA_START} from "../lib/appVariant";
/** Original MKA.P-MS brand, with one distinct service label. No trust/role inferred from UA. */
export default function DedicatedAuthBrand({member=false,title,iaWeb=false}:{member?:boolean;title:string;iaWeb?:boolean}){
 const variant=dedicatedAuthVariant()??(iaWeb?"intelligence":null);if(!variant)return null;
 const p=DEDICATED_AUTH_PRESENTATION[variant];const Icon=variant==="pro"?Building2:variant==="intelligence"?Sparkles:variant==="investor"?TrendingUp:ShieldCheck;
 return <header className="mka-dedicated-auth-brand" data-testid={`native-auth-brand-${variant}`}>
  <Link to={variant==="command"&&isCommandPwaPresentation()?COMMAND_PWA_START:p.start} replace className="mka-dedicated-auth-back"><ArrowLeft size={18}/><span>{p.back}</span></Link>
  <div className="mka-dedicated-auth-identity">{variant==="intelligence"?<span className="mka-ia-auth-mark"><Sparkles size={34} aria-hidden="true"/></span>:<Logo variant={member?"closed":"open"} size={34} withWordmark/>}<span className="mka-dedicated-auth-badge"><Icon size={16} aria-hidden="true"/>{p.service}</span><p className="mka-dedicated-auth-name">{p.name}</p></div>
  <h1>{title}</h1><p className="mka-dedicated-auth-hint">{p.hint}</p>
 </header>;
}
