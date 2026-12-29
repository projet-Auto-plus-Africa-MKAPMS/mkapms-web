import {useEffect,useState} from "react";
import {useInterfaceLanguage} from "../lib/interfaceLanguage";
const greetings={
 fr:["Bonjour","Bonsoir","Comment puis-je vous aider ?"],
 en:["Hello","Good evening","How can I help you?"],
 es:["Hola","Buenas tardes","¿Cómo puedo ayudarte?"],
 de:["Guten Tag","Guten Abend","Wie kann ich Ihnen helfen?"],
 it:["Buongiorno","Buonasera","Come posso aiutarti?"],
 pt:["Olá","Boa noite","Como posso ajudar?"],
 nl:["Goedendag","Goedenavond","Hoe kan ik u helpen?"],
 ar:["مرحباً","مساء الخير","كيف يمكنني مساعدتك؟"],
 zh:["您好","晚上好","有什么可以帮您？"]
} as const;
export function standaloneGreeting(now:Date,lang:string="fr") {
 const phrases=Object.hasOwn(greetings,lang)?greetings[lang as keyof typeof greetings]:greetings.fr;
 return {greeting:phrases[now.getHours()>=18||now.getHours()<5?1:0],question:phrases[2]};
}
export default function StandaloneGreeting(){
 const language=useInterfaceLanguage(),[now,setNow]=useState(()=>new Date());
 useEffect(()=>{const refresh=()=>setNow(new Date());const timer=window.setInterval(refresh,60_000);document.addEventListener("visibilitychange",refresh);return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};},[]);
 const text=standaloneGreeting(now,language);
 return <div className="alhud-standalone-greeting" data-testid="standalone-greeting"><p>{text.greeting}</p><h2>{text.question}</h2></div>;
}
