import { useId } from "react";
import { formatTireMm, tyreDimensions } from "../lib/tireDimensions";

/**
 * Two aligned orthographic illustrations: the axial tread view measures
 * section width; the wheel face measures radial sidewall and rim diameter.
 * Both use the same fixed scale for every selection, rather than auto-zooming
 * each shape to a fixed size. This is a geometric guide, not a fitment test.
 */
export default function TireDimensionDiagram({ width, aspect, rim }: { width: number; aspect: number; rim: number }) {
  const ids = useId().replace(/:/g, "");
  const titleId = `${ids}-title`;
  const descId = `${ids}-desc`;
  const d = tyreDimensions(width, aspect, rim);
  const scale = 0.25, cy = 122, treadX = 77, faceX = 239;
  const tireR = d.outerMm * scale / 2, rimR = d.rimMm * scale / 2;
  const treadW = d.widthMm * scale, treadLeft = treadX - treadW / 2, treadRight = treadX + treadW / 2;
  const tireTop = cy - tireR, tireBottom = cy + tireR, rimTop = cy - rimR;
  const shoulder = Math.min(12, treadW * 0.24), widthArrowY = tireBottom + 13;
  const flankColor = "#FFC078", widthColor = "#4FE2ED", rimColor = "#D2ECFF";
  const mark = (name: string) => `url(#${ids}-${name})`;
  const measurementText = { fontSize: 17, fontWeight: 800, paintOrder: "stroke", stroke: "#102A43", strokeWidth: 3, strokeLinejoin: "round" as const };
  const treadMarks = Array.from({ length: 10 }, (_, i) => tireTop + shoulder + (tireBottom - tireTop - 2 * shoulder) * i / 9);

  return (
    <figure data-testid="tire-dimension-guide" className="min-w-0 space-y-3">
      <div className="rounded-2xl bg-[#102A43] px-1 py-2 min-[480px]:px-3">
        <svg viewBox="0 0 360 263" className="mx-auto block h-auto w-full max-w-[410px]" role="img" aria-labelledby={`${titleId} ${descId}`}>
          <title id={titleId}>Dimension de pneu {width} / {aspect} R{rim}</title>
          <desc id={descId}>
            Largeur nominale {width} millimètres, hauteur d’un flanc égale à {aspect} pour cent de la largeur,
            soit {formatTireMm(d.sidewallMm)} millimètres, diamètre de jante {rim} pouces, soit {formatTireMm(d.rimMm)} millimètres.
            Le diamètre extérieur théorique est {formatTireMm(d.outerMm)} millimètres. Les deux vues partagent la même échelle.
          </desc>
          <defs>
            <linearGradient id={`${ids}-tread`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#0A1420" /><stop offset=".23" stopColor="#334553" /><stop offset=".7" stopColor="#1B2833" /><stop offset="1" stopColor="#080F17" />
            </linearGradient>
            <radialGradient id={`${ids}-rubber`}>
              <stop offset=".45" stopColor="#283944" /><stop offset=".78" stopColor="#242D35" /><stop offset="1" stopColor="#080E17" />
            </radialGradient>
            <radialGradient id={`${ids}-metal`}>
              <stop offset="0" stopColor="#ABBAC5" /><stop offset=".75" stopColor="#4A6578" /><stop offset="1" stopColor="#D0DBE0" />
            </radialGradient>
            <linearGradient id={`${ids}-spoke`} x1="0" x2="1">
              <stop offset="0" stopColor="#889DAC" /><stop offset=".55" stopColor="#DFE9ED" /><stop offset="1" stopColor="#657D90" />
            </linearGradient>
            <clipPath id={`${ids}-tread-clip`}><rect x={treadLeft} y={tireTop} width={treadW} height={2 * tireR} rx={shoulder} /></clipPath>
            {([["width", widthColor], ["flank", flankColor], ["rim", rimColor]] as const).map(([name, color]) => (
              <marker key={name} id={`${ids}-${name}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
                <path d="M0 0 L8 4 L0 8 Z" fill={color} />
              </marker>
            ))}
          </defs>
          <text x={treadX} y="14" textAnchor="middle" fill="#D9F4F7" fontSize="14" fontWeight="700">Vue de la bande</text>
          <text x={faceX} y="14" textAnchor="middle" fill="#D9F4F7" fontSize="14" fontWeight="700">Vue de face</text>
          {/* Axial view: outer height and section width share the same scale. */}
          <rect data-testid="tire-tread-contour" x={treadLeft} y={tireTop} width={treadW} height={2 * tireR} rx={shoulder} fill={mark("tread")} stroke="#82929E" strokeWidth="1.25" />
          <g clipPath={mark("tread-clip")} opacity=".85">
            {[-.28, 0, .28].map(offset => <line key={offset} x1={treadX + treadW * offset} x2={treadX + treadW * offset} y1={tireTop} y2={tireBottom} stroke="#080F17" strokeWidth="2.1" />)}
            {treadMarks.map((y, i) => <g key={i} fill="none" stroke="#111E28" strokeWidth="1.6" strokeLinecap="round">
              <path d={`M${treadLeft} ${y} L${treadX - treadW * .28} ${y + 3} L${treadX - treadW * .07} ${y - 2}`} />
              <path d={`M${treadRight} ${y} L${treadX + treadW * .28} ${y + 3} L${treadX + treadW * .07} ${y - 2}`} />
            </g>)}
          </g>
          <line x1={treadLeft} y1={tireBottom - shoulder / 2} x2={treadLeft} y2={widthArrowY + 3} stroke={widthColor} strokeWidth="1" opacity=".8" />
          <line x1={treadRight} y1={tireBottom - shoulder / 2} x2={treadRight} y2={widthArrowY + 3} stroke={widthColor} strokeWidth="1" opacity=".8" />
          <line data-testid="tire-width-arrow" x1={treadLeft} x2={treadRight} y1={widthArrowY} y2={widthArrowY} stroke={widthColor} strokeWidth="2" markerStart={mark("width")} markerEnd={mark("width")} />
          <text x={treadX} y={widthArrowY + 18} textAnchor="middle" fill={widthColor} {...measurementText}>{width} mm</text>
          {/* Face view: outer tyre radius and rim radius scale together. */}
          <circle data-testid="tire-outer-contour" cx={faceX} cy={cy} r={tireR} fill={mark("rubber")} stroke="#8798A4" strokeWidth="1.25" />
          <circle cx={faceX} cy={cy} r={tireR - 2.4} fill="none" stroke="#586977" strokeWidth="1.6" strokeDasharray="3 5" />
          <circle cx={faceX} cy={cy} r={rimR + (tireR - rimR) * .58} fill="none" stroke="#566571" strokeWidth="1" opacity=".62" />
          <circle cx={faceX} cy={cy} r={rimR + (tireR - rimR) * .22} fill="none" stroke="#0A1420" strokeWidth="1.5" />
          <circle data-testid="tire-rim-contour" cx={faceX} cy={cy} r={rimR} fill={mark("metal")} stroke="#DFE6E9" strokeWidth="1.4" />
          <circle cx={faceX} cy={cy} r={rimR * .83} fill="#243847" stroke="#A8BBC7" strokeWidth=".8" />
          {Array.from({ length: 5 }, (_, i) => (
            <path key={i} transform={`translate(${faceX} ${cy}) rotate(${i * 72})`}
              d={`M${-rimR * .09} ${-rimR * .16} L${-rimR * .21} ${-rimR * .79} L${rimR * .06} ${-rimR * .83} L${rimR * .15} ${-rimR * .18} Z`}
              fill={mark("spoke")} stroke="#A2B0BC" strokeWidth=".55" />
          ))}
          <circle cx={faceX} cy={cy} r={rimR * .22} fill="#9BABB6" stroke="#DBE6EC" strokeWidth="1" />
          <circle cx={faceX} cy={cy} r={rimR * .09} fill="#435969" />
          {/* The sidewall arrow is radial: from rim edge to tyre edge. */}
          <line data-testid="tire-flank-arrow" x1={faceX} x2={faceX} y1={tireTop} y2={rimTop} stroke={flankColor} strokeWidth="2.2" markerStart={mark("flank")} markerEnd={mark("flank")} />
          <line x1={faceX - 4} x2={faceX + 7} y1={tireTop} y2={tireTop} stroke={flankColor} strokeWidth="1" />
          <line x1={faceX - 4} x2={faceX + 7} y1={rimTop} y2={rimTop} stroke={flankColor} strokeWidth="1" />
          <text x={faceX + 13} y={(tireTop + rimTop) / 2 + 5} fill={flankColor} {...measurementText}>{aspect}%</text>
          {/* The rim arrow spans the actual diameter, not the tyre's outer diameter. */}
          <line x1={faceX - rimR} x2={faceX + rimR} y1={cy} y2={cy} stroke="#102A43" strokeWidth="4" />
          <line data-testid="tire-rim-arrow" x1={faceX - rimR} x2={faceX + rimR} y1={cy} y2={cy} stroke={rimColor} strokeWidth="2.2" markerStart={mark("rim")} markerEnd={mark("rim")} />
          <rect x={faceX - 22} y={cy + 7} width="44" height="22" rx="6" fill="#102A43" />
          <text x={faceX} y={cy + 23} textAnchor="middle" fill={rimColor} fontSize="17" fontWeight="800">{rim}″</text>
        </svg>
      </div>
      <dl aria-live="polite" aria-atomic="true" className="grid min-w-0 grid-cols-3 gap-1.5 text-center sm:gap-2">
        <div className="min-w-0 rounded-xl border border-[#B7DCE5] bg-white px-1 py-2">
          <dt className="text-[11px] font-bold text-[#087B91]">1 · Largeur</dt>
          <dd className="text-base font-black text-[#102A43]">{width} <span className="text-xs">mm</span></dd>
        </div>
        <div className="min-w-0 rounded-xl border border-[#FFDBB8] bg-white px-1 py-2">
          <dt className="text-[11px] font-bold text-[#9A4B12]">2 · Flanc</dt>
          <dd className="text-base font-black text-[#102A43]">{aspect} %<span data-testid="tire-flank-mm" className="block text-xs font-semibold">{formatTireMm(d.sidewallMm)} mm</span></dd>
        </div>
        <div className="min-w-0 rounded-xl border border-[#B7DCE5] bg-white px-1 py-2">
          <dt className="text-[11px] font-bold text-[#087B91]">3 · Jante</dt>
          <dd className="text-base font-black text-[#102A43]">{rim}″<span data-testid="tire-rim-mm" className="block text-xs font-semibold">{formatTireMm(d.rimMm)} mm</span></dd>
        </div>
      </dl>
      <figcaption className="text-center text-xs leading-5 text-[#475569]">
        Le dessin suit vos trois choix. Le flanc représente {aspect} % de la largeur, soit {formatTireMm(d.sidewallMm)} mm.
        Schéma proportionnel des dimensions nominales, sans garantie de compatibilité avec votre véhicule.
      </figcaption>
    </figure>
  );
}
