/**
 * Document OS — Templates HTML par défaut (FR).
 *
 * Charte de marque : chaque document intègre OBLIGATOIREMENT le logo
 * officiel MKA.P-MS "fermé" (Version 1 – Terre / Unité), positionné
 * en en-tête centré. Le logo de signature est exposé via la variable {{logo_url}}
 * (par défaut `/logo-closed.png`).
 *
 * Ces templates sont insérés/mis à jour de façon idempotente au
 * démarrage du serveur (fonction `ensureDefaultTemplates`).
 */
import { seedDefaultTemplate } from "./index.js";

// Empreintes des modèles générés de la version b57f378, jamais d’un modèle PDG.
const LEGACY_DEFAULT_HASHES: Record<string,string> = {
  "facture": "b17fdfbbe646a6527ee3cbaf4e3f94f7dc3db086b864f21ad537b050f8cb76ef",
  "facture_avoir": "1f407df504812c36c7e05d548c423384c1b1dc35e5ddf2c7cb12e5c04875d7f1",
  "devis": "0dfce8b79a63a73ef089ed37085bdfabca63fecd492e135f333e8645e05235ad",
  "bon_commande": "0d005f7e85f7531ef5988e726e3bf3150de63e3e87f874a4bbad522a7ab1abac",
  "contrat_vente": "7510b0b9994620dc2d65bb61d4bd90fcbe4c57be37885b1e5adab21f574b8678",
  "contrat_location": "eb2db1fafa080f5e223b8614c2404f4b29bde952a54ed7c2ff38eb59867104ce",
  "cgv": "e3ba0b4d1048156e83bb95709913bde1e783b1eaf7a753b7342bdcd9cfe5921b",
  "cgu": "f8c3dd3ab2f5ba62ffa516e4730a98515b1a66f945b40bea4dd5c5daac1fe7e8",
  "mandat_vente": "ed2d1f793cc8ec4296c0aaf9440fc2f32afd8f6ded46c9de787bd9244e826bbe",
  "attestation": "02bbf64af78876b39897545e02189f42194fc7f124df50d59194c53dcd0a45fa",
  "rapport_expertise": "285b0b4f31e5685f7b7b9b846e2d5c8a92f69661aaf2f5684cf190035f371659",
  "bon_livraison": "011d90efb009a3d0035af1cdbd862dc0682cec7cb0751b726344e1504c7f4d29",
  "proces_verbal": "ad86eedea9b1cf1be823daddf5d18d7f68815b08f8f023f357b58b02c6937d0f",
  "reservation": "4e9e9b0b77ea4b44fa661db9d88ee81f4ca82c8de5922c6394c4d73b472cbcb8",
  "recu": "a91db2fd0ccfab42449f6c29f90fce9acaa0ae740e3891240109187e44d63c73",
  "ordre_mission_transporteur": "7db9e2586014392c1454e5b02d770cd446139042dd7c24a3a1538f240e402ff1",
  "dossier_retour": "f27238c5e08136110bdee86fff77594d37061fda8568f7f3e2c8334bcc525fc3"
};

// Variables communes attendues par tous les templates :
export const COMMON_VARS = [
  "logo_url",         // URL absolue ou chemin du logo fermé (fallback /logo-closed.png)
  "brand_name",       // "MKA.P-MS"
  "brand_tagline",    // "Auto Plus Africa"
  "doc_ref",          // numéro du document (ex FAC-2026-000123)
  "doc_date",
  "doc_language",
  "brand_origin",     // "République de Guinée" — origine mondiale de MKA.P-MS, jamais un pays d'exploitation par défaut
  "issuer_name",      // raison sociale de l'entité juridique réelle de l'opération (résolue par legalEntityCode)
  "issuer_address",
  "issuer_legal_line", // ex. "RCCM : ... · NIF : ..." (Guinée) ou "SIRET : ... · TVA : ..." (France) — jamais un libellé pays codé en dur
  "client_name",
  "client_address",
  "client_email",
  "client_phone",
  "lines_html",       // HTML des lignes (rendu par le service)
  "total_ht",
  "total_tva",
  "total_ttc",
  "currency",
  "legal_mentions",
  "signature_block",
];

