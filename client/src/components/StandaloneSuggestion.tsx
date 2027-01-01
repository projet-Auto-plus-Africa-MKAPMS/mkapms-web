import {ArrowUpRight,AudioLines,Bell,BookOpen,Lightbulb,FileText,ChevronDown,ChevronUp,ClipboardList,ImagePlus,Languages,MessageCircle,PenLine} from "lucide-react";
import {useLayoutEffect,useId,useRef,useState,type CSSProperties,type PointerEvent} from "react";
import {useLocalClock} from "../lib/useLocalClock";
import {useInterfaceLanguage} from "../lib/interfaceLanguage";

export type SuggestionKind="draft"|"photo"|"voice"|"resume"|"translate"|"plan"|"learn"|"summarize"|"ideas"|"notifications";
export type SuggestionAction={kind:SuggestionKind;onSelect:()=>void;count?:number};
export function suggestionKinds(primary:SuggestionKind,attachmentActive=false):SuggestionKind[]{return attachmentActive?[primary]:[primary,...(["draft","translate","plan"] as const).filter(k=>k!==primary)].slice(0,3);}
/** Local civil time changes the priority within the day; all real shortcuts
 * remain available when expanded, and owner context takes precedence. */
export const livingSuggestions:SuggestionKind[]=["draft","translate","plan","learn","summarize","ideas"];
export function nativeSuggestionKinds(primary:SuggestionKind,attachmentActive:boolean,now:Date):SuggestionKind[]{
 const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86_400_000);
 const offset=(day*8+Math.floor(now.getHours()/3))%livingSuggestions.length;
 const order=livingSuggestions.slice(offset).concat(livingSuggestions.slice(0,offset));
 return attachmentActive?[primary]:primary!=="draft"?[primary,...order.filter(k=>k!==primary)]:order;
}
export function useNativeSuggestionKinds(enabled:boolean,primary:SuggestionKind,attachmentActive=false){
 const date=useLocalClock(enabled);
 return enabled?nativeSuggestionKinds(primary,attachmentActive,date):suggestionKinds(primary,attachmentActive);
}
export function suggestionDragProgress(startExpanded:boolean,deltaY:number):number{return Math.max(0,Math.min(1,(startExpanded?1:0)-deltaY/120));}
export function suggestionDragResult(startExpanded:boolean,deltaY:number,elapsedMs:number):boolean{const distance=startExpanded?deltaY:-deltaY;return distance>54||(distance>24&&distance/Math.max(1,elapsedMs)>.45)?!startExpanded:startExpanded;}
/** Only real owner-scoped recent sessions; no title/text processing, sensitive inference or analytics. */
export function recentConversationId(rows:readonly {id:number;dernierAt?:Date|string|null}[],now=Date.now()):number|null {
 const deadline=now-30*24*60*60*1000;
 let best:number|null=null,bestTime=deadline;
 for(const row of rows){const time=row.dernierAt?new Date(row.dernierAt).getTime():NaN;if(Number.isSafeInteger(row.id)&&row.id>0&&Number.isFinite(time)&&time>=bestTime&&time<=now){best=row.id;bestTime=time;}}
 return best;
}
const copy={
 fr:{draft:["Préparer un message","Un brouillon à personnaliser"],photo:["Décrire une image","Choisissez ou joignez votre photo"],voice:["Utiliser la dictée","Ouvrez les réglages du microphone"],resume:["Reprendre une discussion","Votre dernière conversation récente"],translate:["Traduire un texte","Choisissez votre langue et ajoutez le texte"],plan:["Organiser vos idées","Préparez un plan à relire"]},
 en:{draft:["Draft a message","Make the draft your own"],photo:["Describe an image","Choose or attach your photo"],voice:["Use dictation","Open microphone settings"],resume:["Resume a chat","Your latest recent conversation"],translate:["Translate a text","Choose your language and add text"],plan:["Organise your ideas","Prepare an outline to review"]},
 es:{draft:["Preparar un mensaje","Un borrador para personalizar"],photo:["Describir una imagen","Elige o adjunta una foto"],voice:["Usar el dictado","Abre los ajustes del micrófono"],resume:["Retomar una conversación","Tu conversación reciente"],translate:["Traducir un texto","Elige tu idioma y añade el texto"],plan:["Organizar tus ideas","Prepara un plan para revisar"]},
 de:{draft:["Nachricht vorbereiten","Einen Entwurf anpassen"],photo:["Bild beschreiben","Foto wählen oder hinzufügen"],voice:["Diktat verwenden","Mikrofoneinstellungen öffnen"],resume:["Gespräch fortsetzen","Dein letztes Gespräch"],translate:["Text übersetzen","Sprache wählen und Text hinzufügen"],plan:["Gedanken ordnen","Einen Plan zur Prüfung erstellen"]},
 it:{draft:["Preparare un messaggio","Una bozza da personalizzare"],photo:["Descrivere un'immagine","Scegli o allega una foto"],voice:["Usare la dettatura","Aprire le impostazioni del microfono"],resume:["Riprendere una chat","La tua conversazione recente"],translate:["Tradurre un testo","Scegli una lingua e aggiungi il testo"],plan:["Organizzare le idee","Prepara un piano da rivedere"]},
 pt:{draft:["Preparar uma mensagem","Um rascunho para personalizar"],photo:["Descrever uma imagem","Escolha ou anexe uma foto"],voice:["Usar ditado","Abrir as definições do microfone"],resume:["Retomar uma conversa","A sua conversa recente"],translate:["Traduzir um texto","Escolha o idioma e adicione o texto"],plan:["Organizar ideias","Prepare um plano para rever"]},
 nl:{draft:["Een bericht opstellen","Een concept om aan te passen"],photo:["Een afbeelding beschrijven","Kies of voeg een foto toe"],voice:["Dicteren","Open microfooninstellingen"],resume:["Een gesprek hervatten","Je meest recente gesprek"],translate:["Een tekst vertalen","Kies de taal en voeg tekst toe"],plan:["Ideeën ordenen","Maak een plan om te bekijken"]},
 ar:{draft:["إعداد رسالة","مسودة قابلة للتعديل"],photo:["وصف صورة","اختر أو أرفق صورتك"],voice:["استخدام الإملاء","افتح إعدادات الميكروفون"],resume:["استئناف محادثة","محادثتك الأخيرة"],translate:["ترجمة نص","اختر اللغة وأضف النص"],plan:["تنظيم الأفكار","أعد خطة قابلة للمراجعة"]},
 zh:{draft:["准备一条消息","可编辑的草稿"],photo:["描述图片","选择或附加照片"],voice:["语音听写","打开麦克风设置"],resume:["继续对话","你最近的对话"],translate:["翻译文本","选择语言并添加文字"],plan:["整理想法","准备可修改的计划"]}
} as const;
const icons={draft:PenLine,photo:ImagePlus,voice:AudioLines,resume:MessageCircle,translate:Languages,plan:ClipboardList,learn:BookOpen,summarize:FileText,ideas:Lightbulb,notifications:Bell};
// Titles, useful explanation, and the explicit action on each fully opened card.
const extended={
 fr:{learn:["Comprendre un sujet","Posez votre question : l’assistant vous explique le sujet à votre niveau, avec des exemples.","Apprendre"],summarize:["Résumer un texte","Collez un texte pour en dégager les points essentiels et les décisions à retenir.","Préparer un résumé"],ideas:["Explorer des idées","Décrivez votre objectif pour comparer des pistes concrètes et choisir les prochaines étapes.","Chercher des idées"],notifications:["Vos notifications","Consultez les nouveaux événements de votre espace IA.","Voir les notifications"],draft:["Préparer un message","Précisez le destinataire, le contexte et le ton souhaité. Relisez le brouillon avant de l’utiliser.","Rédiger un message"],translate:["Traduire un texte","Ajoutez votre texte et choisissez la langue souhaitée, avec le ton qui vous convient.","Commencer la traduction"],plan:["Organiser vos idées","Présentez votre objectif pour construire un plan avec des étapes claires et ajustables.","Créer un plan"],photo:["Décrire une image","Joignez une photo pour poser une question sur les éléments visibles.","Choisir une image"],voice:["Utiliser la dictée","Accédez aux réglages de reconnaissance vocale de votre appareil.","Ouvrir les réglages"],resume:["Reprendre une discussion","Retrouvez votre dernière conversation réelle sans créer un nouveau fil.","Reprendre la discussion"]},
 en:{learn:["Understand a topic","Ask about a topic and get an explanation with examples.","Learn"],summarize:["Summarize a text","Paste a text to find its main points and decisions.","Prepare a summary"],ideas:["Explore ideas","Describe your goal and compare practical next steps.","Explore ideas"],notifications:["Your notifications","Review new events from your AI workspace.","View notifications"],draft:["Draft a message","Provide the recipient, context and tone; review the draft before using it.","Draft a message"],translate:["Translate a text","Add your text and choose the target language and tone.","Start translation"],plan:["Organise your ideas","Describe your goal to build a plan with clear steps.","Create a plan"],photo:["Describe an image","Attach a photo and ask about what is visible.","Choose an image"],voice:["Use dictation","Open your device’s speech recognition settings.","Open settings"],resume:["Resume a chat","Return to your actual latest conversation.","Resume chat"]},
 es:{learn:["Comprender un tema","Pregunta y recibe una explicación con ejemplos.","Aprender"],summarize:["Resumir un texto","Pega el texto para identificar los puntos principales.","Preparar resumen"],ideas:["Explorar ideas","Describe tu objetivo y compara próximos pasos.","Explorar ideas"],notifications:["Tus notificaciones","Consulta los eventos de tu espacio IA.","Ver notificaciones"],draft:["Preparar un mensaje","Indica destinatario, contexto y tono. Revisa el borrador.","Redactar"],translate:["Traducir un texto","Añade el texto y elige el idioma de destino.","Traducir"],plan:["Organizar ideas","Describe tu objetivo y crea un plan por etapas.","Crear un plan"]},
 de:{learn:["Ein Thema verstehen","Stelle eine Frage und erhalte eine Erklärung mit Beispielen.","Lernen"],summarize:["Text zusammenfassen","Füge den Text ein und ermittle die wichtigsten Punkte.","Zusammenfassen"],ideas:["Ideen erkunden","Beschreibe dein Ziel und vergleiche nächste Schritte.","Ideen erkunden"],notifications:["Deine Benachrichtigungen","Neue Ereignisse im KI-Bereich ansehen.","Benachrichtigungen öffnen"],draft:["Nachricht vorbereiten","Gib Empfänger, Kontext und Ton an und prüfe den Entwurf.","Entwurf erstellen"],translate:["Text übersetzen","Füge Text ein und wähle die Zielsprache.","Übersetzen"],plan:["Gedanken ordnen","Beschreibe dein Ziel für einen Plan mit klaren Schritten.","Plan erstellen"]},
 it:{learn:["Comprendere un argomento","Fai una domanda e ottieni una spiegazione con esempi.","Imparare"],summarize:["Riassumere un testo","Incolla il testo per individuare i punti principali.","Riassumere"],ideas:["Esplorare idee","Descrivi il tuo obiettivo e confronta i prossimi passi.","Esplorare"],notifications:["Le tue notifiche","Consulta i nuovi eventi dell’area IA.","Vedere notifiche"],draft:["Preparare un messaggio","Indica destinatario, contesto e tono. Rileggi la bozza.","Scrivere"],translate:["Tradurre un testo","Inserisci il testo e scegli la lingua di destinazione.","Tradurre"],plan:["Organizzare le idee","Descrivi il tuo obiettivo per creare un piano a tappe.","Creare un piano"]},
 pt:{learn:["Compreender um tema","Faça uma pergunta e obtenha uma explicação com exemplos.","Aprender"],summarize:["Resumir um texto","Cole o texto para identificar os pontos essenciais.","Resumir"],ideas:["Explorar ideias","Descreva o objetivo e compare os próximos passos.","Explorar"],notifications:["As suas notificações","Consulte novos eventos da área IA.","Ver notificações"],draft:["Preparar uma mensagem","Indique destinatário, contexto e tom. Reveja o rascunho.","Redigir"],translate:["Traduzir um texto","Adicione o texto e escolha a língua de destino.","Traduzir"],plan:["Organizar ideias","Descreva o objetivo para criar um plano por etapas.","Criar um plano"]},
 nl:{learn:["Een onderwerp begrijpen","Stel een vraag en krijg uitleg met voorbeelden.","Leren"],summarize:["Tekst samenvatten","Plak tekst om de belangrijkste punten te vinden.","Samenvatten"],ideas:["Ideeën verkennen","Beschrijf je doel en vergelijk vervolgstappen.","Verkennen"],notifications:["Je meldingen","Bekijk nieuwe gebeurtenissen in je AI-omgeving.","Meldingen bekijken"],draft:["Een bericht opstellen","Noem ontvanger, context en toon. Controleer het concept.","Opstellen"],translate:["Een tekst vertalen","Voeg tekst toe en kies de doeltaal.","Vertalen"],plan:["Gedachten ordenen","Beschrijf je doel voor een plan in stappen.","Plan maken"]},
 ar:{learn:["فهم موضوع","اطرح سؤالاً واحصل على شرح مع أمثلة.","تعلّم"],summarize:["تلخيص نص","ألصق النص لاستخراج النقاط الأساسية.","تلخيص"],ideas:["استكشاف الأفكار","صف هدفك وقارن الخطوات التالية.","استكشف"],notifications:["إشعاراتك","اطلع على الأحداث الجديدة في مساحة الذكاء الاصطناعي.","عرض الإشعارات"],draft:["إعداد رسالة","حدد المستلم والسياق والأسلوب وراجع المسودة.","صياغة"],translate:["ترجمة نص","أضف النص واختر اللغة المطلوبة.","ترجمة"],plan:["تنظيم الأفكار","صف هدفك لإعداد خطة بخطوات واضحة.","إنشاء خطة"]},
 zh:{learn:["了解一个主题","提出问题并获得带示例的解释。","学习"],summarize:["总结文本","粘贴文本，提取主要内容。","总结"],ideas:["探索想法","描述目标并比较可行的下一步。","探索"],notifications:["你的通知","查看 AI 工作空间的新动态。","查看通知"],draft:["准备一条消息","说明收件人、背景和语气，使用前确认草稿。","撰写消息"],translate:["翻译文本","添加文本并选择目标语言。","开始翻译"],plan:["整理想法","描述目标，制定分步骤计划。","制定计划"]}
} as const;
const extraDrafts={fr:["Explique-moi ce sujet avec des exemples : ","Résume les points essentiels de ce texte : ","Propose-moi des idées concrètes pour : "],en:["Explain this topic with examples: ","Summarize the main points of this text: ","Suggest practical ideas for: "],es:["Explica este tema con ejemplos: ","Resume este texto: ","Propón ideas para: "],de:["Erkläre dieses Thema mit Beispielen: ","Fasse diesen Text zusammen: ","Schlage Ideen vor für: "],it:["Spiega questo argomento con esempi: ","Riassumi questo testo: ","Proponi idee per: "],pt:["Explique este tema com exemplos: ","Resuma este texto: ","Sugira ideias para: "],nl:["Leg dit onderwerp uit met voorbeelden: ","Vat deze tekst samen: ","Geef ideeën voor: "],ar:["اشرح هذا الموضوع مع أمثلة: ","لخّص هذا النص: ","اقترح أفكاراً من أجل: "],zh:["请举例解释这个主题：", "请总结以下文本：", "请为以下目标提出想法："]} as const;

