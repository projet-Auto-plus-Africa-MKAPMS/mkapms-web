/** Explicit interface/assistant preference; never derive it from a market or account address. */
export const INTERFACE_LANGUAGES = [
  ["fr","Français"], ["en","English"], ["es","Español"], ["de","Deutsch"],
  ["it","Italiano"], ["pt","Português"], ["nl","Nederlands"], ["ar","العربية"], ["zh","中文"],
] as const;
export type InterfaceLanguage = typeof INTERFACE_LANGUAGES[number][0];
export function isInterfaceLanguage(value: unknown): value is InterfaceLanguage {
  return INTERFACE_LANGUAGES.some(([code]) => code === value);
}
export function assistantLanguageInstruction(value: unknown): string {
  const language = INTERFACE_LANGUAGES.find(([code]) => code === value);
  return language ? `Langue préférée de réponse : ${language[1]}. Réponds dans cette langue lorsque possible, sauf demande explicite contraire dans le message courant.` : "";
}
