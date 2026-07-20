import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";
import { euros, frDate, frTime, settingNum, settingStr } from "./helpers.ts";
import { LOGO_PNG_BASE64 } from "./logo.ts";

/* Format A4, marges généreuses, polices standard Helvetica (encodage WinAnsi :
   accents français, « », € et — sont pris en charge nativement). */
const A4: [number, number] = [595.28, 841.89];
const M = 52;
const INK = rgb(0.09, 0.106, 0.129);
const SOFT = rgb(0.294, 0.329, 0.384);
const IRIS = rgb(0.122, 0.388, 0.91);
const LINE = rgb(0.85, 0.83, 0.79);

/** Remplace les rares caractères hors WinAnsi par des équivalents sûrs. */
function safe(s: string): string {
  return s
    .replace(/\u202f/g, " ")
    .replace(/\u2011/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');
}

interface Ctx {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  font: PDFFont;
  bold: PDFFont;
  pageIndex: number;
  footer: (page: PDFPage, index: number) => void;
}

function newPage(ctx: Ctx) {
  ctx.page = ctx.doc.addPage(A4);
  ctx.pageIndex += 1;
  ctx.footer(ctx.page, ctx.pageIndex);
  ctx.y = A4[1] - M;
}

function ensure(ctx: Ctx, needed: number) {
  if (ctx.y - needed < M + 40) newPage(ctx);
}

function wrap(font: PDFFont, text: string, size: number, width: number): string[] {
  const words = safe(text).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const probe = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(probe, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = probe;
  }
  if (line) lines.push(line);
  return lines;
}

function para(ctx: Ctx, text: string, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; gap?: number; indent?: number } = {}) {
  const size = opts.size ?? 10.5;
  const font = opts.bold ? ctx.bold : ctx.font;
  const width = A4[0] - 2 * M - (opts.indent ?? 0);
  const lines = wrap(font, text, size, width);
  const lh = size * 1.42;
  ensure(ctx, lines.length * lh + (opts.gap ?? 8));
  for (const l of lines) {
    ctx.page.drawText(l, { x: M + (opts.indent ?? 0), y: ctx.y, size, font, color: opts.color ?? INK });
    ctx.y -= lh;
  }
  ctx.y -= opts.gap ?? 8;
}

function heading(ctx: Ctx, text: string) {
  ensure(ctx, 30);
  ctx.y -= 4;
  ctx.page.drawText(safe(text), { x: M, y: ctx.y, size: 12, font: ctx.bold, color: IRIS });
  ctx.y -= 6;
  ctx.page.drawLine({ start: { x: M, y: ctx.y }, end: { x: A4[0] - M, y: ctx.y }, thickness: 0.7, color: LINE });
  ctx.y -= 14;
}

export interface ContractData {
  reservation: {
    reservation_number: string;
    customer_first_name: string; customer_last_name: string;
    customer_address: string; customer_postal_code: string; customer_city: string;
    customer_phone: string; customer_email: string;
    rental_start_at: string; rental_end_at: string;
    delivery_required: boolean; delivery_address: string | null;
    event_location_name: string | null; event_address: string | null; event_city: string | null;
    print_count: number | null;
    total_price_cents: number; deposit_amount_cents: number; balance_amount_cents: number;
    security_deposit_amount_cents: number;
  };
  packageName: string;
  boothName: string;
  settings: Record<string, unknown>;
}