const drafts={
 fr:["Aide-moi à rédiger un message : ","Décris les éléments visibles sur cette image.","Traduis le texte suivant vers la langue : ","Aide-moi à préparer un plan pour : "],
 en:["Help me draft a message: ","Describe what is visible in this image.","Translate the following text into the language: ","Help me prepare an outline for: "],
 es:["Ayúdame a redactar un mensaje: ","Describe los elementos visibles en esta imagen.","Traduce el siguiente texto al idioma: ","Ayúdame a preparar un plan para: "],
 de:["Hilf mir, eine Nachricht zu verfassen: ","Beschreibe, was auf diesem Bild zu sehen ist.","Übersetze den folgenden Text in die Sprache: ","Hilf mir, einen Plan vorzubereiten für: "],
 it:["Aiutami a scrivere un messaggio: ","Descrivi gli elementi visibili in questa immagine.","Traduci il seguente testo nella lingua: ","Aiutami a preparare un piano per: "],
 pt:["Ajuda-me a redigir uma mensagem: ","Descreve os elementos visíveis nesta imagem.","Traduz o seguinte texto para o idioma: ","Ajuda-me a preparar um plano para: "],
 nl:["Help me een bericht op te stellen: ","Beschrijf de zichtbare elementen op deze afbeelding.","Vertaal de volgende tekst naar de taal: ","Help me een plan op te stellen voor: "],
 ar:["ساعدني في كتابة رسالة: ","صف العناصر الظاهرة في هذه الصورة.","ترجم النص التالي إلى اللغة: ","ساعدني في إعداد خطة لـ: "],
 zh:["帮我写一条消息：", "描述这张图片中可见的内容。", "将以下文字翻译成该语言：", "帮我为以下事项准备计划："]
} as const;
export function suggestionDraft(kind:SuggestionKind,language?:string):string{const l=Object.hasOwn(drafts,language??"")?language as keyof typeof drafts:"fr";if(kind==="learn"||kind==="summarize"||kind==="ideas")return extraDrafts[l][kind==="learn"?0:kind==="summarize"?1:2];const d=drafts[l];return d[kind==="photo"?1:kind==="translate"?2:kind==="plan"?3:0];}
const toggleLabels={fr:["Voir les autres suggestions","Replier les suggestions"],en:["Show other suggestions","Collapse suggestions"],es:["Ver otras sugerencias","Plegar sugerencias"],de:["Weitere Vorschläge anzeigen","Vorschläge einklappen"],it:["Mostra altri suggerimenti","Comprimi suggerimenti"],pt:["Ver outras sugestões","Recolher sugestões"],nl:["Andere suggesties tonen","Suggesties inklappen"],ar:["عرض اقتراحات أخرى","طي الاقتراحات"],zh:["查看其他建议","收起建议"]} as const;

