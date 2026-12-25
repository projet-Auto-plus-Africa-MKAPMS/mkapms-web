import { useState, useRef, useEffect } from "react";
import { X, Download, Printer, Send, CheckCircle, PenTool, RotateCcw } from "lucide-react";
import { tracerEdition } from "../lib/documents";

/* ══════════════════════════════════════════════════════════════════
   COMPOSANTS PDF VISUELS — Facture, Devis, Contrat
   Style papier A4 professionnel avec header MKA.P-MS,
   lignes détaillées, TVA, total, mentions légales.
   + Signature électronique (canvas tactile)
   ══════════════════════════════════════════════════════════════════ */

// ───── Types ─────
export interface LigneDocument {
  designation: string;
  quantite: number;
  prixUnitaire: number;
  tva?: number;
}

export interface DocumentData {
  ref: string;
  type: "facture" | "devis" | "contrat";
  date: string;
  dateEcheance?: string;
  validite?: string;
  client: { nom: string; adresse?: string; email?: string; tel?: string; siret?: string };
  lignes: LigneDocument[];
  remise?: number;
  devise?: string;
  /** Montant effectivement transmis par l’écran, pas un HT ou un TTC reconstruit. */
  montantDeclare?: string;
  mentionsLegales?: string;
  conditions?: string;
  objet?: string;
  statut?: string;
  dureeContrat?: string;
  clauseResiliation?: string;
}

// ───── Signature Pad ─────
export function SignaturePad({ onSign, onClear }: { onSign: (dataUrl: string) => void; onClear: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  function getPos(e: React.TouchEvent | React.MouseEvent) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  }

  function startDraw(e: React.TouchEvent | React.MouseEvent) {
    e.preventDefault();
    setDrawing(true);
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }

  function draw(e: React.TouchEvent | React.MouseEvent) {
    if (!drawing) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setHasDrawn(true);
  }

  function endDraw() {
    setDrawing(false);
    if (hasDrawn && canvasRef.current) {
      onSign(canvasRef.current.toDataURL("image/png"));
    }
  }

  function clear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    onClear();
  }

  return (
    <div className="mt-3">
      <p className="text-[10px] font-bold text-[#6B7280] mb-1 flex items-center gap-1"><PenTool size={10} /> Signature electronique</p>
      <div className="relative rounded-xl border-2 border-dashed border-[#D4AF37]/40 bg-white">
        <canvas
          ref={canvasRef}
          className="w-full h-24 cursor-crosshair touch-none"
          onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw}
        />
        {!hasDrawn && <p className="absolute inset-0 flex items-center justify-center text-[10px] text-[#9CA3AF] pointer-events-none">Signez ici</p>}
      </div>
      {hasDrawn && (
        <button onClick={clear} className="mt-1 text-[9px] text-red-500 font-bold flex items-center gap-1"><RotateCcw size={10} /> Effacer</button>
      )}
    </div>
  );
}

// ───── Format helpers ─────
function afficherMontant(v: number, devise?: string) { return v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (devise ? " " + devise : ""); }
function today() { return new Date().toLocaleDateString("fr-FR"); }

// ───── PDF Layout Header ─────
/* "reference" et non "ref" : React réserve ce nom (refs spéciales des éléments) et l'intercepte avant même
   que le composant ne le reçoive en props — même en le renommant à la déstructuration, le composant
   fonction plantait toujours (« Function components cannot have string refs »), à chaque document ouvert. */
function PDFHeader({ type, reference: docRef }: { type: string; reference: string }) {
  return (
    <div className="flex flex-col gap-3 mb-5">
      <img src="/document-brand/brand-compact.png" alt="MKA.P-MS" draggable={false}
        style={{width:"72mm",maxWidth:"100%",height:"auto",alignSelf:"center"}} />
      <div className="text-[8px] text-[#6B7280] text-center">Mentions légales de l'émetteur : à confirmer</div>
      <div className="text-right">
        <div className={`inline-block rounded-lg px-3 py-1 text-xs font-black ${type === "facture" ? "bg-blue-50 text-blue-700" : type === "devis" ? "bg-amber-50 text-amber-700" : "bg-green-50 text-green-700"}`}>
          {type === "facture" ? "PROJET DE FACTURE" : type === "devis" ? "PROJET DE DEVIS" : "PROJET DE CONTRAT"}
        </div>
        <p className="text-[10px] font-bold text-[#111] mt-1">{docRef}</p>
      </div>
    </div>
  );
}

