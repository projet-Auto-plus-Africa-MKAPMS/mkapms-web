import { Bot, Grid2X2, Home } from "lucide-react";
import { useInterfaceLanguage } from "../lib/interfaceLanguage";

export type StandaloneTab = "home" | "assistant" | "tools";
const labels = {
 fr:["Accueil","Assistant","Outils","Navigation IA"], en:["Home","Assistant","Tools","AI navigation"],
 es:["Inicio","Asistente","Herramientas","Navegación IA"], de:["Start","Assistent","Werkzeuge","KI-Navigation"],
 it:["Home","Assistente","Strumenti","Navigazione IA"], pt:["Início","Assistente","Ferramentas","Navegação IA"],
 nl:["Start","Assistent","Tools","AI-navigatie"], ar:["الرئيسية","المساعد","الأدوات","التنقل"], zh:["首页","助手","工具","AI 导航"],
} as const;
export default function StandaloneMobileTabs({active,onChoose,unread=0,disabled=false}:{active:StandaloneTab;onChoose:(tab:StandaloneTab)=>void;unread?:number;disabled?:boolean}){
 const words=labels[useInterfaceLanguage() as keyof typeof labels]??labels.fr;
 const items=[{key:"home",Icon:Home},{key:"assistant",Icon:Bot},{key:"tools",Icon:Grid2X2}] as const;
 return <nav className="alhud-mobile-tabs" aria-label={words[3]} data-testid="alhud-mobile-tabs">
  {items.map(({key,Icon},i)=><button type="button" key={key} aria-current={active===key?"page":undefined} disabled={disabled&&key!==active} onClick={()=>onChoose(key)} data-tab={key} className="alhud-mobile-tab"><span className="alhud-tab-icon"><Icon aria-hidden="true"/>{key==="assistant"&&unread>0&&<span className="alhud-tab-badge" aria-label={`${unread} notifications`}>{unread>99?"99+":unread}</span>}</span><span>{words[i]}</span></button>)}
 </nav>;
}