function SuggestionCard({action,primary,expanded,multiple,full,onExpand}:{action:SuggestionAction;primary:boolean;expanded:boolean;multiple:boolean;full:boolean;onExpand:()=>void}){
 const lang=useInterfaceLanguage(),l=Object.hasOwn(copy,lang)?lang as keyof typeof copy:"fr";
 const legacy=(copy[l] as Record<string,readonly string[]>)[action.kind];
 const details=(extended[l] as Record<string,readonly string[]>)[action.kind]??legacy;
 const labels=legacy??details,Icon=icons[action.kind],opened=full&&expanded;
 const description=opened?details[1]:labels[1];
 const cta=details[2]??labels[0];
 return <button type="button" className={`alhud-entry-suggestion alhud-suggestion-${action.kind}${primary&&multiple&&!opened?" alhud-stack-card-primary":""}${opened?" alhud-suggestion-opened":""}`} data-testid={primary?"standalone-suggestion":"standalone-suggestion-secondary"} data-kind={action.kind} aria-label={labels[0]} tabIndex={!primary&&!expanded?-1:undefined} onClick={full&&multiple&&!expanded?onExpand:action.onSelect}><span className="alhud-suggestion-icon" aria-hidden="true"><Icon/></span><span className="alhud-suggestion-content"><strong>{labels[0]}{action.count&&action.count>0?` (${action.count})`:""}</strong><small>{description}</small>{opened&&<span className="alhud-suggestion-cta">{cta}</span>}</span>{!full&&(!primary||!multiple)&&!opened&&<ArrowUpRight aria-hidden="true" className="alhud-suggestion-arrow"/>}</button>;
}

