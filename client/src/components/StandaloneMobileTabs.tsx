import { useInterfaceLanguage } from "../lib/interfaceLanguage";

export type StandaloneTab = "home" | "assistant" | "tools";
const labels = {
 fr:["Accueil","Assistant","Outils","Navigation IA"], en:["Home","Assistant","Tools","AI navigation"],
 es:["Inicio","Asistente","Herramientas","Navegación IA"], de:["Start","Assistent","Werkzeuge","KI-Navigation"],
 it:["Home","Assistente","Strumenti","Navigazione IA"], pt:["Início","Assistente","Ferramentas","Navegação IA"],
 nl:["Start","Assistent","Tools","AI-navigatie"], ar:["الرئيسية","المساعد","الأدوات","التنقل"], zh:["首页","助手","工具","AI 导航"],
} as const;
// Small solid vector marks, consistent optical weight, no decorative robot face.
function DockMark({tab}:{tab:StandaloneTab}) {
 return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
 {tab==="home"?<path d="M12 2.8 2.8 10.1a1.2 1.2 0 0 0 1.5 1.9l.7-.6V20a1.5 1.5 0 0 0 1.5 1.5H10v-6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6h3.5A1.5 1.5 0 0 0 19 20v-8.6l.7.6a1.2 1.2 0 0 0 1.5-1.9L12 2.8Z"/>:
 tab==="assistant"?<><path d="M12 2.6c.7 5.3 2.7 7.3 8 8-.1.8-.2 1.1-.9 1.3-4.9 1-6.1 3.2-7.1 8.5-.8-.1-1.1-.3-1.3-1-1-4.9-3.1-6.1-8.3-7.2.1-.8.3-1.1 1-1.3 4.9-.9 6.1-3.2 7.2-8.3Z"/><path d="M19.2 2.6c.3 2 1 2.7 3 3-.1.4-.2.5-.5.6-1.8.4-2.2 1.2-2.5 3.1-.4-.1-.5-.2-.6-.5-.4-1.8-1.2-2.2-3.1-2.6.1-.4.2-.5.5-.6 1.8-.4 2.2-1.2 2.6-3Z"/></>:
 <><rect x="3" y="3" width="7.5" height="7.5" rx="2.1"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2.1"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2.1"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2.1"/></>}
 </svg>;
}
export default function StandaloneMobileTabs({active,onChoose,unread=0,disabled=false}:{active:StandaloneTab;onChoose:(tab:StandaloneTab)=>void;unread?:number;disabled?:boolean}){
 const words=labels[useInterfaceLanguage() as keyof typeof labels]??labels.fr;
 const items=["home","assistant","tools"] as const;
 return <nav className="alhud-mobile-tabs" aria-label={words[3]} data-testid="alhud-mobile-tabs">
  {items.map((key,i)=><button type="button" key={key} aria-current={active===key?"page":undefined} disabled={disabled&&key!==active} onClick={()=>onChoose(key)} data-tab={key} className="alhud-mobile-tab"><span className="alhud-tab-icon"><DockMark tab={key}/>{key==="assistant"&&unread>0&&<span className="alhud-tab-badge" aria-label={`${unread} notifications`}>{unread>99?"99+":unread}</span>}</span><span>{words[i]}</span></button>)}
 </nav>;
}