export async function buildContractPdf(data: ContractData): Promise<Uint8Array> {
  const { reservation: r, settings } = data;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const companyName = settingStr(settings, "company_name", "Franck G Photographie");
  const companyAddress = settingStr(settings, "company_address");
  const companyPhone = settingStr(settings, "company_phone");
  const companyEmail = settingStr(settings, "company_email");
  const bank = settingStr(settings, "bank_details");
  const city = settingStr(settings, "signature_city", "Saint-Juéry");
  const returnWindow = settingStr(settings, "return_window_label", "9h & 12h");
  const galleryDays = settingNum(settings, "gallery_delay_days", 7);
  const retentionMonths = settingNum(settings, "retention_months", 6);

  doc.setTitle(`Contrat location Borne à Selfies — ${r.reservation_number}`);
  doc.setAuthor(companyName);
  doc.setSubject(`Location borne à selfie Spherik — ${r.customer_first_name} ${r.customer_last_name}`);
  doc.setCreator("Plateforme borneaselfie");

  const footer = (page: PDFPage, index: number) => {
    const size = 7.5;
    const lines = [
      `${companyName} — ${companyAddress} — Tél : ${companyPhone} — ${companyEmail}`,
      `${bank} — Dossier ${r.reservation_number} — page ${index}`,
    ];
    page.drawLine({ start: { x: M, y: M - 6 }, end: { x: A4[0] - M, y: M - 6 }, thickness: 0.6, color: LINE });
    lines.forEach((l, i) => {
      const t = safe(l);
      const w = font.widthOfTextAtSize(t, size);
      page.drawText(t, { x: (A4[0] - w) / 2, y: M - 18 - i * 10, size, font, color: SOFT });
    });
  };

  const ctx: Ctx = { doc, page: undefined as unknown as PDFPage, y: 0, font, bold, pageIndex: 0, footer };
  newPage(ctx);

  // ── En-tête : logo « La Borne à Selfie » + titre ──────────────
  try {
    const logoBytes = Uint8Array.from(atob(LOGO_PNG_BASE64), (c) => c.charCodeAt(0));
    const logoImg = await doc.embedPng(logoBytes);
    const ls = 66;
    ctx.page.drawImage(logoImg, { x: (A4[0] - ls) / 2, y: ctx.y - ls + 8, width: ls, height: ls });
    ctx.y -= ls + 16;
  } catch (_e) {
    // Repli : anneau dessiné si le logo ne peut pas être décodé.
    ctx.page.drawCircle({ x: A4[0] / 2, y: ctx.y - 16, size: 17, borderWidth: 5, borderColor: IRIS });
    ctx.y -= 44;
  }
  const title = "Contrat location Borne à Selfies";
  const tw = bold.widthOfTextAtSize(title, 19);
  ctx.page.drawText(title, { x: (A4[0] - tw) / 2, y: ctx.y, size: 19, font: bold, color: INK });
  ctx.y -= 16;
  const sub = safe(`${companyName} — Dossier ${r.reservation_number}`);
  const sw = font.widthOfTextAtSize(sub, 10);
  ctx.page.drawText(sub, { x: (A4[0] - sw) / 2, y: ctx.y, size: 10, font, color: SOFT });
  ctx.y -= 28;

  // ── Parties ───────────────────────────────────────────────────
  const colW = (A4[0] - 2 * M - 20) / 2;
  const startY = ctx.y;
  const drawBlock = (x: number, titleTxt: string, lines: string[]) => {
    let y = startY;
    ctx.page.drawText(safe(titleTxt), { x, y, size: 10.5, font: bold, color: IRIS });
    y -= 15;
    for (const l of lines) {
      for (const wl of wrap(font, l, 9.8, colW)) {
        ctx.page.drawText(wl, { x, y, size: 9.8, font, color: INK });
        y -= 13;
      }
    }
    return y;
  };
  const y1 = drawBlock(M, "Le Photographe (le Loueur)", [
    companyName, companyAddress, `Tél : ${companyPhone}`, companyEmail,
  ]);
  const y2 = drawBlock(M + colW + 20, "Le Client (le Locataire)", [
    `${r.customer_first_name} ${r.customer_last_name}`,
    `${r.customer_address}`,
    `${r.customer_postal_code} ${r.customer_city}`,
    `Tél : ${r.customer_phone}`,
    r.customer_email,
  ]);
  ctx.y = Math.min(y1, y2) - 10;

  // ── Article 1 ─────────────────────────────────────────────────
  heading(ctx, "Article 1 — Objet du contrat");
  para(ctx, `Le présent contrat a pour objet la location d'une borne à selfie du ${frDate(r.rental_start_at)} au ${frDate(r.rental_end_at)}.`);
  para(ctx, `Matériel loué : borne à selfie SPHERIK (« ${data.boothName} »).`, { indent: 10 });
  para(ctx, `Formule : ${data.packageName} — ${r.print_count ?? 0} impressions incluses et prises de vue illimitées.`, { indent: 10 });
  para(ctx, "Fonctionnalités : Photos / GIF / Boomerang / Vidéo — maquette personnalisée aux couleurs de l'événement — galerie privée en ligne.", { indent: 10 });

  // ── Article 2 (variante retrait / livraison) ──────────────────
  heading(ctx, "Article 2 — Mise à disposition et restitution");
  if (r.delivery_required) {
    const place = r.delivery_address || [r.event_location_name, r.event_address, r.event_city].filter(Boolean).join(", ") || "l'adresse convenue avec le Client";
    para(ctx, `Livraison, installation et reprise par le Photographe à : ${place}.`);
    para(ctx, `Installation le ${frDate(r.rental_start_at)} à ${frTime(r.rental_start_at)}. Reprise le ${frDate(r.rental_end_at)} (créneau convenu entre les parties).`);
  } else {
    para(ctx, `Retrait du matériel par le Client au studio (${companyAddress}) le ${frDate(r.rental_start_at)} à ${frTime(r.rental_start_at)}.`);
    para(ctx, `Retour du matériel au studio le ${frDate(r.rental_end_at)} entre ${returnWindow}.`);
  }

  // ── Article 3 — Prix ──────────────────────────────────────────
  heading(ctx, "Article 3 — Prix et modalités de paiement");
  para(ctx, `Le prix forfaitaire de la location est fixé à ${euros(r.total_price_cents)} TTC.`);
  para(ctx, `Un acompte de ${euros(r.deposit_amount_cents)} est versé à la signature du présent contrat pour confirmer la réservation. Le solde, soit ${euros(r.balance_amount_cents)}, est réglé au plus tard le jour de la mise à disposition du matériel.`);

  // ── Article 4 — Caution ───────────────────────────────────────
  heading(ctx, "Article 4 — Dépôt de garantie (caution)");
  para(ctx, `Une caution de ${euros(r.security_deposit_amount_cents)} est remise par chèque au plus tard le jour de la mise à disposition. Elle est restituée au Client après vérification du matériel au retour.`);
  para(ctx, "En cas de perte, casse, dégradation ou vol du matériel ou de ses accessoires, la caution pourra être encaissée partiellement ou totalement, à hauteur des frais de remise en état ou de remplacement.");

  // ── Article 5 — Galerie ───────────────────────────────────────
  heading(ctx, "Article 5 — Remise des photos");
  para(ctx, `L'ensemble des photos réalisées avec la borne est mis à disposition du Client via une galerie privée en ligne, au plus tard ${galleryDays} jours ouvrés après l'événement.`);

  // ── Article 6 — Conditions générales ──────────────────────────
  heading(ctx, "Article 6 — Conditions générales");
  const conditions = [
    "Le Client déclare être majeur et se porte responsable du matériel loué pendant toute la durée de la location.",
    "En cas d'annulation par le Client, l'acompte versé reste acquis au Photographe, sauf report de date convenu d'un commun accord.",
    `Les fichiers numériques issus de la prestation sont conservés ${retentionMonths} mois après l'événement, puis supprimés.`,
    "Les droits d'auteur des photographies demeurent la propriété du Photographe. Les images sont destinées à un usage privé du Client ; toute autre utilisation nécessite l'autorisation écrite du Photographe.",
    "Le Client s'engage à installer et utiliser la borne dans un lieu sécurisé, à l'abri de l'humidité, de la chaleur excessive et de tout risque de détérioration.",
  ];
  for (const c of conditions) para(ctx, `• ${c}`, { indent: 4, gap: 4 });
  ctx.y -= 6;

  // ── Signatures ────────────────────────────────────────────────
  ensure(ctx, 150);
  para(ctx, `Fait à ${city}, le ${frDate(new Date().toISOString())}, en deux exemplaires.`, { bold: true, gap: 6 });
  para(ctx, "Faire précéder chaque signature de la mention manuscrite « Lu et approuvé, bon pour accord ».", { size: 9.5, color: SOFT, gap: 16 });
  const sigY = ctx.y;
  const sigW = (A4[0] - 2 * M - 30) / 2;
  const sigBlock = (x: number, who: string) => {
    ctx.page.drawText(safe(who), { x, y: sigY, size: 10.5, font: bold, color: INK });
    ctx.page.drawLine({ start: { x, y: sigY - 58 }, end: { x: x + sigW, y: sigY - 58 }, thickness: 0.8, color: LINE });
    ctx.page.drawText("Signature", { x, y: sigY - 70, size: 8.5, font, color: SOFT });
  };
  sigBlock(M, "Le Photographe");
  sigBlock(M + sigW + 30, "Le Client");
  ctx.y = sigY - 90;

  return await doc.save();
}