// ───── Full Document View ─────
export function DocumentView({ doc, onClose }: { doc: DocumentData; onClose: () => void }) {
  const [signed, setSigned] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  /* Impression réelle : la feuille du document part à l'imprimante ou au PDF du
     navigateur. Annoncer un téléchargement sans fichier tromperait le client. */
  const imprimer = () => {
    document.body.classList.add("impression-document");
    const nettoyer = () => {
      document.body.classList.remove("impression-document");
      window.removeEventListener("afterprint", nettoyer);
    };
    window.addEventListener("afterprint", nettoyer);
    window.print();
    setTimeout(nettoyer, 2000);
    tracerEdition({
      typeCode: doc.type,
      canal: "impression",
      titre: doc.objet ?? doc.type,
      referenceEcran: doc.ref,
      lignes: doc.lignes.length,
    });
  };

  const hasLines = doc.lignes.length > 0;
  const totalHT = doc.lignes.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0);
  const remise = doc.remise || 0;
  // Pas de taux supposé. En cas de remise globale, la répartition fiscale
  // entre les taux n'est pas connue : aucun TTC n'est reconstitué.
  const taxesKnown = hasLines && remise === 0 && doc.lignes.every(l=>typeof l.tva==="number"&&Number.isFinite(l.tva));
  const tva = taxesKnown ? doc.lignes.reduce((s,l)=>s+Math.round(l.quantite*l.prixUnitaire*(l.tva??0))/100,0) : null;
  const totalTTC = tva===null ? null : totalHT+tva;
  const argent=(v:number)=>afficherMontant(v,doc.devise);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <style>{`@media print {
        @page { size: A4; margin: 12mm; }
        body.impression-document .document-imprimable { max-width:none !important; background:white !important; }
        body.impression-document .document-paper { min-height:270mm; margin:0 !important; border:0 !important; border-radius:0 !important; box-shadow:none !important; }
        body.impression-document .document-close { display:none !important; }
        body.impression-document .document-paper { display:flex; flex-direction:column; }
        body.impression-document .document-content { display:flex; flex:1; flex-direction:column; }
        body.impression-document .document-footer { margin-top:auto; padding-top:4mm; }
      }`}</style>
      <div className="absolute inset-0 bg-black/60" />
      <div className="document-imprimable relative bg-[#F5F3EF] w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="document-close absolute top-3 right-3 z-10 h-8 w-8 rounded-full bg-white/80 grid place-items-center shadow"><X size={16} /></button>

        {/* ── Paper ── */}
        <div className="document-paper relative m-3 sm:m-4 bg-white rounded-xl shadow-lg border border-[#E5E7EB] overflow-hidden">
          {/* Gold top bar */}
          <div className="h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#B8962E] to-[#D4AF37]" />

          {/* Filigrane arrière-plan — blason FERMÉ (état membre / document officiel).
              Le bas du blason fermé comporte deux lignes (charte). */}
          <img
            src="/document-brand/brand-watermark.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none"
            style={{width:"148mm",maxWidth:"100%",height:"auto"}}
            draggable={false}
          />

          <div className="document-content relative p-4 sm:p-6">
            <PDFHeader type={doc.type} reference={doc.ref} />
            <p className="rounded-lg bg-amber-50 border border-amber-300 p-2 mb-4 text-[10px] font-bold text-amber-900">BROUILLON — aperçu non émis, sans valeur de facture ni signature électronique officielle.</p>

            {/* Dates */}
            <div className="flex gap-4 text-[9px] text-[#6B7280] mb-4">
              <div><span className="font-bold text-[#111]">Date :</span> {doc.date}</div>
              {doc.dateEcheance && <div><span className="font-bold text-[#111]">Echeance :</span> {doc.dateEcheance}</div>}
              {doc.validite && <div><span className="font-bold text-[#111]">Validite :</span> {doc.validite}</div>}
            </div>

            {/* Client info */}
            <div className="rounded-lg bg-[#F5F3EF] p-3 mb-4">
              <p className="text-[8px] font-bold text-[#D4AF37] uppercase tracking-widest mb-1">{doc.type === "contrat" ? "Parties" : "Facturer a"}</p>
              <p className="text-xs font-bold text-[#111]">{doc.client.nom}</p>
              {doc.client.adresse && <p className="text-[9px] text-[#6B7280]">{doc.client.adresse}</p>}
              <div className="flex gap-3 mt-1 flex-wrap">
                {doc.client.email && <p className="text-[8px] text-[#6B7280]">{doc.client.email}</p>}
                {doc.client.tel && <p className="text-[8px] text-[#6B7280]">{doc.client.tel}</p>}
                {doc.client.siret && <p className="text-[8px] text-[#6B7280]">SIRET: {doc.client.siret}</p>}
              </div>
            </div>

            {/* Objet */}
            {doc.objet && (
              <div className="mb-3">
                <p className="text-[8px] font-bold text-[#D4AF37] uppercase tracking-widest">Objet</p>
                <p className="text-xs text-[#111] font-semibold">{doc.objet}</p>
              </div>
            )}

            {/* Duree contrat */}
            {doc.dureeContrat && (
              <div className="mb-3">
                <p className="text-[8px] font-bold text-[#D4AF37] uppercase tracking-widest">Duree du contrat</p>
                <p className="text-xs text-[#111]">{doc.dureeContrat}</p>
              </div>
            )}

            {/* Table lignes */}
            <div className="border border-[#E5E7EB] rounded-lg overflow-hidden mb-4">
              <div className="bg-[#111] grid grid-cols-12 gap-1 px-3 py-2">
                <div className="col-span-5 text-[8px] font-bold text-[#D4AF37] uppercase">Designation</div>
                <div className="col-span-2 text-[8px] font-bold text-[#D4AF37] uppercase text-center">Qte</div>
                <div className="col-span-2 text-[8px] font-bold text-[#D4AF37] uppercase text-right">P.U. HT</div>
                <div className="col-span-3 text-[8px] font-bold text-[#D4AF37] uppercase text-right">Total HT</div>
              </div>
              {!hasLines && <p className="p-3 text-[10px] text-[#6B7280]">Détail des lignes et conditions fiscales non fournis.</p>}
              {doc.lignes.map((l, i) => (
                <div key={i} className={`grid grid-cols-12 gap-1 px-3 py-2 ${i % 2 === 0 ? "bg-white" : "bg-[#FAFAF8]"} border-t border-[#E5E7EB]`}>
                  <div className="col-span-5 text-[9px] text-[#111] font-medium">{l.designation}</div>
                  <div className="col-span-2 text-[9px] text-[#6B7280] text-center">{l.quantite}</div>
                  <div className="col-span-2 text-[9px] text-[#6B7280] text-right">{argent(l.prixUnitaire)}</div>
                  <div className="col-span-3 text-[9px] text-[#111] font-bold text-right">{argent(l.quantite * l.prixUnitaire)}</div>
                </div>
              ))}
            </div>

            {/* Totaux */}
            <div className="ml-auto w-56 space-y-1 mb-4">
              {doc.montantDeclare && <div className="flex justify-between text-[10px]"><span className="text-[#6B7280]">Montant communiqué</span><span className="font-bold text-[#111]">{doc.montantDeclare}</span></div>}
              <div className="flex justify-between text-[9px]"><span className="text-[#6B7280]">Total HT</span><span className="font-bold text-[#111]">{hasLines ? argent(totalHT) : "À confirmer"}</span></div>
              {remise > 0 && <div className="flex justify-between text-[9px]"><span className="text-[#6B7280]">Remise</span><span className="font-bold text-red-500">-{argent(remise)}</span></div>}
              <div className="flex justify-between text-[9px]"><span className="text-[#6B7280]">TVA</span><span className="font-bold text-[#111]">{tva===null ? "À confirmer" : argent(tva)}</span></div>
              <div className="flex justify-between text-xs border-t-2 border-[#D4AF37] pt-1 mt-1"><span className="font-black text-[#111]">Total TTC</span><span className="font-black text-[#D4AF37] text-base">{totalTTC===null ? "À confirmer" : argent(totalTTC)}</span></div>
            </div>

            {/* Conditions / clause contrat */}
            {doc.conditions && (
              <div className="rounded-lg bg-[#F5F3EF] p-3 mb-3">
                <p className="text-[8px] font-bold text-[#D4AF37] uppercase tracking-widest mb-1">Conditions</p>
                <p className="text-[9px] text-[#6B7280] leading-relaxed whitespace-pre-line">{doc.conditions}</p>
              </div>
            )}

            {doc.clauseResiliation && (
              <div className="rounded-lg bg-red-50 p-3 mb-3">
                <p className="text-[8px] font-bold text-red-600 uppercase tracking-widest mb-1">Clause de resiliation</p>
                <p className="text-[9px] text-red-800 leading-relaxed">{doc.clauseResiliation}</p>
              </div>
            )}

            {/* Mentions legales */}
            <div className="border-t border-[#E5E7EB] pt-3 mb-3">
              <p className="text-[7px] text-[#9CA3AF] leading-relaxed">
                {doc.mentionsLegales || "Mentions légales, pays d'application et conditions contractuelles à confirmer avant l'émission officielle."}
              </p>
            </div>

            {/* Signature section — regle maitre documentaire #6 : autre partie a gauche, MKA.P-MS toujours a droite */}
            <div className="grid grid-cols-2 gap-4 mt-3">
              <div>
                <p className="text-[8px] font-bold text-[#6B7280] uppercase mb-1">{doc.client.nom} (client)</p>
                {signed && signatureData ? (
                  <div className="h-16 rounded-lg bg-green-50 border border-green-200 flex items-center justify-center relative">
                    <img src={signatureData} alt="Signature" className="max-h-14 max-w-full" />
                    <CheckCircle size={12} className="absolute top-1 right-1 text-green-500" />
                  </div>
                ) : (
                  <div className="h-16 rounded-lg border-2 border-dashed border-[#E5E7EB] flex items-center justify-center">
                    <p className="text-[8px] text-[#9CA3AF]">En attente de signature</p>
                  </div>
                )}
              </div>
              <div>
                <p className="text-[8px] font-bold text-[#6B7280] uppercase mb-1">MKA.P-MS (emetteur)</p>
                <div className="h-16 rounded-lg bg-[#F5F3EF] border border-[#E5E7EB] flex items-center justify-center">
                  <div className="text-center">
                    <img
                      src="/logo-closed.png"
                      alt="MKA.P-MS"
                      className="mx-auto h-8 w-auto opacity-90"
                      draggable={false}
                    />
                    <p className="text-[7px] text-[#9CA3AF] mt-1">Signature officielle non disponible</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Signature Pad for contracts */}
            {doc.type === "contrat" && !signed && (
              <SignaturePad
                onSign={(dataUrl) => setSignatureData(dataUrl)}
                onClear={() => setSignatureData(null)}
              />
            )}

            {/* Date + page — regle maitre documentaire #7 : pied de page par defaut www.mkapms.site */}
            <div className="document-footer flex justify-between mt-4 text-[7px] text-[#9CA3AF]">
              <span>Document genere le {today()} · www.mkapms.site</span>
              <span>Page 1/1</span>
            </div>
          </div>

          {/* Gold bottom bar */}
          <div className="h-1 bg-gradient-to-r from-[#D4AF37] via-[#B8962E] to-[#D4AF37]" />
        </div>

        {/* Actions */}
        <div className="document-actions px-3 sm:px-4 pb-4 space-y-2">
          {doc.type === "contrat" && !signed && signatureData && (
            <button onClick={() => { setSigned(true); showToast("Signature apposee sur le document a imprimer — archivage electronique pas encore actif"); }} className="w-full rounded-xl bg-green-500 py-3 text-sm font-bold text-white flex items-center justify-center gap-2 active:scale-[0.97] transition"><PenTool size={16} /> Annoter le brouillon</button>
          )}
          <div className="flex gap-2">
            <button onClick={imprimer} className="flex-1 rounded-xl bg-[#D4AF37] py-2.5 text-xs font-bold text-white flex items-center justify-center gap-1 active:scale-[0.97]"><Printer size={14} /> Imprimer</button>
            <button onClick={imprimer} className="flex-1 rounded-xl bg-[#111] py-2.5 text-xs font-bold text-[#D4AF37] flex items-center justify-center gap-1 active:scale-[0.97]"><Download size={14} /> PDF</button>
            <span aria-disabled="true" title="Aucun lien officiel n'est disponible pour un brouillon" className="flex-1 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-500 flex items-center justify-center gap-1"><Send size={14} /> Lien non disponible</span>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] max-w-sm w-[90%]">
            <div className="rounded-xl bg-[#111] px-4 py-3 text-xs font-bold text-white shadow-xl flex items-center gap-2">
              <CheckCircle size={14} className="text-green-400 shrink-0" />
              <span>{toast}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ───── Helper: build document data from a basic facture ─────
