import {LogOut} from "lucide-react";
import {useNavigate} from "react-router-dom";
import {getToken,useAuth} from "../lib/auth";
import {dedicatedAuthVariant,commandAuthLink} from "../lib/appVariant";
/** Visible only in the matching native account space, never on the shared web pages. */
export default function NativeAppLogout({variant,className=""}:{variant:"pro"|"intelligence"|"investor"|"command";className?:string}){
 const {user,token,logout}=useAuth();const navigate=useNavigate();
 if(dedicatedAuthVariant()!==variant||!user||!token||token!==getToken())return null;
 return <button type="button" className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold ${className}`} onClick={()=>{if(token===getToken()){logout();navigate(variant==="command"?commandAuthLink():"/connexion",{replace:true});}}}><LogOut size={17}/> Déconnexion</button>;
}