// Wrapper HTML commun (papier A4, wordmark + filigrane logo M — charte 2026)
function wrap(inner: string, docLabel: string): string {
  return `<!doctype html>
<html lang="{{doc_language}}">
<head>
  <meta charset="utf-8" />
  <title>${docLabel} {{doc_ref}} — {{brand_name}}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;700;800;900&display=swap" />
  <style>
    :root { --gold:#FFD700; --gold-dark:#B78D00; --blue:#0086FF; --blue-light:#7FD3FF; --ink:#0B0B0F; --muted:#6B7280; --paper:#F5F3EF; --line:#E5E7EB; }
    * { box-sizing: border-box; }
    body { font-family: 'Raleway','Helvetica Neue',Arial,sans-serif; color: var(--ink); background:#fff; margin:0; padding:24px; }
    .page { max-width: 780px; margin: 0 auto; background:#fff; border:1px solid var(--line); border-radius:12px; overflow:hidden; position:relative; }
    /* Filigrane MKA.P-MS — logo M centré derrière le contenu (charte : documents) */
    .watermark {
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:0;
    }
    .watermark img { width:148mm; max-width:100%; height:auto; }
    .goldbar { height:6px; background: linear-gradient(90deg,var(--gold),var(--gold-dark),var(--gold)); }
    .inner { padding: 28px 32px; position:relative; z-index:1; }
    header.doc { display:flex; flex-direction:column; align-items:stretch; gap:16px; margin-bottom:24px; }
    .brand { display:flex; flex-direction:column; align-items:center; gap:6px; }
    /* Visuel compact exact issu des modèles verrouillés facture/devis. */
    .brand img.wm { width:72mm; max-width:100%; height:auto; }
    .brand .tagline { font-size:8.5px; font-weight:700; letter-spacing:2.4px; color:var(--gold-dark); text-transform:uppercase; margin-top:2px; }
    .brand .issuer { font-size:9px; color:var(--muted); line-height:1.5; margin-top:6px; }
    .doc-badge { display:inline-block; padding:5px 12px; border-radius:8px; font-weight:900; font-size:11px; background:linear-gradient(180deg,#FEF3C7,#FCD34D); color:#78350F; text-transform:uppercase; letter-spacing:.08em; }
    .doc-ref { margin-top:6px; font-weight:800; font-size:12px; color:var(--ink); }
    .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin: 12px 0 20px; }
    .card { background:var(--paper); border-radius:10px; padding:12px 14px; }
    .card h4 { margin:0 0 6px; font-size:9px; color:var(--gold-dark); text-transform:uppercase; letter-spacing:.16em; font-weight:800; }
    .card p { margin:0; font-size:12px; }
    table.lines { width:100%; border-collapse: collapse; margin: 12px 0 16px; font-size:12px; }
    table.lines thead th { background: var(--ink); color: var(--gold); text-align:left; padding:8px 10px; font-size:10px; letter-spacing:.06em; text-transform:uppercase; }
    table.lines tbody td { padding:8px 10px; border-top:1px solid var(--line); }
    table.lines tbody tr:nth-child(even) td { background:#FAFAF8; }
    .totals { margin-left:auto; width: 260px; font-size:12px; }
    .totals .row { display:flex; justify-content:space-between; padding:4px 0; }
    .totals .row.grand { border-top: 2px solid var(--gold); padding-top:8px; margin-top:4px; font-weight:900; font-size:14px; }
    .totals .row.grand .val { color: var(--gold-dark); }
    .legal { margin-top:18px; padding-top:12px; border-top:1px solid var(--line); font-size:9px; color: var(--muted); line-height:1.5; }
    .sign { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:24px; }
    .sign .box { border:1px dashed #D1D5DB; border-radius:10px; padding:14px; min-height:80px; }
    .sign .box img.emit { height:36px; opacity:.9; }
    .sign small { color: var(--muted); font-size:10px; }
    @media print { @page { size:A4; margin:12mm; } body { padding:0; } .page { min-height:270mm; max-width:none; border:none; border-radius:0; } }
    footer.page-foot { padding: 8px 32px 16px; font-size:9px; color:#9CA3AF; display:flex; justify-content:space-between; position:relative; z-index:1; }
  </style>
</head>
<body>
  <div class="page">
    <div class="goldbar"></div>
    <div class="watermark"><img src="/document-brand/brand-watermark.png" alt="" /></div>
    <div class="inner">
      <header class="doc">
        <div class="brand">
          <img class="wm" src="/document-brand/brand-compact.png" alt="{{brand_name}}" />
          <div class="tagline">PROTÉGER · RELIER · SERVIR LE MONDE ENTIER</div>
          <div class="issuer">{{issuer_name}}<br/>{{issuer_address}}<br/>{{issuer_legal_line}}</div>
        </div>
        <div style="text-align:right;">
          <span class="doc-badge">${docLabel}</span>
          <div class="doc-ref">{{doc_ref}}</div>
          <div style="font-size:10px; color:var(--muted); margin-top:4px;">Date : {{doc_date}}</div>
        </div>
      </header>
      ${inner}
    </div>
    <div class="goldbar" style="height:4px"></div>
    <footer class="page-foot">
      <span>Document généré par {{brand_name}} — {{brand_tagline}} · www.mkapms.site</span>
      <span>Page 1/1</span>
    </footer>
  </div>
</body>
</html>`;
}

