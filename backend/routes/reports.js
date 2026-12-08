import express from 'express';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import pool from '../config/db.js';
import { reportFilename, statusLabel } from '../utils/report.js';
import { formatResponse, loadFormStructures, parseAnswers } from '../services/responses.js';

const router = express.Router();

// ---- Charte ----
const C = {
  accent: '#4f46e5',
  accentSoft: '#eef2ff',
  ink: '#111827',
  body: '#374151',
  muted: '#6b7280',
  faint: '#9ca3af',
  line: '#e5e7eb',
  zebra: '#f9fafb',
};
const STATUS_COLORS = {
  pending: ['#fef3c7', '#92400e'],
  approved: ['#d1fae5', '#065f46'],
  rejected: ['#fee2e2', '#991b1b'],
  needs_correction: ['#ffedd5', '#9a3412'],
};
const M = 48; // marge
const FOOTER_H = 36;
const LABEL_RATIO = 0.36;
const PAD = 7;

const fmtDate = (d, withTime = false) => {
  const date = d ? new Date(d) : null;
  if (!date || Number.isNaN(date.getTime())) return '—';
  return withTime
    ? date.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
    : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

// Logo des paramètres (PNG/JPEG uniquement, PDFKit ne lit pas les autres formats).
function logoPath(logoUrl) {
  if (!logoUrl) return null;
  const file = path.join('public', 'uploads', path.basename(logoUrl));
  return /\.(png|jpe?g)$/i.test(file) && fs.existsSync(file) ? file : null;
}

async function loadReport(responseId) {
  const [[response]] = await pool.query('SELECT * FROM form_responses WHERE id = ?', [responseId]);
  if (!response) return null;

  const [[form]] = await pool.query('SELECT * FROM forms WHERE id = ?', [response.form_id]);
  const [[client]] = response.client_id
    ? await pool.query('SELECT * FROM clients WHERE id = ?', [response.client_id])
    : [[null]];
  const [[settings]] = await pool.query('SELECT siteName, logoUrl, address, phone, contactEmail FROM settings LIMIT 1');
  const structures = form ? await loadFormStructures([form.id]) : new Map();
  const blocks = formatResponse(structures.get(form?.id), parseAnswers(response.answers));

  return { response, form, client, settings: settings || {}, blocks };
}

export function drawReport(doc, { response, form, client, settings, blocks }) {
  const W = doc.page.width;
  const H = doc.page.height;
  const CW = W - 2 * M;
  const bottom = () => H - M - FOOTER_H;
  const siteName = settings.siteName || 'Ezza Creative';
  const number = `N° ${String(response.id).padStart(6, '0')}`;
  let y = M;

  const ensure = (h, onBreak) => {
    if (y + h <= bottom()) return;
    doc.addPage();
    y = M;
    onBreak?.();
  };

  // ===== En-tête =====
  doc.rect(0, 0, W, 6).fill(C.accent);
  let brandX = M;
  const logo = logoPath(settings.logoUrl);
  if (logo) {
    try {
      doc.image(logo, M, y, { fit: [44, 44] });
      brandX = M + 56;
    } catch { /* logo illisible : on l'ignore */ }
  }
  doc.font('Helvetica-Bold').fontSize(16).fillColor(C.ink).text(siteName, brandX, y + 4, { width: CW / 2 });
  const contact = [settings.address, settings.phone, settings.contactEmail].filter(Boolean).join('  ·  ');
  if (contact) doc.font('Helvetica').fontSize(8).fillColor(C.muted).text(contact, brandX, y + 25, { width: CW / 2 + 40 });

  doc.font('Helvetica-Bold').fontSize(9).fillColor(C.accent)
    .text('BON DE COMMANDE', M, y + 2, { width: CW, align: 'right', characterSpacing: 1.2 });
  doc.font('Helvetica-Bold').fontSize(13).fillColor(C.ink).text(number, M, y + 16, { width: CW, align: 'right' });
  doc.font('Helvetica').fontSize(8.5).fillColor(C.muted)
    .text(fmtDate(response.submitted_at), M, y + 34, { width: CW, align: 'right' });
  y += 62;

  // Titre du formulaire + statut
  const status = response.status || 'pending';
  const sLabel = statusLabel(status).toUpperCase();
  doc.font('Helvetica-Bold').fontSize(7.5);
  const pillW = doc.widthOfString(sLabel, { characterSpacing: 0.6 }) + 16;
  doc.font('Helvetica-Bold').fontSize(18).fillColor(C.ink)
    .text(form?.title || 'Formulaire supprimé', M, y, { width: CW - pillW - 16 });
  const titleH = doc.heightOfString(form?.title || 'Formulaire supprimé', { width: CW - pillW - 16 });
  const [bg, fg] = STATUS_COLORS[status] || STATUS_COLORS.pending;
  doc.roundedRect(W - M - pillW, y + 3, pillW, 16, 8).fill(bg);
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(fg)
    .text(sLabel, W - M - pillW, y + 7.5, { width: pillW, align: 'center', characterSpacing: 0.6 });
  y += titleH + 4;
  if (form?.description) {
    doc.font('Helvetica').fontSize(9.5).fillColor(C.muted).text(form.description, M, y, { width: CW });
    y = doc.y;
  }
  y += 14;

  // ===== Bloc infos client / soumission =====
  const colW = (CW - 24) / 2;
  const infoCol = (title, items) => [title, items.filter(([, v]) => v)];
  const cols = [
    infoCol('CLIENT', [
      ['Société', client?.companyName || 'Non spécifié'],
      ['Contact', client?.contactPerson],
      ['E-mail', client?.email],
      ['Téléphone', client?.phone],
      ['Adresse', [client?.address, [client?.postalCode, client?.city].filter(Boolean).join(' '), client?.country].filter(Boolean).join(', ')],
    ]),
    infoCol('SOUMISSION', [
      ['Référence', number],
      ['Soumis le', fmtDate(response.submitted_at, true)],
      ['Statut', statusLabel(status)],
      ['N° TVA client', client?.vatNumber],
    ]),
  ];
  const keyW = 70;
  const colHeight = ([, items]) => {
    doc.font('Helvetica').fontSize(9);
    return 18 + items.reduce((h, [, v]) => h + Math.max(13, doc.heightOfString(String(v), { width: colW - keyW - 28 }) + 3), 0);
  };
  const boxH = Math.max(...cols.map(colHeight)) + 20;
  doc.roundedRect(M, y, CW, boxH, 6).fill(C.zebra);
  doc.roundedRect(M, y, CW, boxH, 6).lineWidth(0.6).strokeColor(C.line).stroke();
  cols.forEach(([title, items], i) => {
    const x = M + 14 + i * (colW + 24);
    let cy = y + 12;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(C.accent).text(title, x, cy, { characterSpacing: 1 });
    cy += 16;
    for (const [k, v] of items) {
      doc.font('Helvetica').fontSize(8.5).fillColor(C.muted).text(k, x, cy, { width: keyW });
      doc.font('Helvetica').fontSize(9).fillColor(C.ink).text(String(v), x + keyW, cy, { width: colW - keyW - 28 });
      cy = Math.max(doc.y, cy + 13) + 3;
    }
  });
  y += boxH + 22;

  // ===== Réponses =====
  const labelW = CW * LABEL_RATIO;
  const valueX = M + labelW;
  const valueW = CW - labelW;

  const measureRow = (row) => {
    doc.font('Helvetica-Bold').fontSize(9);
    const lh = doc.heightOfString(row.label, { width: labelW - 2 * PAD });
    doc.font(row.value ? 'Helvetica' : 'Helvetica-Oblique').fontSize(9.5);
    let vh = doc.heightOfString(row.value || 'Non renseigné', { width: valueW - 2 * PAD });
    doc.font('Helvetica').fontSize(8.5);
    for (const d of row.details) vh += 3 + doc.heightOfString(`${d.label} : ${d.value}`, { width: valueW - 2 * PAD - 10 });
    return Math.max(lh, vh) + 2 * PAD;
  };

  const sectionHeader = (title, cont = false) => {
    doc.rect(M, y, 3, 16).fill(C.accent);
    doc.font('Helvetica-Bold').fontSize(11.5).fillColor(C.ink)
      .text(cont ? `${title} (suite)` : title, M + 11, y + 2, { width: CW - 11, lineBreak: false, ellipsis: true });
    y += 24;
    doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.8).strokeColor(C.line).stroke();
  };

  if (!blocks.length) {
    doc.font('Helvetica-Oblique').fontSize(10).fillColor(C.muted).text('Ce formulaire ne contient aucun champ.', M, y);
    y = doc.y + 10;
  }

  blocks.forEach((block, bi) => {
    ensure(24 + measureRow(block.rows[0]) + 4);
    sectionHeader(block.title || `Section ${bi + 1}`);

    block.rows.forEach((row, ri) => {
      const h = measureRow(row);
      ensure(h, () => sectionHeader(block.title || `Section ${bi + 1}`, true));
      if (ri % 2 === 1) doc.rect(M, y, CW, h).fill(C.zebra);

      doc.font('Helvetica-Bold').fontSize(9).fillColor(C.body).text(row.label, M + PAD, y + PAD, { width: labelW - 2 * PAD });

      let vy = y + PAD;
      if (row.value) doc.font('Helvetica').fontSize(9.5).fillColor(C.ink);
      else doc.font('Helvetica-Oblique').fontSize(9.5).fillColor(C.faint);
      doc.text(row.value || 'Non renseigné', valueX + PAD, vy, { width: valueW - 2 * PAD });
      vy = doc.y;
      for (const d of row.details) {
        vy += 3;
        doc.rect(valueX + PAD, vy + 1, 2, 8).fill(C.accent);
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor(C.muted)
          .text(`${d.label} : `, valueX + PAD + 10, vy, { width: valueW - 2 * PAD - 10, continued: true })
          .font('Helvetica').fillColor(C.body).text(d.value);
        vy = doc.y;
      }

      y += h;
      doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.5).strokeColor(C.line).stroke();
    });
    y += 20;
  });

  // ===== Signatures =====
  ensure(110);
  y = Math.max(y + 6, Math.min(bottom() - 110, y + 30));
  const sigW = (CW - 30) / 2;
  ['Signature du client', 'Signature du responsable'].forEach((label, i) => {
    const x = M + i * (sigW + 30);
    doc.font('Helvetica-Bold').fontSize(8).fillColor(C.muted).text(label.toUpperCase(), x, y, { characterSpacing: 0.8 });
    doc.roundedRect(x, y + 14, sigW, 70, 5).lineWidth(0.6).strokeColor(C.line).stroke();
    doc.font('Helvetica').fontSize(8).fillColor(C.faint).text('Date :', x + 10, y + 70);
  });

  // ===== Pied de page (toutes les pages) =====
  const range = doc.bufferedPageRange();
  const generated = `Généré le ${fmtDate(new Date(), true)}`;
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const fy = H - M - 14;
    const saved = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // évite l'ajout automatique de page en écrivant sous la marge
    doc.moveTo(M, fy - 8).lineTo(W - M, fy - 8).lineWidth(0.5).strokeColor(C.line).stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor(C.faint)
      .text(`${siteName}  ·  Bon de commande ${number}  ·  ${generated}`, M, fy, { width: CW * 0.75, lineBreak: false, ellipsis: true })
      .text(`Page ${i + 1} / ${range.count}`, M, fy, { width: CW, align: 'right', lineBreak: false });
    doc.page.margins.bottom = saved;
  }
}

router.get('/generate/:responseId', async (req, res) => {
  const responseId = Number(req.params.responseId);
  if (!Number.isInteger(responseId) || responseId <= 0) {
    return res.status(400).json({ message: 'Invalid response id' });
  }

  let data;
  try {
    data = await loadReport(responseId);
  } catch (err) {
    console.error('PDF: failed to load response', err);
    return res.status(500).json({ message: 'Error generating PDF' });
  }
  if (!data) return res.status(404).json({ message: 'Response not found' });

  try {
    const doc = new PDFDocument({
      size: 'A4',
      margin: M,
      bufferPages: true,
      info: { Title: `${data.form?.title || 'Formulaire'} — ${data.client?.companyName || ''}`.trim(), Author: data.settings.siteName || 'Ezza Creative' },
    });
    const filename = reportFilename(data.form?.title, data.client?.companyName, responseId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    doc.pipe(res);
    drawReport(doc, data);
    doc.end();
  } catch (err) {
    console.error('PDF: rendering failed', err);
    if (!res.headersSent) res.status(500).json({ message: 'Error generating PDF' });
    else res.end();
  }
});

export default router;