export function buildFactureData(f: { ref: string; objet: string; client: string; montant: string; date: string; statut: string; type: string }): DocumentData {
  return {
    ref: f.ref, type: "facture", date: f.date,
    client: { nom: f.client }, objet: f.objet, statut: f.statut,
    montantDeclare: f.montant, lignes: [],
  };
}

export function buildDevisData(d: { id?: number; type: string; garage?: string; montant: string; date: string; vehicule?: string; client?: string; ref?: string }): DocumentData {
  return {
    ref: d.ref || `DV-${d.date.replace(/\//g,"")}`, type:"devis", date:d.date,
    client:{nom:d.client || d.garage || "Client"}, objet:d.type+(d.vehicule?` — ${d.vehicule}`:""),
    montantDeclare:d.montant, lignes:[],
  };
}

export function buildContratData(c: { vehicule?: string; client: string; type?: string; duree?: string; prix?: string; ref?: string; agence?: string; debut?: string; fin?: string }): DocumentData {
  return {
    ref:c.ref || `CTR-${Date.now()}`,type:"contrat",date:c.debut || "À confirmer",
    client:{nom:c.client},objet:c.vehicule?`Projet de contrat de ${c.type || "service"} — ${c.vehicule}`:`Projet de contrat ${c.type||"de service"}`,
    dureeContrat:c.duree || (c.debut&&c.fin?`Du ${c.debut} au ${c.fin}`:undefined),
    montantDeclare:c.prix,lignes:[],
  };
}
