import {ArrowUpRight,AudioLines,ChevronDown,ChevronUp,ClipboardList,ImagePlus,Languages,MessageCircle,PenLine} from "lucide-react";
import {useEffect,useId,useRef,useState,type CSSProperties,type PointerEvent} from "react";
import {useInterfaceLanguage} from "../lib/interfaceLanguage";

export type SuggestionKind="draft"|"photo"|"voice"|"resume"|"translate"|"plan";
export type SuggestionAction={kind:SuggestionKind;onSelect:()=>void};
export function suggestionKinds(primary:SuggestionKind,attachmentActive=false):SuggestionKind[]{return attachmentActive?[primary]:[primary,...(["draft","translate","plan"] as const).filter(k=>k!==primary)].slice(0,3);}
/** Daily rotation varies genuine shortcuts, not invented activity or messages. Context wins. */
export function nativeSuggestionKinds(primary:SuggestionKind,attachmentActive:boolean,now:Date):SuggestionKind[]{
 const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86_400_000);
 const pool:SuggestionKind[]=["draft","translate","plan"];
 const order=pool.slice(day%pool.length).concat(pool.slice(0,day%pool.length));
 return attachmentActive?[primary]:primary!=="draft"?[primary,...order.filter(k=>k!==primary)].slice(0,3):order;
}
export function useNativeSuggestionKinds(enabled:boolean,primary:SuggestionKind,attachmentActive=false){
 const [date,setDate]=useState(()=>new Date());
 useEffect(()=>{if(!enabled)return;const tick=()=>{const next=new Date();setDate(old=>old.toDateString()===next.toDateString()?old:next);};tick();const id=window.setInterval(tick,60_000);document.addEventListener("visibilitychange",tick);window.addEventListener("focus",tick);return()=>{window.clearInterval(id);document.removeEventListener("visibilitychange",tick);window.removeEventListener("focus",tick);};},[enabled]);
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
const icons={draft:PenLine,photo:ImagePlus,voice:AudioLines,resume:MessageCircle,translate:Languages,plan:ClipboardList};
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
export function suggestionDraft(kind:SuggestionKind,language?:string):string{const d=Object.hasOwn(drafts,language??"")?drafts[language as keyof typeof drafts]:drafts.fr;return d[kind==="photo"?1:kind==="translate"?2:kind==="plan"?3:0];}
const toggleLabels={fr:["Voir les autres suggestions","Replier les suggestions"],en:["Show other suggestions","Collapse suggestions"],es:["Ver otras sugerencias","Plegar sugerencias"],de:["Weitere Vorschläge anzeigen","Vorschläge einklappen"],it:["Mostra altri suggerimenti","Comprimi suggerimenti"],pt:["Ver outras sugestões","Recolher sugestões"],nl:["Andere suggesties tonen","Suggesties inklappen"],ar:["عرض اقتراحات أخرى","طي الاقتراحات"],zh:["查看其他建议","收起建议"]} as const;

function SuggestionCard({action,primary,expanded,multiple}:{action:SuggestionAction;primary:boolean;expanded:boolean;multiple:boolean}){
 const lang=useInterfaceLanguage(),labels=(Object.hasOwn(copy,lang)?copy[lang as keyof typeof copy]:copy.fr)[action.kind],Icon=icons[action.kind];
 return <button type="button" className={`alhud-entry-suggestion alhud-suggestion-${action.kind}${primary&&multiple?" alhud-stack-card-primary":""}`} data-testid={primary?"standalone-suggestion":"standalone-suggestion-secondary"} data-kind={action.kind} aria-label={labels[0]} tabIndex={!primary&&!expanded?-1:undefined} onClick={action.onSelect}><span className="alhud-suggestion-icon" aria-hidden="true"><Icon/></span><span className="alhud-suggestion-content"><strong>{labels[0]}</strong><small>{labels[1]}</small></span>{(!primary||!multiple)&&<ArrowUpRight aria-hidden="true" className="alhud-suggestion-arrow"/>}</button>;
}

/** A user-controlled pile, not a notification feed. Only actual, explicit chat
 * actions are offered. Drag is limited to the collapsed stack/toggle; normal
 * page scrolling and composer interactions are never trapped. */
export default function StandaloneSuggestion({actions}:{actions:SuggestionAction[]}){
 const lang=useInterfaceLanguage(),labels=Object.hasOwn(toggleLabels,lang)?toggleLabels[lang as keyof typeof toggleLabels]:toggleLabels.fr;
 const [expanded,setExpanded]=useState(false),[progress,setProgress]=useState<number|null>(null);
 const id=useId(),toggle=useRef<HTMLButtonElement>(null),drag=useRef<{id:number;x:number;y:number;at:number;initial:boolean;captured:boolean}|null>(null),suppressClick=useRef(false);
 const multiple=actions.length>1,shown=multiple&&(progress??(expanded?1:0));
 function down(e:PointerEvent<HTMLElement>){
  if(!multiple||!e.isPrimary||e.button!==0)return;
  suppressClick.current=false;
  if(expanded&&!(e.target as Element).closest("[data-stack-toggle]"))return;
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
 return <section className="alhud-suggestion-stack" aria-label={labels[0]} data-expanded={expanded&&multiple?"true":undefined} data-dragging={progress!==null?"true":undefined} style={{"--stack-progress":shown||0,"--stack-track":`${shown||0}fr`} as CSSProperties}
    onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onPointerLeave={e=>{if(drag.current?.id===e.pointerId&&!drag.current.captured){drag.current=null;setProgress(null);}}} onLostPointerCapture={e=>{if(e.target===e.currentTarget&&drag.current?.id===e.pointerId){drag.current=null;setProgress(null);}}}
    onClickCapture={e=>{if(suppressClick.current&&e.detail!==0){suppressClick.current=false;e.preventDefault();e.stopPropagation();}}}
    onKeyDown={e=>{if(e.key==="Escape"&&expanded){e.preventDefault();setExpanded(false);toggle.current?.focus();}}}>
   <div className="alhud-stack-front" data-multiple={multiple||undefined}>
    <SuggestionCard action={actions[0]} primary expanded={expanded} multiple={multiple}/>
    {multiple&&<button ref={toggle} type="button" data-stack-toggle className="alhud-stack-toggle" aria-label={expanded?labels[1]:labels[0]} title={expanded?labels[1]:labels[0]} aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)} onWheel={e=>{if(!expanded&&e.deltaY>24)setExpanded(true);else if(expanded&&e.deltaY< -24)setExpanded(false);}}>{expanded?<ChevronDown/>:<ChevronUp/>}</button>}
   </div>
   {multiple&&<div id={id} className="alhud-stack-details" aria-hidden={!expanded}><div>{actions.slice(1).map(action=><SuggestionCard key={action.kind} action={action} primary={false} expanded={expanded} multiple={multiple}/>)}</div></div>}
 </section>;
}
