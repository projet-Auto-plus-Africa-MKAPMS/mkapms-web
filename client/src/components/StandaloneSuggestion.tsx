import {ArrowUpRight,AudioLines,ImagePlus,MessageCircle,PenLine} from "lucide-react";
import {useInterfaceLanguage} from "../lib/interfaceLanguage";

export type SuggestionKind="draft"|"photo"|"voice"|"resume";
/** Only real owner-scoped recent sessions; no title/text processing, sensitive inference or analytics. */
export function recentConversationId(rows:readonly {id:number;dernierAt?:Date|string|null}[],now=Date.now()):number|null {
 const deadline=now-30*24*60*60*1000;
 let best:number|null=null,bestTime=deadline;
 for(const row of rows){const time=row.dernierAt?new Date(row.dernierAt).getTime():NaN;if(Number.isSafeInteger(row.id)&&row.id>0&&Number.isFinite(time)&&time>=bestTime&&time<=now){best=row.id;bestTime=time;}}
 return best;
}
const copy={
 fr:{draft:["Préparer un message","Un brouillon à personnaliser"],photo:["Décrire une image","Choisissez ou joignez votre photo"],voice:["Utiliser la dictée","Ouvrez les réglages du microphone"],resume:["Reprendre une discussion","Votre dernière conversation récente"]},
 en:{draft:["Draft a message","Make the draft your own"],photo:["Describe an image","Choose or attach your photo"],voice:["Use dictation","Open microphone settings"],resume:["Resume a chat","Your latest recent conversation"]},
 es:{draft:["Preparar un mensaje","Un borrador para personalizar"],photo:["Describir una imagen","Elige o adjunta una foto"],voice:["Usar el dictado","Abre los ajustes del micrófono"],resume:["Retomar una conversación","Tu conversación reciente"]},
 de:{draft:["Nachricht vorbereiten","Einen Entwurf anpassen"],photo:["Bild beschreiben","Foto wählen oder hinzufügen"],voice:["Diktat verwenden","Mikrofoneinstellungen öffnen"],resume:["Gespräch fortsetzen","Dein letztes Gespräch"]},
 it:{draft:["Preparare un messaggio","Una bozza da personalizzare"],photo:["Descrivere un'immagine","Scegli o allega una foto"],voice:["Usare la dettatura","Aprire le impostazioni del microfono"],resume:["Riprendere una chat","La tua conversazione recente"]},
 pt:{draft:["Preparar uma mensagem","Um rascunho para personalizar"],photo:["Descrever uma imagem","Escolha ou anexe uma foto"],voice:["Usar ditado","Abrir as definições do microfone"],resume:["Retomar uma conversa","A sua conversa recente"]},
 nl:{draft:["Een bericht opstellen","Een concept om aan te passen"],photo:["Een afbeelding beschrijven","Kies of voeg een foto toe"],voice:["Dicteren","Open microfooninstellingen"],resume:["Een gesprek hervatten","Je meest recente gesprek"]},
 ar:{draft:["إعداد رسالة","مسودة قابلة للتعديل"],photo:["وصف صورة","اختر أو أرفق صورتك"],voice:["استخدام الإملاء","افتح إعدادات الميكروفون"],resume:["استئناف محادثة","محادثتك الأخيرة"]},
 zh:{draft:["准备一条消息","可编辑的草稿"],photo:["描述图片","选择或附加照片"],voice:["语音听写","打开麦克风设置"],resume:["继续对话","你最近的对话"]}
} as const;
const icons={draft:PenLine,photo:ImagePlus,voice:AudioLines,resume:MessageCircle};
export default function StandaloneSuggestion({kind,onSelect}:{kind:SuggestionKind;onSelect:()=>void}){
 const lang=useInterfaceLanguage(),labels=(Object.hasOwn(copy,lang)?copy[lang as keyof typeof copy]:copy.fr)[kind],Icon=icons[kind];
 return <button type="button" className={`alhud-entry-suggestion alhud-suggestion-${kind}`} data-testid="standalone-suggestion" data-kind={kind} aria-label={labels[0]} onClick={onSelect}><span className="alhud-suggestion-icon" aria-hidden="true"><Icon/></span><span className="alhud-suggestion-content"><strong>{labels[0]}</strong><small>{labels[1]}</small></span><ArrowUpRight aria-hidden="true" className="alhud-suggestion-arrow"/></button>;
}
