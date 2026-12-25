import { useState } from 'react';
import { Download, Eye } from 'lucide-react';
import { isDocumentHttpsUrl, parseDocumentDataUrl } from '../../../shared/document-files';

/** A data URL cannot be opened in a top-level Chromium tab. Turn the stored
 * original bytes into a short-lived Blob URL only when the user requests it. */
export function makeDocumentBlob(url: string): Blob | null {
  const data = parseDocumentDataUrl(url);
  if (!data) return null;
  const binary = atob(data.base64);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new Blob([bytes], {type: data.mime});
}
function filename(name: string | null | undefined, extension: string) {
  const clean = (name ?? 'document').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0,220) || 'document';
  const existing = /\.([a-z0-9]{2,6})$/i.exec(clean);
  if (existing && (extension === 'bin' || existing[1].toLowerCase() === extension || extension === 'jpg' && existing[1].toLowerCase() === 'jpeg')) return clean;
  return `${existing ? clean.slice(0, -existing[0].length) : clean}.${extension}`;
}
export default function DocumentFileActions({url,name}: {url?: string|null; name?: string|null}) {
  const [error,setError] = useState<string|null>(null);
  const data = parseDocumentDataUrl(url);
  const remote = isDocumentHttpsUrl(url);
  if (!data && !remote) return <span className="text-[11px] text-slate-500">Fichier non disponible</span>;
  if (remote) return <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"><Eye size={14}/> Ouvrir le fichier</a>;
  const useBlob = (download: boolean) => {
    setError(null);
    try {
      const blob = makeDocumentBlob(url!);
      if (!blob) throw new Error('Fichier illisible');
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href=objectUrl;
      if(download) a.download=filename(name,data!.extension);
      else {a.target='_blank';a.rel='noopener noreferrer';}
      a.style.display='none';document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(objectUrl),60_000);
    } catch { setError('Impossible de récupérer ce fichier. Réessayez ou contactez l’assistance.'); }
  };
  const preview = data?.mime === 'application/pdf' || data?.mime.startsWith('image/');
  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" onClick={()=>useBlob(true)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"><Download size={14}/> Télécharger</button>
    {preview && <button type="button" onClick={()=>useBlob(false)} aria-label="Voir le document" className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"><Eye size={14}/> Voir</button>}
    {error && <span role="alert" className="text-xs text-red-600">{error}</span>}
  </div>;
}