const BODY_INVOICE = `
      <div class="grid-2">
        <div class="card">
          <h4>Facturer à</h4>
          <p><strong>{{client_name}}</strong></p>
          <p style="color:var(--muted); font-size:11px;">{{client_address}}</p>
          <p style="color:var(--muted); font-size:11px;">{{client_email}} · {{client_phone}}</p>
        </div>
        <div class="card">
          <h4>Émetteur</h4>
          <p><strong>{{issuer_name}}</strong></p>
          <p style="color:var(--muted); font-size:11px;">{{issuer_address}}</p>
        </div>
      </div>

      <table class="lines">
        <thead>
          <tr><th>Désignation</th><th style="text-align:center;">Qté</th><th style="text-align:right;">P.U. HT</th><th style="text-align:right;">Total HT</th></tr>
        </thead>
        <tbody>{{lines_html}}</tbody>
      </table>

      <div class="totals">
        <div class="row"><span>Total HT</span><span class="val">{{total_ht}} {{currency}}</span></div>
        <div class="row"><span>TVA</span><span class="val">{{total_tva}} {{currency}}</span></div>
        <div class="row grand"><span>Total TTC</span><span class="val">{{total_ttc}} {{currency}}</span></div>
      </div>

      <div class="legal">{{legal_mentions}}</div>
      <!-- Règle maître documentaire #6 : autre partie à gauche, MKA.P-MS toujours à droite -->
      <div class="sign">
        <div class="box"><small>{{client_name}} (client)</small>{{signature_block}}</div>
        <div class="box"><small>{{brand_name}} (émetteur)</small><br/><img class="emit" src="{{logo_url}}" alt="{{brand_name}}"/><br/><small>Signature officielle à fournir</small></div>
      </div>`;

const BODY_QUOTE = BODY_INVOICE.replace("Facturer à", "Devis pour");
const BODY_CONTRACT = `
      <div class="grid-2">
        <div class="card">
          <h4>Parties</h4>
          <p><strong>Émetteur :</strong> {{issuer_name}} — {{issuer_siret}}</p>
          <p><strong>Client :</strong> {{client_name}} — {{client_address}}</p>
        </div>
        <div class="card">
          <h4>Objet du contrat</h4>
          <p>{{brand_tagline}} — Réf. {{doc_ref}}</p>
        </div>
      </div>

      <table class="lines">
        <thead><tr><th>Désignation</th><th style="text-align:center;">Qté</th><th style="text-align:right;">P.U. HT</th><th style="text-align:right;">Total HT</th></tr></thead>
        <tbody>{{lines_html}}</tbody>
      </table>

      <div class="totals">
        <div class="row"><span>Total HT</span><span class="val">{{total_ht}} {{currency}}</span></div>
        <div class="row"><span>TVA</span><span class="val">{{total_tva}} {{currency}}</span></div>
        <div class="row grand"><span>Total TTC</span><span class="val">{{total_ttc}} {{currency}}</span></div>
      </div>

      <div class="legal">{{legal_mentions}}</div>
      <!-- Règle maître documentaire #6 : autre partie à gauche, MKA.P-MS toujours à droite -->
      <div class="sign">
        <div class="box"><small>{{client_name}} (signature)</small>{{signature_block}}</div>
        <div class="box"><small>{{brand_name}} (émetteur)</small><br/><img class="emit" src="{{logo_url}}" alt="{{brand_name}}"/><br/><small>Signature officielle à fournir</small></div>
      </div>`;

