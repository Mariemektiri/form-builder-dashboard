import pool from '../config/db.js';
import { formatFieldAnswer } from '../utils/report.js';

// mysql2 renvoie déjà les colonnes JSON sous forme d'objet ; les anciennes lignes peuvent être du texte.
export function parseAnswers(value) {
  if (value == null) return {};
  if (typeof value === 'object') return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

// Charge, en 4 requêtes au total, la structure (sections → champs → options conditionnelles)
// de plusieurs formulaires. Retourne Map<formId, sections[]>.
export async function loadFormStructures(formIds) {
  const ids = [...new Set(formIds.map(Number).filter(Boolean))];
  const structures = new Map(ids.map((id) => [id, []]));
  if (!ids.length) return structures;

  const [sections] = await pool.query(
    'SELECT id, form_id, title FROM sections WHERE form_id IN (?) ORDER BY position, id',
    [ids]
  );
  const sectionIds = sections.map((s) => s.id);
  const [fields] = sectionIds.length
    ? await pool.query(
        'SELECT id, section_id, field_id, label, type FROM fields WHERE section_id IN (?) ORDER BY position, id',
        [sectionIds]
      )
    : [[]];
  const fieldIds = fields.map((f) => f.id);
  const [conds] = fieldIds.length
    ? await pool.query('SELECT * FROM conditional_options WHERE field_id IN (?) ORDER BY id', [fieldIds])
    : [[]];
  const [inputs] = conds.length
    ? await pool.query(
        'SELECT conditional_option_id, label FROM conditional_inputs WHERE conditional_option_id IN (?) ORDER BY id',
        [conds.map((c) => c.id)]
      )
    : [[]];

  const group = (rows, key) =>
    rows.reduce((m, r) => m.set(r[key], [...(m.get(r[key]) || []), r]), new Map());
  const inputsByCond = group(inputs, 'conditional_option_id');
  const condsByField = group(conds, 'field_id');
  const fieldsBySection = group(fields, 'section_id');

  for (const s of sections) {
    structures.get(s.form_id)?.push({
      title: s.title,
      fields: (fieldsBySection.get(s.id) || []).map((f) => ({
        ...f,
        conditionalOptions: (condsByField.get(f.id) || []).map((c) => ({
          option: c.option_text,
          radioQuestion: c.radio_question,
          inputs: (inputsByCond.get(c.id) || []).map((i) => ({ label: i.label })),
        })),
      })),
    });
  }
  return structures;
}

// Réponses prêtes à afficher : [{ title, rows: [{ label, value, details }] }].
export function formatResponse(sections = [], answers = {}) {
  return sections
    .map((s) => ({ title: s.title, rows: s.fields.map((f) => formatFieldAnswer(f, answers)) }))
    .filter((b) => b.rows.length);
}

// Ajoute `blocks` à chaque ligne (form_responses + colonne formId) et retire les réponses brutes.
export async function withFormattedAnswers(rows) {
  const structures = await loadFormStructures(rows.map((r) => r.formId));
  return rows.map(({ answers, ...row }) => ({
    ...row,
    blocks: formatResponse(structures.get(Number(row.formId)), parseAnswers(answers)),
  }));
}