/** A user-controlled pile, not a notification feed. Only actual, explicit chat
 * actions are offered. Drag is limited to the collapsed stack/toggle; normal
 * page scrolling and composer interactions are never trapped. */
export default function StandaloneSuggestion({actions,full=false}:{actions:SuggestionAction[];full?:boolean}){
 const lang=useInterfaceLanguage(),labels=Object.hasOwn(toggleLabels,lang)?toggleLabels[lang as keyof typeof toggleLabels]:toggleLabels.fr;
 const [expanded,setExpanded]=useState(false),[progress,setProgress]=useState<number|null>(null);
 const id=useId(),toggle=useRef<HTMLButtonElement>(null),drag=useRef<{id:number;x:number;y:number;at:number;initial:boolean;captured:boolean}|null>(null),suppressClick=useRef(false);
 const multiple=actions.length>1,shown=multiple&&(progress??(expanded?1:0));
 const stackRef=useRef<HTMLElement>(null);
 // Installed IA: the welcome transcript (not just the top card) owns the
 // gesture. Native touchmove is non-passive only for a recognised fold/unfold;
 // normal scrolling, taps, horizontal gestures and pinch zoom remain intact.
 useLayoutEffect(()=>{
  const host=stackRef.current?.closest<HTMLElement>("[data-chat-transcript],[role=log]");
  if(!full||!multiple||!host)return;
  host.setAttribute("data-alhud-gesture-surface","");
  // A collapsed card is centred; opening reflows it to the top. Do not let
  // scroll anchoring leave the surface part-way down the new card list.
  host.scrollTop=0;
  let track:{id:number;x:number;y:number;at:number;captured:boolean}|null=null;
  const begin=(id:number,x:number,y:number)=>{suppressClick.current=false;track={id,x,y,at:performance.now(),captured:false};};
  const reset=()=>{track=null;setProgress(null);};
  const moveOnHost=(id:number,x:number,y:number,event:Event)=>{
   const d=track;if(!d||d.id!==id)return;
   const dx=x-d.x,dy=y-d.y;
   if(!d.captured){
    if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)){reset();return;}
    if(Math.abs(dy)<10||Math.abs(dx)>Math.abs(dy))return;
    if(expanded?(dy<=0||host.scrollTop>1):dy>=0){reset();return;}
    d.captured=true;suppressClick.current=true;
   }
   if(event.cancelable)event.preventDefault();
   setProgress(suggestionDragProgress(expanded,dy));
  };
  const finish=(id:number,y:number,cancel=false)=>{
   const d=track;if(!d||d.id!==id)return;
   if(d.captured){suppressClick.current=true;if(!cancel)setExpanded(suggestionDragResult(expanded,y-d.y,performance.now()-d.at));}
   reset();
  };
  const touchStart=(e:TouchEvent)=>{if(e.touches.length!==1){reset();return;}const t=e.touches[0];begin(t.identifier,t.clientX,t.clientY);};
  const touchMove=(e:TouchEvent)=>{if(e.touches.length!==1){reset();return;}const t=e.touches[0];moveOnHost(t.identifier,t.clientX,t.clientY,e);};
  const touchEnd=(e:TouchEvent)=>{const t=Array.from(e.changedTouches).find(t=>track?.id===t.identifier);if(t){if(track?.captured&&e.cancelable)e.preventDefault();finish(t.identifier,t.clientY,e.type==="touchcancel");}};
  const pointerStart=(e:globalThis.PointerEvent)=>{if(e.pointerType!=="touch"&&e.isPrimary&&e.button===0){begin(e.pointerId,e.clientX,e.clientY);if(e.target instanceof Element&&!e.target.closest("button,a,input,textarea,select"))e.preventDefault();}};
  const pointerMove=(e:globalThis.PointerEvent)=>{if(e.pointerType!=="touch"&&e.buttons===1){moveOnHost(e.pointerId,e.clientX,e.clientY,e);if(track?.captured&&!host.hasPointerCapture(e.pointerId)){try{host.setPointerCapture(e.pointerId);}catch{/* pointer ended */}}}};
  const pointerEnd=(e:globalThis.PointerEvent)=>{if(e.pointerType!=="touch"){finish(e.pointerId,e.clientY,e.type==="pointercancel");if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);}};
  const click=(e:MouseEvent)=>{if(suppressClick.current&&e.detail!==0){suppressClick.current=false;e.preventDefault();e.stopPropagation();}};
  const wheel=(e:WheelEvent)=>{if(!expanded&&e.deltaY>24){e.preventDefault();setExpanded(true);}else if(expanded&&e.deltaY< -24&&host.scrollTop<=1){e.preventDefault();setExpanded(false);}};
  host.addEventListener("touchstart",touchStart,{capture:true,passive:true});host.addEventListener("touchmove",touchMove,{capture:true,passive:false});host.addEventListener("touchend",touchEnd,{capture:true,passive:false});host.addEventListener("touchcancel",touchEnd,true);
  host.addEventListener("pointerdown",pointerStart,true);window.addEventListener("pointermove",pointerMove,true);window.addEventListener("pointerup",pointerEnd,true);window.addEventListener("pointercancel",pointerEnd,true);host.addEventListener("click",click,true);host.addEventListener("wheel",wheel,{passive:false});
  return()=>{host.removeAttribute("data-alhud-gesture-surface");host.removeEventListener("touchstart",touchStart,true);host.removeEventListener("touchmove",touchMove,true);host.removeEventListener("touchend",touchEnd,true);host.removeEventListener("touchcancel",touchEnd,true);host.removeEventListener("pointerdown",pointerStart,true);window.removeEventListener("pointermove",pointerMove,true);window.removeEventListener("pointerup",pointerEnd,true);window.removeEventListener("pointercancel",pointerEnd,true);host.removeEventListener("click",click,true);host.removeEventListener("wheel",wheel);};
 },[full,multiple,expanded]);

 function down(e:PointerEvent<HTMLElement>){
  if(!multiple||!e.isPrimary||e.button!==0)return;
  suppressClick.current=false;
  // For the installed IA, swipe down directly on the first card.
  // Leave the secondary cards scrollable and clickable.
  if(expanded&&!(e.target as Element).closest(full?"[data-stack-toggle],.alhud-stack-front":"[data-stack-toggle]"))return;
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),initial:expanded,captured:false};
 }
 function move(e:PointerEvent<HTMLElement>){
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  if(e.pointerType==="mouse"&&e.buttons===0){drag.current=null;setProgress(null);return;}
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.captured){
   if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)){suppressClick.current=true;drag.current=null;return;}
   if(Math.abs(dy)<10||Math.abs(dx)>Math.abs(dy))return;
   d.captured=true;suppressClick.current=true;
   try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* pointer may already be released */}
  }
  if(e.cancelable)e.preventDefault();setProgress(suggestionDragProgress(d.initial,dy));
 }
 function end(e:PointerEvent<HTMLElement>,cancel=false){
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  drag.current=null;
  if(d.captured){suppressClick.current=true;if(!cancel)setExpanded(suggestionDragResult(d.initial,e.clientY-d.y,performance.now()-d.at));}
  setProgress(null);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 if(!actions.length)return null;
 return <section ref={stackRef} className="alhud-suggestion-stack" aria-label={labels[0]} data-full-cards={full||undefined} data-expanded={expanded&&multiple?"true":undefined} data-dragging={progress!==null?"true":undefined} style={{"--stack-progress":shown||0,"--stack-track":`${shown||0}fr`} as CSSProperties}
    onPointerDown={full?undefined:down} onPointerMove={full?undefined:move} onPointerUp={full?undefined:e=>end(e)} onPointerCancel={full?undefined:e=>end(e,true)} onPointerLeave={e=>{if(drag.current?.id===e.pointerId&&!drag.current.captured){drag.current=null;setProgress(null);}}} onLostPointerCapture={e=>{if(e.target===e.currentTarget&&drag.current?.id===e.pointerId){drag.current=null;setProgress(null);}}}
    onClickCapture={e=>{if(!full&&suppressClick.current&&e.detail!==0){suppressClick.current=false;e.preventDefault();e.stopPropagation();}}}
    onKeyDown={e=>{if(e.key==="Escape"&&expanded){e.preventDefault();setExpanded(false);toggle.current?.focus();}}}
    >
   <div className="alhud-stack-front" data-multiple={multiple||undefined}>
    <SuggestionCard action={actions[0]} primary expanded={expanded} multiple={multiple} full={full} onExpand={()=>setExpanded(true)}/>
    {multiple&&<button ref={toggle} type="button" data-stack-toggle className={full?"alhud-stack-toggle alhud-stack-toggle-accessible":"alhud-stack-toggle"} aria-label={expanded?labels[1]:labels[0]} title={expanded?labels[1]:labels[0]} aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)} onWheel={e=>{if(!expanded&&e.deltaY>24)setExpanded(true);else if(expanded&&e.deltaY< -24)setExpanded(false);}}>{full?(expanded?labels[1]:labels[0]):expanded?<ChevronDown/>:<ChevronUp/>}</button>}
   </div>
   {multiple&&<div id={id} className="alhud-stack-details" aria-hidden={!expanded}><div>{actions.slice(1).map(action=><SuggestionCard key={action.kind} action={action} primary={false} expanded={expanded} multiple={multiple} full={full} onExpand={()=>setExpanded(true)}/>)}</div></div>}
 </section>;
}