// Registre des templates par défaut (FR).
export const DEFAULT_TEMPLATES = [
  { typeCode: "facture",           language: "fr", htmlBody: wrap(BODY_INVOICE,  "Facture") },
  { typeCode: "facture_avoir",     language: "fr", htmlBody: wrap(BODY_INVOICE,  "Facture d'avoir") },
  { typeCode: "devis",             language: "fr", htmlBody: wrap(BODY_QUOTE,    "Devis") },
  { typeCode: "bon_commande",      language: "fr", htmlBody: wrap(BODY_INVOICE,  "Bon de commande") },
  { typeCode: "contrat_vente",     language: "fr", htmlBody: wrap(BODY_CONTRACT, "Contrat de vente") },
  { typeCode: "contrat_location",  language: "fr", htmlBody: wrap(BODY_CONTRACT, "Contrat de location") },
  { typeCode: "cgv",               language: "fr", htmlBody: wrap(BODY_CONTRACT, "CGV") },
  { typeCode: "cgu",               language: "fr", htmlBody: wrap(BODY_CONTRACT, "CGU") },
  { typeCode: "mandat_vente",      language: "fr", htmlBody: wrap(BODY_CONTRACT, "Mandat de vente") },
  { typeCode: "attestation",       language: "fr", htmlBody: wrap(BODY_CONTRACT, "Attestation") },
  { typeCode: "rapport_expertise", language: "fr", htmlBody: wrap(BODY_INVOICE,  "Rapport d'expertise") },
  { typeCode: "bon_livraison",     language: "fr", htmlBody: wrap(BODY_INVOICE,  "Bon de livraison") },
  { typeCode: "proces_verbal",     language: "fr", htmlBody: wrap(BODY_CONTRACT, "Procès-verbal") },
  // Order Engine (Plan Maître Fournisseurs §36-37) — portail « Véhicule sur
  // commande » (demande PDG) : types encore manquants au registre, ajoutés
  // ici plutôt que recréés ailleurs.
  { typeCode: "reservation",              language: "fr", htmlBody: wrap(BODY_QUOTE,    "Réservation") },
  { typeCode: "recu",                     language: "fr", htmlBody: wrap(BODY_INVOICE,  "Reçu") },
  { typeCode: "ordre_mission_transporteur", language: "fr", htmlBody: wrap(BODY_CONTRACT, "Ordre de mission transporteur") },
  { typeCode: "dossier_retour",            language: "fr", htmlBody: wrap(BODY_CONTRACT, "Dossier de retour") },
];

/**
 * Assure la présence des templates par défaut au démarrage (idempotent).
 * Le drapeau `MKA_SEED_DOC_TEMPLATES=0` désactive le seed.
 */
export async function ensureDefaultTemplates(): Promise<{ inserted: number; skipped: number }> {
  if (process.env.MKA_SEED_DOC_TEMPLATES === "0") return { inserted: 0, skipped: DEFAULT_TEMPLATES.length };
  let inserted = 0;
  for (const t of DEFAULT_TEMPLATES) {
    try {
      const result = await seedDefaultTemplate({
        typeCode: t.typeCode,
        language: t.language,
        countryCode: null,
        htmlBody: t.htmlBody,
        variables: COMMON_VARS,
        active: true,
      }, LEGACY_DEFAULT_HASHES[t.typeCode]);
      if (result === "inserted") inserted += 1;
    } catch (err) {
      console.warn(`[document-os] template seed skipped for ${t.typeCode}:`, err);
    }
  }
  return { inserted, skipped: DEFAULT_TEMPLATES.length - inserted };
}
