// Types de champs connus. Le frontend identifie le type par le préfixe de field_id
// ("text-171…", "question-group-171…"), on garde donc ce format.
export const FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'phone',
  'number',
  'date',
  'time',
  'checkbox',
  'radio',
  'select',
  'yes_no',
  'question-group',
];

const BY_LENGTH = [...FIELD_TYPES].sort((a, b) => b.length - a.length);
const MAX_TEXT = 255;

// Retourne le type d'un champ : la colonne `type` si elle est valide, sinon le préfixe de field_id.
export function detectFieldType(fieldId, type) {
  if (FIELD_TYPES.includes(type)) return type;
  if (typeof fieldId !== 'string') return null;
  return BY_LENGTH.find((t) => fieldId === t || fieldId.startsWith(`${t}-`)) ?? null;
}

const isBlank = (v) => !String(v ?? '').trim();
const tooLong = (v) => String(v ?? '').length > MAX_TEXT;

// Vérifie le corps envoyé par le builder. Retourne une liste d'erreurs (vide si valide).
export function validateFormPayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object') return ['Invalid payload'];

  if (isBlank(body.title)) errors.push('Title is required');
  else if (tooLong(body.title)) errors.push(`Title must be at most ${MAX_TEXT} characters`);

  if (!Array.isArray(body.sections)) {
    errors.push('sections must be an array');
    return errors;
  }

  body.sections.forEach((section, i) => {
    const where = `Section ${i + 1}`;
    if (!section || !Array.isArray(section.fields)) {
      errors.push(`${where}: fields must be an array`);
      return;
    }
    if (tooLong(section.title)) errors.push(`${where}: title is too long`);

    section.fields.forEach((field, j) => {
      const at = `${where}, field ${j + 1}`;
      if (!field || !detectFieldType(field.id, field.type)) {
        errors.push(`${at}: unknown field type`);
        return;
      }
      if (isBlank(field.label)) errors.push(`${at}: label is required`);
      else if (tooLong(field.label)) errors.push(`${at}: label is too long`);
      if (tooLong(field.id)) errors.push(`${at}: id is too long`);

      for (const option of field.options ?? []) {
        if (tooLong(option)) errors.push(`${at}: an option is too long`);
      }
      for (const cond of field.conditionalOptions ?? []) {
        if (tooLong(cond?.option) || tooLong(cond?.radioQuestion)) {
          errors.push(`${at}: a follow-up text is too long`);
        }
        for (const input of cond?.inputs ?? []) {
          if (tooLong(input?.label)) errors.push(`${at}: a follow-up label is too long`);
        }
      }
    });
  });

  return errors;
}
