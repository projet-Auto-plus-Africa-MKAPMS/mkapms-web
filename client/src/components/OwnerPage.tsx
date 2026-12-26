import type {ReactNode} from "react";
import {Link,useLocation} from "react-router-dom";
import {useAuth} from "../lib/auth";

/** Private subpage: mount only for the current authenticated credential. */
export default function OwnerPage({children}:{children:ReactNode}){
 const {user,token,isSessionLoading}=useAuth();const location=useLocation();
 if(isSessionLoading)return <p role="status" className="p-8 text-center text-slate-500">Chargement de votre session…</p>;
 if(!user||!token)return <section className="mx-auto max-w-lg p-6 text-center"><h1 className="text-xl font-black">Votre espace personnel</h1><p className="mt-2 text-sm text-slate-600">Connectez-vous pour retrouver les données de votre compte.</p><Link className="btn-primary mt-4 inline-block" to={"/connexion?next="+encodeURIComponent(location.pathname+location.search)}>Se connecter</Link></section>;
 return <div key={token}>{children}</div>;
}
