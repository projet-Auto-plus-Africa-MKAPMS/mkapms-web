import { Globe } from "lucide-react";
import { useNavigationTranslation } from "../lib/interfaceLanguage";
export default function RegionalLocaleButton({className=""}:{className?:string}){
 const t=useNavigationTranslation();
 return <button type="button" title={t("Pays et langue")} aria-label={t("Pays et langue")} className={"inline-grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-current "+className} onClick={()=>window.dispatchEvent(new Event("mkapms:regional-preferences"))}><Globe size={20} aria-hidden="true"/></button>;
}
