import { detectFieldType } from './forms.js';

// Mise en forme des réponses pour l'export PDF.
// Chaque champ devient { label, value, details: [{ label, value }] } ; value = '' si non renseigné.

export const STATUS_LABELS = {
  pending: 'En attente',
  approved: 'Approuvé',
  rejected: 'Rejeté',
  needs_correction: 'À corriger',
};

export const statusLabel = (s) => STATUS_LABELS[s] || STATUS_LABELS.pending;

const text = (v) => {
  if (v == null) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '';
};

// "2025-03-14" → "14/03/2025" ; toute autre valeur est rendue telle quelle.
export function formatDateValue(v) {
  const s = text(v);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

const isYes = (v) => ['yes', 'oui'].includes(text(v).toLowerCase());

const otherText = (answers, id) => {
  const other = answers[`${id}-other`];
  return other?.checked ? `Autre : ${text(other.text) || '—'}` : '';
};

// Repli pour des données inattendues : aplatit l'objet en "clé : valeur".
function flatten(v) {
  if (Array.isArray(v)) return v.map(flatten).filter(Boolean).join(', ');
  if (v && typeof v === 'object') {
    return Object.entries(v)
      .filter(([k]) => !k.startsWith('_'))
      .map(([k, val]) => {
        const f = flatten(val);
        return f ? `${k} : ${f}` : '';
      })
      .filter(Boolean)
      .join(' · ');
  }
  return text(v);
}

export function formatFieldAnswer(field, answers = {}) {
  const id = field.id;
  const raw = answers[id] ?? answers[field.label];
  const conds = field.conditionalOptions || [];
  const details = [];
  const push = (label, value) => {
    const v = text(value);
    if (v) details.push({ label: text(label) || 'Précision', value: v });
  };
  let value = '';

  switch (detectFieldType(field.field_id, field.type)) {
    case 'date':
      value = formatDateValue(raw);
      break;

    case 'time':
      value = raw && typeof raw === 'object'
        ? [formatDateValue(raw.date), text(raw.time)].filter(Boolean).join(' à ')
        : text(raw);
      break;

    case 'checkbox': {
      const picked = Array.isArray(raw) ? raw.map(text).filter(Boolean) : [text(raw)].filter(Boolean);
      const other = otherText(answers, id);
      if (other) picked.push(other);
      value = picked.join(', ');
      break;
    }

    case 'radio':
      value = otherText(answers, id) || text(raw);
      break;

    case 'select': {
      value = text(raw);
      const idx = conds.findIndex((c) => c.option === value);
      if (idx >= 0) {
        const cond = conds[idx];
        (cond.inputs || []).forEach((input, i) => push(input.label, answers[`${id}-${idx}-${i}`]));
        push(cond.radioQuestion || 'Choix', answers[`${id}-radio-${idx}`]);
      }
      break;
    }

    case 'yes_no': {
      value = text(raw);
      if (isYes(value) && conds[0]) {
        (conds[0].inputs || []).forEach((input, i) => push(input.label, answers[`${id}-${i}`]));
      }
      break;
    }

    case 'question-group': {
      if (raw && typeof raw === 'object') {
        value = text(raw.ouiNon);
        for (const opt of raw.options || []) {
          if (!opt || opt.checked === false) continue;
          const cond = conds.find((c) => c.option === opt.option);
          const before = details.length;
          for (const [label, val] of Object.entries(opt.inputs || {})) push(`${opt.option} — ${label}`, val);
          if (text(opt.radio)) push(`${opt.option} — ${cond?.radioQuestion || 'Choix'}`, opt.radio);
          if (details.length === before) push(opt.option, 'Sélectionné');
        }
      } else {
        value = text(raw);
      }
      break;
    }

    default:
      value = typeof raw === 'object' ? flatten(raw) : text(raw);
  }

  return { label: text(field.label) || 'Sans titre', value, details };
}

// Nom de fichier sûr pour l'en-tête Content-Disposition.
export function reportFilename(formTitle, companyName, responseId) {
  const clean = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60);
  return [clean(formTitle) || 'formulaire', clean(companyName), `N${String(responseId).padStart(6, '0')}`]
    .filter(Boolean)
    .join('_') + '.pdf';
}
