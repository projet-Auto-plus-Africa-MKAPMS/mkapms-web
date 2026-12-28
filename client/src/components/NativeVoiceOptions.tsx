import { AudioLines, Mic, MicOff } from "lucide-react";
import { VOICE_LANGUAGES, type VoiceLanguage } from "../lib/voicePreferences";
import { nativeSpeechAvailable, nativeSpeechExpected, nativeSpeechNeedsOfficialOrigin, NATIVE_SPEECH_UNAVAILABLE } from "../lib/nativeSpeech";
import { speechRecognitionConstructor } from "../lib/speech";
import { isDedicatedVariant } from "../lib/appVariant";

/** Public/personal controls only. Opening this panel never requests a microphone
 * or a provider session; the user must explicitly start the existing dictation. */
export function NativeVoiceOptions({ language, onLanguage, onDictate, listening, blocked, onCancel, onSettings }: {
  language: VoiceLanguage; onLanguage: (language: VoiceLanguage) => void;
  onDictate: () => void; listening: boolean; blocked: boolean;
  onCancel?: () => void; onSettings?: () => void;
}) {
  const native=nativeSpeechAvailable();
  const missingBridge=nativeSpeechExpected()&&!native;
  const browser=!missingBridge&&!!speechRecognitionConstructor();
  const reopenOfficial=missingBridge&&nativeSpeechNeedsOfficialOrigin(window.location.origin);
  const androidApp=isDedicatedVariant("intelligence")&&/Android/i.test(navigator.userAgent);
  return <div className="alhud-native-voice-options">
    <p className="alhud-native-voice-status"><AudioLines size={18} aria-hidden="true"/><span><strong>Conversation vocale directe</strong><small>Non disponible dans cet espace. La dictée reste distincte.</small></span></p>
    <p className="text-xs leading-relaxed text-slate-600">{native?"Dictée Android : le système vous demande votre accord avant d’écouter.":missingBridge?NATIVE_SPEECH_UNAVAILABLE:browser?"Dictée du navigateur : l’autorisation du microphone reste nécessaire.":"La dictée n’est pas prise en charge sur cet appareil."} Le texte reste dans votre brouillon ; relisez-le avant de l’envoyer.</p>
    <label className="alhud-native-voice-language">Langue de dictée<select aria-label="Langue de dictée" value={language} disabled={listening} onChange={e=>onLanguage(e.target.value as VoiceLanguage)}>{VOICE_LANGUAGES.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
    <div className="alhud-native-voice-actions">
      <button type="button" className="alhud-native-dictate" disabled={blocked||(!native&&!browser)} onClick={onDictate}>{listening?<MicOff size={17}/>:<Mic size={17}/>} {listening?"Arrêter la dictée":"Démarrer la dictée"}</button>
      {listening&&onCancel&&<button type="button" onClick={onCancel}>Annuler la dictée</button>}
      {onSettings&&<button type="button" onClick={onSettings}>Tous les réglages de voix</button>}
    </div>
    {reopenOfficial&&<div className="text-xs leading-relaxed text-slate-600"><a className="inline-flex min-h-11 items-center rounded-lg border border-sky-300 px-3 font-semibold text-sky-900" href="https://www.mkapms.fr/intelligence" target="_blank" rel="noopener noreferrer">Rouvrir AL-HUDHUD·M</a><p className="mt-1">Le brouillon n’est pas transféré. Copiez votre texte avant de continuer si besoin. Une nouvelle connexion peut être nécessaire.</p></div>}
    <details className="alhud-native-mic-help"><summary>Microphone refusé ?</summary>
      {androidApp?<p>{native?"Dans les paramètres Android, ouvrez Applications → AL-HUDHUD·M → Autorisations → Microphone, puis autorisez l’accès pendant l’utilisation si vous le souhaitez.":"Cette version de l’application ne fournit pas le pont natif de dictée. Vérifiez la permission Microphone dans Paramètres Android → Applications → AL-HUDHUD·M et, si nécessaire, la disponibilité d’une mise à jour. La WebView de cette application ne peut pas utiliser la dictée du navigateur."}</p>:<p>Vérifiez l’autorisation Microphone pour ce site dans les paramètres de votre navigateur. Vous pouvez continuer à écrire sans l’autoriser.</p>}
    </details>
  </div>;
}
