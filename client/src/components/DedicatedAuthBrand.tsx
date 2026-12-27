import {Link} from "react-router-dom";
import {ArrowLeft,Building2,ShieldCheck,Sparkles,TrendingUp} from "lucide-react";
import {Logo} from "./Logo";
import {DEDICATED_AUTH_PRESENTATION,dedicatedAuthVariant} from "../lib/appVariant";
/** Original MKA.P-MS brand, with one distinct service label. No trust/role inferred from UA. */
export default function DedicatedAuthBrand({member=false,title}:{member?:boolean;title:string}){
 const variant=dedicatedAuthVariant();if(!variant)return null;
 const p=DEDICATED_AUTH_PRESENTATION[variant];const Icon=variant==="pro"?Building2:variant==="intelligence"?Sparkles:variant==="investor"?TrendingUp:ShieldCheck;
 return <header className="mka-dedicated-auth-brand" data-testid={`native-auth-brand-${variant}`}>
  <Link to={p.start} replace className="mka-dedicated-auth-back"><ArrowLeft size={18}/><span>{p.back}</span></Link>
  <div className="mka-dedicated-auth-identity"><Logo variant={member?"closed":"open"} size={34} withWordmark/><span className="mka-dedicated-auth-badge"><Icon size={16} aria-hidden="true"/>{p.service}</span><p className="mka-dedicated-auth-name">{p.name}</p></div>
  <h1>{title}</h1><p className="mka-dedicated-auth-hint">{p.hint}</p>
 </header>;
}
